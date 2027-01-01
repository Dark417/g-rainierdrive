// Tasks P1-3, P2-2. Road graph from the OSM JSON: way splitting, nearest queries, Dijkstra route; heights optional.
import type { createEnu } from '../geo';
import type { Vec3 } from '../sim';
import { applyProfile, CLEARANCE, findCrossings, interp, MinHeap, sampleDistances } from './profile';

/** Height samples per way id: every `step` m along the way plus its end, in decimetres (data/loop-heights.json). */
export interface LoopHeightsJson { meta: { step: number; source: string; fetchedAt: string }; ways: Record<string, number[]> }

export interface LoopRoadsJson {
  meta: { source: string; fetchedAt: string; origin: [number, number]; gridBbox: [number, number, number, number] };
  nodes: Record<string, [number, number]>;
  ways: {
    id: number; name: string; ref: string; highway: string;
    lanes: number | null; oneway: boolean; bridge: boolean; tunnel: boolean; covered: boolean; layer?: number;
    /** Carriageway width, m, and shoulders, when OSM has them (P10-F10-T1; absent in data made before it). */
    width?: number; shoulder?: 'both' | 'left' | 'right' | 'no';
    nodes: number[];
  }[];
}

export interface RoadEdge {
  id: number; from: number; to: number;
  points: Vec3[];
  length: number;
  name: string; ref: string; highway: string;
  lanes: number; oneway: boolean; width: number;
  bridge: boolean; tunnel: boolean; covered: boolean;
  layer: number;
  /** Where OSM says there is a shoulder, seen in the direction of `points`; absent = not mapped. */
  shoulder?: 'both' | 'left' | 'right' | 'no';
}

export interface RoadGraph {
  nodes: Map<number, { id: number; pos: Vec3 }>;
  edges: RoadEdge[];
  /**
   * `t` is 0..1 along the edge by length. With heights, `dist` = plan distance + |p.y - road surface y|.
   * `planar`: p.y is unknown (a lat/lon has no altitude): the plan distance alone decides.
   */
  nearestEdge(p: Vec3, opts?: { planar?: boolean }): { edge: RoadEdge; t: number; dist: number };
  /** Edges that may touch the box, in edge order: every edge with a segment in it, and some from up to 200 m around it. */
  edgesNear(x0: number, z0: number, x1: number, z1: number): RoadEdge[];
  /** Id of the graph node closest to p. */
  nearestNode(p: Vec3): number;
  /** Node ids from `fromNode` to `toNode` (shortest by length, oneway respected); [] when unreachable. */
  route(fromNode: number, toNode: number): number[];
}

const LANE_WIDTH = 3.5;
/** A 1-lane road gets its lane plus shoulders: at 3.5 m an angled car wedged in link roads (playtest P1 F1). */
const ONE_LANE_WIDTH = 5.5;
const CELL = 200;

/** A mapped width counts only when it fits the lanes: 2.7 to 5.5 m each (a single lane up to 8 m); anything else is a typo or another unit. */
function roadWidth(lanes: number, mapped: number | undefined): number {
  if (mapped !== undefined && mapped >= lanes * 2.7 && mapped <= Math.max(8, lanes * 5.5)) return Math.max(ONE_LANE_WIDTH, mapped);
  return lanes === 1 ? ONE_LANE_WIDTH : lanes * LANE_WIDTH;
}

function defaultLanes(highway: string, oneway: boolean): number {
  if (highway.endsWith('_link')) return 1;
  switch (highway) {
    case 'motorway': return 3;
    case 'trunk':
    case 'primary': return oneway ? 2 : 4;
    default: return 2;
  }
}

/** Closest point on segment a-b to p: parameter s in 0..1 and distance. */
function nearOnSeg(p: Vec3, a: Vec3, b: Vec3): { s: number; d: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return { s, d: Math.hypot(p.x - (a.x + s * dx), p.z - (a.z + s * dz)) };
}

/** So many rings of cells a search walks whole (10 km), none when it starts farther out; after that it looks only at the cells that hold something. */
const WALK_RINGS = 50;

