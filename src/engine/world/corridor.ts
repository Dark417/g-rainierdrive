// Tasks P1-6. Road corridor: one union of edge ribbons and junction 12-gons, its rings as wall segments,
// and the query half of WorldConstraint. Tasks P1-7: colliders (ground slab + one box per wall segment).
// Tasks P2-3: `layered` = one union per OSM layer, openings where layers meet at a node, surface mesh, contains by height.
// Tasks P2-4: layered colliders (surface trimesh, wall boxes at height).
import polygonClipping from 'polygon-clipping';
import type { MultiPolygon, Pair, Polygon, Ring } from 'polygon-clipping';
import type { PhysicsWorld, Pose, StaticBox, Vec3 } from '../sim';
import { isSharp, ribbon } from './offset';
import type { RoadGraph } from './roadgraph';
import { createOnRoad, createSoftEdges, isHardEdge, type SoftStrip } from './soft-edges';

/** Design Doc 4.5. What the world allows a vehicle; the car uses the corridor. */
export interface WorldConstraint {
  contains(p: Vec3, margin?: number): boolean;
  /** `planar`: p.y is unknown (p came from a lat/lon): the road nearest in plan wins and the pose takes its height. */
  nearestValidPose(p: Vec3, opts?: { planar?: boolean }): Pose;
  addColliders(world: PhysicsWorld): void;
}

export interface Corridor extends WorldConstraint {
  /** Each polygon = [outer ring, ...holes]; rings are closed without repeating the first point; y = 0. */
  readonly polygons: Vec3[][][];
  /** Layer of each polygon (all 0 when not layered); polygons are ordered by layer. */
  readonly polygonLayer: number[];
  /**
   * Flat corridor only: the area of `polygons` cut for drawing, as polygons of at most about 2 km that overlap where they
   * meet. One polygon over a whole city has more than a thousand holes, and triangulating it walks its outline per hole.
   */
  drawPolygons?(): Vec3[][][];
  /** Wall segments `x1, z1, x2, z2`, one per edge of every ring (outer and holes); layered: minus the layer-change openings. */
  readonly walls: Float32Array;
  /** Road surface height at both ends of each wall segment: `y1, y2`. */
  readonly wallY: Float32Array;
  /** Surface group of each polygon (layer * 100 + sub-layer; all 0 when not layered). */
  readonly polygonGroup: number[];
  /** Surface group of each graph edge (same order as `graph.edges`). */
  readonly edgeGroup: number[];
  /** Road surface triangles (a strip per edge, a fan per node and group), facing +y; `groups` = group of each triangle. */
  surface(): { positions: Float32Array; indices: Uint32Array; groups: Int32Array };
  /** Layered wall collider boxes in world coordinates (cached); used by chunked road loading (P6-2). */
  wallBoxes?(): StaticBox[];
  /**
   * Surface height at (p.x, p.z) of the group nearest p.y among those whose polygon holds it (one height per group);
   * null outside the corridor. With `group`: that group's height there (null where none of its surface reaches).
   */
  surfaceHeight(p: Vec3, group?: number): number | null;
  /** With a curb (P10-F6-T5): how far (m) the strip under p lies above the road beside it; 0 on a road. In `surfaceHeight(p)`, not in its `group` form. */
  curbRise?(p: Vec3): number;
  /** With soft edges (P10-F6): whether p is on a road proper, not on the strip beside it. Absent when there is no strip. */
  onRoad?(p: Vec3): boolean;
  /**
   * Layered only (City start time, card A): the corridor is built in squares of `regionSize` m, each on first use.
   * `polygons`, `walls`, `wallY`, `surface()` and `wallBoxes()` still describe everything, but building them builds
   * every square; per-square consumers (road chunks) use `region`. Polygons and walls are cut where squares meet
   * (no wall on that line).
   */
  readonly regionSize?: number;
  /** Surface triangles (centroid in the square), wall boxes and wall segments of square (ci, cj); null if no road. */
  region?(ci: number, cj: number): {
    positions: Float32Array; indices: Uint32Array; groups: Int32Array; boxes: StaticBox[]; walls: Float32Array; wallY: Float32Array;
    /** Surface triangles filed in another square (centroid outside) whose box overlaps this one; no other square is built. */
    overlap?: { positions: Float32Array; indices: Uint32Array };
    /** With soft edges: the first `roadIndices` of `indices` are road, the rest is the strip. */
    roadIndices?: number;
    /** With soft edges: lines to draw at the road edges (walls of hard edges, curbs of soft ones), `x1, y1, z1, x2, y2, z2`. */
    edgeLines?: Float32Array;
    /** With medians (P10-F6-T3): what is drawn on them, at the surface's height; the first `grassIndices` are grass, the rest brick. */
    median?: { positions: Float32Array; indices: Uint32Array; grassIndices: number };
  } | null;
  /** The squares (ci, cj) that have road. */
  regionKeys?(): [number, number][];
  /**
   * P15-F1-T1: `region` cut into steps, for callers that spread the build over ticks. Each `next()` does a piece of
   * the work and yields what it cost (counted work, not time); the return value is what `region` returns, bit for bit.
   * Anything else asked of the corridor meanwhile still answers (it finishes what it needs at once).
   */
  regionSteps?(ci: number, cj: number): Generator<number, ReturnType<NonNullable<Corridor['region']>>>;
  /** With `areas` (P10-F1-T2): the surface group each area joined, in input order; null = left out (see `buildCorridor`). */
  readonly areaGroups?: (number | null)[];
}

/** A pose this close (m) to a dead-end tip faces away from it. */
const DEAD_END_TIP_M = 8;
/** Where a one-way road ends a pose stands this far before its end: room to drive on, or to turn round. */
const ONEWAY_END_M = 30;
/** A pose asked for at a dead-end tip is placed this far inside the edge. */
const DEAD_END_INSET_M = 6;
const BAND = 5;
const MIN_HOLE_AREA = 20;
const JUNCTION_SIDES = 12;
const JUNCTION_TURN = 0.1;
const OVERRUN = 0.5;
const TILE = 100;
/** Layered: the corridor is built in squares this size (m), each on first use; equals the road chunk size (P6-2). */
export const REGION_M = 1_000;
// P15-F1-T1: what the steps of a region build cost, in one unit for all (about a microsecond on a desktop CPU of 2026;
// only their ratios matter). Counted work, so a build cut by a budget of these is cut at the same places on every machine.
const UNION_COST = 12; // per ring vertex going into one union
const STRIP_COST = 60; // per point of an edge whose soft strip is cut, and per node
const RING_COST = 1; // per ring segment coordinate indexed
const EDGE_MESH_COST = 150; // per point of an edge meshed
const NODE_MESH_COST = 500; // per node fan meshed
const WALL_COST = 4; // per wall coordinate (`buildWalls`)
const BOX_COST = 40; // per wall box
const BOX_BATCH = 32;
const LINE_COST = 2; // per wall coordinate (`regionLines`)
const WALL_HEIGHT = 2;
/** Half thickness of a wall box (R10). Each box is shifted outward by this, so its inner face lies on the ring edge. */
const WALL_HALF = 0.5;
const GROUND_MARGIN = 50;
/** Layered wall boxes (Tasks P2-4): 3 m tall, bottom 1 m under the road surface. */
const LAYERED_WALL_HEIGHT = 3;
const LAYERED_WALL_BELOW = 1;
/** Thin places: the wall is sampled every THIN_STEP metres and gets the largest of these half thicknesses that stays out of the road. */
const THIN_STEP = 2;
const THIN_HALVES = [WALL_HALF, 0.25, 0.12, 0.05, 0.02];
/**
 * Off-road areas (P10-F1-T2). An area is left out when a hard road, or a road of another surface group, comes within
 * AREA_CLEAR m of the reach of its road and strip (its mesh reaches up to AREA_MESH_M past its outline, its walls stand
 * on it); points up to AREA_HOLD m outside its outline still take its height (walls stand on the outline).
 */
const AREA_CLEAR = 2;
const AREA_MESH_M = 2;
const AREA_HOLD = 0.5;
const AREA_CELL = 50;
/** Inverse-distance weights count distances from a road's edge, never less than this (m). */
const AREA_IDW_MIN = 0.5;
/** Road segments farther than this (m) from an area's box do not count for its height. */
const AREA_ROAD_REACH = 50;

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

