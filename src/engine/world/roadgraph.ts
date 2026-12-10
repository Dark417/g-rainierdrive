import type { createEnu } from '../geo';
import type { Vec3 } from '../sim';

export interface RoadEdge {
  id: number;
  from: number;
  to: number;
  points: Vec3[];
  name: string;
  ref: string;
  highway: string;
  lanes: number;
  oneway: boolean;
  width: number;
  bridge: boolean;
  tunnel: boolean;
  covered: boolean;
}

export interface RoadGraph {
  nodes: Map<number, { id: number; pos: Vec3 }>;
  edges: RoadEdge[];
  nearestEdge(p: Vec3): { edge: RoadEdge; t: number; dist: number };
  nearestNode(p: Vec3): number;
  route(fromNode: number, toNode: number): number[];
}

export interface LoopRoadsJson {
  nodes: Record<string, [number, number]>;
  ways: {
    id: number;
    name: string;
    ref: string;
    highway: string;
    lanes: number | null;
    oneway: boolean;
    bridge: boolean;
    tunnel: boolean;
    covered: boolean;
    nodes: number[];
  }[];
}

const LANE_WIDTH = 3.5;
const CELL = 200;

function defaultLanes(highway: string, oneway: boolean): number {
  if (highway.endsWith('_link')) return 1;
  switch (highway) {
    case 'motorway':
      return 3;
    case 'trunk':
    case 'primary':
      return oneway ? 2 : 4;
    default:
      return 2;
  }
}

const cellKey = (cx: number, cz: number) => (cx + 32768) * 65536 + (cz + 32768);

/** Distance from (px, pz) to segment a-b, and the clamped parameter along it. */
function segDist(px: number, pz: number, a: Vec3, b: Vec3): { d: number; u: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
  return { d: Math.hypot(px - (a.x + u * dx), pz - (a.z + u * dz)), u };
}

class MinHeap {
  private k: number[] = [];
  private v: number[] = [];
  get size() {
    return this.k.length;
  }
  push(key: number, val: number) {
    let i = this.k.length;
    this.k.push(key);
    this.v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.k[p] <= key) break;
      this.k[i] = this.k[p];
      this.v[i] = this.v[p];
      i = p;
    }
    this.k[i] = key;
    this.v[i] = val;
  }
  pop(): [number, number] {
    const rk = this.k[0];
    const rv = this.v[0];
    const lk = this.k.pop()!;
    const lv = this.v.pop()!;
    const n = this.k.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && this.k[c + 1] < this.k[c]) c++;
        if (this.k[c] >= lk) break;
        this.k[i] = this.k[c];
        this.v[i] = this.v[c];
        i = c;
      }
      this.k[i] = lk;
      this.v[i] = lv;
    }
    return [rk, rv];
  }
}

const CLASS_ORDER = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential'];
const classRank = (highway: string) => {
  const i = CLASS_ORDER.indexOf(highway.replace(/_link$/, ''));
  return i < 0 ? CLASS_ORDER.length : i;
};

/**
 * OSM ramps usually have no name or ref; the HUD would show nothing on them. Each unnamed `*_link` edge takes the
 * ref (else the name) of the highest-class labelled edge reachable through a chain of unnamed links; ties by edge id.
 */