/** Uniform grid of item ids; query expands ring by ring until no unseen cell can beat the best hit. */
class Grid {
  private cells = new Map<number, number[]>();
  private minX = Infinity; private maxX = -Infinity; private minZ = Infinity; private maxZ = -Infinity;
  /** A number, not a string (P15-F1-T5): cells of 200 m, 2^20 of them each way. */
  private key(i: number, j: number): number { return (i + 2 ** 20) * 2 ** 21 + (j + 2 ** 20); }
  /** For `within`: the call that last met each id (no Set per call). Ids are small whole numbers from 0. */
  private met: number[] = [];
  private call = 0;
  add(id: number, x0: number, z0: number, x1: number, z1: number): void {
    this.minX = Math.min(this.minX, x0); this.maxX = Math.max(this.maxX, x1);
    this.minZ = Math.min(this.minZ, z0); this.maxZ = Math.max(this.maxZ, z1);
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const k = this.key(i, j);
        const c = this.cells.get(k);
        if (c) c.push(id); else this.cells.set(k, [id]);
      }
    }
  }
  /** Ids filed in the cells the box touches, ascending, each once. */
  within(x0: number, z0: number, x1: number, z1: number): number[] {
    const ids: number[] = [], met = this.met, call = ++this.call;
    let sorted = true;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const c = this.cells.get(this.key(i, j));
        if (!c) continue;
        for (let k = 0; k < c.length; k++) {
          const id = c[k];
          if (met[id] === call) continue;
          met[id] = call;
          if (ids.length > 0 && id < ids[ids.length - 1]) sorted = false;
          ids.push(id);
        }
      }
    }
    return sorted ? ids : ids.sort((a, b) => a - b);
  }
  /** `dist(id)` returns the exact distance from p to the item; the closest item id (or -1) is returned. */
  nearest(p: Vec3, dist: (id: number) => number): number {
    const ci = Math.floor(p.x / CELL);
    const cj = Math.floor(p.z / CELL);
    const maxR = Math.ceil(Math.max(this.maxX - p.x, p.x - this.minX, this.maxZ - p.z, p.z - this.minZ) / CELL) + 1;
    let best = -1;
    let bestD = Infinity;
    const visit = (i: number, j: number): void => {
      const c = this.cells.get(this.key(i, j));
      if (!c) return;
      for (const id of c) {
        const d = dist(id);
        if (d < bestD) { bestD = d; best = id; }
      }
    };
    // Rings closer than the grid's bounds hold no cell: start at the first one that can (a point far from every road,
    // e.g. a statewide teleport on the Seattle-only corridor, used to walk every empty ring).
    const gap = Math.max(this.minX - p.x, p.x - this.maxX, this.minZ - p.z, p.z - this.maxZ, 0);
    const r0 = Math.max(0, Math.floor(gap / CELL) - 1), r1 = r0 > WALK_RINGS ? r0 : r0 + WALK_RINGS;
    for (let r = r0; r < Math.min(r1, maxR + 1); r++) {
      if (bestD <= (r - 1) * CELL) break;
      // only the ring's own cells, in the order a full sweep (i, then j ascending) meets them
      for (let i = ci - r; i <= ci + r; i++) {
        if (i === ci - r || i === ci + r) for (let j = cj - r; j <= cj + r; j++) visit(i, j);
        else { visit(i, cj - r); if (r > 0) visit(i, cj + r); }
      }
    }
    if (r1 > maxR || bestD <= (r1 - 1) * CELL) return best;
    // Wider rings are long and nearly empty (8 s for a point 1,000 km away): go on with the filled cells alone, in the same order.
    const rings = new Map<number, [number, number][]>();
    for (const k of this.cells.keys()) {
      const i = Math.floor(k / 2 ** 21) - 2 ** 20, j = (k % 2 ** 21) - 2 ** 20;
      const r = Math.max(Math.abs(i - ci), Math.abs(j - cj));
      if (r < r1) continue;
      const ring = rings.get(r);
      if (ring) ring.push([i, j]); else rings.set(r, [[i, j]]);
    }
    for (const r of [...rings.keys()].sort((a, b) => a - b)) {
      if (bestD <= (r - 1) * CELL) break;
      for (const [i, j] of rings.get(r)!.sort((a, b) => a[0] - b[0] || a[1] - b[1])) visit(i, j);
    }
    return best;
  }
}

const CLASS_ORDER = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential'];
const classRank = (highway: string): number => {
  const i = CLASS_ORDER.indexOf(highway.replace(/_link$/, ''));
  return i < 0 ? CLASS_ORDER.length : i;
};

