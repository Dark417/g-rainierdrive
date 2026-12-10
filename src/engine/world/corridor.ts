import polygonClipping, { type MultiPolygon, type Polygon, type Ring } from 'polygon-clipping';
import type { PhysicsWorld, Pose, Vec3 } from '../sim';
import { ribbon } from './offset';
import type { RoadGraph } from './roadgraph';

/** Design Doc 4.5: what the world allows a vehicle to do. Cars use the corridor. */
export interface WorldConstraint {
  contains(p: Vec3, margin?: number): boolean;
  nearestValidPose(p: Vec3): Pose;
  addColliders(world: PhysicsWorld): void;
}

/** Tasks.md "P1 通用约定" 3: the drivable road surface and its walls. */
export interface Corridor extends WorldConstraint {
  /** Each entry = [outer ring, ...holes]; rings are open (first point not repeated), y = 0. */
  readonly polygons: Vec3[][][];
  /** Wall segments as x1, z1, x2, z2, one after another: every edge of every ring. */
  readonly walls: Float32Array;
}

const JOINT_SIDES = 12;
const SIMPLIFY_TOL = 0.3;
const MIN_HOLE_AREA = 20;
const BAND = 20;
const SPAWN_Y = 1;
const END_CLEARANCE = 3;
// Design doc R4: one big union is slow and polygon-clipping throws on it ("Unable to find segment in SweepLine tree"),
// so the union runs per 500 m cell, each result clipped to its cell; a cell whose union throws is split in 4.
// Grid lines sit at GRID_OFFSET + k * MIN_CELL so that no 1 cm-rounded input vertex lies on one.
const CELL = 500;
const MIN_CELL = CELL / 16;
const GRID_OFFSET = 0.005;

const round = (v: number) => Math.round(v * 100) / 100;
const onGrid = (v: number) => {
  const k = (v - GRID_OFFSET) / MIN_CELL;
  return Math.abs(k - Math.round(k)) * MIN_CELL < 1e-6;
};

function toRing(pts: { x: number; z: number }[]): Ring {
  const r: Ring = pts.map((p) => [round(p.x), round(p.z)]);
  r.push([r[0][0], r[0][1]]);
  return r;
}

function ngon(c: Vec3, radius: number): Ring {
  const pts = [];
  for (let i = 0; i < JOINT_SIDES; i++) {
    const a = (i / JOINT_SIDES) * Math.PI * 2;
    pts.push({ x: c.x + Math.cos(a) * radius, z: c.z + Math.sin(a) * radius });
  }
  return toRing(pts);
}

function segmentsCross(a: Ring[number], b: Ring[number], c: Ring[number], d: Ring[number]): boolean {
  const o = (p: Ring[number], q: Ring[number], r: Ring[number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** True when two non-adjacent edges of the closed ring cross. */
function selfIntersects(r: Ring): boolean {
  const n = r.length - 1;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(r[i], r[i + 1], r[j], r[j + 1])) return true;
    }
  }
  return false;
}

/**
 * The surface of one edge. A ribbon that crosses itself (closed loops, kinks, folds) is
 * replaced by one quad per segment plus an n-gon at each inner vertex, which is always simple.
 */
function edgeSurface(pts: Vec3[], half: number): Polygon[] {
  const r = ribbon(pts, half);
  if (r.length < 3) return [];
  const ring = toRing(r);
  if (!selfIntersects(ring)) return [[ring]];
  const out: Polygon[] = [];
  for (let i = 1; i < pts.length; i++) {
    const q = ribbon([pts[i - 1], pts[i]], half);
    if (q.length >= 3) out.push([toRing(q)]);
    if (i < pts.length - 1) out.push([ngon(pts[i], half)]);
  }
  return out;
}

type P2 = [number, number];

function perpDist(p: P2, a: P2, b: P2): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = Math.hypot(dx, dz);
  if (l === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  return Math.abs(dx * (a[1] - p[1]) - dz * (a[0] - p[0])) / l;
}

function dp(pts: P2[], lo: number, hi: number, keep: boolean[]): void {
  let best = -1;
  let bestD = SIMPLIFY_TOL;
  for (let i = lo + 1; i < hi; i++) {
    const d = perpDist(pts[i], pts[lo], pts[hi]);
    if (d > bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best < 0) return;
  keep[best] = true;
  dp(pts, lo, best, keep);
  dp(pts, best, hi, keep);
}

/** Douglas-Peucker on a closed ring (input repeats the first point); returns an open ring. Points on grid lines are kept. */
function simplifyRing(ring: Ring): P2[] {
  const pts = ring.slice(0, -1) as P2[];
  if (pts.length <= 3) return pts;
  let far = 1;
  let farD = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]);
    if (d > farD) {
      farD = d;
      far = i;
    }
  }
  const closed = [...pts, pts[0]];
  const keep = closed.map((p, i) => i === 0 || i === far || i === closed.length - 1 || onGrid(p[0]) || onGrid(p[1]));
  const anchors = keep.flatMap((k, i) => (k ? [i] : []));
  for (let i = 1; i < anchors.length; i++) dp(closed, anchors[i - 1], anchors[i], keep);
  return pts.filter((_, i) => keep[i]);
}

