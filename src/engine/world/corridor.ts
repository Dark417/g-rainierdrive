// Tasks P1-6. Road corridor: one union of edge ribbons and junction 12-gons, its rings as wall segments,
// and the query half of WorldConstraint. Tasks P1-7: colliders (ground slab + one box per wall segment).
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
  /** Wall segments `x1, z1, x2, z2`, one per edge of every ring (outer and holes). */
  readonly walls: Float32Array;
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

/** `spawnY`: height of the returned pose's position (the vehicle's spawn height; world does not know the car). */
export function buildCorridor(graph: RoadGraph, opts: { spawnY?: number } = {}): Corridor {
  const spawnY = opts.spawnY ?? 1;

  // 1. a ribbon per edge; 2. a 12-gon at every node, radius = half the widest incident edge.
  // Where edges meet, each ribbon runs 0.5 m past the node: end caps that lie exactly on top of each other
  // (a straight way split at a node) make polygon-clipping throw. The 12-gon is turned a little so its vertices
  // do not sit on the sides of axis-aligned ribbons.
  const degree = new Map<number, number>();
  const nodeHalf = new Map<number, number>();
  for (const e of graph.edges) {
    for (const n of [e.from, e.to]) {
      degree.set(n, (degree.get(n) ?? 0) + 1);
      nodeHalf.set(n, Math.max(nodeHalf.get(n) ?? 0, e.width / 2));
    }
  }
  const pieces: Polygon[] = [];
  for (const e of graph.edges) {
    const pts = e.points.slice();
    if ((degree.get(e.from) ?? 0) > 1) pts.unshift(beyond(pts[1], pts[0]));
    if ((degree.get(e.to) ?? 0) > 1) pts.push(beyond(pts[pts.length - 2], pts[pts.length - 1]));
    const ring = ribbon(pts, e.width / 2).map((p): Pair => [round(p.x), round(p.z)]);
    if (ring.length >= 3) pieces.push([ring]);
  }
  for (const [id, r] of nodeHalf) {
    const c = graph.nodes.get(id)!.pos;
    const ring: Pair[] = [];
    for (let i = 0; i < JUNCTION_SIDES; i++) {
      const a = (i / JUNCTION_SIDES) * 2 * Math.PI + JUNCTION_TURN;
      ring.push([round(c.x + r * Math.cos(a)), round(c.z + r * Math.sin(a))]);
    }
    pieces.push([ring]);
  }

  // 3. union: first per 100 m tile (by a piece's first vertex, no clipping), then the tile results in one go.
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

  // 4. simplify rings, drop holes under 20 m^2 (R5).
  const rings2d: Pair[][][] = [];
  for (const poly of merged) {
    const outer = simplify(poly[0]);
    if (outer.length < 3) continue;
    const holes = poly.slice(1).map(simplify).filter((h) => h.length >= 3 && Math.abs(signedArea(h)) >= MIN_HOLE_AREA);
    rings2d.push([outer, ...holes]);
  }
  const polygons = rings2d.map((poly) => poly.map((r) => r.map(([x, z]): Vec3 => ({ x, y: 0, z }))));

  // 5. wall segments = every ring edge, indexed by band floor(z / 20).
  const segs: number[] = [];
  for (const poly of rings2d) {
    for (const r of poly) {
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        segs.push(a[0], a[1], b[0], b[1]);
      }
    }
  }
  const walls = new Float32Array(segs);
  const bands = new Map<number, number[]>();
  for (let k = 0; k < walls.length / 4; k++) {
    const z1 = walls[k * 4 + 1], z2 = walls[k * 4 + 3];
    for (let b = Math.floor(Math.min(z1, z2) / BAND); b <= Math.floor(Math.max(z1, z2) / BAND); b++) {
      const l = bands.get(b);
      if (l) l.push(k); else bands.set(b, [k]);
    }
  }

  /** Even-odd ray cast towards +x over the segments of p's band. */
  function inside(px: number, pz: number): boolean {
    let odd = false;
    for (const k of bands.get(Math.floor(pz / BAND)) ?? []) {
      const x1 = walls[k * 4], z1 = walls[k * 4 + 1], x2 = walls[k * 4 + 2], z2 = walls[k * 4 + 3];
      if ((z1 > pz) !== (z2 > pz) && px < x1 + ((pz - z1) / (z2 - z1)) * (x2 - x1)) odd = !odd;
    }
    return odd;
  }

  function contains(p: Vec3, margin = 0): boolean {
    if (!inside(p.x, p.z)) return false;
    if (margin <= 0) return true;
    const m2 = margin * margin;
    for (let b = Math.floor((p.z - margin) / BAND); b <= Math.floor((p.z + margin) / BAND); b++) {
      for (const k of bands.get(b) ?? []) if (segDist2(walls, k, p.x, p.z) < m2) return false;
    }
    return true;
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
      position: { x: a.x + s * (b.x - a.x), y: spawnY, z: a.z + s * (b.z - a.z) },
      rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) },
    };
  }

  return {
    polygons,
    walls,
    contains,
    nearestValidPose,
    addColliders(world) {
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