/**
 * OSM ramps usually have no name or ref; the HUD would show nothing on them. Each unnamed `*_link` edge takes the
 * ref (else the name) of the highest-class labelled edge reachable through a chain of unnamed links; ties by edge id.
 * (Ported from phase/P1 6437753.)
 */
function labelUnnamedLinks(edges: RoadEdge[]): void {
  const unnamed = (e: RoadEdge): boolean => e.name === '' && e.ref === '' && e.highway.endsWith('_link');
  const atNode = new Map<number, RoadEdge[]>();
  for (const e of edges) {
    for (const n of e.from === e.to ? [e.from] : [e.from, e.to]) {
      let l = atNode.get(n);
      if (!l) atNode.set(n, (l = []));
      l.push(e);
    }
  }
  const todo = new Set(edges.filter(unnamed));
  const sources = edges.filter((e) => !todo.has(e) && (e.name !== '' || e.ref !== ''));
  sources.sort((a, b) => classRank(a.highway) - classRank(b.highway) || a.id - b.id);
  for (const src of sources) {
    const queue = [src.from, src.to];
    while (queue.length) {
      for (const e of atNode.get(queue.pop()!) ?? []) {
        if (!todo.has(e)) continue;
        todo.delete(e);
        if (src.ref !== '') e.ref = src.ref;
        else e.name = src.name;
        queue.push(e.from, e.to);
      }
    }
  }
}

/** Max spacing of edge points when heights are given (m). */
const HEIGHT_STEP = 20;

/** A road of a higher OSM layer whose surface is this far above another road (m) is in the way of a car there. */
const DECK_DY0 = 0.9;
const DECK_DY1 = 2.6;
/** The room a lower road's centre line gets beside the edge of such a road (m): half a car and a little. */
const DECK_CLEAR = 1.3;
/** A lower road is moved at most this far (m); one that needs more is left as it is (its heights are the problem). */
const DECK_MAX_SHIFT = 1.5;
/** The shift is full this far along the road from where it is needed, then fades out over DECK_FADE m. */
const DECK_HOLD = HEIGHT_STEP;
const DECK_FADE = 40;

/**
 * Roads are drawn wider than they are, so a ramp that climbs close beside another road can have its edge and its wall
 * in that road's lane (I-5 at I-90: the ramp's wall stood 0.3 m from the centre line of the ramp beside it). Where that
 * happens the lower road moves sideways, away from the upper one. End nodes stay where they are. Looks only at roads of
 * layer 1 and up as the upper ones, filed in a 50 m grid, so the cost grows with the length of road, not its square.
 */
