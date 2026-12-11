// Tasks P1-6. Road corridor: one union of edge ribbons and junction 12-gons, its rings as wall segments,
// and the query half of WorldConstraint. Tasks P1-7: colliders (ground slab + one box per wall segment).
// Tasks P2-3: `layered` = one union per OSM layer, openings where layers meet at a node, surface mesh, contains by height.
import polygonClipping from 'polygon-clipping';
import type { MultiPolygon, Pair, Polygon, Ring } from 'polygon-clipping';
import type { PhysicsWorld, Pose, StaticBox, Vec3 } from '../sim';
import { ribbon } from './offset';
import type { RoadGraph } from './roadgraph';

/** Design Doc 4.5. What the world allows a vehicle; the car uses the corridor. */
export interface WorldConstraint {
  contains(p: Vec3, margin?: number): boolean;
  nearestValidPose(p: Vec3): Pose;
  addColliders(world: PhysicsWorld): void;
}

export interface Corridor extends WorldConstraint {
  /** Each polygon = [outer ring, ...holes]; rings are closed without repeating the first point; y = 0. */
  readonly polygons: Vec3[][][];
  /** Layer of each polygon (all 0 when not layered); polygons are ordered by layer. */
  readonly polygonLayer: number[];
  /** Wall segments `x1, z1, x2, z2`, one per edge of every ring (outer and holes); layered: minus the layer-change openings. */
  readonly walls: Float32Array;
  /** Road surface height at both ends of each wall segment: `y1, y2`. */
  readonly wallY: Float32Array;
  /** Road surface triangles (a strip per edge, a fan per node), facing +y. */
  surface(): { positions: Float32Array; indices: Uint32Array };
  /** Surface height at (p.x, p.z) of the level nearest p.y; null outside the corridor. */
  surfaceHeight(p: Vec3): number | null;
}

/** A pose this close (m) to a dead-end tip faces away from it. */
const DEAD_END_TIP_M = 8;
const BAND = 20;
const MIN_HOLE_AREA = 20;
const JUNCTION_SIDES = 12;
const JUNCTION_TURN = 0.1;
const OVERRUN = 0.5;
const TILE = 100;
const WALL_HEIGHT = 2;
/** Half thickness of a wall box (R10). Each box is shifted outward by this, so its inner face lies on the ring edge. */
const WALL_HALF = 0.5;
const GROUND_MARGIN = 50;
/** Thin places: the wall is sampled every THIN_STEP metres and gets the largest of these half thicknesses that stays out of the road. */
const THIN_STEP = 2;
const THIN_HALVES = [WALL_HALF, 0.25, 0.12, 0.05, 0.02];

const round = (v: number): number => Math.round(v * 100) / 100;

function signedArea(r: Pair[]): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
}

/** Distance of b from the line a-c. */
function offLine(a: Pair, b: Pair, c: Pair): number {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  return len === 0 ? Math.hypot(b[0] - a[0], b[1] - a[1]) : Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / len;
}

/** Drops the repeated closing point, points within 5 cm of the last kept one, and collinear points (off-line < 1 cm). */
function simplify(ring: Ring): Pair[] {
  const r: Pair[] = [];
  for (const p of ring) {
    const q = r[r.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= 0.05) r.push(p);
  }
  while (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.05) r.pop();
  const out: Pair[] = [];
  for (const p of r) {
    while (out.length >= 2 && offLine(out[out.length - 2], out[out.length - 1], p) < 0.01) out.pop();
    out.push(p);
  }
  while (out.length > 3 && offLine(out[out.length - 2], out[out.length - 1], out[0]) < 0.01) out.pop();
  while (out.length > 3 && offLine(out[out.length - 1], out[0], out[1]) < 0.01) out.shift();
  return out;
}

/** The point OVERRUN metres past b on the line a -> b (b itself if a and b coincide). */
function beyond(a: Vec3, b: Vec3): Vec3 {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  if (len === 0) return b;
  return { x: b.x + ((b.x - a.x) / len) * OVERRUN, y: 0, z: b.z + ((b.z - a.z) / len) * OVERRUN };
}

/** Squared distance from (px, pz) to segment k of `w`. */
function segDist2(w: Float32Array, k: number, px: number, pz: number): number {
  const x1 = w[k * 4], z1 = w[k * 4 + 1], dx = w[k * 4 + 2] - x1, dz = w[k * 4 + 3] - z1;
  const l2 = dx * dx + dz * dz;
  const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / l2));
  const ex = px - (x1 + s * dx), ez = pz - (z1 + s * dz);
  return ex * ex + ez * ez;
}

/** Segments `x1, z1, x2, z2` indexed by band floor(z / 20). */
class SegIndex {
  readonly bands = new Map<number, number[]>();
  constructor(readonly segs: Float32Array) {
    for (let k = 0; k < segs.length / 4; k++) {
      const z1 = segs[k * 4 + 1], z2 = segs[k * 4 + 3];
      for (let b = Math.floor(Math.min(z1, z2) / BAND); b <= Math.floor(Math.max(z1, z2) / BAND); b++) {
        const l = this.bands.get(b);
        if (l) l.push(k); else this.bands.set(b, [k]);
      }
    }
  }

  /** Even-odd ray cast towards +x over the segments of p's band. */
  inside(px: number, pz: number): boolean {
    const w = this.segs;
    let odd = false;
    for (const k of this.bands.get(Math.floor(pz / BAND)) ?? []) {
      const x1 = w[k * 4], z1 = w[k * 4 + 1], x2 = w[k * 4 + 2], z2 = w[k * 4 + 3];
      if ((z1 > pz) !== (z2 > pz) && px < x1 + ((pz - z1) / (z2 - z1)) * (x2 - x1)) odd = !odd;
    }
    return odd;
  }