function area(r: P2[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i];
    const b = r[(i + 1) % r.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}

/** Band index: segment ids (x1, z1, x2, z2 packed) per 20 m row of z. */
function addToBands(bands: Map<number, number[]>, segs: ArrayLike<number>): void {
  for (let s = 0; s < segs.length / 4; s++) {
    const z1 = segs[s * 4 + 1];
    const z2 = segs[s * 4 + 3];
    for (let b = Math.floor(Math.min(z1, z2) / BAND); b <= Math.floor(Math.max(z1, z2) / BAND); b++) {
      let list = bands.get(b);
      if (!list) bands.set(b, (list = []));
      list.push(s);
    }
  }
}

function yawToward(dx: number, dz: number): Pose['rotation'] {
  // Identity faces north (-z); a turn by yaw about +y maps (0, 0, -1) to (-sin yaw, 0, -cos yaw).
  const yaw = Math.atan2(-dx, -dz);
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}

/** Road graph -> one drivable surface (union of ribbons and junction patches) with walls on every ring edge. */
export function buildCorridor(graph: RoadGraph): Corridor {
  const pieces: Polygon[] = [];
  const degree = new Map<number, number>();
  const maxHalf = new Map<number, number>();
  for (const e of graph.edges) {
    pieces.push(...edgeSurface(e.points, e.width / 2));
    for (const n of [e.from, e.to]) {
      degree.set(n, (degree.get(n) ?? 0) + 1);
      maxHalf.set(n, Math.max(maxHalf.get(n) ?? 0, e.width / 2));
    }
  }
  // Ribbons end in flat caps, so any node where 2+ edge ends meet leaves a wedge gap on the outer side of the turn.
  for (const [id, d] of degree) if (d >= 2) pieces.push([ngon(graph.nodes.get(id)!.pos, maxHalf.get(id)!)]);

  const boxes = pieces.map((poly) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; // prettier-ignore
    for (const [x, z] of poly[0]) {
      x0 = Math.min(x0, x);
      z0 = Math.min(z0, z);
      x1 = Math.max(x1, x);
      z1 = Math.max(z1, z);
    }
    return [x0, z0, x1, z1];
  });
  const cells = new Map<string, number[]>();
  boxes.forEach(([x0, z0, x1, z1], i) => {
    for (let cx = Math.floor((x0 - GRID_OFFSET) / CELL); cx <= Math.floor((x1 - GRID_OFFSET) / CELL); cx++) {
      for (let cz = Math.floor((z0 - GRID_OFFSET) / CELL); cz <= Math.floor((z1 - GRID_OFFSET) / CELL); cz++) {
        const key = `${cx},${cz}`;
        let list = cells.get(key);
        if (!list) cells.set(key, (list = []));
        list.push(i);
      }
    }
  });

  // A leaf is a cell whose union succeeded. `contains` tests only the rings of the point's leaf, cut edges included,
  // so a slightly different cut on the two sides of a grid line can never flip inside/outside.
  interface Leaf {
    x0: number;
    z0: number;
    size: number;
    polys: MultiPolygon;
    segs: number[];
    bands: Map<number, number[]>;
  }
  const leaves = new Map<string, Leaf[]>();
  const unionCell = (key: string, x0: number, z0: number, size: number, ids: number[]): void => {
    const mine = ids.filter((i) => boxes[i][0] < x0 + size && boxes[i][2] > x0 && boxes[i][1] < z0 + size && boxes[i][3] > z0);
    if (mine.length === 0) return;
    // Work in cell-local coordinates: small magnitudes keep polygon-clipping out of its precision trouble.
    const local = (poly: Polygon): Polygon => poly.map((r) => r.map(([x, z]) => [x - x0, z - z0] as [number, number]));
    const square: Polygon = [[[0, 0], [size, 0], [size, size], [0, size], [0, 0]]];
    let polys: MultiPolygon;
    try {
      const u = polygonClipping.union(local(pieces[mine[0]]), ...mine.slice(1).map((i) => local(pieces[i])));
      polys = polygonClipping.intersection(u, square).map((poly) => poly.map((r) => r.map(([x, z]) => [x + x0, z + z0] as [number, number])));
    } catch (err) {
      if (size <= MIN_CELL) throw err;
      const h = size / 2;
      for (const [dx, dz] of [[0, 0], [h, 0], [0, h], [h, h]]) unionCell(key, x0 + dx, z0 + dz, h, mine);
      return;
    }
    let list = leaves.get(key);
    if (!list) leaves.set(key, (list = []));
    list.push({ x0, z0, size, polys, segs: [], bands: new Map() });
  };
  for (const [key, ids] of cells) {
    const [cx, cz] = key.split(',').map(Number);
    unionCell(key, GRID_OFFSET + cx * CELL, GRID_OFFSET + cz * CELL, CELL, ids);
  }

  const polygons: Vec3[][][] = [];
  const wallSegs: number[] = [];
  for (const list of leaves.values()) {
    for (const leaf of list) {
      for (const poly of leaf.polys) {
        const rings: Vec3[][] = [];
        poly.forEach((ring, k) => {
          const s = simplifyRing(ring);
          if (s.length < 3 || (k > 0 && (rings.length === 0 || area(s) < MIN_HOLE_AREA))) return;
          rings.push(s.map(([x, z]) => ({ x, y: 0, z })));
          for (let i = 0; i < s.length; i++) {
            const a = s[i];
            const b = s[(i + 1) % s.length];
            leaf.segs.push(a[0], a[1], b[0], b[1]);
            // A segment along a grid line is a cut between two cells, not a wall.
            if ((a[0] === b[0] && onGrid(a[0])) || (a[1] === b[1] && onGrid(a[1]))) continue;
            wallSegs.push(a[0], a[1], b[0], b[1]);
          }
        });
        if (rings.length) polygons.push(rings);
      }
      addToBands(leaf.bands, leaf.segs);
    }
  }
  const walls = new Float32Array(wallSegs);
  const wallBands = new Map<number, number[]>();
  addToBands(wallBands, walls);

  function inside(px: number, pz: number): boolean {
    const key = `${Math.floor((px - GRID_OFFSET) / CELL)},${Math.floor((pz - GRID_OFFSET) / CELL)}`;
    const leaf = leaves.get(key)?.find((l) => px >= l.x0 && px < l.x0 + l.size && pz >= l.z0 && pz < l.z0 + l.size);
    if (!leaf) return false;
    const w = leaf.segs;
    let odd = false;
    for (const s of leaf.bands.get(Math.floor(pz / BAND)) ?? []) {
      const x1 = w[s * 4];
      const z1 = w[s * 4 + 1];
      const x2 = w[s * 4 + 2];
      const z2 = w[s * 4 + 3];
      if (z1 > pz !== z2 > pz && px < x1 + ((pz - z1) / (z2 - z1)) * (x2 - x1)) odd = !odd;
    }
    return odd;
  }

  function wallDistanceAtLeast(px: number, pz: number, margin: number): boolean {
    for (let b = Math.floor((pz - margin) / BAND); b <= Math.floor((pz + margin) / BAND); b++) {
      for (const s of wallBands.get(b) ?? []) {
        const ax = walls[s * 4];
        const az = walls[s * 4 + 1];
        const dx = walls[s * 4 + 2] - ax;
        const dz = walls[s * 4 + 3] - az;
        const l2 = dx * dx + dz * dz;
        const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
        if (Math.hypot(px - ax - u * dx, pz - az - u * dz) < margin) return false;
      }
    }
    return true;
  }

  return {
    polygons,
    walls,
    contains(p, margin = 0) {
      return inside(p.x, p.z) && (margin <= 0 || wallDistanceAtLeast(p.x, p.z, margin));
    },
    nearestValidPose(p) {
      const { edge, t } = graph.nearestEdge(p);
      const pts = edge.points;
      const lens = [0];
      for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      const total = lens[lens.length - 1];
      // Keep clear of the edge ends: a dead end has a wall across its cap.
      const clear = Math.min(END_CLEARANCE, total / 2);
      const s = Math.max(clear, Math.min(total - clear, t * total));
      let i = 1;
      while (i < pts.length - 1 && lens[i] < s) i++;
      const a = pts[i - 1];
      const b = pts[i];
      const seg = lens[i] - lens[i - 1];
      const u = seg === 0 ? 0 : (s - lens[i - 1]) / seg;
      return {
        position: { x: a.x + (b.x - a.x) * u, y: SPAWN_Y, z: a.z + (b.z - a.z) * u },
        rotation: yawToward(b.x - a.x, b.z - a.z),
      };
    },
    addColliders() {
      throw new Error('Corridor.addColliders arrives with P1-7');
    },
  };
}