/** The parts of segments (x1, z1, x2, z2, ...) inside the box [x0, x1] x [z0, z1]; ends on the box are set exactly. */
function clipSegs(segs: ArrayLike<number>, [bx0, bz0, bx1, bz1]: [number, number, number, number]): number[] {
  const out: number[] = [];
  for (let k = 0; k < segs.length; k += 4) {
    const ax = segs[k], az = segs[k + 1], dx = segs[k + 2] - ax, dz = segs[k + 3] - az;
    let t0 = 0, t1 = 1;
    let s0x: number | null = null, s0z: number | null = null, s1x: number | null = null, s1z: number | null = null;
    let ok = true;
    // Liang-Barsky, remembering which side cut each end
    for (const [p, q, side, isX] of [[-dx, ax - bx0, bx0, true], [dx, bx1 - ax, bx1, true], [-dz, az - bz0, bz0, false], [dz, bz1 - az, bz1, false]] as [number, number, number, boolean][]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) { ok = false; break; } if (r > t0) { t0 = r; s0x = isX ? side : null; s0z = isX ? null : side; } }
      else { if (r < t0) { ok = false; break; } if (r < t1) { t1 = r; s1x = isX ? side : null; s1z = isX ? null : side; } }
    }
    if (!ok || t1 - t0 <= 0) continue;
    const px = s0x ?? ax + t0 * dx, pz = s0z ?? az + t0 * dz, qx = s1x ?? ax + t1 * dx, qz = s1z ?? az + t1 * dz;
    if (Math.hypot(qx - px, qz - pz) < 1e-3) continue;
    out.push(t0 === 0 ? ax : px, t0 === 0 ? az : pz, t1 === 1 ? segs[k + 2] : qx, t1 === 1 ? segs[k + 3] : qz);
  }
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
  // flat arrays, not a Map of lists: many regions stay loaded, and their lists filled the heap. `list` holds the
  // segments of band `low + i` from start[i] to start[i + 1].
  private low = 0;
  private start = new Int32Array(1);
  private list = new Int32Array(0);
  /** The same bands, each from its easternmost segment to the west: `inside` stops at the first one west of its point. Made on first use. */
  private eastFirst: Int32Array | null = null;
  constructor(readonly segs: Float32Array) {
    const n = segs.length / 4;
    if (n === 0) return;
    const from = (k: number): number => Math.floor(Math.min(segs[k * 4 + 1], segs[k * 4 + 3]) / BAND);
    const to = (k: number): number => Math.floor(Math.max(segs[k * 4 + 1], segs[k * 4 + 3]) / BAND);
    let low = Infinity, high = -Infinity;
    for (let k = 0; k < n; k++) { low = Math.min(low, from(k)); high = Math.max(high, to(k)); }
    const start = new Int32Array(high - low + 2);
    for (let k = 0; k < n; k++) for (let b = from(k); b <= to(k); b++) start[b - low + 1]++;
    for (let i = 1; i < start.length; i++) start[i] += start[i - 1];
    const list = new Int32Array(start[start.length - 1]), fill = start.slice();
    for (let k = 0; k < n; k++) for (let b = from(k); b <= to(k); b++) list[fill[b - low]++] = k;
    this.low = low;
    this.start = start;
    this.list = list;
  }

  /** Where the segments of the bands b0 to b1 stand in `list`: [first, end). */
  private span(b0: number, b1: number): [number, number] {
    const last = this.start.length - 1, at = (b: number): number => this.start[Math.max(0, Math.min(last, b - this.low))];
    return [at(b0), at(b1 + 1)];
  }

  private sortEastFirst(): Int32Array {
    const w = this.segs, out = this.list.slice();
    const maxX = (k: number): number => Math.max(w[k * 4], w[k * 4 + 2]);
    for (let i = 0; i < this.start.length - 1; i++) out.subarray(this.start[i], this.start[i + 1]).sort((a, b) => maxX(b) - maxX(a));
    return out;
  }

  /** Even-odd ray cast towards +x over the segments of p's band. */
  inside(px: number, pz: number): boolean {
    const w = this.segs;
    let odd = false;
    const i = Math.floor(pz / BAND) - this.low;
    if (!(i >= 0 && i < this.start.length - 1)) return false;
    const list = (this.eastFirst ??= this.sortEastFirst());
    for (let j = this.start[i]; j < this.start[i + 1]; j++) {
      const k = list[j];
      const x1 = w[k * 4], z1 = w[k * 4 + 1], x2 = w[k * 4 + 2], z2 = w[k * 4 + 3];
      if (x1 < px - 1 && x2 < px - 1) break; // 1 m: more than the rounding of the crossing below
      if ((z1 > pz) !== (z2 > pz) && px < x1 + ((pz - z1) / (z2 - z1)) * (x2 - x1)) odd = !odd;
    }
    return odd;
  }

  /** Indices of the segments whose band is within r of pz (may repeat). */
  *around(pz: number, r: number): Generator<number> {
    const [a, b] = this.span(Math.floor((pz - r) / BAND), Math.floor((pz + r) / BAND));
    for (let j = a; j < b; j++) yield this.list[j];
  }

  /** True if a segment's box overlaps the box of (x1, z1)-(x2, z2) grown by 0.2 m. */
  touches(x1: number, z1: number, x2: number, z2: number): boolean {
    const w = this.segs;
    const x0 = Math.min(x1, x2) - 0.2, xm = Math.max(x1, x2) + 0.2, z0 = Math.min(z1, z2) - 0.2, zm = Math.max(z1, z2) + 0.2;
    const [a, b] = this.span(Math.floor(z0 / BAND), Math.floor(zm / BAND));
    for (let j = a; j < b; j++) {
      const k = this.list[j];
      if (Math.max(w[k * 4], w[k * 4 + 2]) < x0 || Math.min(w[k * 4], w[k * 4 + 2]) > xm) continue;
      if (Math.max(w[k * 4 + 1], w[k * 4 + 3]) < z0 || Math.min(w[k * 4 + 1], w[k * 4 + 3]) > zm) continue;
      return true;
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
/**
 * Openings: wall pieces this long are tested one by one. A piece of layer A goes where it lies inside layer B's polygon
 * (more than 0.2 m from its boundary) and the two surfaces there are less than 1 m apart: the levels are one road.
 */
const OPEN_PIECE = 0.5;
const OPEN_EDGE = 0.2;
const OPEN_DY = 0.1;
/** Surface mesh: strips and junction fans reach this far past the road edge. */
const SURFACE_PAD = 0.3;
/**
 * Height of a layer at (x, z) (planner, 2026-12-10: one surface per layer): a weighted mean of the profile heights of
 * that layer's centre-line segments, each taken at its closest point; a segment weighs 1 out to the mesh half width
 * and falls smoothly to 0 over BLEND_MARGIN m more.
 */
const BLEND_MARGIN = 5;
const JOINT_M = 3; // m before and after an inner joint of an edge over which one segment hands over to the next
const SEG_FIELDS = 10;
/** Another group's blend counts fully where it is within CROSS_DY0 of the group's own blend, not past CROSS_DY1. */
const CROSS_DY0 = 0.9;
const CROSS_DY1 = 1.1;
/** Off its own ribbons, a group's segments count fully up to STRAY_DY0 m from the height of its nearest one, less to STRAY_DY1. */
const STRAY_DY0 = 5;
const STRAY_DY1 = 6.5;
/** Mesh: sections, columns and fan rings are added until straight lines between vertices stay within MESH_TOL of it. */
const MESH_TOL = 0.05;
const MIN_SECTION = 0.25;
const PROBE_STEP = 2;
const MAX_COLUMNS = 16;
const FAN_RINGS = [1, 2, 3, 4, 6, 8];
const CELL = 10;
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

/** Runs a build that is cut into steps (P15-F1-T1) to its end; each step yields its cost, in work counted, never in time. */
function drain<T>(steps: Generator<number, T>): T {
  let r = steps.next();
  while (!r.done) r = steps.next();
  return r.value;
}

/** Ring vertices of a batch: what one union of it costs. */
function vertexCount(batch: MultiPolygon[]): number {
  let n = 0;
  for (const m of batch) for (const poly of m) for (const ring of poly) n += ring.length;
  return n;
}

function safeUnion(list: (Polygon | MultiPolygon)[]): MultiPolygon {
  return drain(safeUnionSteps(list));
}

/** `safeUnion`, yielding after every union of a batch. */
function* safeUnionSteps(list: (Polygon | MultiPolygon)[]): Generator<number, MultiPolygon> {
  if (list.length === 0) return [];
  if (list.length === 1) {
    const first = list[0];
    return typeof first[0][0][0] === 'number' ? [first as Polygon] : (first as MultiPolygon);
  }
  // Hierarchical batch merge (max 16 per call) avoids polygon-clipping's sweep-line queue overflow on 2-state networks.
  let cur: MultiPolygon[] = list.map((item) => (typeof item[0][0][0] === 'number' ? [item as Polygon] : (item as MultiPolygon)));
  while (cur.length > 1) {
    const next: MultiPolygon[] = [];
    for (let i = 0; i < cur.length; i += 16) {
      const batch = cur.slice(i, i + 16);
      if (batch.length === 1) {
        next.push(batch[0]);
        continue;
      }
      try {
        next.push(polygonClipping.union(batch[0], ...batch.slice(1)));
        yield vertexCount(batch) * UNION_COST;
      } catch {
        // Fallback: split the batch in half; two parts that still fail are joined as they are only when their boxes do
        // not overlap (then they are disjoint), otherwise the build fails: overlapping rings would leave walls inside
        // the road (review P2). No region of the current data takes this path.
        if (batch.length <= 2) {
          const box = (m: MultiPolygon): number[] => {
            let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
            for (const poly of m) for (const [x, z] of poly[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
            return [x0, x1, z0, z1];
          };
          const [a, b] = [box(batch[0]), box(batch[1])];
          if (a[0] <= b[1] && b[0] <= a[1] && a[2] <= b[3] && b[2] <= a[3]) {
            throw new Error(`buildCorridor: polygon union failed for overlapping parts near (${a[0].toFixed(0)}, ${a[2].toFixed(0)})`);
          }
          next.push([...batch[0], ...batch[1]]);
        } else {
          const mid = Math.floor(batch.length / 2);
          next.push(yield* safeUnionSteps(batch.slice(0, mid)), yield* safeUnionSteps(batch.slice(mid)));
        }
      }
    }
    cur = next;
  }
  return cur[0] ?? [];
}

/**
 * Union of pieces: quantized to 1 mm, merged spatially (100 m -> 2 km -> global), simplified rings, small holes dropped.
 * `parts` receives the same area as overlapping polygons of at most about 2 km each (see `Corridor.drawPolygons`).
 */
function unionRings(pieces: Polygon[], parts?: Pair[][][]): Pair[][][] {
  return drain(unionRingsSteps(pieces, parts));
}

/** `unionRings`, yielding inside its unions. */
function* unionRingsSteps(pieces: Polygon[], parts?: Pair[][][]): Generator<number, Pair[][][]> {
  // Quantize to 1 mm so nearly-coincident vertices never trigger polygon-clipping sweep-line loops.
  const q = (v: number): number => Math.round(v * 1000) / 1000;
  const tiles = new Map<string, Polygon[]>();
  for (const piece of pieces) {
    const qp: Polygon = piece.map((ring) => ring.map(([x, z]) => [q(x), q(z)] as Pair));
    const [x, z] = qp[0][0];
    const k = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    const l = tiles.get(k);
    if (l) l.push(qp); else tiles.set(k, [qp]);
  }
  // Group 100 m tiles into 2 km macro-tiles first so spatially adjacent pieces merge together
  const macro = new Map<string, MultiPolygon[]>();
  for (const [k, l] of tiles) {
    const [tx, tz] = k.split(',').map(Number);
    const mk = `${Math.floor(tx / 20)},${Math.floor(tz / 20)}`;
    const part = yield* safeUnionSteps(l);
    const arr = macro.get(mk);
    if (arr) arr.push(part); else macro.set(mk, [part]);
  }
  const macroParts: MultiPolygon[] = [];
  for (const arr of macro.values()) macroParts.push(yield* safeUnionSteps(arr));
  const bigHole = (h: Pair[]): boolean => h.length >= 3 && Math.abs(signedArea(h)) >= MIN_HOLE_AREA;
  for (const part of parts ? macroParts : []) {
    for (const poly of part) {
      const outer = simplify(poly[0]);
      if (outer.length >= 3) parts!.push([outer, ...poly.slice(1).map(simplify).filter(bigHole)]);
    }
  }
  const merged: MultiPolygon = yield* safeUnionSteps(macroParts);
  // simplify rings, drop holes under 20 m^2 (R5).
  const rings2d: Pair[][][] = [];
  for (const poly of merged) {
    const outer = simplify(poly[0]);
    if (outer.length < 3) continue;
    const holes = poly.slice(1).map(simplify);
    rings2d.push([outer, ...holes.filter(bigHole)]);
    // a small hole between two parts is in neither of them: it is filled on its own
    for (const h of parts ? holes : []) if (h.length >= 3 && !bigHole(h)) parts!.push([h]);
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
 * Surface groups (planner, 2026-12-10): two edges of one OSM layer that share no node, whose ribbons (plus pad) come
 * closer than SPLIT_GAP m in plan and whose heights differ by more than SPLIT_DY m at the closest spot may not share a
 * surface. The higher edge of such a pair moves up one sub-layer until no pair shares one. Group = layer * 100 + sub.
 * SPLIT_GAP is the blend margin of the surface heights: ribbons nearer than that would blend into a bank.
 */
const SPLIT_GAP = BLEND_MARGIN;
const SPLIT_DY = 1;
/** A pair that is level at its closest spot still splits when another spot within the gap is this far apart in height (m). */
const FAR_DY = 2;
const GROUP_STRIDE = 100;

/** Closest points of segments a-b and c-d in plan: distance and the heights there. */
function segSeg(a: Vec3, b: Vec3, c: Vec3, d: Vec3): { d: number; y1: number; y2: number } {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z;
  const den = rx * sz - rz * sx;
  if (den !== 0) {
    const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { d: 0, y1: a.y + t * (b.y - a.y), y2: c.y + u * (d.y - c.y) };
  }
  let best = { d: Infinity, y1: 0, y2: 0 };
  const tryPt = (p: Vec3, q0: Vec3, q1: Vec3, pFirst: boolean): void => {
    const { s, d: dist } = nearOnSeg(p.x, p.z, q0, q1);
    if (dist < best.d) {
      const yq = q0.y + s * (q1.y - q0.y);
      best = pFirst ? { d: dist, y1: p.y, y2: yq } : { d: dist, y1: yq, y2: p.y };
    }
  };
  tryPt(a, c, d, true); tryPt(b, c, d, true); tryPt(c, a, b, false); tryPt(d, a, b, false);
  return best;
}

function surfaceGroups(graph: RoadGraph, pad: number): number[] {
  const edges = graph.edges;
  const half = edges.map((e) => e.width / 2 + pad);
  const boxes = edges.map((e, i) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of e.points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const r = half[i] + SPLIT_GAP / 2;
    return [x0 - r, x1 + r, z0 - r, z1 + r];
  });
  const G = 50;
  // Each edge is filed by the boxes of its segments, not by its own box: a 30 km diagonal highway would fill 100,000
  // cells (0.9 s of the city's start). Two edges within the gap have segment boxes that overlap, so they share a cell.
  const grid = new Map<number, number[]>();
  const cellsOf: number[][] = edges.map((e, i) => {
    const r = half[i] + SPLIT_GAP / 2;
    const own: number[] = [];
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1], b = e.points[k];
      for (let ci = Math.floor((Math.min(a.x, b.x) - r) / G); ci <= Math.floor((Math.max(a.x, b.x) + r) / G); ci++) {
        for (let cj = Math.floor((Math.min(a.z, b.z) - r) / G); cj <= Math.floor((Math.max(a.z, b.z) + r) / G); cj++) {
          const key = cellKey(ci, cj);
          const l = grid.get(key);
          if (!l) grid.set(key, [i]);
          else if (l[l.length - 1] !== i) l.push(i);
          else continue;
          own.push(key);
        }
      }
    }
    return own;
  });
  // conflicting pairs: [lower, higher]. Shared-node edges also split when they diverge past SPLIT_DY at a steep
  // cross-slope (> 25%, ruling out normal 12% hills along a road) while still within SPLIT_GAP (loop ramps, split-grade forks).
  const pairs: [number, number][] = [];
  const seen = new Int32Array(edges.length).fill(-1); // seen[j] = i: the pair (i, j) is done
  for (let i = 0; i < edges.length; i++) {
    for (const key of cellsOf[i]) {
      for (const j of grid.get(key)!) {
        if (j <= i || seen[j] === i) continue;
        seen[j] = i;
        const e = edges[i], f = edges[j];
        if (e.layer !== f.layer) continue;
        const bi = boxes[i], bj = boxes[j];
        if (bi[0] > bj[1] || bj[0] > bi[1] || bi[2] > bj[3] || bj[2] > bi[3]) continue;
        const shared = e.from === f.from || e.from === f.to || e.to === f.from || e.to === f.to;
        const gapLim = SPLIT_GAP + half[i] + half[j];
        if (!shared) {
          let best = { d: Infinity, y1: 0, y2: 0 };
          let far = { d: Infinity, y1: 0, y2: 0 }; // the spot with the largest height difference over FAR_DY
          for (let k = 1; k < e.points.length; k++) {
            const a = e.points[k - 1], b = e.points[k];
            const ax0 = Math.min(a.x, b.x) - gapLim, ax1 = Math.max(a.x, b.x) + gapLim;
            const az0 = Math.min(a.z, b.z) - gapLim, az1 = Math.max(a.z, b.z) + gapLim;
            for (let m = 1; m < f.points.length; m++) {
              const p = f.points[m - 1], q = f.points[m];
              if (Math.max(p.x, q.x) < ax0 || Math.min(p.x, q.x) > ax1 || Math.max(p.z, q.z) < az0 || Math.min(p.z, q.z) > az1) continue;
              const c = segSeg(a, b, p, q);
              if (c.d < best.d) best = c;
              if (c.d < gapLim && Math.abs(c.y1 - c.y2) > Math.max(FAR_DY, Math.abs(far.y1 - far.y2))) far = c;
            }
          }
          if (!(best.d < gapLim && Math.abs(best.y1 - best.y2) > SPLIT_DY)) best = far;
          if (best.d < Infinity) pairs.push(best.y1 > best.y2 ? [j, i] : [i, j]);
        } else {
          let maxDy = 2;
          let conflict: [number, number] | null = null;
          for (let k = 1; k < e.points.length; k++) {
            const a = e.points[k - 1], b = e.points[k];
            const ax0 = Math.min(a.x, b.x) - gapLim, ax1 = Math.max(a.x, b.x) + gapLim;
            const az0 = Math.min(a.z, b.z) - gapLim, az1 = Math.max(a.z, b.z) + gapLim;
            for (let m = 1; m < f.points.length; m++) {
              const p = f.points[m - 1], q = f.points[m];
              if (Math.max(p.x, q.x) < ax0 || Math.min(p.x, q.x) > ax1 || Math.max(p.z, q.z) < az0 || Math.min(p.z, q.z) > az1) continue;
              const c = segSeg(a, b, p, q);
              const dy = Math.abs(c.y1 - c.y2);
              if (c.d < gapLim && dy > maxDy && dy > 0.7 * c.d) {
                maxDy = dy;
                conflict = c.y1 > c.y2 ? [j, i] : [i, j];
              }
            }
          }
          if (conflict) pairs.push(conflict);
        }
      }
    }
  }
  pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const sub = new Int32Array(edges.length);
  for (let changed = true, rounds = 0; changed; rounds++) {
    if (rounds > 1000) throw new Error('buildCorridor: surface groups do not settle');
    changed = false;
    for (const [lo, hi] of pairs) if (sub[lo] === sub[hi]) { sub[hi]++; changed = true; }
  }
  return edges.map((e, i) => e.layer * GROUP_STRIDE + sub[i]);
}

/**
 * `spawnY`: height of the returned pose above the road (the vehicle's spawn height; world does not know the car).
 * `layered`: one union per `edge.layer`, contains and surfaceHeight look at p.y (docs/Tasks.md P2-3). Without it the
 * output is the flat P1 corridor.
 * `softStrip` (layered only, P10-F6-T1): the corridor also holds a strip beside every soft edge, at the height the road's
 * surface has there; the walls stand on its outer side. The road surface and its heights are the same with and without it.
 * `areas` (layered only, P10-F1-T2): outlines in plan (parking lots, viewpoints) that join the corridor as drivable
 * ground with walls round them. An area joins the surface group of the soft roads whose road or strip its outline
 * overlaps; it is left out when it overlaps none, or when a hard road or a road of another group comes within
 * AREA_CLEAR m of such a reach (it would open that road's wall, or lie over it). Its surface follows the roads it
 * overlaps: an inverse-distance mean of their centre-line heights, passing into the road's own surface over the road's
 * blend margin, so there is no step at any road edge. The road graph does not change.
 */
export function buildCorridor(
  graph: RoadGraph,
  opts: { spawnY?: number; layered?: boolean; softStrip?: SoftStrip; areas?: { x: number; z: number }[][]; regionSize?: number } = {},
): Corridor {
  const spawnY = opts.spawnY ?? 1;
  const layered = opts.layered ?? false;
  const regionM = opts.regionSize ?? REGION_M; // layered: the size of a square (tests of one 2 km square give 2,000)
  // surface group of each edge (flat: all 0); unions, walls and heights are per group
  const groupOf = layered ? surfaceGroups(graph, SURFACE_PAD) : graph.edges.map(() => 0);
  const layerOfGroup = (g: number): number => Math.floor((g + GROUP_STRIDE / 2) / GROUP_STRIDE);
  const edgeIndex = new Map(graph.edges.map((e, i) => [e, i]));
  const soft = layered && opts.softStrip ? createSoftEdges(graph, groupOf, opts.softStrip, SURFACE_PAD, MESH_TOL, segSeg) : null;
  const curbed = soft !== null && (opts.softStrip!.curb ?? 0) > 0;
  const softGrow = soft ? 2 * soft.width : 0; // a strip reaches this far past the box of its road at most (mitred)

  // 1. a ribbon per edge; 2. a 12-gon at every node, radius = half the widest incident edge.
  // Where edges meet, each ribbon runs 0.5 m past the node: end caps that lie exactly on top of each other
  // (a straight way split at a node) make polygon-clipping throw. The 12-gon is turned a little so its vertices
  // do not sit on the sides of axis-aligned ribbons. Layered: pieces are grouped by layer; a node's 12-gon goes
  // into every layer of its edges.
  const degree = new Map<number, number>();
  /** Each node's edges, as the direction they leave it in (x, z, unit), for `nearestValidPose`. */
  const leaving = new Map<number, number[]>();
  for (const e of graph.edges) {
    const p = e.points, n = p.length;
    for (const [node, a, b] of [[e.from, p[0], p[Math.min(1, n - 1)]], [e.to, p[n - 1], p[Math.max(0, n - 2)]]] as [number, Vec3, Vec3][]) {
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L === 0) continue;
      const l = leaving.get(node);
      if (l) l.push((b.x - a.x) / L, (b.z - a.z) / L); else leaving.set(node, [(b.x - a.x) / L, (b.z - a.z) / L]);
    }
  }
  /** Whether a car at node n heading (fx, fz) has no road ahead: no edge leaves within 90 degrees of its heading. */
  const closedAhead = (n: number, fx: number, fz: number): boolean => {
    const l = leaving.get(n) ?? [];
    for (let k = 0; k < l.length; k += 2) if (l[k] * fx + l[k + 1] * fz > 0) return false;
    return true;
  };
  const nodeHalf = new Map<number, number>();
  const nodeLayers = new Map<number, number[]>();
  graph.edges.forEach((e, i) => {
    for (const n of [e.from, e.to]) {
      degree.set(n, (degree.get(n) ?? 0) + 1);
      nodeHalf.set(n, Math.max(nodeHalf.get(n) ?? 0, e.width / 2));
      const ls = nodeLayers.get(n);
      if (!ls) nodeLayers.set(n, [groupOf[i]]);
      else if (!ls.includes(groupOf[i])) ls.push(groupOf[i]);
    }
  });
  for (const ls of nodeLayers.values()) ls.sort((a, b) => a - b);
  const pieces = new Map<number, Polygon[]>();
  // Layered (City start time, card A): each piece is filed under every regionM square its box touches; a square's
  // rings are the union of its pieces clipped to the square, built on first use (see `regionAt`).
  const regionPieces = new Map<number, Map<number, Polygon[]>>();
  const regionCells = new Map<number, [number, number]>();
  const cellOf = (v: number): number => Math.floor(v / regionM);
  /** Soft edges: which edge or node a road piece belongs to. */
  const pieceOf = new Map<Polygon, { edge?: number; node?: number }>();
  const addPiece = (l: number, p: Polygon, of: { edge?: number; node?: number }): void => {
    if (soft) pieceOf.set(p, of);
    if (!layered) {
      const list = pieces.get(l);
      if (list) list.push(p); else pieces.set(l, [p]);
      return;
    }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of p[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let ci = cellOf(x0 - softGrow); ci <= cellOf(x1 + softGrow); ci++) {
      for (let cj = cellOf(z0 - softGrow); cj <= cellOf(z1 + softGrow); cj++) {
        const key = cellKey(ci, cj);
        let byGroup = regionPieces.get(key);
        if (!byGroup) { regionPieces.set(key, (byGroup = new Map())); regionCells.set(key, [ci, cj]); }
        const list = byGroup.get(l);
        if (list) list.push(p); else byGroup.set(l, [p]);
      }
    }
  };
  graph.edges.forEach((e, i) => {
    const pts = e.points.slice();
    if ((degree.get(e.from) ?? 0) > 1) pts.unshift(beyond(pts[1], pts[0]));
    if ((degree.get(e.to) ?? 0) > 1) pts.push(beyond(pts[pts.length - 2], pts[pts.length - 1]));
    const ring = ribbon(pts, e.width / 2).map((p): Pair => [round(p.x), round(p.z)]);
    if (ring.length >= 3) addPiece(groupOf[i], [ring], { edge: i });
  });
  for (const [id, r] of nodeHalf) {
    const c = graph.nodes.get(id)!.pos;
    const ring: Pair[] = [];
    for (let i = 0; i < JUNCTION_SIDES; i++) {
      const a = (i / JUNCTION_SIDES) * 2 * Math.PI + JUNCTION_TURN;
      ring.push([round(c.x + r * Math.cos(a)), round(c.z + r * Math.sin(a))]);
    }
    for (const l of nodeLayers.get(id)!) addPiece(l, [ring], { node: id });
  }

  // P10-F1-T2: off-road areas, each a piece of its road's group (see `opts.areas`).
  interface Area { g: number; idx: SegIndex; box: [number, number, number, number]; roads: { half: number; segs: number[] }[] }
  const joined: Area[] = [];
  const areaGroups: (number | null)[] = [];
  const hardOf = opts.softStrip?.hard ?? isHardEdge;
  for (const input of layered ? opts.areas ?? [] : []) {
    let ring = input.map((p): Pair => [round(p.x), round(p.z)]);
    const last = ring[ring.length - 1];
    if (ring.length > 3 && last[0] === ring[0][0] && last[1] === ring[0][1]) ring = ring.slice(0, -1);
    if (ring.length < 3) { areaGroups.push(null); continue; }
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const idx = new SegIndex(new Float32Array(ringSegments([[ring]])));
    const ring3 = ring.map(([x, z]): Vec3 => ({ x, y: 0, z }));
    /** Plan distance from a centre line to the area (0 where it enters it), or Infinity beyond `limit`. */
    const distance = (pts: Vec3[], limit: number): number => {
      let best = Infinity;
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k];
        if (Math.max(a.x, b.x) < x0 - limit || Math.min(a.x, b.x) > x1 + limit || Math.max(a.z, b.z) < z0 - limit || Math.min(a.z, b.z) > z1 + limit) continue;
        if (idx.inside(a.x, a.z) || idx.inside(b.x, b.z)) return 0;
        for (let m = 0; m < ring3.length; m++) best = Math.min(best, segSeg(a, b, ring3[m], ring3[(m + 1) % ring3.length]).d);
      }
      return best <= limit ? best : Infinity;
    };
    const roads: number[] = [];
    const groups = new Set<number>();
    let clash = false;
    for (const e of graph.edgesNear(x0 - 30, z0 - 30, x1 + 30, z1 + 30)) {
      const i = edgeIndex.get(e)!, hard = hardOf(e);
      const reach = e.width / 2 + (soft && !hard ? opts.softStrip!.width : 0);
      const d = distance(e.points, reach + AREA_CLEAR);
      if (d === Infinity) continue;
      if (hard) clash = true;
      groups.add(groupOf[i]);
      if (d <= reach) roads.push(i);
    }
    if (clash || groups.size !== 1 || roads.length === 0) { areaGroups.push(null); continue; }
    const g = groupOf[roads[0]];
    const r = AREA_ROAD_REACH;
    joined.push({
      g, idx, box: [x0, z0, x1, z1],
      roads: roads.map((i) => {
        const segs: number[] = [];
        const pts = graph.edges[i].points;
        for (let k = 1; k < pts.length; k++) {
          const a = pts[k - 1], b = pts[k];
          if (Math.max(a.x, b.x) < x0 - r || Math.min(a.x, b.x) > x1 + r || Math.max(a.z, b.z) < z0 - r || Math.min(a.z, b.z) > z1 + r) continue;
          segs.push(a.x, a.z, a.y, b.x, b.z, b.y);
        }
        return { half: graph.edges[i].width / 2, segs };
      }),
    });
    areaGroups.push(g);
    addPiece(g, [ring], {});
  }
  /** Joined areas by AREA_CELL m cell of their box grown by AREA_HOLD; null when none joined. */
  let areaCells: Map<number, number[]> | null = null;
  joined.forEach((a, k) => {
    const [x0, z0, x1, z1] = a.box;
    areaCells ??= new Map();
    for (let ci = Math.floor((x0 - AREA_HOLD) / AREA_CELL); ci <= Math.floor((x1 + AREA_HOLD) / AREA_CELL); ci++) {
      for (let cj = Math.floor((z0 - AREA_HOLD) / AREA_CELL); cj <= Math.floor((z1 + AREA_HOLD) / AREA_CELL); cj++) {
        const key = cellKey(ci, cj), l = areaCells.get(key);
        if (l) l.push(k); else areaCells.set(key, [k]);
      }
    }
  });

  // 3. union per layer, 4. simplify.
  const layers = layered ? [...new Set(groupOf)].sort((a, b) => a - b) : [...pieces.keys()].sort((a, b) => a - b);
  const rings2d: Pair[][][] = [];
  const polygonLayer: number[] = [];
  const polygonGroup: number[] = [];
  const drawParts: Pair[][][] = [];
  const ringIndex = new Map<number, SegIndex>();
  for (const l of layered ? [] : layers) {
    const r = unionRings(pieces.get(l)!, drawParts);
    for (const poly of r) { rings2d.push(poly); polygonLayer.push(layerOfGroup(l)); polygonGroup.push(l); }
    ringIndex.set(l, new SegIndex(new Float32Array(ringSegments(r))));
  }
  const polygons = rings2d.map((poly) => poly.map((r) => r.map(([x, z]): Vec3 => ({ x, y: 0, z }))));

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
  const halfOf = (i: number): number => graph.edges[i].width / 2 + SURFACE_PAD;

  /**
   * The height function of every group: centre-line segments in a 10 m grid. Built on first use. Segments of other
   * groups count too where their own height is close to this group's (openings: both surfaces get the same blend).
   */
  function makeHeights(): (g: number, x: number, z: number) => number {
    // Precomputed per-segment fields: ax, az, ay, dx, dz, dy, invL2, half2, reach, reach2
    const segsArr: number[] = [];
    const segGroupArr: number[] = [];
    const segStart: number[] = [];
    const edgeBox: number[] = [];
    graph.edges.forEach((e, i) => {
      const half = halfOf(i), reach = half + BLEND_MARGIN, pts = dpts[i];
      const half2 = half * half, reach2 = reach * reach;
      segStart.push(segGroupArr.length);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], b = pts[k];
        const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
        segsArr.push(a.x, a.z, a.y, dx, dz, b.y - a.y, l2 === 0 ? 0 : 1 / l2, half2, reach, reach2);
        segGroupArr.push(groupOf[i]);
        x0 = Math.min(x0, a.x, b.x); x1 = Math.max(x1, a.x, b.x); z0 = Math.min(z0, a.z, b.z); z1 = Math.max(z1, a.z, b.z);
      }
      edgeBox.push(x0 - reach, x1 + reach, z0 - reach, z1 + reach);
    });
    segStart.push(segGroupArr.length);
    // 1 where the segment goes on into the next one of the same edge, turning less than 60 degrees
    const nextJoint = new Uint8Array(segGroupArr.length);
    for (let i = 0; i + 1 < segStart.length; i++) for (let k = segStart[i]; k + 1 < segStart[i + 1]; k++) {
      const a = k * SEG_FIELDS, b = a + SEG_FIELDS;
      const dot = (segsArr[a + 3] * segsArr[b + 3] + segsArr[a + 4] * segsArr[b + 4]) * Math.sqrt(segsArr[a + 6] * segsArr[b + 6]);
      if (dot > 0.5) nextJoint[k] = 1;
    }
    const smooth = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
    /** How far (x, z) is past the joint of segment a into the next one b: 0 before it, 1 after it, smooth between. */
    const handOver = (a: number, b: number, x: number, z: number): number => {
      const p = a * SEG_FIELDS, n = b * SEG_FIELDS;
      const jx = x - segs[n], jz = z - segs[n + 1];
      const q = ((jx * segs[p + 3] + jz * segs[p + 4]) * invL[a] + (jx * segs[n + 3] + jz * segs[n + 4]) * invL[b]) / 2;
      return smooth((q + JOINT_M) / (2 * JOINT_M));
    };
    // The same where a road goes on into the next edge: at a node of just two edges (a way cut in two,
    // or a bridge that starts; two groups blend fully on the disc of such a node, so their weights add up). Per segment, the
    // joint at its start and at its end: position, and the mean of the two directions, pointing out of this segment.
    // (made full length: filled here and there from the far end, V8 keeps an array as a slow hash table)
    const hasNodeJoint = new Uint8Array(segGroupArr.length); // P15-F1-T2: most segments have none, and skip the loop
    const nodeJoint: [(number[] | undefined)[], (number[] | undefined)[]] = [new Array(segGroupArr.length).fill(undefined), new Array(segGroupArr.length).fill(undefined)];
    {
      const at = new Map<number, [number, boolean][]>();
      graph.edges.forEach((e, i) => {
        for (const [n, end] of [[e.from, false], [e.to, true]] as [number, boolean][]) {
          const l = at.get(n);
          if (l) l.push([i, end]); else at.set(n, [[i, end]]);
        }
      });
      for (const [n, l] of at) {
        if (l.length !== 2 || l[0][0] === l[1][0]) continue;
        const [i, j] = [l[0][0], l[1][0]];
        if (![i, j].every((q) => /^(motorway|trunk)/.test(graph.edges[q].highway))) continue;
        if (dpts[i].length < 2 || dpts[j].length < 2 || Math.abs(halfOf(i) - halfOf(j)) >= BLEND_MARGIN + 1) continue;
        // each edge's last segment at the node, and its direction toward the node
        const [a, b] = l.map(([q, end]) => {
          const k = end ? segStart[q + 1] - 1 : segStart[q], o = k * SEG_FIELDS, m = Math.sqrt(segsArr[o + 6]) * (end ? 1 : -1);
          return { k, side: end ? 1 : 0, x: segsArr[o + 3] * m, z: segsArr[o + 4] * m };
        });
        if (-(a.x * b.x + a.z * b.z) <= 0.5) continue;
        const c = graph.nodes.get(n)!.pos, mx = (a.x - b.x) / 2, mz = (a.z - b.z) / 2;
        nodeJoint[a.side][a.k] = [c.x, c.z, mx, mz];
        nodeJoint[b.side][b.k] = [c.x, c.z, -mx, -mz];
        hasNodeJoint[a.k] = 1;
        hasNodeJoint[b.k] = 1;
      }
    }
    // the 10 m grid is filled one region at a time, on the first lookup there; edges in ascending order, so every
    // cell lists its segments in the same order as a grid filled all at once
    const RC = regionM / CELL;
    const grid = new Map<number, number[]>();
    let edgesByRegion: Map<number, number[]> | null = null;
    const filled = new Set<number>();
    const fill = (ri: number, rj: number): void => {
      const rk = cellKey(ri, rj);
      filled.add(rk);
      if (!edgesByRegion) {
        edgesByRegion = new Map();
        for (let i = 0; i < graph.edges.length; i++) {
          const b = i * 4;
          for (let a = cellOf(edgeBox[b]); a <= cellOf(edgeBox[b + 1]); a++) {
            for (let c = cellOf(edgeBox[b + 2]); c <= cellOf(edgeBox[b + 3]); c++) {
              const k = cellKey(a, c);
              const l = edgesByRegion.get(k);
              if (l) l.push(i); else edgesByRegion.set(k, [i]);
            }
          }
        }
      }
      const ci0 = ri * RC, ci1 = ci0 + RC - 1, cj0 = rj * RC, cj1 = cj0 + RC - 1;
      for (const i of edgesByRegion.get(rk) ?? []) {
        for (let o = segStart[i]; o < segStart[i + 1]; o++) {
          const f = o * SEG_FIELDS, ax = segsArr[f], az = segsArr[f + 1], bx = ax + segsArr[f + 3], bz = az + segsArr[f + 4];
          const reach = segsArr[f + 8];
          const a0 = Math.max(ci0, Math.floor((Math.min(ax, bx) - reach) / CELL)), a1 = Math.min(ci1, Math.floor((Math.max(ax, bx) + reach) / CELL));
          const c0 = Math.max(cj0, Math.floor((Math.min(az, bz) - reach) / CELL)), c1 = Math.min(cj1, Math.floor((Math.max(az, bz) + reach) / CELL));
          for (let ci = a0; ci <= a1; ci++) {
            for (let cj = c0; cj <= c1; cj++) {
              const key = cellKey(ci, cj);
              const cl = grid.get(key);
              if (cl) cl.push(o); else grid.set(key, [o]);
            }
          }
        }
      }
    };
    const segs = new Float64Array(segsArr);
    // P15-F1-T2: 1 / length per segment, once (`handOver` took two square roots a call); the products keep their order,
    // so the heights keep their bits
    const invL = new Float64Array(segGroupArr.length);
    for (let k = 0; k < invL.length; k++) invL[k] = Math.sqrt(segs[k * SEG_FIELDS + 6]);
    // per group: index, and the weight and weighted height summed at the current point
    const groupIds = [...new Set(groupOf)].sort((p, q) => p - q);
    const slot = new Map(groupIds.map((q, k) => [q, k]));
    const segSlot = new Int32Array(segGroupArr.length);
    for (let k = 0; k < segSlot.length; k++) segSlot[k] = slot.get(segGroupArr[k])!;
    const gw = new Float64Array(groupIds.length), gh = new Float64Array(groupIds.length);
    // per group at the current point: its nearest segment's weight (before `handOver`) and height, and its lowest and highest segment
    const topW = new Float64Array(groupIds.length), topV = new Float64Array(groupIds.length);
    const lowV = new Float64Array(groupIds.length), highV = new Float64Array(groupIds.length);
    const sure = new Float64Array(groupIds.length), here = new Float64Array(groupIds.length);
    const cw: number[] = [], cr: number[] = [], cv: number[] = [], cs: number[] = []; // per segment counted: weight, weight before `handOver`, height, group slot
    // nodes where groups meet: x, z, height, disc radius, then the slots of its groups (in a 10 m grid by reach)
    const joins: number[][] = [];
    const joinGrid = new Map<number, number[]>();
    for (const [n, gs] of nodeLayers) {
      if (gs.length < 2) continue;
      const c = graph.nodes.get(n)!.pos, R = nodeHalf.get(n)! + SURFACE_PAD, r = R + BLEND_MARGIN;
      const k = joins.length;
      joins.push([c.x, c.z, c.y, R, ...gs.map((q) => slot.get(q)!)]);
      for (let ci = Math.floor((c.x - r) / CELL); ci <= Math.floor((c.x + r) / CELL); ci++) {
        for (let cj = Math.floor((c.z - r) / CELL); cj <= Math.floor((c.z + r) / CELL); cj++) {
          const key = cellKey(ci, cj);
          const cl = joinGrid.get(key);
          if (cl) cl.push(k); else joinGrid.set(key, [k]);
        }
      }
    }
    /** 1 on the disc of a node where groups meet, fading out over BLEND_MARGIN. */
    const joinFade = (j: number[], x: number, z: number): number => {
      const t = (j[3] + BLEND_MARGIN - Math.hypot(x - j[0], z - j[1])) / BLEND_MARGIN;
      return smooth(t);
    };
    const present = new Int32Array(groupIds.length);
    const pair = new Float64Array(groupIds.length * groupIds.length);
    let lastKey = NaN, lastCell: number[] | undefined; // the next point mostly lies in the same cell
    /**
     * H_g(x, z): group g's own blend, plus every other group whose own blend there is within CROSS_DY0 (fading out by
     * CROSS_DY1). The test is symmetric, so two groups within CROSS_DY0 get exactly the same height. NaN where no
     * segment of g reaches.
     */
    return (g: number, x: number, z: number): number => {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      const ck = cellKey(cx, cz);
      if (ck !== lastKey) {
        const ri = Math.floor(cx / RC), rj = Math.floor(cz / RC);
        if (!filled.has(cellKey(ri, rj))) fill(ri, rj);
        lastKey = ck;
        lastCell = grid.get(ck);
      }
      const cell = lastCell;
      const me = slot.get(g);
      if (!cell || me === undefined) { heightW = 0; return NaN; }
      let np = 1;
      present[0] = me;
      const clear = (q: number): void => { gw[q] = 0; gh[q] = 0; topW[q] = 0; topV[q] = 0; lowV[q] = Infinity; highV[q] = -Infinity; };
      clear(me);
      let nc = 0;
      for (let ci = 0; ci < cell.length; ci++) {
        const k = cell[ci];
        const o = k * SEG_FIELDS;
        const ax = segs[o], az = segs[o + 1], dx = segs[o + 3], dz = segs[o + 4], invL2 = segs[o + 6];
        const raw = invL2 === 0 ? 0 : ((x - ax) * dx + (z - az) * dz) * invL2;
        const u = raw < 0 ? 0 : raw > 1 ? 1 : raw;
        const ex = x - ax - u * dx, ez = z - az - u * dz;
        const d2 = ex * ex + ez * ez;
        if (d2 >= segs[o + 9]) continue;
        let w = 1;
        if (d2 > segs[o + 7]) { const t = (segs[o + 8] - Math.sqrt(d2)) / BLEND_MARGIN; w = t * t * (3 - 2 * t); }
        // At an inner joint of an edge its two segments share one weight, handed over within JOINT_M of the joint. Both
        // counting in full there ran each on in a straight line past the joint and doubled the edge's say against a
        // parallel road: humps and steps of 0.3 m that threw the car at 22 m/s (SR 518 and 1st Ave S bridges, PR #12).
        const w0 = w;
        if (nextJoint[k] === 1) w *= 1 - handOver(k, k + 1, x, z);
        if (k > 0 && nextJoint[k - 1] === 1) w *= handOver(k - 1, k, x, z);
        if (hasNodeJoint[k] === 1) for (const side of nodeJoint) {
          const j = side[k];
          if (j) w *= 1 - smooth(((x - j[0]) * j[2] + (z - j[1]) * j[3] + JOINT_M) / (2 * JOINT_M));
        }
        if (w <= 0) continue;
        const v = segs[o + 2] + raw * segs[o + 5];
        const sl = segSlot[k];
        if (sl !== me) {
          let found = false;
          for (let q = 1; q < np; q++) if (present[q] === sl) { found = true; break; }
          if (!found) { present[np++] = sl; clear(sl); }
        }
        gw[sl] += w;
        gh[sl] += w * v;
        if (w0 > topW[sl]) { topW[sl] = w0; topV[sl] = v; }
        if (v < lowV[sl]) lowV[sl] = v;
        if (v > highV[sl]) highV[sl] = v;
        cw[nc] = w; cr[nc] = w0; cv[nc] = v; cs[nc++] = sl;
      }
      heightW = gw[me];
      if (np === 1) return gw[me] > 0 ? gh[me] / gw[me] : NaN;
      // Off all its ribbons a group is only the faded margins of roads nearby. Two of them at different heights (I-405
      // and NW Glisan St above it, Portland) have a mean where no road is, and where that mean passed another road's
      // height it lifted that road by up to 1 m. There the nearest road speaks for its group, the others fade out with
      // their height difference to it, and where one of them is about as near, the group blends with no other (`sure`).
      // Not near a node where g and that group meet (there they are one road), and never for g itself: its mesh reaches a little past its ribbons at bends and must not step there.
      sure[me] = 1;
      for (let i = 1; i < np; i++) {
        const q = present[i];
        sure[q] = 1;
        let off = Math.min(1, (1 - topW[q]) * 8);
        if (off <= 0 || topW[q] <= 0 || highV[q] - lowV[q] <= STRAY_DY0) continue;
        for (const ji of joinGrid.get(ck) ?? []) {
          const j = joins[ji];
          if (j.includes(me, 4) && j.includes(q, 4)) off = Math.min(off, 1 - joinFade(j, x, z));
        }
        if (off <= 0) continue;
        gw[q] = 0; gh[q] = 0;
        let stray = 0;
        for (let c = 0; c < nc; c++) {
          if (cs[c] !== q) continue;
          const apart = smooth((Math.abs(cv[c] - topV[q]) - STRAY_DY0) / (STRAY_DY1 - STRAY_DY0)), near = cr[c] / topW[q];
          const w = cw[c] * (1 - off * apart * (1 - near * near));
          gw[q] += w; gh[q] += w * cv[c];
          stray = Math.max(stray, apart * near);
        }
        sure[q] = 1 - off * Math.min(1, 3 * stray);
      }
      // how fully each pair of groups present here blends: 1 within CROSS_DY0 of each other's own blends (fading out
      // by CROSS_DY1), and 1 on the disc of a node where they meet (fading out over BLEND_MARGIN); then closed (a pair
      // blends at least as much as any chain of pairs through a third group), so groups that blend fully get the same
      // height
      for (let i = 0; i < np; i++) for (let j = 0; j < np; j++) {
        const wi = gw[present[i]], wj = gw[present[j]];
        let f = i === j ? 1 : 0;
        if (i !== j && wi > 0 && wj > 0) {
          const dy = Math.abs(gh[present[i]] / wi - gh[present[j]] / wj);
          if (dy <= CROSS_DY0) f = 1;
          else if (dy < CROSS_DY1) { const t = (CROSS_DY1 - dy) / (CROSS_DY1 - CROSS_DY0); f = t * t * (3 - 2 * t); }
          f = Math.min(f, wi, wj) * sure[present[i]] * sure[present[j]];
        }
        pair[i * np + j] = f;
      }
      const jlist = joinGrid.get(ck);
      if (jlist) {
        for (let ji = 0; ji < jlist.length; ji++) {
          const j = joins[jlist[ji]];
          const f = joinFade(j, x, z);
          if (f === 0) continue;
          // A group other than g whose road here is a level above or below the node is not there with the
          // road that meets it (a freeway ramp under Denny Way pulled the bridge down by 0.6 m).
          for (let a = 0; a < np; a++) {
            const q = present[a];
            here[a] = !j.includes(q, 4) ? 0 : q === me || gw[q] <= 0 ? 1 : sure[q] * (1 - smooth((Math.abs(gh[q] / gw[q] - j[2]) - STRAY_DY0) / (STRAY_DY1 - STRAY_DY0)));
          }
          for (let a = 0; a < np; a++) {
            for (let b = 0; b < np; b++) pair[a * np + b] = Math.max(pair[a * np + b], f * Math.min(here[a], here[b]));
          }
        }
      }
      // (a chain through a group is no stronger than that group's presence here, which grows from 0 at its reach)
      for (let k = 0; k < np; k++) for (let i = 0; i < np; i++) for (let j = 0; j < np; j++) {
        const v = Math.min(pair[i * np + k], pair[k * np + j], gw[present[k]]);
        if (v > pair[i * np + j]) pair[i * np + j] = v;
      }
      let sw = 0, sh = 0;
      for (let j = 0; j < np; j++) { const f = pair[j]; sw += gw[present[j]] * f; sh += gh[present[j]] * f; }
      return sw > 0 ? sh / sw : NaN;
    };
  }
  let heights: ReturnType<typeof makeHeights> | null = null;
  /** The weight of the group's own segments at the point of the last `heights` call (1 on its road, 0 past its reach). */
  let heightW = 0;
  /** An area's height at (x, z), given `h` = its group's road height there from the call just made (see `opts.areas`). */
  const areaBlend = (a: Area, h: number, x: number, z: number): number => {
    const w = Number.isNaN(h) ? 0 : Math.min(1, heightW);
    if (w >= 1) return h;
    let sw = 0, sy = 0;
    for (const r of a.roads) {
      let bd = Infinity, by = 0;
      for (let o = 0; o < r.segs.length; o += 6) {
        const ax = r.segs[o], az = r.segs[o + 1], dx = r.segs[o + 3] - ax, dz = r.segs[o + 4] - az, l2 = dx * dx + dz * dz;
        const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const d = Math.hypot(x - ax - s * dx, z - az - s * dz);
        if (d < bd) { bd = d; by = r.segs[o + 2] + s * (r.segs[o + 5] - r.segs[o + 2]); }
      }
      if (bd === Infinity) continue;
      const q = 1 / Math.max(AREA_IDW_MIN, bd - r.half) ** 2;
      sw += q; sy += q * by;
    }
    const idw = sy / sw;
    return w > 0 ? w * h + (1 - w) * idw : idw;
  };
  /** Group l's surface height: its roads' (`makeHeights`), and inside an area of l the area's. */
  const heightAt = (l: number, x: number, z: number): number => {
    const h = (heights ??= makeHeights())(l, x, z);
    if (areaCells === null) return h;
    const list = areaCells.get(cellKey(Math.floor(x / AREA_CELL), Math.floor(z / AREA_CELL)));
    if (list) {
      for (const k of list) {
        const a = joined[k];
        if (a.g === l && (a.idx.inside(x, z) || a.idx.near(x, z, AREA_HOLD))) return areaBlend(a, h, x, z);
      }
    }
    return h;
  };
  const areaMeshes = new Map<number, ReturnType<typeof areaMesh>>();
  const areaMeshOf = (k: number): ReturnType<typeof areaMesh> => {
    let m = areaMeshes.get(k);
    if (!m) areaMeshes.set(k, (m = areaMesh(k)));
    return m;
  };
  /**
   * The mesh of area k: AREA_MESH_M cells that its outline reaches into or crosses, at its height without a curb rise (a
   * cell across a road edge would lift a curb onto the road; `surfaceHeight` there is up to the curb's height above it).
   * Filed as strip: the road meshes stay as they are.
   */
  function areaMesh(k: number): { positions: Float32Array; indices: Uint32Array; groups: Int32Array; strip: Uint8Array } {
    const a = joined[k], C = AREA_MESH_M;
    const [x0, z0, x1, z1] = a.box;
    const i0 = Math.floor(x0 / C), i1 = Math.floor(x1 / C), j0 = Math.floor(z0 / C), j1 = Math.floor(z1 / C);
    const nj = j1 - j0 + 2;
    const cells = new Set<number>(); // (i - i0) * nj + (j - j0)
    for (let i = i0; i <= i1 + 1; i++) {
      for (let j = j0; j <= j1 + 1; j++) {
        if (!a.idx.inside(i * C, j * C)) continue;
        for (const [di, dj] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
          const ci = i + di, cj = j + dj;
          if (ci >= i0 && ci <= i1 && cj >= j0 && cj <= j1) cells.add((ci - i0) * nj + (cj - j0));
        }
      }
    }
    const w = a.idx.segs;
    for (let s = 0; s < w.length; s += 4) {
      const n = Math.max(1, Math.ceil((4 * Math.hypot(w[s + 2] - w[s], w[s + 3] - w[s + 1])) / C));
      for (let m = 0; m <= n; m++) {
        const ci = Math.floor((w[s] + ((w[s + 2] - w[s]) * m) / n) / C), cj = Math.floor((w[s + 1] + ((w[s + 3] - w[s + 1]) * m) / n) / C);
        cells.add((Math.min(i1, Math.max(i0, ci)) - i0) * nj + (Math.min(j1, Math.max(j0, cj)) - j0));
      }
    }
    const pos: number[] = [], idx: number[] = [];
    const vid = new Map<number, number>();
    const vert = (i: number, j: number): number => {
      const key = (i - i0) * nj + (j - j0);
      let v = vid.get(key);
      if (v === undefined) {
        const x = i * C, z = j * C;
        const y = areaBlend(a, (heights ??= makeHeights())(a.g, x, z), x, z);
        v = pos.length / 3;
        vid.set(key, v);
        pos.push(x, y, z);
      }
      return v;
    };
    for (const c of [...cells].sort((p, q) => p - q)) {
      const i = i0 + Math.floor(c / nj), j = j0 + (c % nj);
      const A = vert(i, j), B = vert(i + 1, j), Cc = vert(i + 1, j + 1), D = vert(i, j + 1);
      idx.push(A, Cc, B, A, D, Cc); // facing +y (x east, z south)
    }
    const tris = idx.length / 3;
    return { positions: new Float32Array(pos), indices: new Uint32Array(idx), groups: new Int32Array(tris).fill(a.g), strip: new Uint8Array(tris).fill(1) };
  }

  /**
   * Surface mesh: a strip per edge and a fan per node and layer; every vertex lies on its layer's height function, so
   * pieces that overlap agree up to the interpolation inside triangles (kept within MESH_TOL by adding sections,
   * columns and fan rings where the height bends).
   */
  let edgesAt: Map<number, number[]> | null = null;
  /** The mesh of the given edges' strips and nodes' fans (default: all, in graph order); region meshes use parts. */
  function makeMesh(edgeIds?: Iterable<number>, nodeIds?: Iterable<number>): { positions: Float32Array; indices: Uint32Array; groups: Int32Array; strip: Uint8Array } {
    const pos: number[] = [];
    const idx: number[] = [];
    const triLayer: number[] = [];
    const triStrip: number[] = []; // per triangle: 1 = part of a soft strip
    let onStrip = false;
    const tri = (a: number, b: number, c: number, l: number): void => {
      const ax = pos[a * 3], az = pos[a * 3 + 2];
      // y of (b - a) x (c - a)
      const ny = (pos[b * 3 + 2] - az) * (pos[c * 3] - ax) - (pos[b * 3] - ax) * (pos[c * 3 + 2] - az);
      if (Math.abs(ny) < 1e-6) return;
      if (ny > 0) idx.push(a, b, c); else idx.push(a, c, b);
      triLayer.push(l);
      triStrip.push(onStrip ? 1 : 0);
    };
    /** Triangles between two rows of vertices ordered by q (from 0 to 1), always advancing the row whose next q is smaller. */
    const zip = (a: { ids: number[]; qs: number[] }, b: { ids: number[]; qs: number[] }, l: number): void => {
      let i = 0, j = 0;
      while (i < a.ids.length - 1 || j < b.ids.length - 1) {
        if (j === b.ids.length - 1 || (i < a.ids.length - 1 && a.qs[i + 1] <= b.qs[j + 1])) { tri(a.ids[i], a.ids[i + 1], b.ids[j], l); i++; }
        else { tri(a.ids[i], b.ids[j + 1], b.ids[j], l); j++; }
      }
    };
    const yOf = (l: number, x: number, z: number, fallback: number): number => {
      const h = heightAt(l, x, z);
      return Number.isNaN(h) ? fallback : h;
    };
    /** True if straight interpolation from (x0, y0, z0) to (x1, y1, z1) misses layer l's height by more than MESH_TOL. */
    const bends = (l: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean => {
      const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / PROBE_STEP));
      for (let m = 1; m < n; m++) {
        const t = m / n, y = y0 + t * (y1 - y0);
        if (Math.abs(yOf(l, x0 + t * (x1 - x0), z0 + t * (z1 - z0), y) - y) > MESH_TOL) return true;
      }
      return false;
    };
    if (!edgesAt) {
      const at = new Map<number, number[]>();
      graph.edges.forEach((e, i) => {
        if (dpts[i].length < 2) return;
        for (const n of e.from === e.to ? [e.from] : [e.from, e.to]) {
          const l = at.get(n);
          if (l) l.push(i); else at.set(n, [i]);
        }
      });
      edgesAt = at;
    }
    /** The road of edge i; a joint too sharp to mitre ends one part of it and starts the next, with a fan round it as at a node. */
    const strip = (e: RoadGraph['edges'][number], i: number): void => {
      let from = 0;
      for (let k = 1; k < dpts[i].length - 1; k++) {
        if (!isSharp(dpts[i][k - 1], dpts[i][k], dpts[i][k + 1])) continue;
        part(e, i, from, k);
        fan(dpts[i][k], halfOf(i) + SURFACE_PAD, groupOf[i]);
        from = k;
      }
      part(e, i, from, dpts[i].length - 1);
    };
    const part = (e: RoadGraph['edges'][number], i: number, first: number, last: number): void => {
      const whole = first === 0 && last === dpts[i].length - 1;
      const pts = whole ? dpts[i] : dpts[i].slice(first, last + 1), cum = whole ? dcum[i] : dcum[i].slice(first, last + 1);
      if (pts.length < 2) return;
      const l = groupOf[i];
      const half = halfOf(i);
      /** Centre and half-width vector of the section at s: mitred at the edge's inner points (at most 2x). */
      // P15-F1-T2: `along`, `across` and the rows ask for the same sections and the same vertices of them again and
      // again; each is worked out once a part (a vertex is a height lookup)
      type Section = { x: number; y: number; z: number; wx: number; wz: number; verts: Map<number, [number, number, number]> };
      const sections = new Map<number, Section>();
      const section = (s: number): Section => {
        let c = sections.get(s);
        if (!c) sections.set(s, (c = makeSection(s)));
        return c;
      };
      const makeSection = (s: number): Section => {
        let j = 1;
        while (j < pts.length - 1 && cum[j] < s) j++;
        const a = pts[j - 1], b = pts[j];
        const L = cum[j] - cum[j - 1];
        const u = L === 0 ? 0 : Math.max(0, Math.min(1, (s - cum[j - 1]) / L));
        const n = leftOf(a, b);
        let nx = n.x, nz = n.z, scale = 1;
        const k = cum.indexOf(s);
        if (k > 0 && k < pts.length - 1) {
          const n1 = leftOf(pts[k - 1], pts[k]), n2 = leftOf(pts[k], pts[k + 1]);
          nx = n1.x + n2.x; nz = n1.z + n2.z;
          const nl = Math.hypot(nx, nz);
          if (nl < 1e-9) { nx = n1.x; nz = n1.z; } else { nx /= nl; nz /= nl; }
          scale = Math.min(2, 1 / Math.max(0.5, nx * n1.x + nz * n1.z));
        }
        return { x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y), z: a.z + u * (b.z - a.z), wx: nx * half * scale, wz: nz * half * scale, verts: new Map() };
      };
      const vert = (c: Section, q: number): [number, number, number] => {
        let v = c.verts.get(q);
        if (!v) {
          const x = c.x + c.wx * q, z = c.z + c.wz * q;
          c.verts.set(q, (v = [x, yOf(l, x, z, c.y), z]));
        }
        return v;
      };
      const probes = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
      // sections: an interval is halved while a line along it (at any of 9 offsets) misses the height
      const along = (s0: number, s1: number): boolean => {
        const a = section(s0), b = section(s1);
        return probes.some((q) => bends(l, ...vert(a, q), ...vert(b, q)));
      };
      // the strip starts where its sides leave the node's fan (the fan covers everything nearer the node)
      const len = dcum[i][dcum[i].length - 1];
      const inFan = (n: number): number => Math.sqrt(Math.max(0, (nodeHalf.get(n)! + SURFACE_PAD) ** 2 - half * half));
      const s0 = Math.max(Math.min(inFan(e.from), len), cum[0]), s1 = Math.min(Math.max(len - inFan(e.to), 0), cum[cum.length - 1]);
      if (s1 - s0 < 0.05) return;
      const ends = [s0, ...cum.filter((s) => s > s0 + 0.05 && s < s1 - 0.05), s1];
      const ss: number[] = [s0];
      const refine = (a: number, b: number): void => {
        if (b - a < 2 * MIN_SECTION || !along(a, b)) return;
        const m = (a + b) / 2;
        refine(a, m); ss.push(m); refine(m, b);
      };
      for (let k = 1; k < ends.length; k++) { refine(ends[k - 1], ends[k]); ss.push(ends[k]); }
      // columns per section: doubled while a line across it misses the height; neighbouring sections are zipped
      // (a section gets at least its neighbours' count, so zipped intervals lie where the height is straight across)
      const secs = ss.map(section);
      const need = secs.map((c) => {
        let cols = 1;
        const across = (m: number, n: number): boolean => bends(l, ...vert(c, -1 + (2 * m) / n), ...vert(c, -1 + (2 * (m + 1)) / n));
        while (cols < MAX_COLUMNS && Array.from({ length: cols }, (_, m) => m).some((m) => across(m, cols))) cols *= 2;
        return cols;
      });
      const rows = secs.map((c, k) => {
        const cols = Math.max(need[k], need[k - 1] ?? 1, need[k + 1] ?? 1);
        const ids: number[] = [], qs: number[] = [];
        for (let m = 0; m <= cols; m++) { qs.push(m / cols); ids.push(pos.length / 3); pos.push(...vert(c, -1 + (2 * m) / cols)); }
        return { ids, qs };
      });
      for (let k = 0; k + 1 < rows.length; k++) zip(rows[k], rows[k + 1], l);
    };
    /** The soft strip's surface: separate cells, each corner on the group's height function. */
    const addCells = (cells: number[], l: number, y: number): void => {
      onStrip = true;
      for (let c = 0; c < cells.length; c += 12) {
        const v = pos.length / 3;
        for (let k = 0; k < 12; k++) pos.push(Number.isNaN(cells[c + k]) ? y : cells[c + k]);
        tri(v, v + 1, v + 2, l);
        tri(v, v + 2, v + 3, l);
      }
      onStrip = false;
    };
    /** A round piece of surface: the fewest rings (ring j has 12 j sides) whose lines follow the height. */
    const fan = (c: Vec3, R: number, l: number): void => {
      /** Point of ring j (of k rings) at a fraction f of the turn. */
      const pts = new Map<number, Map<number, [number, number, number]>>(); // P15-F1-T2: each point once (by k * 64 + j, then f)
      const ptOf = (k: number, j: number, f: number): [number, number, number] => {
        let ring = pts.get(k * 64 + j);
        if (!ring) pts.set(k * 64 + j, (ring = new Map()));
        let p = ring.get(f);
        if (!p) {
          const ang = f * 2 * Math.PI + JUNCTION_TURN, rad = (R * j) / k;
          const x = c.x + rad * Math.cos(ang), z = c.z + rad * Math.sin(ang);
          ring.set(f, (p = [x, yOf(l, x, z, c.y), z]));
        }
        return p;
      };
      // ring j (of k) has 12 j vertices, plus its first again at the end, so neighbouring rings can be zipped
      const ring = (k: number, j: number): [number, number, number][] =>
        Array.from({ length: JUNCTION_SIDES * j + 1 }, (_, a) => ptOf(k, j, a / (JUNCTION_SIDES * j)));
      const follows = (k: number): boolean => {
        let prev = [ptOf(k, 0, 0)];
        for (let j = 1; j <= k; j++) {
          const cur = ring(k, j);
          for (let a = 0; a + 1 < cur.length; a++) {
            if (bends(l, ...cur[a], ...cur[a + 1])) return false;
            const q = prev[Math.min(prev.length - 1, Math.round((a / (cur.length - 1)) * (prev.length - 1)))];
            if (bends(l, ...q, ...cur[a])) return false;
          }
          prev = cur;
        }
        return true;
      };
      const k = FAN_RINGS.find(follows) ?? FAN_RINGS[FAN_RINGS.length - 1];
      const centre = pos.length / 3;
      pos.push(...ptOf(k, 0, 0));
      let prev = { ids: [centre, centre], qs: [0, 1] };
      for (let j = 1; j <= k; j++) {
        const first = pos.length / 3, n = JUNCTION_SIDES * j;
        const cur = { ids: [] as number[], qs: [] as number[] };
        for (let a = 0; a < n; a++) { cur.ids.push(first + a); cur.qs.push(a / n); pos.push(...ptOf(k, j, a / n)); }
        cur.ids.push(first); cur.qs.push(1);
        zip(prev, cur, l);
        prev = cur;
      }
    };
    for (const i of edgeIds ?? graph.edges.keys()) {
      strip(graph.edges[i], i);
      if (soft) addCells(soft.edgeCells(i, (x, z) => heightAt(groupOf[i], x, z)), groupOf[i], graph.edges[i].points[0].y);
    }
    // fans: per node and layer
    for (const n of nodeIds ?? nodeHalf.keys()) {
      const r = nodeHalf.get(n)!;
      if (!edgesAt.has(n)) continue;
      const c = graph.nodes.get(n)!.pos;
      if (soft) {
        const l = nodeLayers.get(n)![0];
        addCells(soft.nodeCells(n, (x, z) => heightAt(l, x, z)), l, c.y);
      }
      for (const l of nodeLayers.get(n)!) fan(c, r + SURFACE_PAD, l);
    }
    return { positions: new Float32Array(pos), indices: new Uint32Array(idx), groups: new Int32Array(triLayer), strip: new Uint8Array(triStrip) };
  }
  let mesh: ReturnType<typeof makeMesh> | null = null;

  // 5. wall segments = every ring edge. Layered: a 0.5 m piece of layer A's wall is dropped where it lies inside
  // layer B's polygon (more than 0.2 m from B's boundary) and the surfaces of A and B there are less than 1 m apart.
  // Layered walls are built per region (`regionAt`): `full` = each group's rings there (seams on the square included,
  // for inside tests), `edge` = the same without the seams (real road edges, for walls and nearness).
  function buildWalls(
    groups: number[], full: Map<number, SegIndex>, edge: Map<number, SegIndex>, clip?: [number, number, number, number],
  ): { segs: number[]; ls: number[] } {
    /** Layers other than l whose polygon may hold part of the segment (an end or the middle inside, or a ring edge nearby). */
    const overlapping = (l: number, x1: number, z1: number, x2: number, z2: number): number[] => {
      const out: number[] = [];
      for (const m of groups) {
        if (m === l) continue;
        const r = full.get(m)!;
        if (r.inside(x1, z1) || r.inside(x2, z2) || r.inside((x1 + x2) / 2, (z1 + z2) / 2) || edge.get(m)!.touches(x1, z1, x2, z2)) out.push(m);
      }
      return out;
    };
    const wallSegs: number[] = [];
    const wallLayer: number[] = [];
    for (const l of groups) {
      const rs = clip ? clipSegs(edge.get(l)!.segs, clip) : edge.get(l)!.segs;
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
            if (!full.get(m)!.inside(mx, mz) || edge.get(m)!.near(mx, mz, OPEN_EDGE)) continue;
            // the surfaces agree along the whole piece (its ends and middle)
            const agrees = (t: number): boolean => {
              const x = x1 + ((x2 - x1) * t) / n, z = z1 + ((z2 - z1) * t) / n;
              return Math.abs(heightAt(l, x, z) - heightAt(m, x, z)) < OPEN_DY;
            };
            if (agrees(i) && agrees(i + 0.5) && agrees(i + 1)) { drop = true; break; }
          }
          if (drop) flush(i); else if (runStart < 0) runStart = i;
        }
        flush(n);
      }
    }
    // A wall is split where its surface bends away from the straight line between its ends by more than MESH_TOL,
    // so `wallY` (linear along each wall) follows the surface.
    const segs = wallSegs.splice(0), ls = wallLayer.splice(0);
    for (let k = 0; k < ls.length; k++) {
      const l = ls[k];
      // halved while a probe every PROBE_STEP m along it leaves the straight line by more than MESH_TOL
      const split = (x1: number, z1: number, y1: number, x2: number, z2: number, y2: number): void => {
        const L = Math.hypot(x2 - x1, z2 - z1);
        const n = Math.max(2, Math.ceil(L / PROBE_STEP));
        let bent = false;
        for (let i = 1; i < n && !bent && L > 2 * MIN_SECTION; i++) {
          const t = i / n;
          bent = Math.abs(heightAt(l, x1 + t * (x2 - x1), z1 + t * (z2 - z1)) - (y1 + t * (y2 - y1))) > MESH_TOL;
        }
        if (bent) {
          const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, my = heightAt(l, mx, mz);
          split(x1, z1, y1, mx, mz, my);
          split(mx, mz, my, x2, z2, y2);
          return;
        }
        wallSegs.push(x1, z1, x2, z2);
        wallLayer.push(l);
      };
      const x1 = segs[k * 4], z1 = segs[k * 4 + 1], x2 = segs[k * 4 + 2], z2 = segs[k * 4 + 3];
      split(x1, z1, heightAt(l, x1, z1), x2, z2, heightAt(l, x2, z2));
    }
    return { segs: wallSegs, ls: wallLayer };
  }

  /** One square of the layered corridor: its rings per group, wall segments, wall heights; boxes and mesh on demand. */
  interface Region {
    readonly ci: number;
    readonly cj: number;
    readonly groups: number[];
    readonly rings: Map<number, Pair[][][]>;
    readonly full: Map<number, SegIndex>;
    readonly edge: Map<number, SegIndex>;
    readonly walls: Float32Array;
    readonly wallLayer: number[];
    readonly wallY: Float32Array;
    readonly wallIdx: SegIndex;
    boxes?: StaticBox[];
    mesh?: { positions: Float32Array; indices: Uint32Array; groups: Int32Array; roadIndices: number };
    edgeLines?: Float32Array;
    overlap?: { positions: Float32Array; indices: Uint32Array };
  }
  const regions = new Map<number, Region>();
  const emptyRegion = (ci: number, cj: number): Region => ({
    ci, cj, groups: [], rings: new Map(), full: new Map(), edge: new Map(), walls: new Float32Array(0), wallLayer: [],
    wallY: new Float32Array(0), wallIdx: new SegIndex(new Float32Array(0)), boxes: [],
  });
  const SEAM_EPS = 1e-6;
  /**
   * A region's rings are clipped to its square grown by SEAM_GROW m, and its walls cut back to the square itself: a
   * road edge that runs along the square's side (within simplify's 5 cm) then never fuses with the cut into a wall.
   */
  const SEAM_GROW = 1;
  function regionAt(ci: number, cj: number): Region {
    return regions.get(cellKey(ci, cj)) ?? drain(regionAtSteps(ci, cj));
  }
  /** Region builds that were begun in steps and are not at their end yet. */
  const regionBuilds = new Map<number, Generator<number, Region>>();
  /** `regionAt` in steps. Whoever asks for the region meanwhile (`regionAt`, another stepped build) carries the same build on. */
  function* regionAtSteps(ci: number, cj: number): Generator<number, Region> {
    const key = cellKey(ci, cj);
    for (;;) {
      const done = regions.get(key);
      if (done) return done;
      let b = regionBuilds.get(key);
      if (!b) regionBuilds.set(key, (b = buildRegion(ci, cj)));
      const r = b.next();
      if (r.done) regionBuilds.delete(key);
      else yield r.value;
    }
  }
  function* buildRegion(ci: number, cj: number): Generator<number, Region> {
    const key = cellKey(ci, cj);
    const byGroup = regionPieces.get(key);
    if (!byGroup) {
      const e = emptyRegion(ci, cj);
      regions.set(key, e);
      return e;
    }
    const sx0 = ci * regionM, sz0 = cj * regionM;
    const x0 = sx0 - SEAM_GROW, z0 = sz0 - SEAM_GROW, x1 = sx0 + regionM + SEAM_GROW, z1 = sz0 + regionM + SEAM_GROW;
    const box: Polygon = [[[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]];
    const onSide = (a: number, b: number, c: number): boolean => Math.abs(a - c) < SEAM_EPS && Math.abs(b - c) < SEAM_EPS;
    const seam = (ax: number, az: number, bx: number, bz: number): boolean =>
      onSide(ax, bx, x0) || onSide(ax, bx, x1) || onSide(az, bz, z0) || onSide(az, bz, z1);
    const groups = [...byGroup.keys()].sort((a, b) => a - b);
    const rings = new Map<number, Pair[][][]>();
    const full = new Map<number, SegIndex>();
    const edge = new Map<number, SegIndex>();
    const strips = new Map<number, Polygon[]>();
    if (soft) {
      if (!regionEdges) fileEdgesAndNodes();
      const touches = (p: Polygon): boolean => {
        const xs = p[0].map((q) => q[0]), zs = p[0].map((q) => q[1]);
        return Math.min(...xs) <= x1 && Math.max(...xs) >= x0 && Math.min(...zs) <= z1 && Math.max(...zs) >= z0;
      };
      const add = (g: number, list: Polygon[]): void => {
        for (const p of list) if (touches(p)) { const l = strips.get(g); if (l) l.push(p); else strips.set(g, [p]); }
      };
      for (const i of regionEdges!.get(key) ?? []) {
        add(groupOf[i], soft.edgePieces(i));
        yield graph.edges[i].points.length * STRIP_COST;
      }
      for (const n of regionNodes!.get(key) ?? []) {
        add(nodeLayers.get(n)![0], soft.nodePieces(n));
        yield STRIP_COST;
      }
    }
    for (const g of groups) {
      // a road piece that an uncut strip covers is left out: half the pieces to join
      const road = !soft ? byGroup.get(g)! : byGroup.get(g)!.filter((p) => {
        const { edge, node } = pieceOf.get(p)!;
        return edge !== undefined ? !soft.wholeEdge(edge) : node !== undefined ? !soft.wholeNode(node) : true; // an area: kept
      });
      const u = yield* unionRingsSteps([...road, ...(strips.get(g) ?? [])]);
      let clipped: MultiPolygon;
      try {
        clipped = polygonClipping.intersection(u as MultiPolygon, box);
      } catch {
        clipped = u as MultiPolygon;
      }
      const rs: Pair[][][] = [];
      for (const poly of clipped) {
        const outer = simplify(poly[0]);
        if (outer.length < 3) continue;
        rs.push([outer, ...poly.slice(1).map(simplify).filter((h) => h.length >= 3)]);
      }
      rings.set(g, rs);
      const all = ringSegments(rs);
      full.set(g, new SegIndex(new Float32Array(all)));
      const real: number[] = [];
      for (let k = 0; k < all.length; k += 4) {
        if (!seam(all[k], all[k + 1], all[k + 2], all[k + 3])) real.push(all[k], all[k + 1], all[k + 2], all[k + 3]);
      }
      edge.set(g, new SegIndex(new Float32Array(real)));
      yield all.length * RING_COST;
    }
    // walls: a second stage, built on first use (neighbours often need only the rings)
    let w: { walls: Float32Array; wallLayer: number[]; wallY: Float32Array; wallIdx: SegIndex } | null = null;
    const wallStage = (): NonNullable<typeof w> => {
      if (w) return w;
      const { segs, ls } = buildWalls(groups, full, edge, [sx0, sz0, sx0 + regionM, sz0 + regionM]);
      const walls = new Float32Array(segs);
      const wallY = new Float32Array(walls.length / 2);
      for (let k = 0; k < walls.length / 4; k++) {
        wallY[k * 2] = heightAt(ls[k], walls[k * 4], walls[k * 4 + 1]);
        wallY[k * 2 + 1] = heightAt(ls[k], walls[k * 4 + 2], walls[k * 4 + 3]);
      }
      return (w = { walls, wallLayer: ls, wallY, wallIdx: new SegIndex(walls) });
    };
    const r: Region = {
      ci, cj, groups, rings, full, edge,
      get walls() { return wallStage().walls; },
      get wallLayer() { return wallStage().wallLayer; },
      get wallY() { return wallStage().wallY; },
      get wallIdx() { return wallStage().wallIdx; },
    };
    regions.set(key, r);
    return r;
  }
  const regionOf = (x: number, z: number): Region => regionAt(cellOf(x), cellOf(z));
  /** Every region that has road, in a fixed order (built now if needed). */
  const allRegions = (): Region[] =>
    [...regionCells.entries()].sort((a, b) => a[0] - b[0]).map(([, [ci, cj]]) => regionAt(ci, cj));
  /** Layered: whether group g's polygon holds (x, z). */
  const insideAt = (g: number, x: number, z: number): boolean => regionOf(x, z).full.get(g)?.inside(x, z) ?? false;
  /** Layered: whether a real road edge of group g lies closer than r to (x, z). */
  const nearEdgeAt = (g: number, x: number, z: number, r: number): boolean => {
    for (let ci = cellOf(x - r); ci <= cellOf(x + r); ci++) {
      for (let cj = cellOf(z - r); cj <= cellOf(z + r); cj++) if (regionAt(ci, cj).edge.get(g)?.near(x, z, r)) return true;
    }
    return false;
  };
  /** Layered: walls (region, index) whose band is within r of (x, z), in every region the box around it touches. */
  function* wallsAround(x: number, z: number, r: number): Generator<[Region, number]> {
    for (let ci = cellOf(x - r); ci <= cellOf(x + r); ci++) {
      for (let cj = cellOf(z - r); cj <= cellOf(z + r); cj++) {
        const reg = regionAt(ci, cj);
        for (const k of reg.wallIdx.around(z, r)) yield [reg, k];
      }
    }
  }
  let globalWalls: { walls: Float32Array; wallY: Float32Array; wallLayer: number[] } | null = null;
  /** Layered: all regions' walls in one array (builds every region: tools and tests only). */
  function allWalls(): { walls: Float32Array; wallY: Float32Array; wallLayer: number[] } {
    if (globalWalls) return globalWalls;
    const w: number[] = [], y: number[] = [], wl: number[] = [];
    for (const r of allRegions()) {
      for (const v of r.walls) w.push(v);
      for (const v of r.wallY) y.push(v);
      for (const v of r.wallLayer) wl.push(v);
    }
    // pieces of one wall that a seam cut (same group, meeting on the seam, in a straight line and a straight slope)
    // are joined again, so the list reads as if built in one piece
    const onSeam = (v: number): boolean => v % regionM === 0;
    const ends = new Map<string, number[]>();
    const key = (x: number, z: number): string => `${Math.round(x * 20)},${Math.round(z * 20)}`;
    for (let k = 0; k < wl.length; k++) {
      for (const e of [0, 1]) {
        const x = w[k * 4 + e * 2], z = w[k * 4 + e * 2 + 1];
        if (!onSeam(x) && !onSeam(z)) continue;
        const kk = key(x, z), l = ends.get(kk);
        if (l) l.push(k * 2 + e); else ends.set(kk, [k * 2 + e]);
      }
    }
    const gone = new Set<number>();
    for (const l of ends.values()) {
      if (l.length !== 2) continue;
      const [p, q] = l, a = p >> 1, b = q >> 1;
      if (a === b || gone.has(a) || gone.has(b) || wl[a] !== wl[b]) continue;
      // far ends of a and b, and the shared point
      const fa = 1 - (p & 1), fb = 1 - (q & 1);
      const ax = w[a * 4 + fa * 2], az = w[a * 4 + fa * 2 + 1], ay = y[a * 2 + fa];
      const bx = w[b * 4 + fb * 2], bz = w[b * 4 + fb * 2 + 1], by = y[b * 2 + fb];
      const mx = w[a * 4 + (p & 1) * 2], mz = w[a * 4 + (p & 1) * 2 + 1], my = y[a * 2 + (p & 1)];
      if (offLine([ax, az], [mx, mz], [bx, bz]) > 0.01) continue;
      const L = Math.hypot(bx - ax, bz - az), t = L === 0 ? 0 : Math.hypot(mx - ax, mz - az) / L;
      if (Math.abs(ay + t * (by - ay) - my) > MESH_TOL) continue;
      w[a * 4] = ax; w[a * 4 + 1] = az; w[a * 4 + 2] = bx; w[a * 4 + 3] = bz;
      y[a * 2] = ay; y[a * 2 + 1] = by;
      gone.add(b);
      // the far ends, if on a seam, are now a's ends 0 and 1
      const ak = ends.get(key(ax, az));
      if (ak) for (let i = 0; i < ak.length; i++) if (ak[i] === a * 2 + fa) ak[i] = a * 2;
      const bk = ends.get(key(bx, bz));
      if (bk) for (let i = 0; i < bk.length; i++) if (bk[i] === b * 2 + fb) bk[i] = a * 2 + 1;
    }
    const walls: number[] = [], wallY: number[] = [], wallLayer: number[] = [];
    for (let k = 0; k < wl.length; k++) {
      if (gone.has(k)) continue;
      walls.push(w[k * 4], w[k * 4 + 1], w[k * 4 + 2], w[k * 4 + 3]); wallY.push(y[k * 2], y[k * 2 + 1]); wallLayer.push(wl[k]);
    }
    return (globalWalls = { walls: new Float32Array(walls), wallY: new Float32Array(wallY), wallLayer });
  }
  let globalPolys: { polygons: Vec3[][][]; polygonLayer: number[]; polygonGroup: number[] } | null = null;
  /** Layered: all regions' polygons, ordered by group (builds every region: tools and tests only). */
  function allPolygons(): { polygons: Vec3[][][]; polygonLayer: number[]; polygonGroup: number[] } {
    if (globalPolys) return globalPolys;
    const out: { polygons: Vec3[][][]; polygonLayer: number[]; polygonGroup: number[] } = { polygons: [], polygonLayer: [], polygonGroup: [] };
    const rs = allRegions();
    for (const g of layers) {
      for (const r of rs) {
        for (const poly of r.rings.get(g) ?? []) {
          out.polygons.push(poly.map((ring) => ring.map(([x, z]): Vec3 => ({ x, y: 0, z }))));
          out.polygonLayer.push(layerOfGroup(g));
          out.polygonGroup.push(g);
        }
      }
    }
    return (globalPolys = out);
  }

  const wallIndex = ringIndex.get(0) ?? new SegIndex(new Float32Array(0));
  const flatWalls = wallIndex.segs;
  let wallYs: Float32Array | null = null;
  /** Flat: heights at the wall ends (group 0); layered: all regions' (see allWalls). */
  const wallYOf = (): Float32Array => {
    if (layered) return allWalls().wallY;
    if (wallYs) return wallYs;
    const wy = new Float32Array(flatWalls.length / 2);
    for (let k = 0; k < flatWalls.length / 4; k++) {
      wy[k * 2] = heightAt(0, flatWalls[k * 4], flatWalls[k * 4 + 1]);
      wy[k * 2 + 1] = heightAt(0, flatWalls[k * 4 + 2], flatWalls[k * 4 + 3]);
    }
    return (wallYs = wy);
  };

  /** Flat: even-odd over all walls. */
  function inside(px: number, pz: number): boolean {
    return wallIndex.inside(px, pz);
  }

  /** True if some layer's polygon holds (p.x, p.z) and its surface there is from BELOW under to ABOVE over p.y. */
  function inLevel(p: Vec3): boolean {
    const reg = regionOf(p.x, p.z);
    for (const l of reg.groups) {
      if (!reg.full.get(l)!.inside(p.x, p.z)) continue;
      const h = heightAt(l, p.x, p.z);
      if (p.y >= h - BELOW && p.y <= h + ABOVE) return true;
    }
    return false;
  }

  function contains(p: Vec3, margin = 0): boolean {
    if (!layered) {
      if (inside(p.x, p.z)) return margin <= 0 || !wallIndex.near(p.x, p.z, margin);
      return margin < 0 && wallIndex.near(p.x, p.z, -margin);
    }
    const inLvl = inLevel(p);
    if (margin === 0) return inLvl;
    if (margin < 0) {
      if (inLvl) return true;
      const tol = -margin;
      const tol2 = tol * tol;
      for (const [reg, k] of wallsAround(p.x, p.z, tol)) {
        const w = reg.walls, wy = reg.wallY;
        const x1 = w[k * 4], z1 = w[k * 4 + 1], dx = w[k * 4 + 2] - x1, dz = w[k * 4 + 3] - z1;
        const l2 = dx * dx + dz * dz;
        const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.z - z1) * dz) / l2));
        const ex = p.x - (x1 + s * dx), ez = p.z - (z1 + s * dz);
        if (ex * ex + ez * ez > tol2) continue;
        const h = wy[k * 2] + s * (wy[k * 2 + 1] - wy[k * 2]);
        if (p.y >= h - BELOW && p.y <= h + ABOVE) return true;
      }
      return false;
    }
    if (!inLvl) return false;
    // walls of any level whose surface (at the closest point) puts p.y in its window
    const m2 = margin * margin;
    for (const [reg, k] of wallsAround(p.x, p.z, margin)) {
      const w = reg.walls, wy = reg.wallY;
      const x1 = w[k * 4], z1 = w[k * 4 + 1], dx = w[k * 4 + 2] - x1, dz = w[k * 4 + 3] - z1;
      const l2 = dx * dx + dz * dz;
      const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.z - z1) * dz) / l2));
      const ex = p.x - (x1 + s * dx), ez = p.z - (z1 + s * dz);
      if (ex * ex + ez * ez >= m2) continue;
      const h = wy[k * 2] + s * (wy[k * 2 + 1] - wy[k * 2]);
      if (p.y >= h - BELOW && p.y <= h + ABOVE) return false;
    }
    return true;
  }

  /** The surface height at (p.x, p.z) of the group nearest p.y among those whose polygon holds it (or of `group`). */
  function surfaceHeight(p: Vec3, group?: number): number | null {
    return heightAndGroup(p, group)?.h ?? null;
  }
  function heightAndGroup(p: Vec3, group?: number): { h: number; g: number } | null {
    if (group !== undefined) {
      const h = heightAt(group, p.x, p.z);
      return Number.isNaN(h) ? null : { h, g: group };
    }
    // Prefer a surface directly underneath p (ride-height band -0.01..2.5 m below p.y), so a car on a lower deck
    // is not attributed to an overlapping upper deck just above its roof.
    let under: number | null = null;
    let best: number | null = null;
    let underG = 0, bestG = 0;
    const reg = layered ? regionOf(p.x, p.z) : null;
    for (const l of reg ? reg.groups : layers) {
      if (!(reg ? reg.full.get(l)! : ringIndex.get(l)!).inside(p.x, p.z)) continue;
      const h = heightAt(l, p.x, p.z) + (curbed ? soft!.rise(l, p.x, p.z) : 0);
      if (Number.isNaN(h)) continue;
      const dy = p.y - h;
      if (dy >= -0.01 && dy <= 2.5 && (under === null || Math.abs(dy) < Math.abs(p.y - under))) { under = h; underG = l; }
      if (best === null || Math.abs(dy) < Math.abs(p.y - best)) { best = h; bestG = l; }
    }
    return under !== null ? { h: under, g: underG } : best !== null ? { h: best, g: bestG } : null;
  }

  /** Ribbons and junction fans; triangles face +y. */
  function surface(): { positions: Float32Array; indices: Uint32Array; groups: Int32Array } {
    if (mesh) return mesh;
    const m = makeMesh();
    if (joined.length === 0) return (mesh = m);
    // the areas' meshes after the roads'
    const parts = [m, ...joined.map((_, k) => areaMeshOf(k))];
    const pos: number[] = [], idx: number[] = [], grp: number[] = [], st: number[] = [];
    for (const q of parts) {
      const base = pos.length / 3;
      for (const v of q.positions) pos.push(v);
      for (const v of q.indices) idx.push(base + v);
      for (const v of q.groups) grp.push(v);
      for (const v of q.strip) st.push(v);
    }
    mesh = { positions: new Float32Array(pos), indices: new Uint32Array(idx), groups: new Int32Array(grp), strip: new Uint8Array(st) };
    return mesh;
  }

  function nearestValidPose(p: Vec3, opts?: { planar?: boolean }): Pose {
    const { edge, t } = graph.nearestEdge(p, opts);
    const pts = edge.points;
    // The tip of a dead end lies on the corridor's outline, where contains() and surfaceHeight() are undecided:
    // keep the pose DEAD_END_INSET_M inside it (the outline can be notched a few metres at the tip; also clears the end wall).
    const inset = Math.min(DEAD_END_INSET_M, edge.length / 2);
    let left = t * edge.length;
    if ((degree.get(edge.from) ?? 0) === 1) left = Math.max(left, inset);
    if ((degree.get(edge.to) ?? 0) === 1) left = Math.min(left, edge.length - inset);
    /** `left` m from the start of the edge: on the way from a to b (share s), looking along it. */
    const on = (left: number): { a: Vec3; b: Vec3; s: number; heading: number } => {
      let k = 1;
      for (; k < pts.length - 1; k++) {
        const seg = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
        if (left <= seg) break;
        left -= seg;
      }
      const a = pts[k - 1], b = pts[k];
      const seg = Math.hypot(b.x - a.x, b.z - a.z);
      // heading 0 = north (-z), clockwise positive: forward = (sin h, -cos h).
      return { a, b, s: seg === 0 ? 0 : Math.min(1, left / seg), heading: Math.atan2(b.x - a.x, -(b.z - a.z)) };
    };
    let { a, b, s, heading } = on(left);
    // Within DEAD_END_TIP_M of a dead end the car faces away from it, not at its wall. A dead end: a node no other
    // edge leaves, or (where data pieces meet) one whose edges all leave backwards, none within 90 degrees ahead.
    // A one-way road keeps its direction there: the car stands further back instead.
    const along = t * edge.length;
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    const atStart = along < DEAD_END_TIP_M && ((degree.get(edge.from) ?? 0) === 1 || closedAhead(edge.from, -fx, -fz));
    const atEnd = edge.length - along < DEAD_END_TIP_M && ((degree.get(edge.to) ?? 0) === 1 || closedAhead(edge.to, fx, fz));
    if (atEnd && edge.oneway) ({ a, b, s, heading } = on(Math.max(0, Math.min(left, edge.length - ONEWAY_END_M))));
    else if (atEnd && !(atStart && along <= edge.length - along)) heading += Math.PI;
    const x = a.x + s * (b.x - a.x), z = a.z + s * (b.z - a.z);
    const h = layered ? heightAt(groupOf[edgeIndex.get(edge)!], x, z) : 0;
    return {
      position: { x, y: layered ? (Number.isNaN(h) ? a.y + s * (b.y - a.y) : h) + spawnY : spawnY, z },
      rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) },
    };
  }

  /**
   * Layered colliders (Tasks P2-4): the surface mesh as a static trimesh, and every wall as a box of one compound
   * (friction 0) that runs from LAYERED_WALL_BELOW under its surface to LAYERED_WALL_HEIGHT - that above, tilted along
   * the wall's slope (a level box on a long 12% wall would sink under the road at its high end). No ground slab.
   * Thin places and the 0.5 m run past a vertex where the next wall turns toward the road follow the flat rules; the
   * road a box must stay out of is its own group's, and any other group whose surface there lies in the box's height.
   */
  /** Graph edges whose box (grown by half their width and 4 m) touches each region; nodes whose fan may reach it. */
  let regionEdges: Map<number, number[]> | null = null;
  let regionNodes: Map<number, number[]> | null = null;
  function fileEdgesAndNodes(): void {
    const re = new Map<number, number[]>(), rn = new Map<number, number[]>();
    const file = (m: Map<number, number[]>, x0: number, x1: number, z0: number, z1: number, v: number): void => {
      for (let ci = cellOf(x0); ci <= cellOf(x1); ci++) {
        for (let cj = cellOf(z0); cj <= cellOf(z1); cj++) {
          const k = cellKey(ci, cj);
          const l = m.get(k);
          if (l) l.push(v); else m.set(k, [v]);
        }
      }
    };
    graph.edges.forEach((e, i) => {
      // a mitred section reaches up to 2 x the half-width (`section` in makeMesh caps the scale at 2): review PR12 round 4
      const pad = 2 * halfOf(i) + 4 + softGrow;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of e.points) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
      file(re, x0 - pad, x1 + pad, z0 - pad, z1 + pad, i);
    });
    for (const [n, r] of nodeHalf) {
      const c = graph.nodes.get(n)!.pos, R = r + SURFACE_PAD + 1 + softGrow;
      file(rn, c.x - R, c.x + R, c.z - R, c.z + R, n);
    }
    regionEdges = re;
    regionNodes = rn;
  }

  function regionWallBoxes(reg: Region): StaticBox[] {
    return reg.boxes ?? drain(regionWallBoxesSteps(reg));
  }
  function* regionWallBoxesSteps(reg: Region): Generator<number, StaticBox[]> {
    if (reg.boxes) return reg.boxes;
    if (!regionEdges) fileEdgesAndNodes();
    const walls = reg.walls, wallLayer = reg.wallLayer;
    const n = walls.length / 4;
    const wy = reg.wallY;
    // neighbours along a ring: the wall of the same group that ends where this one starts, and the one that starts where it ends
    // by layer, x and z as numbers (P15-F1-T5: a string of two floats per wall end cost more than the lookup)
    type ByPoint = Map<number, Map<number, Map<number, number>>>;
    const put = (at: ByPoint, l: number, x: number, z: number, k: number): void => {
      let byX = at.get(l);
      if (!byX) at.set(l, (byX = new Map()));
      let byZ = byX.get(x);
      if (!byZ) byX.set(x, (byZ = new Map()));
      byZ.set(z, k);
    };
    const startsAt: ByPoint = new Map(), endsAt: ByPoint = new Map();
    for (let k = 0; k < n; k++) {
      put(startsAt, wallLayer[k], walls[k * 4], walls[k * 4 + 1], k);
      put(endsAt, wallLayer[k], walls[k * 4 + 2], walls[k * 4 + 3], k);
    }
    // Coarse 50 m cell index of which groups' roads exist nearby, so per-wall checks skip distant groups.
    // Rasterize per edge segment (not per union polygon bbox, which spans 500x250 km on statewide networks!).
    const GCELL = 50;
    const grpCells = new Map<number, number[]>();
    for (const ei of regionEdges!.get(cellKey(reg.ci, reg.cj)) ?? []) {
      const e = graph.edges[ei];
      const g = groupOf[ei];
      const pad = e.width / 2 + 2 + (soft?.width ?? 0);
      for (let i = 1; i < e.points.length; i++) {
        const a = e.points[i - 1], b = e.points[i];
        const x0 = Math.min(a.x, b.x) - pad, x1 = Math.max(a.x, b.x) + pad;
        const z0 = Math.min(a.z, b.z) - pad, z1 = Math.max(a.z, b.z) + pad;
        for (let ci = Math.floor(x0 / GCELL); ci <= Math.floor(x1 / GCELL); ci++) {
          for (let cj = Math.floor(z0 / GCELL); cj <= Math.floor(z1 / GCELL); cj++) {
            const ck = cellKey(ci, cj);
            const list = grpCells.get(ck);
            if (!list) grpCells.set(ck, [g]);
            else if (!list.includes(g)) list.push(g);
          }
        }
      }
    }
    const boxes: StaticBox[] = [];
    for (let k = 0; k < n; k++) {
      if (k > 0 && k % BOX_BATCH === 0) yield BOX_BATCH * BOX_COST;
      const l = wallLayer[k];
      const own = { inside: (x: number, z: number): boolean => insideAt(l, x, z) };
      const ax = walls[k * 4], az = walls[k * 4 + 1], bx = walls[k * 4 + 2], bz = walls[k * 4 + 3];
      const y1 = wy[k * 2], y2 = wy[k * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-6 || !Number.isFinite(y1 + y2)) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      let nx = -tz, nz = tx;
      if (own.inside(mx + nx * 0.05, mz + nz * 0.05)) { nx = -nx; nz = -nz; }
      const prev = endsAt.get(l)?.get(ax)?.get(az), next = startsAt.get(l)?.get(bx)?.get(bz);
      const back = prev !== undefined && (ax - walls[prev * 4]) * nx + (az - walls[prev * 4 + 1]) * nz > 0 ? WALL_HALF : 0;
      const ahead = next !== undefined && (walls[next * 4 + 2] - bx) * nx + (walls[next * 4 + 3] - bz) * nz < 0 ? WALL_HALF : 0;
      // other groups whose road may lie within a box's reach of this wall
      const x0 = Math.min(ax, bx) - 2, x1 = Math.max(ax, bx) + 2, z0 = Math.min(az, bz) - 2, z1 = Math.max(az, bz) + 2;
      const others: number[] = [];
      for (let ci = Math.floor(x0 / GCELL); ci <= Math.floor(x1 / GCELL); ci++) {
        for (let cj = Math.floor(z0 / GCELL); cj <= Math.floor(z1 / GCELL); cj++) {
          for (const m of grpCells.get(cellKey(ci, cj)) ?? []) {
            if (m !== l && !others.includes(m)) others.push(m);
          }
        }
      }
      const samples = Math.max(3, Math.ceil(len / THIN_STEP) + 1);
      // Trim vertical reach when this wall's interior runs underneath an upper road (so a lower ramp's wall never
      // pokes up through an upper motorway deck) or hangs over a lower road. If less than 0.7 m remains under the
      // upper deck, omit the box: a shorter wall acts as a climbable ramp, and this wall sits inside the upper group.
      let maxAbove = LAYERED_WALL_HEIGHT - LAYERED_WALL_BELOW;
      let maxBelow = LAYERED_WALL_BELOW;
      if (others.length) {
        const inset = Math.min(0.3, len / 4);
        for (let i = 0; i < samples; i++) {
          const u = inset + ((len - 2 * inset) * i) / (samples - 1);
          const wx = ax + tx * u, wz = az + tz * u;
          const yl = y1 + (y2 - y1) * (u / len);
          for (const m of others) {
            if (!insideAt(m, wx, wz) || nearEdgeAt(m, wx, wz, OPEN_EDGE)) continue;
            const ym = heightAt(m, wx, wz);
            if (Number.isNaN(ym)) continue;
            if (ym - yl > OPEN_DY) maxAbove = Math.min(maxAbove, ym - yl - 0.05);
            else if (yl - ym > OPEN_DY) maxBelow = Math.min(maxBelow, Math.max(0.05, yl - (ym + 1.5)));
          }
        }
      }
      if (maxAbove < 0.7) continue;
      const pokes = (half: number): boolean => {
        const d = 2 * half + 0.02;
        const inset = Math.min(0.3, len / 4);
        for (let i = 0; i < samples; i++) {
          const u = inset + ((len - 2 * inset) * i) / (samples - 1);
          const x = ax + tx * u + nx * d, z = az + tz * u + nz * d;
          if (own.inside(x, z)) return true;
          for (const m of others) {
            if (!insideAt(m, x, z)) continue;
            const dy = heightAt(m, x, z) - (y1 + (y2 - y1) * (u / len));
            if (dy > -(maxBelow + 1.6) && dy < maxAbove) return true;
          }
        }
        return false;
      };
      const half = THIN_HALVES.find((h) => !pokes(h)) ?? THIN_HALVES[THIN_HALVES.length - 1];
      const shift = (ahead - back) / 2;
      const dy = y2 - y1;
      const pitch = Math.atan2(dy, len);
      const yaw = Math.atan2(-tz, tx);
      const wallH = maxAbove + maxBelow;
      // yaw about +y, then pitch about the box's own z (its x axis then climbs along the wall)
      const sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2), sp = Math.sin(pitch / 2), cp = Math.cos(pitch / 2);
      boxes.push({
        center: {
          x: mx + tx * shift + nx * half,
          y: (y1 + y2) / 2 + (shift * dy) / len + (maxAbove - maxBelow) / 2,
          z: mz + tz * shift + nz * half,
        },
        halfExtents: { x: Math.hypot(len, dy) / 2 + (ahead + back) / 2, y: wallH / 2, z: half },
        rotation: { x: sy * sp, y: sy * cp, z: cy * sp, w: cy * cp },
      });
    }
    // a caller that could not wait built them meanwhile: the same boxes, keep the ones handed out
    return (reg.boxes ??= boxes);
  }
  let globalBoxes: StaticBox[] | null = null;
  /** All regions' wall boxes (builds every region: tools and tests only; the city loads them per chunk). */
  const layeredWallBoxes = (): StaticBox[] => (globalBoxes ??= allRegions().flatMap(regionWallBoxes));

  /** Mesh parts per edge and per node, kept once built (a long edge crosses many regions). */
  const edgeMeshes = new Map<number, ReturnType<typeof makeMesh>>();
  const nodeMeshes = new Map<number, ReturnType<typeof makeMesh>>();
  /** Surface triangles whose centroid lies in the region, from the parts of the edges and nodes that reach it. */
  function regionMesh(reg: Region): NonNullable<Region['mesh']> {
    return reg.mesh ?? drain(regionMeshSteps(reg));
  }
  function* regionMeshSteps(reg: Region): Generator<number, NonNullable<Region['mesh']>> {
    if (reg.mesh) return reg.mesh;
    if (!regionEdges) fileEdgesAndNodes();
    const key = cellKey(reg.ci, reg.cj);
    const x0 = reg.ci * regionM, z0 = reg.cj * regionM, x1 = x0 + regionM, z1 = z0 + regionM;
    const pos: number[] = [], idx: number[] = [], grp: number[] = [];
    const sIdx: number[] = [], sGrp: number[] = []; // the soft strips, put after the road
    // triangles filed in a neighbour square that still overlap this one (review PR12 round 3: the plain ground needs
    // them, and building the neighbour region for them cost about 1.1 s at the Seattle start)
    const oPos: number[] = [], oIdx: number[] = [];
    const take = (m: ReturnType<typeof makeMesh>): void => {
      const remap = new Map<number, number>();
      const P = m.positions;
      for (let t = 0; t < m.indices.length; t += 3) {
        const a = m.indices[t], b = m.indices[t + 1], c = m.indices[t + 2];
        const mx = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, mz = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
        if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) {
          const lx = Math.min(P[a * 3], P[b * 3], P[c * 3]), hx = Math.max(P[a * 3], P[b * 3], P[c * 3]);
          const lz = Math.min(P[a * 3 + 2], P[b * 3 + 2], P[c * 3 + 2]), hz = Math.max(P[a * 3 + 2], P[b * 3 + 2], P[c * 3 + 2]);
          if (hx < x0 || lx > x1 || hz < z0 || lz > z1) continue;
          for (const v of [a, b, c]) { oIdx.push(oPos.length / 3); oPos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
          continue;
        }
        for (const v of [a, b, c]) {
          let nv = remap.get(v);
          if (nv === undefined) { nv = pos.length / 3; remap.set(v, nv); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
          (m.strip[t / 3] ? sIdx : idx).push(nv);
        }
        (m.strip[t / 3] ? sGrp : grp).push(m.groups[t / 3]);
      }
    };
    for (const i of regionEdges!.get(key) ?? []) {
      let m = edgeMeshes.get(i);
      if (!m) {
        edgeMeshes.set(i, (m = makeMesh([i], [])));
        yield graph.edges[i].points.length * EDGE_MESH_COST;
      }
      take(m);
    }
    for (let k = 0; k < joined.length; k++) {
      const [ax0, az0, ax1, az1] = joined[k].box, C = AREA_MESH_M;
      if (ax1 + C >= x0 && ax0 - C <= x1 && az1 + C >= z0 && az0 - C <= z1) take(areaMeshOf(k));
    }
    for (const n of regionNodes!.get(key) ?? []) {
      let m = nodeMeshes.get(n);
      if (!m) {
        nodeMeshes.set(n, (m = makeMesh([], [n])));
        yield NODE_MESH_COST;
      }
      take(m);
    }
    if (reg.mesh) return reg.mesh; // a caller that could not wait built it meanwhile: the same mesh
    reg.overlap = { positions: new Float32Array(oPos), indices: new Uint32Array(oIdx) };
    const roadIndices = idx.length;
    for (const v of sIdx) idx.push(v);
    for (const g of sGrp) grp.push(g);
    return (reg.mesh = { positions: new Float32Array(pos), indices: new Uint32Array(idx), groups: new Int32Array(grp), roadIndices });
  }

  const onRoad = soft ? createOnRoad(graph) : null;
  /** Soft edges: the lines at the road edges of a region (see `edgeLines`). */
  function regionLines(reg: Region): Float32Array {
    if (reg.edgeLines) return reg.edgeLines;
    const out: number[] = [];
    const w = reg.walls, wy = reg.wallY;
    for (let k = 0; k < w.length / 4; k++) {
      const x = (w[k * 4] + w[k * 4 + 2]) / 2, z = (w[k * 4 + 1] + w[k * 4 + 3]) / 2, y = (wy[k * 2] + wy[k * 2 + 1]) / 2;
      const L = Math.hypot(w[k * 4 + 2] - w[k * 4], w[k * 4 + 3] - w[k * 4 + 1]) || 1;
      const nx = (-(w[k * 4 + 3] - w[k * 4 + 1]) / L) * 0.3, nz = ((w[k * 4 + 2] - w[k * 4]) / L) * 0.3;
      // a wall at the edge of a road: the road is 0.3 m away on one side (behind a strip it is 1.5 m or more away)
      if (!onRoad!({ x: x + nx, y, z: z + nz }) && !onRoad!({ x: x - nx, y, z: z - nz })) continue;
      out.push(w[k * 4], wy[k * 2], w[k * 4 + 1], w[k * 4 + 2], wy[k * 2 + 1], w[k * 4 + 3]);
    }
    const x0 = reg.ci * regionM, z0 = reg.cj * regionM;
    for (const i of regionEdges!.get(cellKey(reg.ci, reg.cj)) ?? []) {
      const c = soft!.curb(i);
      for (let k = 0; k < c.length; k += 4) {
        const mx = (c[k] + c[k + 2]) / 2, mz = (c[k + 1] + c[k + 3]) / 2;
        if (mx < x0 || mx >= x0 + regionM || mz < z0 || mz >= z0 + regionM) continue;
        const y1 = heightAt(groupOf[i], c[k], c[k + 1]), y2 = heightAt(groupOf[i], c[k + 2], c[k + 3]);
        if (Number.isFinite(y1 + y2)) out.push(c[k], y1, c[k + 1], c[k + 2], y2, c[k + 3]);
      }
    }
    return (reg.edgeLines = new Float32Array(out));
  }

  /** The medians' look: cells whose middle lies in the region. */
  function regionMedian(reg: Region): { positions: Float32Array; indices: Uint32Array; grassIndices: number } {
    const pos: number[] = [], idx: number[] = [];
    const tops = (regionEdges!.get(cellKey(reg.ci, reg.cj)) ?? []).map((i) => soft!.medianTop(i, (x, z) => heightAt(groupOf[i], x, z)));
    let grassIndices = 0;
    for (const kind of ['grass', 'brick'] as const) {
      for (const top of tops) {
        const c = top[kind];
        for (let k = 0; k < c.length; k += 12) {
          if (cellOf((c[k] + c[k + 6]) / 2) !== reg.ci || cellOf((c[k + 2] + c[k + 8]) / 2) !== reg.cj) continue;
          const v = pos.length / 3;
          for (let m = 0; m < 12; m++) pos.push(c[k + m]);
          // facing up, whichever way round the cell lies
          const up = (c[k + 5] - c[k + 2]) * (c[k + 6] - c[k]) - (c[k + 3] - c[k]) * (c[k + 8] - c[k + 2]) > 0;
          idx.push(...(up ? [v, v + 1, v + 2, v, v + 2, v + 3] : [v, v + 2, v + 1, v, v + 3, v + 2]));
        }
      }
      if (kind === 'grass') grassIndices = idx.length;
    }
    return { positions: new Float32Array(pos), indices: new Uint32Array(idx), grassIndices };
  }

  /**
   * What `region` hands out, built in steps. `warm`: the rings of the 8 squares around it come first, each in steps
   * of its own (the heights, walls and boxes of this square ask for some of them, and would build them in one go).
   */
  function* regionDataSteps(ci: number, cj: number, warm: boolean) {
    if (!regionPieces.has(cellKey(ci, cj))) return null;
    const reg = yield* regionAtSteps(ci, cj);
    if (warm) {
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) yield* regionAtSteps(ci + di, cj + dj);
    }
    const m = yield* regionMeshSteps(reg);
    const { roadIndices, ...road } = m;
    const walls = reg.walls; // builds them
    yield walls.length * WALL_COST;
    const boxes = yield* regionWallBoxesSteps(reg);
    const edgeLines = soft ? regionLines(reg) : null;
    yield walls.length * LINE_COST;
    return {
      ...road, boxes, walls, wallY: reg.wallY, overlap: reg.overlap,
      ...(soft ? { roadIndices, edgeLines: edgeLines! } : {}),
      ...(opts.softStrip?.medians && soft ? { median: regionMedian(reg) } : {}),
    };
  }

  function layeredColliders(world: PhysicsWorld): void {
    const s = surface();
    world.addStaticTrimesh(s.positions, s.indices);
    world.addStaticBoxes(layeredWallBoxes(), { friction: 0 });
  }

  return {
    get polygons() { return layered ? allPolygons().polygons : polygons; },
    drawPolygons: layered ? undefined : () => drawParts.map((poly) => poly.map((r) => r.map(([x, z]): Vec3 => ({ x, y: 0, z })))),
    get polygonLayer() { return layered ? allPolygons().polygonLayer : polygonLayer; },
    get polygonGroup() { return layered ? allPolygons().polygonGroup : polygonGroup; },
    edgeGroup: groupOf,
    get walls() { return layered ? allWalls().walls : flatWalls; },
    get wallY() { return wallYOf(); },
    surface,
    wallBoxes: layered ? layeredWallBoxes : undefined,
    regionSize: layered ? regionM : undefined,
    region: layered ? (ci: number, cj: number) => drain(regionDataSteps(ci, cj, false)) : undefined,
    regionSteps: layered ? (ci: number, cj: number) => regionDataSteps(ci, cj, true) : undefined,
    regionKeys: layered ? () => [...regionCells.values()] : undefined,
    areaGroups: layered && opts.areas ? areaGroups : undefined,
    surfaceHeight,
    onRoad: onRoad ?? undefined,
    curbRise: curbed ? (p) => { const s = heightAndGroup(p); return s ? soft!.rise(s.g, p.x, p.z) : 0; } : undefined,
    contains,
    nearestValidPose,
    addColliders(world) {
      if (layered) return layeredColliders(world);
      const walls = flatWalls;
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