  /** Indices of the segments whose band is within r of pz (may repeat). */
  *around(pz: number, r: number): Generator<number> {
    for (let b = Math.floor((pz - r) / BAND); b <= Math.floor((pz + r) / BAND); b++) yield* this.bands.get(b) ?? [];
  }

  /** True if a segment's box overlaps the box of (x1, z1)-(x2, z2) grown by 0.2 m. */
  touches(x1: number, z1: number, x2: number, z2: number): boolean {
    const w = this.segs;
    const x0 = Math.min(x1, x2) - 0.2, xm = Math.max(x1, x2) + 0.2, z0 = Math.min(z1, z2) - 0.2, zm = Math.max(z1, z2) + 0.2;
    for (let b = Math.floor(z0 / BAND); b <= Math.floor(zm / BAND); b++) {
      for (const k of this.bands.get(b) ?? []) {
        if (Math.max(w[k * 4], w[k * 4 + 2]) < x0 || Math.min(w[k * 4], w[k * 4 + 2]) > xm) continue;
        if (Math.max(w[k * 4 + 1], w[k * 4 + 3]) < z0 || Math.min(w[k * 4 + 1], w[k * 4 + 3]) > zm) continue;
        return true;
      }
    }
    return false;
  }

  /** True if a segment lies closer than r to (px, pz). */
  near(px: number, pz: number, r: number): boolean {
    const r2 = r * r;
    for (const k of this.around(pz, r)) if (segDist2(this.segs, k, px, pz) < r2) return true;
    return false;
  }
}

/** Layered contains: a level holds p when p.y is from 1 m below to 4 m above its surface. */
const BELOW = 1;
const ABOVE = 4;
/** A surface triangle counts at (x, z) when (x, z) is within this of it in plan. */
const SURFACE_TOL = 0.5;
/** Surface heights closer than this at one (x, z) of one layer are one level (P2-2 keeps crossings >= 5.5 m apart). */
const LEVEL_GAP = 2;
/**
 * Openings: wall pieces this long are tested one by one. A piece of layer A goes where it lies inside layer B's polygon
 * (more than 0.2 m from its boundary) and the two surfaces there are less than 1 m apart: the levels are one road.
 */
const OPEN_PIECE = 0.5;
const OPEN_EDGE = 0.2;
const OPEN_DY = 1;
/** Surface mesh: strips and junction fans reach this far past the road edge. */
const SURFACE_PAD = 0.3;
/**
 * Junction planes: a ribbon's zone at a node runs ZONE_SLACK past where it last touches another ribbon there (checked
 * every ZONE_STEP m); it then blends to its profile over up to BLEND_LENGTH m (a cross-section every BLEND_STEP m).
 */
const ZONE_SLACK = 0.1;
const ZONE_STEP = 0.5;
const BLEND_LENGTH = 15;
const BLEND_STEP = 2;
const MAX_PLANE_GRADE = 0.15;
/** A zone is at most ZONE_MAX m long; nodes sharing a plane are at most CLUSTER_MAX m apart. */
const ZONE_MAX = 20;
const CLUSTER_MAX = 50;
/** In a plane fit each node counts as much as this many ribbon ends (so the plane stays close to the node heights). */
const NODE_WEIGHT = 10;
const CELL = 20;
const cellKey = (i: number, j: number): number => (i + 50_000) * 100_000 + (j + 50_000);

/** Unit left normal of a -> b in plan (x east, z south). */
function leftOf(a: Vec3, b: Vec3): { x: number; z: number } {
  const dx = b.x - a.x, dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  return { x: dz / len, z: -dx / len };
}

/** Closest point on segment a-b to (x, z): parameter and distance in plan. */
function nearOnSeg(x: number, z: number, a: Vec3, b: Vec3): { s: number; d: number } {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
  return { s, d: Math.hypot(x - (a.x + s * dx), z - (a.z + s * dz)) };
}

/** Union of pieces: first per 100 m tile (by a piece's first vertex), then the tiles; simplified rings, small holes dropped. */
function unionRings(pieces: Polygon[]): Pair[][][] {
  // Far faster than one big union (R4); the last union is exact, so no walls are left along tile borders.
  const tiles = new Map<string, Polygon[]>();
  for (const piece of pieces) {
    const [x, z] = piece[0][0];
    const k = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    const l = tiles.get(k);
    if (l) l.push(piece); else tiles.set(k, [piece]);
  }
  const parts: MultiPolygon[] = [...tiles.values()].map((l) => polygonClipping.union(l[0], ...l.slice(1)));
  const merged: MultiPolygon = parts.length ? polygonClipping.union(parts[0], ...parts.slice(1)) : [];
  // simplify rings, drop holes under 20 m^2 (R5).
  const rings2d: Pair[][][] = [];
  for (const poly of merged) {
    const outer = simplify(poly[0]);
    if (outer.length < 3) continue;
    const holes = poly.slice(1).map(simplify).filter((h) => h.length >= 3 && Math.abs(signedArea(h)) >= MIN_HOLE_AREA);
    rings2d.push([outer, ...holes]);
  }
  return rings2d;
}

/** Every ring edge as a segment. */
function ringSegments(rings2d: Pair[][][]): number[] {
  const segs: number[] = [];
  for (const poly of rings2d) {
    for (const r of poly) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        segs.push(a[0], a[1], b[0], b[1]);
      }
    }
  }
  return segs;
}

