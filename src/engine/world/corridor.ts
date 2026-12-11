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
/** A surface piece (strip or node disc) counts at (x, z) when (x, z) is within this of its edge. */
const SURFACE_TOL = 0.5;
/** Surface heights closer than this at one (x, z) of one layer are one level (P2-2 keeps crossings >= 5.5 m apart). */
const LEVEL_GAP = 2;
/** Openings: wall pieces this long are tested one by one; kept only when within 0.2 m of the other level's boundary. */
const OPEN_PIECE = 0.5;
const OPEN_EDGE = 0.2;
const OPEN_REACH = 1;
/** Surface mesh: strips and discs reach this far past the road edge. */
const SURFACE_PAD = 0.3;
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

  // Surface pieces for heights: one per edge segment (half width) and one per node disc, in a 20 m grid.
  const itemA: Vec3[] = [];
  const itemB: (Vec3 | null)[] = [];
  const itemHalf: number[] = [];
  const itemLayers: number[][] = [];
  const grid = new Map<number, number[]>();
  const addItem = (a: Vec3, b: Vec3 | null, half: number, ls: number[]): void => {
    const id = itemA.length;
    itemA.push(a); itemB.push(b); itemHalf.push(half); itemLayers.push(ls);
    // ring vertices at mitred bends lie up to 2 half widths from the centre line
    const reach = 2 * half + SURFACE_TOL;
    const bb = b ?? a;
    for (let i = Math.floor((Math.min(a.x, bb.x) - reach) / CELL); i <= Math.floor((Math.max(a.x, bb.x) + reach) / CELL); i++) {
      for (let j = Math.floor((Math.min(a.z, bb.z) - reach) / CELL); j <= Math.floor((Math.max(a.z, bb.z) + reach) / CELL); j++) {
        const k = cellKey(i, j);
        const c = grid.get(k);
        if (c) c.push(id); else grid.set(k, [id]);
      }
    }
  };
  for (const e of graph.edges) {
    const ls = [layerOf(e.layer)];
    for (let k = 1; k < e.points.length; k++) addItem(e.points[k - 1], e.points[k], e.width / 2, ls);
  }
  for (const [id, r] of nodeHalf) addItem(graph.nodes.get(id)!.pos, null, r, nodeLayers.get(id)!);

  /**
   * Surface heights of layer l at (x, z): every piece within SURFACE_TOL of its edge, else the nearest piece in the
   * cell. `best` = the height of the piece with the smallest overshoot (NaN when the cell has none of layer l).
   */
  function heightsOf(l: number, x: number, z: number): { hs: number[]; ex: number[]; best: number } {
    const hs: number[] = [];
    const exs: number[] = [];
    let bestEx = Infinity;
    let best = NaN;
    for (const i of grid.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      if (!itemLayers[i].includes(l)) continue;
      const a = itemA[i], b = itemB[i];
      let ex: number, h: number;
      if (b) {
        const { s, d } = nearOnSeg(x, z, a, b);
        ex = d - itemHalf[i]; h = a.y + s * (b.y - a.y);
      } else {
        ex = Math.hypot(x - a.x, z - a.z) - itemHalf[i]; h = a.y;
      }
      if (ex <= SURFACE_TOL) { hs.push(h); exs.push(ex); }
      if (ex < bestEx) { bestEx = ex; best = h; }
    }
    if (!hs.length && bestEx < Infinity) { hs.push(best); exs.push(bestEx); }
    return { hs, ex: exs, best };
  }

  /**
   * Distinct levels among heightsOf: pieces taken deepest inside first; one within LEVEL_GAP of a taken height is the
   * same level (a junction disc or a neighbouring strip a little above or below the road the point is on).
   */
  function levelsOf(l: number, x: number, z: number): number[] {
    const { hs, ex } = heightsOf(l, x, z);
    const order = hs.map((_, i) => i).sort((a, b) => ex[a] - ex[b] || a - b);
    const out: number[] = [];
    for (const i of order) if (out.every((h) => Math.abs(h - hs[i]) > LEVEL_GAP)) out.push(hs[i]);
    return out;
  }

  // 5. wall segments = every ring edge. Layered: at a node with edges of several layers, the pieces of one layer's
  // walls within (disc radius + 1 m) of the node that lie inside another of its layers (more than 0.2 m from that
  // layer's boundary) are dropped, so the car can drive from one level to the other.
  const openNodes = new Map<number, number[]>();
  const openCells = new Map<number, number[]>();
  let maxHalf = 0;
  for (const r of nodeHalf.values()) maxHalf = Math.max(maxHalf, r);
  if (layered) {
    for (const [id, ls] of nodeLayers) {
      if (ls.length < 2) continue;
      openNodes.set(id, ls);
      const c = graph.nodes.get(id)!.pos;
      const k = cellKey(Math.floor(c.x / CELL), Math.floor(c.z / CELL));
      const l = openCells.get(k);
      if (l) l.push(id); else openCells.set(k, [id]);
    }
  }
  /** Multi-layer nodes of layer l whose reach (disc radius + 1 m) a segment from (x1, z1) to (x2, z2) comes into. */
  function openersNear(l: number, x1: number, z1: number, x2: number, z2: number): number[] {
    const out: number[] = [];
    const R = maxHalf + OPEN_REACH;
    for (let i = Math.floor((Math.min(x1, x2) - R) / CELL); i <= Math.floor((Math.max(x1, x2) + R) / CELL); i++) {
      for (let j = Math.floor((Math.min(z1, z2) - R) / CELL); j <= Math.floor((Math.max(z1, z2) + R) / CELL); j++) {
        for (const id of openCells.get(cellKey(i, j)) ?? []) {
          if (!openNodes.get(id)!.includes(l)) continue;
          const c = graph.nodes.get(id)!.pos;
          if (nearOnSeg(c.x, c.z, { x: x1, y: 0, z: z1 }, { x: x2, y: 0, z: z2 }).d <= nodeHalf.get(id)! + OPEN_REACH) out.push(id);
        }
      }
    }
    return out;
  }
  const wallSegs: number[] = [];
  const wallLayer: number[] = [];
  for (const l of layered ? layers : []) {
    const rs = ringIndex.get(l)!.segs;
    for (let k = 0; k < rs.length; k += 4) {
      const x1 = rs[k], z1 = rs[k + 1], x2 = rs[k + 2], z2 = rs[k + 3];
      const near = openersNear(l, x1, z1, x2, z2);
      if (!near.length) { wallSegs.push(x1, z1, x2, z2); wallLayer.push(l); continue; }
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
        for (const id of near) {
          const c = graph.nodes.get(id)!.pos;
          if (Math.hypot(mx - c.x, mz - c.z) > nodeHalf.get(id)! + OPEN_REACH) continue;
          for (const m of openNodes.get(id)!) {
            if (m === l) continue;
            const other = ringIndex.get(m)!;
            if (other.inside(mx, mz) && !other.near(mx, mz, OPEN_EDGE)) { drop = true; break; }
          }
          if (drop) break;
        }
        if (drop) flush(i); else if (runStart < 0) runStart = i;
      }
      flush(n);
    }
  }
  const wallIndex = layered ? new SegIndex(new Float32Array(wallSegs)) : ringIndex.get(0) ?? new SegIndex(new Float32Array(0));
  const walls = wallIndex.segs;
  const wallY = new Float32Array(walls.length / 2);
  for (let k = 0; k < walls.length / 4; k++) {
    const l = layered ? wallLayer[k] : 0;
    wallY[k * 2] = heightsOf(l, walls[k * 4], walls[k * 4 + 1]).best;
    wallY[k * 2 + 1] = heightsOf(l, walls[k * 4 + 2], walls[k * 4 + 3]).best;
  }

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
      const h = wallY[k * 2] + s * (wallY[k * 2 + 1] - wallY[k * 2]);
      if (p.y >= h - BELOW && p.y <= h + ABOVE) return false;
    }
    return true;
  }

  function surfaceHeight(p: Vec3): number | null {
    let best: number | null = null;
    for (const l of layers) {
      if (!ringIndex.get(l)!.inside(p.x, p.z)) continue;
      for (const h of levelsOf(l, p.x, p.z)) if (best === null || Math.abs(p.y - h) < Math.abs(p.y - best)) best = h;
    }
    return best;
  }

  let mesh: { positions: Float32Array; indices: Uint32Array } | null = null;
  /** A strip per edge (both sides at the point's height, width + 2 * 0.3 m), a 12-gon fan per node; triangles face +y. */
  function surface(): { positions: Float32Array; indices: Uint32Array } {
    if (mesh) return mesh;
    const pos: number[] = [];
    const idx: number[] = [];
    const tri = (a: number, b: number, c: number): void => {
      const ax = pos[a * 3], az = pos[a * 3 + 2];
      // y of (b - a) x (c - a)
      const ny = (pos[b * 3 + 2] - az) * (pos[c * 3] - ax) - (pos[b * 3] - ax) * (pos[c * 3 + 2] - az);
      if (Math.abs(ny) < 1e-6) return;
      if (ny > 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    for (const e of graph.edges) {
      const pts: Vec3[] = [];
      for (const p of e.points) {
        const q = pts[pts.length - 1];
        if (!q || Math.hypot(p.x - q.x, p.z - q.z) >= 0.05) pts.push(p);
      }
      if (pts.length < 2) continue;
      const half = e.width / 2 + SURFACE_PAD;
      const base = pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
        // left normal of each neighbouring segment (x east, z south), averaged; the miter is capped at 2x
        const n1 = i > 0 ? leftOf(a, b) : leftOf(b, c);
        const n2 = i < pts.length - 1 ? leftOf(b, c) : n1;
        let nx = n1.x + n2.x, nz = n1.z + n2.z;
        const len = Math.hypot(nx, nz);
        if (len < 1e-9) { nx = n1.x; nz = n1.z; } else { nx /= len; nz /= len; }
        const scale = Math.min(2, 1 / Math.max(0.5, nx * n1.x + nz * n1.z));
        pos.push(b.x + nx * half * scale, b.y, b.z + nz * half * scale, b.x - nx * half * scale, b.y, b.z - nz * half * scale);
      }
      for (let i = 0; i + 1 < pts.length; i++) {
        const l0 = base + i * 2, r0 = l0 + 1, l1 = l0 + 2, r1 = l0 + 3;
        tri(l0, r0, l1);
        tri(r0, r1, l1);
      }
    }
    for (const [id, r] of nodeHalf) {
      const c = graph.nodes.get(id)!.pos;
      const centre = pos.length / 3;
      pos.push(c.x, c.y, c.z);
      for (let i = 0; i < JUNCTION_SIDES; i++) {
        const a = (i / JUNCTION_SIDES) * 2 * Math.PI + JUNCTION_TURN;
        pos.push(c.x + (r + SURFACE_PAD) * Math.cos(a), c.y, c.z + (r + SURFACE_PAD) * Math.sin(a));
      }
      for (let i = 0; i < JUNCTION_SIDES; i++) tri(centre, centre + 1 + i, centre + 1 + ((i + 1) % JUNCTION_SIDES));
    }
    mesh = { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
    return mesh;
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
    wallY,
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