function clearOfDecks(edges: RoadEdge[]): void {
  const G = 50, MAX_WIDTH = 30;
  const key = (i: number, j: number): number => (i + 50_000) * 100_000 + (j + 50_000);
  const grid = new Map<number, [RoadEdge, number][]>();
  for (const f of edges) {
    if (f.layer < 1) continue;
    for (let k = 1; k < f.points.length; k++) {
      const a = f.points[k - 1], b = f.points[k], r = Math.min(MAX_WIDTH, f.width) / 2 + DECK_CLEAR;
      for (let i = Math.floor((Math.min(a.x, b.x) - r) / G); i <= Math.floor((Math.max(a.x, b.x) + r) / G); i++) {
        for (let j = Math.floor((Math.min(a.z, b.z) - r) / G); j <= Math.floor((Math.max(a.z, b.z) + r) / G); j++) {
          const l = grid.get(key(i, j));
          if (l) l.push([f, k]); else grid.set(key(i, j), [[f, k]]);
        }
      }
    }
  }
  const moves: [RoadEdge, Vec3[]][] = [];
  for (const e of edges) {
    /** Where room is needed: distance along the edge, metres to the left (negative: to the right). */
    const needs: [number, number][] = [];
    const cum = [0];
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1], b = e.points[k];
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      let any = false;
      for (let i = Math.floor(Math.min(a.x, b.x) / G); i <= Math.floor(Math.max(a.x, b.x) / G) && !any; i++) {
        for (let j = Math.floor(Math.min(a.z, b.z) / G); j <= Math.floor(Math.max(a.z, b.z) / G) && !any; j++) any = grid.has(key(i, j));
      }
      const n = any ? Math.max(1, Math.ceil(L / 2)) : 0;
      for (let m = 0; m < n; m++) {
        const t = m / n, p = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: a.z + t * (b.z - a.z) };
        for (const [f, q] of grid.get(key(Math.floor(p.x / G), Math.floor(p.z / G))) ?? []) {
          if (f.layer <= e.layer || f.from === e.from || f.from === e.to || f.to === e.from || f.to === e.to) continue;
          const c = f.points[q - 1], d = f.points[q];
          const near = nearOnSeg(p, c, d), room = f.width / 2 + DECK_CLEAR - near.d;
          const dy = c.y + near.s * (d.y - c.y) - p.y;
          if (room <= 0 || dy < DECK_DY0 || dy > DECK_DY1) continue;
          // side of p the upper road is on; left of a -> b is (dz, -dx)
          const side = (c.x + near.s * (d.x - c.x) - p.x) * (b.z - a.z) - (c.z + near.s * (d.z - c.z) - p.z) * (b.x - a.x);
          needs.push([cum[k - 1] + t * L, side > 0 ? -room : room]);
        }
      }
      cum.push(cum[k - 1] + L);
    }
    if (!needs.length) continue;
    const most = Math.max(...needs.map((v) => v[1])), least = Math.min(...needs.map((v) => v[1]));
    if (Math.max(most, -least) > DECK_MAX_SHIFT || (most > 0 && least < 0)) continue;
    const pts = e.points.map((p, k): Vec3 => {
      if (k === 0 || k === e.points.length - 1) return p;
      let shift = 0;
      for (const [at, room] of needs) {
        const u = Math.max(0, Math.min(1, 1 - (Math.abs(cum[k] - at) - DECK_HOLD) / DECK_FADE)), v = room * u * u * (3 - 2 * u);
        if (Math.abs(v) > Math.abs(shift)) shift = v;
      }
      const a = e.points[k - 1], b = e.points[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      return L === 0 ? p : { x: p.x + (shift * (b.z - a.z)) / L, y: p.y, z: p.z - (shift * (b.x - a.x)) / L };
    });
    moves.push([e, pts]);
  }
  for (const [e, pts] of moves) {
    e.points = pts;
    e.length = 0;
    for (let k = 1; k < pts.length; k++) e.length += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
  }
  if (!moves.length) return;
  // A crossing that slid along the slope of the upper road can now be short of CLEARANCE: there the moved road goes down
  // by what is missing, fading out over DECK_FADE m (its ends stay).
  const box = (e: RoadEdge): [number, number, number, number] => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of e.points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    return [x0, x1, z0, z1];
  };
  const boxes = edges.map(box);
  for (const [e] of moves) {
    const [x0, x1, z0, z1] = box(e);
    const near = edges.filter((_, i) => boxes[i][0] <= x1 && boxes[i][1] >= x0 && boxes[i][2] <= z1 && boxes[i][3] >= z0);
    const cum = [0];
    for (let k = 1; k < e.points.length; k++) cum.push(cum[k - 1] + Math.hypot(e.points[k].x - e.points[k - 1].x, e.points[k].z - e.points[k - 1].z));
    for (const c of findCrossings(near)) {
      if (near[c.lower] !== e) continue;
      const u = near[c.upper].points, at = cum[c.lk] + c.ls * (cum[c.lk + 1] - cum[c.lk]);
      const weight = cum.map((d, k) => (k === 0 || k === cum.length - 1 ? 0 : Math.max(0, 1 - Math.abs(d - at) / DECK_FADE)));
      const here = weight[c.lk] + c.ls * (weight[c.lk + 1] - weight[c.lk]);
      const gap = u[c.uk].y + c.us * (u[c.uk + 1].y - u[c.uk].y) - (e.points[c.lk].y + c.ls * (e.points[c.lk + 1].y - e.points[c.lk].y));
      if (gap >= CLEARANCE || here <= 0) continue;
      const down = (CLEARANCE + 0.001 - gap) / here;
      e.points.forEach((p, k) => { if (weight[k] > 0) p.y -= down * weight[k]; });
    }
  }
}

/**
 * Without `heights` the graph is flat (y = 0, the OSM points only). With `heights` every edge gets a point at least
 * every 20 m and each point's y is the road surface height (docs/Tasks.md P2-2).
 */