/**
 * `spawnY`: height of the returned pose above the road (the vehicle's spawn height; world does not know the car).
 * `layered`: one union per `edge.layer`, contains and surfaceHeight look at p.y (docs/Tasks.md P2-3). Without it the
 * output is the flat P1 corridor.
 */
export function buildCorridor(graph: RoadGraph, opts: { spawnY?: number; layered?: boolean } = {}): Corridor {
  const spawnY = opts.spawnY ?? 1;
  const layered = opts.layered ?? false;
  const layerOf = (l: number): number => (layered ? l : 0);

  // 1. a ribbon per edge; 2. a 12-gon at every node, radius = half the widest incident edge.
  // Where edges meet, each ribbon runs 0.5 m past the node: end caps that lie exactly on top of each other
  // (a straight way split at a node) make polygon-clipping throw. The 12-gon is turned a little so its vertices
  // do not sit on the sides of axis-aligned ribbons. Layered: pieces are grouped by layer; a node's 12-gon goes
  // into every layer of its edges.
  const degree = new Map<number, number>();
  const nodeHalf = new Map<number, number>();
  const nodeLayers = new Map<number, number[]>();
  for (const e of graph.edges) {
    for (const n of [e.from, e.to]) {
      degree.set(n, (degree.get(n) ?? 0) + 1);
      nodeHalf.set(n, Math.max(nodeHalf.get(n) ?? 0, e.width / 2));
      const ls = nodeLayers.get(n);
      if (!ls) nodeLayers.set(n, [layerOf(e.layer)]);
      else if (!ls.includes(layerOf(e.layer))) ls.push(layerOf(e.layer));
    }
  }
  for (const ls of nodeLayers.values()) ls.sort((a, b) => a - b);
  const pieces = new Map<number, Polygon[]>();
  const addPiece = (l: number, p: Polygon): void => {
    const list = pieces.get(l);
    if (list) list.push(p); else pieces.set(l, [p]);
  };
  for (const e of graph.edges) {
    const pts = e.points.slice();
    if ((degree.get(e.from) ?? 0) > 1) pts.unshift(beyond(pts[1], pts[0]));
    if ((degree.get(e.to) ?? 0) > 1) pts.push(beyond(pts[pts.length - 2], pts[pts.length - 1]));
    const ring = ribbon(pts, e.width / 2).map((p): Pair => [round(p.x), round(p.z)]);
    if (ring.length >= 3) addPiece(layerOf(e.layer), [ring]);
  }
  for (const [id, r] of nodeHalf) {
    const c = graph.nodes.get(id)!.pos;
    const ring: Pair[] = [];
    for (let i = 0; i < JUNCTION_SIDES; i++) {
      const a = (i / JUNCTION_SIDES) * 2 * Math.PI + JUNCTION_TURN;
      ring.push([round(c.x + r * Math.cos(a)), round(c.z + r * Math.sin(a))]);
    }
    for (const l of nodeLayers.get(id)!) addPiece(l, [ring]);
  }

  // 3. union per layer, 4. simplify.
  const layers = [...pieces.keys()].sort((a, b) => a - b);
  const rings2d: Pair[][][] = [];
  const polygonLayer: number[] = [];
  const ringIndex = new Map<number, SegIndex>();
  for (const l of layers) {
    const r = unionRings(pieces.get(l)!);
    for (const poly of r) { rings2d.push(poly); polygonLayer.push(l); }
    ringIndex.set(l, new SegIndex(new Float32Array(ringSegments(r))));
  }
  const polygons = rings2d.map((poly) => poly.map((r) => r.map(([x, z]): Vec3 => ({ x, y: 0, z }))));

  /** The surface mesh and its height queries; built on first use (at once when layered: the openings need heights). */
  function makeSurface() {
    // Surface mesh (step 3; planner follow-up 2026-12-10: no steps at junctions). A ribbon per edge and a 12-gon fan per
    // node. Each node gets a plane through its height, fitted to the profiles of its edges. Inside the node's zone (its
    // fan, and each ribbon until it has left the other ribbons of the node) every vertex lies on that plane, so pieces
    // that overlap there agree exactly. Past the zone a ribbon blends from the plane back to its own profile over up to
    // 15 m, where no other piece of the node lies. Nodes joined by a short edge share one plane.
    const pos: number[] = [];
    const idx: number[] = [];
    const triLayers: number[][] = [];
    const tri = (a: number, b: number, c: number, ls: number[]): void => {
      const ax = pos[a * 3], az = pos[a * 3 + 2];
      // y of (b - a) x (c - a)
      const ny = (pos[b * 3 + 2] - az) * (pos[c * 3] - ax) - (pos[b * 3] - ax) * (pos[c * 3 + 2] - az);
      if (Math.abs(ny) < 1e-6) return;
      if (ny > 0) idx.push(a, b, c); else idx.push(a, c, b);
      triLayers.push(ls);
    };
    /** Per edge: its points without near-duplicates, and the distance along at each point. */
    const dpts: Vec3[][] = [];
    const dcum: number[][] = [];
    for (const e of graph.edges) {
      const pts: Vec3[] = [];
      for (const p of e.points) {
        const q = pts[pts.length - 1];
        if (!q || Math.hypot(p.x - q.x, p.z - q.z) >= 0.05) pts.push(p);
      }
      const cum = [0];
      for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
      dpts.push(pts); dcum.push(cum);
    }
    const lenOf = (i: number): number => dcum[i][dcum[i].length - 1];
    const halfOf = (i: number): number => graph.edges[i].width / 2 + SURFACE_PAD;
    const edgesAt = new Map<number, number[]>();
    graph.edges.forEach((e, i) => {
      if (dpts[i].length < 2) return;
      for (const n of e.from === e.to ? [e.from] : [e.from, e.to]) {
        const l = edgesAt.get(n);
        if (l) l.push(i); else edgesAt.set(n, [i]);
      }
    });
    /** Centre point (with profile height) of edge i at distance s, and the unit left normal of its segment there. */
    const at = (i: number, s: number): { p: Vec3; nx: number; nz: number } => {
      const pts = dpts[i], cum = dcum[i];
      let j = 1;
      while (j < pts.length - 1 && cum[j] < s) j++;
      const a = pts[j - 1], b = pts[j];
      const L = cum[j] - cum[j - 1];
      const u = L === 0 ? 0 : Math.max(0, Math.min(1, (s - cum[j - 1]) / L));
      const n = leftOf(a, b);
      return { p: { x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y), z: a.z + u * (b.z - a.z) }, nx: n.x, nz: n.z };
    };
    /** Box of each edge's points, for quick rejects. */
    const boxes = dpts.map((pts) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      return [x0, x1, z0, z1];
    });
    /** True if (x, z) is closer than r to edge i's centre line in plan. */
    const within = (i: number, x: number, z: number, r: number): boolean => {
      const b = boxes[i];
      if (x < b[0] - r || x > b[1] + r || z < b[2] - r || z > b[3] + r) return false;
      const pts = dpts[i];
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], c = pts[k];
        if (x < Math.min(a.x, c.x) - r || x > Math.max(a.x, c.x) + r || z < Math.min(a.z, c.z) - r || z > Math.max(a.z, c.z) + r) continue;
        if (nearOnSeg(x, z, a, c).d < r) return true;
      }
      return false;
    };
    // zone length of each ribbon end: past the fan (radius + 0.1 m), and past every point where its section still
    // touches another ribbon or fan of the node or of its neighbours; at most half the edge.
    const zoneStart = new Float64Array(graph.edges.length);
    const zoneEnd = new Float64Array(graph.edges.length);
    const zoneOf = (i: number, n: number, start: boolean): number => {
      const len = lenOf(i);
      // the other ribbons and the fans of this node and of its neighbours (the far ends of its edges)
      const near = new Set<number>([n]);
      for (const j of edgesAt.get(n) ?? []) { near.add(graph.edges[j].from); near.add(graph.edges[j].to); }
      const others = new Set<number>();
      for (const m of near) for (const j of edgesAt.get(m) ?? []) if (j !== i) others.add(j);
      const fans = [...near].filter((m) => m !== n);
      // drivable widths only: overlapping pads (outside the polygons) do not extend a zone
      const h = graph.edges[i].width / 2;
      let s = nodeHalf.get(n)! + SURFACE_PAD + ZONE_SLACK;
      for (; s < len / 2; s += ZONE_STEP) {
        const { p, nx, nz } = at(i, start ? s : len - s);
        let touches = false;
        for (let q = -1; q <= 1 && !touches; q += 0.25) {
          const x = p.x + nx * h * q, z = p.z + nz * h * q;
          for (const j of others) if (within(j, x, z, graph.edges[j].width / 2 + ZONE_SLACK)) { touches = true; break; }
          for (const m of fans) {
            const c = graph.nodes.get(m)!.pos;
            if (!touches && Math.hypot(x - c.x, z - c.z) < nodeHalf.get(m)! + ZONE_SLACK) touches = true;
          }
        }
        if (!touches) break;
      }
      return Math.min(s, len / 2, ZONE_MAX);
    };
    graph.edges.forEach((e, i) => {
      if (dpts[i].length < 2) return;
      zoneStart[i] = zoneOf(i, e.from, true);
      zoneEnd[i] = zoneOf(i, e.to, false);
    });
    // Nodes joined by an edge whose two zones meet (a short edge) share one plane: their fans overlap the whole edge.
    const parent = new Map<number, number>();
    const root = (n: number): number => {
      let r = n;
      while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
      parent.set(n, r);
      return r;
    };
    // a cluster may not grow wider than CLUSTER_MAX m (one plane would stray too far from the profiles)
    const clusterNodes = new Map<number, number[]>();
    const nodesOf = (r: number): number[] => clusterNodes.get(r) ?? [r];
    graph.edges.forEach((e, i) => {
      if (dpts[i].length < 2 || zoneStart[i] + zoneEnd[i] < lenOf(i) - 1e-6) return;
      const a = root(e.from), b = root(e.to);
      if (a === b) return;
      const na = nodesOf(a), nb = nodesOf(b);
      for (const u of na) {
        const p1 = graph.nodes.get(u)!.pos;
        for (const v of nb) { const p2 = graph.nodes.get(v)!.pos; if (Math.hypot(p1.x - p2.x, p1.z - p2.z) > CLUSTER_MAX) return; }
      }
      const lo = Math.min(a, b), hi = Math.max(a, b);
      parent.set(hi, lo);
      clusterNodes.set(lo, [...na, ...nb]);
      clusterNodes.delete(hi);
    });
    const members = new Map<number, number[]>();
    for (const n of edgesAt.keys()) {
      const r = root(n);
      const l = members.get(r);
      if (l) l.push(n); else members.set(r, [n]);
    }
    // the plane of each cluster: least squares over its nodes' heights and its edges' profiles within their zones
    // (each node weighs as much as NODE_WEIGHT ribbon ends), with a little ridge so a straight road gets no cross slope;
    // at most 15 % steep.
    const planes = new Map<number, { cx: number; cz: number; h0: number; gx: number; gz: number }>();
    for (const [r, nodesIn] of members) {
      const samples: number[] = []; // x, z, h, w
      let cx = 0, cz = 0;
      for (const n of nodesIn) { const c = graph.nodes.get(n)!.pos; cx += c.x / nodesIn.length; cz += c.z / nodesIn.length; }
      for (const n of nodesIn) {
        const c = graph.nodes.get(n)!.pos;
        samples.push(c.x, c.z, c.y, NODE_WEIGHT);
        for (const i of edgesAt.get(n)!) {
          const e = graph.edges[i];
          for (const start of e.from === e.to ? [true, false] : [e.from === n]) {
            const zone = start ? zoneStart[i] : zoneEnd[i];
            const steps = Math.max(1, Math.ceil(zone / ZONE_STEP));
            for (let k = 1; k <= steps; k++) {
              const sAlong = (zone * k) / steps;
              const { p } = at(i, start ? sAlong : lenOf(i) - sAlong);
              samples.push(p.x, p.z, p.y, 1 / steps);
            }
          }
        }
      }
      // normal equations for h = h0 + gx (x - cx) + gz (z - cz)
      let sw = 0, sx = 0, sz = 0, sh = 0, sxx = 0, sxz = 0, szz = 0, sxh = 0, szh = 0;
      for (let k = 0; k < samples.length; k += 4) {
        const dx = samples[k] - cx, dz = samples[k + 1] - cz, h = samples[k + 2], w = samples[k + 3];
        sw += w; sx += w * dx; sz += w * dz; sh += w * h; sxx += w * dx * dx; sxz += w * dx * dz; szz += w * dz * dz; sxh += w * dx * h; szh += w * dz * h;
      }
      // eliminate h0, then solve the 2x2 for the gradient
      const vxx = sxx - (sx * sx) / sw, vxz = sxz - (sx * sz) / sw, vzz = szz - (sz * sz) / sw;
      const vxh = sxh - (sx * sh) / sw, vzh = szh - (sz * sh) / sw;
      const ridge = 1e-3 * (vxx + vzz) + 1e-9;
      const A = vxx + ridge, D = vzz + ridge, det = A * D - vxz * vxz;
      let gx = (D * vxh - vxz * vzh) / det, gz = (A * vzh - vxz * vxh) / det;
      if (!Number.isFinite(gx) || !Number.isFinite(gz)) { gx = 0; gz = 0; }
      const g = Math.hypot(gx, gz);
      if (g > MAX_PLANE_GRADE) { gx *= MAX_PLANE_GRADE / g; gz *= MAX_PLANE_GRADE / g; }
      const h0 = (sh - gx * sx - gz * sz) / sw;
      planes.set(r, { cx, cz, h0, gx, gz });
    }
    const plane = (n: number, x: number, z: number): number => {
      const q = planes.get(root(n))!;
      return q.h0 + q.gx * (x - q.cx) + q.gz * (z - q.cz);
    };
    graph.edges.forEach((e, i) => {
      const pts = dpts[i], cum = dcum[i];
      if (pts.length < 2) return;
      const len = lenOf(i);
      const ls = [layerOf(e.layer)];
      const half = halfOf(i);
      const a0 = zoneStart[i], a1 = len - zoneEnd[i];
      const free = Math.max(0, a1 - a0);
      const t0 = Math.min(BLEND_LENGTH, free / 2), t1 = t0;
      /** Height of a ribbon vertex at (x, z), at distance s along the edge whose profile height there is h. */
      const height = (x: number, z: number, s: number, h: number): number => {
        if (s <= a0 + 1e-9) return plane(e.from, x, z);
        if (s >= a1 - 1e-9) return plane(e.to, x, z);
        let y = h;
        if (s < a0 + t0) { const u = (s - a0) / t0, w = 1 - u * u * (3 - 2 * u); y += w * (plane(e.from, x, z) - h); }
        if (s > a1 - t1) { const u = (a1 - s) / t1, w = 1 - u * u * (3 - 2 * u); y += w * (plane(e.to, x, z) - h); }
        return y;
      };
      // cross-sections: the edge's points, the zone ends, and every 2 m through the blends
      const ss: number[] = [...cum, a0, a1];
      for (let s = a0 + BLEND_STEP; s < a0 + t0; s += BLEND_STEP) ss.push(s);
      for (let s = a1 - BLEND_STEP; s > a1 - t1; s -= BLEND_STEP) ss.push(s);
      ss.sort((p, q) => p - q);
      const kept = ss.filter((s, m) => m === 0 || s - ss[m - 1] > 0.05);
      const pairs: [number, number][] = [];
      for (const s of kept) {
        // at an inner point of the edge the normal is mitred (capped at 2x); elsewhere it is the segment's
        const k = cum.indexOf(s);
        let { p, nx, nz } = at(i, s);
        let scale = 1;
        if (k > 0 && k < pts.length - 1) {
          p = pts[k];
          const n1 = leftOf(pts[k - 1], p), n2 = leftOf(p, pts[k + 1]);
          nx = n1.x + n2.x; nz = n1.z + n2.z;
          const nl = Math.hypot(nx, nz);
          if (nl < 1e-9) { nx = n1.x; nz = n1.z; } else { nx /= nl; nz /= nl; }
          scale = Math.min(2, 1 / Math.max(0.5, nx * n1.x + nz * n1.z));
        }
        const w = half * scale;
        const lx = p.x + nx * w, lz = p.z + nz * w, rx = p.x - nx * w, rz = p.z - nz * w;
        pos.push(lx, height(lx, lz, s, p.y), lz, rx, height(rx, rz, s, p.y), rz);
        pairs.push([pos.length / 3 - 2, pos.length / 3 - 1]);
      }
      for (let k = 0; k + 1 < pairs.length; k++) {
        tri(pairs[k][0], pairs[k][1], pairs[k + 1][0], ls);
        tri(pairs[k][1], pairs[k + 1][1], pairs[k + 1][0], ls);
      }
    });
    for (const [n, r] of nodeHalf) {
      if (!edgesAt.has(n)) continue;
      const c = graph.nodes.get(n)!.pos;
      const R = r + SURFACE_PAD;
      const ls = nodeLayers.get(n)!;
      const centre = pos.length / 3;
      pos.push(c.x, plane(n, c.x, c.z), c.z);
      for (let k = 0; k < JUNCTION_SIDES; k++) {
        const a = (k / JUNCTION_SIDES) * 2 * Math.PI + JUNCTION_TURN;
        const x = c.x + R * Math.cos(a), z = c.z + R * Math.sin(a);
        pos.push(x, plane(n, x, z), z);
      }
      for (let k = 0; k < JUNCTION_SIDES; k++) tri(centre, centre + 1 + k, centre + 1 + ((k + 1) % JUNCTION_SIDES), ls);
    }
    const mesh = { positions: new Float32Array(pos), indices: new Uint32Array(idx) };

    // Triangles in a 20 m grid, for heights.
    const P = mesh.positions, I = mesh.indices;
    const grid = new Map<number, number[]>();
    const triBox = new Float64Array((I.length / 3) * 4);
    for (let t = 0; t < I.length / 3; t++) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let v = 0; v < 3; v++) {
        const q = I[t * 3 + v] * 3;
        x0 = Math.min(x0, P[q]); x1 = Math.max(x1, P[q]); z0 = Math.min(z0, P[q + 2]); z1 = Math.max(z1, P[q + 2]);
      }
      triBox[t * 4] = x0; triBox[t * 4 + 1] = x1; triBox[t * 4 + 2] = z0; triBox[t * 4 + 3] = z1;
      for (let i = Math.floor((x0 - SURFACE_TOL) / CELL); i <= Math.floor((x1 + SURFACE_TOL) / CELL); i++) {
        for (let j = Math.floor((z0 - SURFACE_TOL) / CELL); j <= Math.floor((z1 + SURFACE_TOL) / CELL); j++) {
          const k = cellKey(i, j);
          const cl = grid.get(k);
          if (cl) cl.push(t); else grid.set(k, [t]);
        }
      }
    }

    let triEx = 0, triH = 0;
    /** Triangle t at (x, z) into triEx, triH: height (inside: the plane; outside: its nearest boundary point) and plan distance (inside: minus the depth). */
    function triAt(t: number, x: number, z: number): void {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      const x0 = P[a], z0 = P[a + 2], x1 = P[b], z1 = P[b + 2], x2 = P[c], z2 = P[c + 2];
      const den = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
      const w0 = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / den;
      const w1 = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / den;
      const w2 = 1 - w0 - w1;
      let bestD = Infinity, bestH = 0;
      for (let e = 0; e < 3; e++) {
        const pa = e === 0 ? a : e === 1 ? b : c, pb = e === 0 ? b : e === 1 ? c : a;
        const ax = P[pa], az = P[pa + 2], dx = P[pb] - ax, dz = P[pb + 2] - az;
        const l2 = dx * dx + dz * dz;
        const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const d = Math.hypot(x - ax - u * dx, z - az - u * dz);
        if (d < bestD) { bestD = d; bestH = P[pa + 1] + u * (P[pb + 1] - P[pa + 1]); }
      }
      if (w0 >= 0 && w1 >= 0 && w2 >= 0) { triEx = -bestD; triH = w0 * P[a + 1] + w1 * P[b + 1] + w2 * P[c + 1]; } else { triEx = bestD; triH = bestH; }
    }

    /**
     * Surface heights of layer l at (x, z): every triangle within SURFACE_TOL, else the nearest triangle in the cell.
     * `best` = the height of the triangle the point is deepest in (or nearest to); NaN when the cell has none of layer l.
     */
    function heightsOf(l: number, x: number, z: number): { hs: number[]; ex: number[]; best: number } {
      const hs: number[] = [];
      const exs: number[] = [];
      let bestEx = Infinity;
      let best = NaN;
      const cell = grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
      for (const t of cell) {
        if (x < triBox[t * 4] - SURFACE_TOL || x > triBox[t * 4 + 1] + SURFACE_TOL || z < triBox[t * 4 + 2] - SURFACE_TOL || z > triBox[t * 4 + 3] + SURFACE_TOL) continue;
        if (!triLayers[t].includes(l)) continue;
        triAt(t, x, z);
        if (triEx <= SURFACE_TOL) { hs.push(triH); exs.push(triEx); }
        if (triEx < bestEx) { bestEx = triEx; best = triH; }
      }
      if (!hs.length) {
        for (const t of cell) {
          if (!triLayers[t].includes(l)) continue;
          triAt(t, x, z);
          if (triEx < bestEx) { bestEx = triEx; best = triH; }
        }
        if (bestEx < Infinity) { hs.push(best); exs.push(bestEx); }
      }
      return { hs, ex: exs, best };
    }
    return { mesh, heightsOf };
  }
  let surf: ReturnType<typeof makeSurface> | null = null;
  const heightsOf = (l: number, x: number, z: number): { hs: number[]; ex: number[]; best: number } => (surf ??= makeSurface()).heightsOf(l, x, z);

  /** Distinct levels among heightsOf: triangles taken deepest inside first; one within LEVEL_GAP of a taken height is the same level. */
  function levelsOf(l: number, x: number, z: number): number[] {
    const { hs, ex } = heightsOf(l, x, z);
    const order = hs.map((_, i) => i).sort((a, b) => ex[a] - ex[b] || a - b);
    const out: number[] = [];
    for (const i of order) if (out.every((h) => Math.abs(h - hs[i]) > LEVEL_GAP)) out.push(hs[i]);
    return out;
  }

  // 5. wall segments = every ring edge. Layered: a 0.5 m piece of layer A's wall is dropped where it lies inside
  // layer B's polygon (more than 0.2 m from B's boundary) and the surfaces of A and B there are less than 1 m apart.
  /** Layers other than l whose polygon may hold part of the segment (an end or the middle inside, or a ring edge nearby). */
  function overlapping(l: number, x1: number, z1: number, x2: number, z2: number): number[] {
    const out: number[] = [];
    for (const m of layers) {
      if (m === l) continue;
      const r = ringIndex.get(m)!;
      if (r.inside(x1, z1) || r.inside(x2, z2) || r.inside((x1 + x2) / 2, (z1 + z2) / 2) || r.touches(x1, z1, x2, z2)) out.push(m);
    }
    return out;
  }
  const wallSegs: number[] = [];
  const wallLayer: number[] = [];
  for (const l of layered ? layers : []) {
    const rs = ringIndex.get(l)!.segs;
    for (let k = 0; k < rs.length; k += 4) {
      const x1 = rs[k], z1 = rs[k + 1], x2 = rs[k + 2], z2 = rs[k + 3];
      const others = overlapping(l, x1, z1, x2, z2);
      if (!others.length) { wallSegs.push(x1, z1, x2, z2); wallLayer.push(l); continue; }
      const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / OPEN_PIECE));
      let runStart = -1;
      const flush = (end: number): void => {
        if (runStart < 0) return;
        // ends that are the segment's own ends stay exact, so neighbouring walls still meet
        wallSegs.push(
          runStart === 0 ? x1 : x1 + ((x2 - x1) * runStart) / n, runStart === 0 ? z1 : z1 + ((z2 - z1) * runStart) / n,
          end === n ? x2 : x1 + ((x2 - x1) * end) / n, end === n ? z2 : z1 + ((z2 - z1) * end) / n,
        );
        wallLayer.push(l);
        runStart = -1;
      };
      for (let i = 0; i < n; i++) {
        const mx = x1 + ((x2 - x1) * (i + 0.5)) / n, mz = z1 + ((z2 - z1) * (i + 0.5)) / n;
        let drop = false;
        for (const m of others) {
          const other = ringIndex.get(m)!;
          if (!other.inside(mx, mz) || other.near(mx, mz, OPEN_EDGE)) continue;
          const hA = heightsOf(l, mx, mz).best;
          if (heightsOf(m, mx, mz).hs.some((h) => Math.abs(h - hA) < OPEN_DY)) { drop = true; break; }
        }
        if (drop) flush(i); else if (runStart < 0) runStart = i;
      }
      flush(n);
    }
  }
  const wallIndex = layered ? new SegIndex(new Float32Array(wallSegs)) : ringIndex.get(0) ?? new SegIndex(new Float32Array(0));
  const walls = wallIndex.segs;
  let wallYs: Float32Array | null = null;
  const wallYOf = (): Float32Array => {
    if (wallYs) return wallYs;
    const wy = new Float32Array(walls.length / 2);
    for (let k = 0; k < walls.length / 4; k++) {
      const l = layered ? wallLayer[k] : 0;
      wy[k * 2] = heightsOf(l, walls[k * 4], walls[k * 4 + 1]).best;
      wy[k * 2 + 1] = heightsOf(l, walls[k * 4 + 2], walls[k * 4 + 3]).best;
    }
    return (wallYs = wy);
  };
  const wallY = layered ? wallYOf() : null;

  /** Flat: even-odd over all walls. */
  function inside(px: number, pz: number): boolean {
    return wallIndex.inside(px, pz);
  }

  /** True if some layer's polygon holds (p.x, p.z) and one of its surfaces there is from BELOW under to ABOVE over p.y. */
  function inLevel(p: Vec3): boolean {
    for (const l of layers) {
      if (!ringIndex.get(l)!.inside(p.x, p.z)) continue;
      for (const h of heightsOf(l, p.x, p.z).hs) if (p.y >= h - BELOW && p.y <= h + ABOVE) return true;
    }
    return false;
  }

  function contains(p: Vec3, margin = 0): boolean {
    if (!layered) {
      if (!inside(p.x, p.z)) return false;
      return margin <= 0 || !wallIndex.near(p.x, p.z, margin);
    }
    if (!inLevel(p)) return false;
    if (margin <= 0) return true;
    // walls of any level whose surface (at the closest point) puts p.y in its window
    const m2 = margin * margin;
    for (const k of wallIndex.around(p.z, margin)) {
      const x1 = walls[k * 4], z1 = walls[k * 4 + 1], dx = walls[k * 4 + 2] - x1, dz = walls[k * 4 + 3] - z1;
      const l2 = dx * dx + dz * dz;
      const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.z - z1) * dz) / l2));
      const ex = p.x - (x1 + s * dx), ez = p.z - (z1 + s * dz);
      if (ex * ex + ez * ez >= m2) continue;
      const h = wallY![k * 2] + s * (wallY![k * 2 + 1] - wallY![k * 2]);
      if (p.y >= h - BELOW && p.y <= h + ABOVE) return false;
    }
    return true;
  }

  /** Height of the surface mesh at (p.x, p.z) on the level nearest p.y; null outside every layer's polygon. */
  function surfaceHeight(p: Vec3): number | null {
    let best: number | null = null;
    for (const l of layers) {
      if (!ringIndex.get(l)!.inside(p.x, p.z)) continue;
      for (const h of levelsOf(l, p.x, p.z)) if (best === null || Math.abs(p.y - h) < Math.abs(p.y - best)) best = h;
    }
    return best;
  }

  /** Ribbons and junction fans; triangles face +y. */
  function surface(): { positions: Float32Array; indices: Uint32Array } {
    return (surf ??= makeSurface()).mesh;
  }

  function nearestValidPose(p: Vec3): Pose {
    const { edge, t } = graph.nearestEdge(p);
    const pts = edge.points;
    let left = t * edge.length;
    let k = 1;
    for (; k < pts.length - 1; k++) {
      const seg = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      if (left <= seg) break;
      left -= seg;
    }
    const a = pts[k - 1], b = pts[k];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    const s = seg === 0 ? 0 : Math.min(1, left / seg);
    // heading 0 = north (-z), clockwise positive: forward = (sin h, -cos h).
    let heading = Math.atan2(b.x - a.x, -(b.z - a.z));
    // Within DEAD_END_TIP_M of an end that touches no other edge the car faces away from it, not at its wall.
    const along = t * edge.length;
    const atStart = (degree.get(edge.from) ?? 0) === 1 && along < DEAD_END_TIP_M;
    const atEnd = (degree.get(edge.to) ?? 0) === 1 && edge.length - along < DEAD_END_TIP_M;
    if (atEnd && !(atStart && along <= edge.length - along)) heading += Math.PI;
    return {
      position: { x: a.x + s * (b.x - a.x), y: layered ? a.y + s * (b.y - a.y) + spawnY : spawnY, z: a.z + s * (b.z - a.z) },
      rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) },
    };
  }

  return {
    polygons,
    polygonLayer,
    walls,
    get wallY() { return wallYOf(); },
    surface,
    surfaceHeight,
    contains,
    nearestValidPose,
    addColliders(world) {
      if (layered) throw new Error('buildCorridor: colliders of a layered corridor are not built yet (Tasks P2-4)');
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < walls.length; i += 2) {
        minX = Math.min(minX, walls[i]); maxX = Math.max(maxX, walls[i]);
        minZ = Math.min(minZ, walls[i + 1]); maxZ = Math.max(maxZ, walls[i + 1]);
      }
      if (minX > maxX) return;
      world.addStaticBox(
        { x: (minX + maxX) / 2, y: -0.5, z: (minZ + maxZ) / 2 },
        { x: (maxX - minX) / 2 + GROUND_MARGIN, y: 0.5, z: (maxZ - minZ) / 2 + GROUND_MARGIN },
      );
      const boxes: StaticBox[] = [];
      for (const poly of rings2d) {
        for (const r of poly) {
          for (let i = 0; i < r.length; i++) {
            const p0 = r[(i + r.length - 1) % r.length], a = r[i], b = r[(i + 1) % r.length], p3 = r[(i + 2) % r.length];
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
            const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len;
            const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
            // outward normal: the side that is not inside the corridor, 5 cm off the segment
            let nx = -tz, nz = tx;
            if (inside(mx + nx * 0.05, mz + nz * 0.05)) { nx = -nx; nz = -nz; }
            // Where the neighbouring wall turns toward the road, this box runs WALL_HALF past the vertex (outside the
            // corridor), so the neighbour's end face is buried and a car sliding past the kink cannot catch on it.
            const back = (a[0] - p0[0]) * nx + (a[1] - p0[1]) * nz > 0 ? WALL_HALF : 0;
            const ahead = (p3[0] - b[0]) * nx + (p3[1] - b[1]) * nz < 0 ? WALL_HALF : 0;
            // A full box must not poke into the road on its far side. It would where two walls are closer than a
            // box is thick: the gore between a ramp and the road it leaves, or a narrow median. There the whole wall
            // gets the thickest box that stays out of the road (one box per wall: cut into pieces, a sliding car
            // catches on the joints).
            const samples = Math.max(3, Math.ceil(len / THIN_STEP) + 1);
            const pokes = (half: number): boolean => {
              const d = 2 * half + 0.02;
              // the end samples sit a little in from the corners: level with a corner is the neighbouring wall's line
              const inset = Math.min(0.3, len / 4);
              for (let k = 0; k < samples; k++) {
                const u = inset + ((len - 2 * inset) * k) / (samples - 1);
                if (inside(a[0] + tx * u + nx * d, a[1] + tz * u + nz * d)) return true;
              }
              return false;
            };
            const half = THIN_HALVES.find((h) => !pokes(h)) ?? THIN_HALVES[THIN_HALVES.length - 1];
            const shift = (ahead - back) / 2;
            boxes.push({
              center: { x: mx + tx * shift + nx * half, y: WALL_HEIGHT / 2, z: mz + tz * shift + nz * half },
              halfExtents: { x: len / 2 + (ahead + back) / 2, y: WALL_HEIGHT / 2, z: half },
              rotationY: Math.atan2(-tz, tx),
            });
          }
        }
      }
      world.addStaticBoxes(boxes, { friction: 0 });
    },
  };
}