function labelUnnamedLinks(edges: RoadEdge[]): void {
  const unnamed = (e: RoadEdge) => e.name === '' && e.ref === '' && e.highway.endsWith('_link');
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

export function buildRoadGraph(data: LoopRoadsJson, enu: ReturnType<typeof createEnu>): RoadGraph {
  const pos = new Map<number, Vec3>();
  const local = (id: number): Vec3 => {
    let p = pos.get(id);
    if (!p) {
      const ll = data.nodes[String(id)];
      p = enu.toLocal({ lat: ll[0], lon: ll[1] });
      p = { x: p.x, y: 0, z: p.z };
      pos.set(id, p);
    }
    return p;
  };

  const uses = new Map<number, number>();
  for (const w of data.ways) for (const n of w.nodes) uses.set(n, (uses.get(n) ?? 0) + 1);

  const edges: RoadEdge[] = [];
  const nodes = new Map<number, { id: number; pos: Vec3 }>();
  const addNode = (id: number) => {
    if (!nodes.has(id)) nodes.set(id, { id, pos: local(id) });
  };
  for (const w of data.ways) {
    if (w.nodes.length < 2) continue;
    const lanes = w.lanes ?? defaultLanes(w.highway, w.oneway);
    let start = 0;
    for (let i = 1; i < w.nodes.length; i++) {
      if (i !== w.nodes.length - 1 && (uses.get(w.nodes[i]) ?? 0) < 2) continue;
      const ids = w.nodes.slice(start, i + 1);
      addNode(ids[0]);
      addNode(ids[ids.length - 1]);
      edges.push({
        id: edges.length,
        from: ids[0],
        to: ids[ids.length - 1],
        points: ids.map(local),
        name: w.name,
        ref: w.ref,
        highway: w.highway,
        lanes,
        oneway: w.oneway,
        width: lanes * LANE_WIDTH,
        bridge: w.bridge,
        tunnel: w.tunnel,
        covered: w.covered,
      });
      start = i;
    }
  }

  labelUnnamedLinks(edges);

  // adjacency: node -> [edge index, other node, length]
  const adj = new Map<number, [number, number][]>();
  const lengths = edges.map((e) => {
    let l = 0;
    for (let i = 1; i < e.points.length; i++) l += Math.hypot(e.points[i].x - e.points[i - 1].x, e.points[i].z - e.points[i - 1].z);
    return l;
  });
  const link = (a: number, b: number, len: number) => {
    let l = adj.get(a);
    if (!l) adj.set(a, (l = []));
    l.push([b, len]);
  };
  edges.forEach((e, i) => {
    link(e.from, e.to, lengths[i]);
    if (!e.oneway) link(e.to, e.from, lengths[i]);
  });

  // grid indexes
  const segCells = new Map<number, number[]>(); // pairs: edge index, segment index
  edges.forEach((e, ei) => {
    for (let s = 0; s + 1 < e.points.length; s++) {
      const a = e.points[s];
      const b = e.points[s + 1];
      const x0 = Math.floor(Math.min(a.x, b.x) / CELL);
      const x1 = Math.floor(Math.max(a.x, b.x) / CELL);
      const z0 = Math.floor(Math.min(a.z, b.z) / CELL);
      const z1 = Math.floor(Math.max(a.z, b.z) / CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const k = cellKey(cx, cz);
          let l = segCells.get(k);
          if (!l) segCells.set(k, (l = []));
          l.push(ei, s);
        }
      }
    }
  });
  const nodeCells = new Map<number, number[]>();
  for (const n of nodes.values()) {
    const k = cellKey(Math.floor(n.pos.x / CELL), Math.floor(n.pos.z / CELL));
    let l = nodeCells.get(k);
    if (!l) nodeCells.set(k, (l = []));
    l.push(n.id);
  }

  /** Visit ring r around p's cell; stop once best distance <= r * CELL (everything closer is covered). */
  const ringSearch = (p: Vec3, visit: (cx: number, cz: number) => number): void => {
    const c0x = Math.floor(p.x / CELL);
    const c0z = Math.floor(p.z / CELL);
    let best = Infinity;
    const maxR = 2000; // 400 km: beyond this the graph is not near
    for (let r = 0; r <= maxR; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          best = Math.min(best, visit(c0x + dx, c0z + dz));
        }
      }
      if (best <= r * CELL) return;
    }
  };

  return {
    nodes,
    edges,
    nearestEdge(p) {
      let bd = Infinity;
      let be = -1;
      let bs = 0;
      let bu = 0;
      ringSearch(p, (cx, cz) => {
        const l = segCells.get(cellKey(cx, cz));
        if (l) {
          for (let i = 0; i < l.length; i += 2) {
            const pts = edges[l[i]].points;
            const { d, u } = segDist(p.x, p.z, pts[l[i + 1]], pts[l[i + 1] + 1]);
            if (d < bd) {
              bd = d;
              be = l[i];
              bs = l[i + 1];
              bu = u;
            }
          }
        }
        return bd;
      });
      if (be < 0) throw new Error('nearestEdge: empty graph');
      const e = edges[be];
      let before = 0;
      for (let i = 0; i < bs; i++) before += Math.hypot(e.points[i + 1].x - e.points[i].x, e.points[i + 1].z - e.points[i].z);
      const segLen = Math.hypot(e.points[bs + 1].x - e.points[bs].x, e.points[bs + 1].z - e.points[bs].z);
      const total = lengths[be];
      return { edge: e, t: total === 0 ? 0 : (before + bu * segLen) / total, dist: bd };
    },
    nearestNode(p) {
      let bd = Infinity;
      let bn = -1;
      ringSearch(p, (cx, cz) => {
        const l = nodeCells.get(cellKey(cx, cz));
        if (l) {
          for (const id of l) {
            const q = nodes.get(id)!.pos;
            const d = Math.hypot(p.x - q.x, p.z - q.z);
            if (d < bd) {
              bd = d;
              bn = id;
            }
          }
        }
        return bd;
      });
      if (bn < 0) throw new Error('nearestNode: empty graph');
      return bn;
    },
    route(fromNode, toNode) {
      if (!nodes.has(fromNode) || !nodes.has(toNode)) return [];
      if (fromNode === toNode) return [fromNode];
      const dist = new Map<number, number>([[fromNode, 0]]);
      const prev = new Map<number, number>();
      const heap = new MinHeap();
      heap.push(0, fromNode);
      while (heap.size > 0) {
        const [d, n] = heap.pop();
        if (d > (dist.get(n) ?? Infinity)) continue;
        if (n === toNode) break;
        for (const [m, len] of adj.get(n) ?? []) {
          const nd = d + len;
          if (nd < (dist.get(m) ?? Infinity)) {
            dist.set(m, nd);
            prev.set(m, n);
            heap.push(nd, m);
          }
        }
      }
      if (!prev.has(toNode)) return [];
      const out = [toNode];
      for (let n = toNode; n !== fromNode; ) {
        n = prev.get(n)!;
        out.push(n);
      }
      return out.reverse();
    },
  };
}