export function buildRoadGraph(
  data: LoopRoadsJson, enu: ReturnType<typeof createEnu>, opts: { heights?: LoopHeightsJson } = {},
): RoadGraph {
  const local = new Map<number, Vec3>();
  const pos = (id: number): Vec3 => {
    let p = local.get(id);
    if (!p) {
      const ll = data.nodes[String(id)];
      const q = enu.toLocal({ lat: ll[0], lon: ll[1] });
      p = { x: q.x, y: 0, z: q.z };
      local.set(id, p);
    }
    return p;
  };

  const uses = new Map<number, number>();
  for (const w of data.ways) for (const n of w.nodes) uses.set(n, (uses.get(n) ?? 0) + 1);

  const nodes: RoadGraph['nodes'] = new Map();
  const addNode = (id: number): void => { if (!nodes.has(id)) nodes.set(id, { id, pos: pos(id) }); };
  const edges: RoadEdge[] = [];
  /** Per edge: its way and the first and last index into the way's nodes. */
  const spans: { w: LoopRoadsJson['ways'][number]; start: number; end: number }[] = [];

  for (const w of data.ways) {
    if (w.nodes.length < 2) continue;
    const lanes = w.lanes ?? defaultLanes(w.highway, w.oneway);
    let start = 0;
    for (let i = 1; i < w.nodes.length; i++) {
      if (i !== w.nodes.length - 1 && (uses.get(w.nodes[i]) ?? 0) < 2) continue;
      const points = w.nodes.slice(start, i + 1).map(pos);
      let length = 0;
      for (let k = 1; k < points.length; k++) length += Math.hypot(points[k].x - points[k - 1].x, points[k].z - points[k - 1].z);
      const from = w.nodes[start];
      const to = w.nodes[i];
      addNode(from);
      addNode(to);
      edges.push({
        id: edges.length, from, to, points, length,
        name: w.name, ref: w.ref, highway: w.highway,
        lanes, oneway: w.oneway, width: roadWidth(lanes, w.width),
        bridge: w.bridge, tunnel: w.tunnel, covered: w.covered, layer: w.layer ?? 0,
        ...(w.shoulder && { shoulder: w.shoulder }),
      });
      spans.push({ w, start, end: i });
      start = i;
    }
  }

  labelUnnamedLinks(edges);

  const heights = opts.heights;
  if (heights) {
    // 1. points every <= 20 m, raw height from the way's samples; 2. node height = mean over the ways through it
    const step = heights.meta.step;
    const nodeSum = new Map<number, [number, number]>();
    const profiles = new Map<LoopRoadsJson['ways'][number], { cum: number[]; h: (d: number) => number }>();
    for (const { w } of spans) {
      if (profiles.has(w)) continue;
      const samples = heights.ways[String(w.id)];
      if (!samples || !samples.length) throw new Error(`buildRoadGraph: no heights for way ${w.id}`);
      const pts = w.nodes.map(pos);
      const cum = [0];
      for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
      const len = cum[cum.length - 1];
      let sd = sampleDistances(len, step);
      if (sd.length !== samples.length) sd = samples.map((_, m) => (samples.length > 1 ? (len * m) / (samples.length - 1) : 0));
      const metres = samples.map((v) => v / 10);
      const h = (d: number): number => interp(sd, metres, d);
      profiles.set(w, { cum, h });
      w.nodes.forEach((n, k) => {
        if (!nodes.has(n)) return;
        const s = nodeSum.get(n);
        if (s) { s[0] += h(cum[k]); s[1]++; } else nodeSum.set(n, [h(cum[k]), 1]);
      });
    }
    const nodeY = new Map<number, number>();
    for (const [n, [sum, count]] of nodeSum) nodeY.set(n, sum / count);
    const nodeVec = new Map<number, Vec3>();
    for (const [id, nd] of nodes) {
      const v = { x: nd.pos.x, y: nodeY.get(id)!, z: nd.pos.z };
      nodeVec.set(id, v);
      nodes.set(id, { id, pos: v });
    }
    const raw: number[][] = [];
    edges.forEach((e, i) => {
      const { w, start, end } = spans[i];
      const { cum, h } = profiles.get(w)!;
      const pts = w.nodes.map(pos);
      const points: Vec3[] = [nodeVec.get(e.from)!];
      const r: number[] = [h(cum[start])];
      for (let k = start; k < end; k++) {
        const a = pts[k];
        const b = pts[k + 1];
        const L = cum[k + 1] - cum[k];
        // 1e-9: a span that is 200 m but for projection round-off (about 4e-11 m) stays 10 pieces, not 11.
        const n = Math.max(1, Math.ceil(L / HEIGHT_STEP - 1e-9));
        for (let j = 1; j <= n; j++) {
          if (j === n) points.push(k + 1 === end ? nodeVec.get(e.to)! : { x: b.x, y: 0, z: b.z });
          else points.push({ x: a.x + ((b.x - a.x) * j) / n, y: 0, z: a.z + ((b.z - a.z) * j) / n });
          r.push(h(cum[k] + (L * j) / n));
        }
      }
      e.points = points;
      raw.push(r);
    });
    applyProfile(edges, raw, nodeY);
    clearOfDecks(edges);
  }

  const edgeGrid = new Grid();
  for (const e of edges) {
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1];
      const b = e.points[k];
      edgeGrid.add(e.id, Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z));
    }
  }
  const nodeIds = [...nodes.keys()];
  const nodeGrid = new Grid();
  nodeIds.forEach((id, i) => { const p = nodes.get(id)!.pos; nodeGrid.add(i, p.x, p.z, p.x, p.z); });

  const out = new Map<number, { to: number; len: number }[]>();
  const link = (a: number, b: number, len: number): void => {
    const l = out.get(a);
    if (l) l.push({ to: b, len }); else out.set(a, [{ to: b, len }]);
  };
  for (const e of edges) {
    link(e.from, e.to, e.length);
    if (!e.oneway) link(e.to, e.from, e.length);
  }

  function project(p: Vec3, e: RoadEdge): { t: number; dist: number } {
    let best = Infinity;
    let bestAlong = 0;
    let along = 0;
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1];
      const b = e.points[k];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      const { s, d } = nearOnSeg(p, a, b);
      if (d < best) { best = d; bestAlong = along + s * segLen; }
      along += segLen;
    }
    return { t: e.length === 0 ? 0 : bestAlong / e.length, dist: best };
  }

  /** As `project`, but the distance adds |p.y - surface y| so stacked roads are told apart. */
  function project3(p: Vec3, e: RoadEdge): { t: number; dist: number } {
    let best = Infinity;
    let bestAlong = 0;
    let along = 0;
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1];
      const b = e.points[k];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      const { s, d } = nearOnSeg(p, a, b);
      const score = d + Math.abs(p.y - (a.y + s * (b.y - a.y)));
      if (score < best) { best = score; bestAlong = along + s * segLen; }
      along += segLen;
    }
    return { t: e.length === 0 ? 0 : bestAlong / e.length, dist: best };
  }
  const proj = heights ? project3 : project;

  return {
    nodes,
    edges,
    nearestEdge(p, opts) {
      const pr = opts?.planar ? project : proj;
      const id = edgeGrid.nearest(p, (i) => pr(p, edges[i]).dist);
      if (id < 0) throw new Error('nearestEdge: the road graph has no edges');
      return { edge: edges[id], ...pr(p, edges[id]) };
    },
    edgesNear: (x0, z0, x1, z1) => edgeGrid.within(x0, z0, x1, z1).map((id) => edges[id]),
    nearestNode(p) {
      const i = nodeGrid.nearest(p, (k) => {
        const q = nodes.get(nodeIds[k])!.pos;
        return Math.hypot(p.x - q.x, p.z - q.z);
      });
      if (i < 0) throw new Error('nearestNode: the road graph has no nodes');
      return nodeIds[i];
    },
    route(fromNode, toNode) {
      if (!nodes.has(fromNode) || !nodes.has(toNode)) return [];
      const dist = new Map<number, number>([[fromNode, 0]]);
      const prev = new Map<number, number>();
      const heap = new MinHeap();
      heap.push(0, fromNode);
      while (heap.size) {
        const [d, n] = heap.pop();
        if (d > (dist.get(n) ?? Infinity)) continue;
        if (n === toNode) break;
        for (const { to, len } of out.get(n) ?? []) {
          const nd = d + len;
          if (nd < (dist.get(to) ?? Infinity)) { dist.set(to, nd); prev.set(to, n); heap.push(nd, to); }
        }
      }
      if (!dist.has(toNode)) return [];
      const path = [toNode];
      while (path[0] !== fromNode) path.unshift(prev.get(path[0])!);
      return path;
    },
  };
}
