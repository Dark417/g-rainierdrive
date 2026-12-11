// Shared by the P2 acceptance tests: grade-separated crossings of the city road graph. Locked for implementers.
import type { RoadEdge, RoadGraph } from '../../../src/engine/world';

export interface Crossing {
  upper: RoadEdge; lower: RoadEdge;
  /** Index of the segment of each edge that holds the crossing, and the parameter 0..1 along it. */
  upperSeg: number; upperT: number; lowerSeg: number; lowerT: number;
  x: number; z: number; upperY: number; lowerY: number;
}

const CELL = 100;

/** Every place where two edges of different layers cross in plan without sharing a graph node. */
export function findCrossings(graph: RoadGraph): Crossing[] {
  type Seg = { e: RoadEdge; i: number };
  const cells = new Map<string, Seg[]>();
  for (const e of graph.edges) {
    for (let i = 0; i + 1 < e.points.length; i++) {
      const a = e.points[i], b = e.points[i + 1];
      const x0 = Math.floor(Math.min(a.x, b.x) / CELL), x1 = Math.floor(Math.max(a.x, b.x) / CELL);
      const z0 = Math.floor(Math.min(a.z, b.z) / CELL), z1 = Math.floor(Math.max(a.z, b.z) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = `${cx},${cz}`;
        let list = cells.get(k);
        if (!list) cells.set(k, (list = []));
        list.push({ e, i });
      }
    }
  }
  const out: Crossing[] = [];
  const seen = new Set<string>();
  for (const list of cells.values()) {
    for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
      const s = list[p], t = list[q];
      if (s.e.id === t.e.id || s.e.layer === t.e.layer) continue;
      if (s.e.from === t.e.from || s.e.from === t.e.to || s.e.to === t.e.from || s.e.to === t.e.to) continue;
      const key = s.e.id < t.e.id ? `${s.e.id}:${s.i}:${t.e.id}:${t.i}` : `${t.e.id}:${t.i}:${s.e.id}:${s.i}`;
      if (seen.has(key)) continue;
      const a = s.e.points[s.i], b = s.e.points[s.i + 1], c = t.e.points[t.i], d = t.e.points[t.i + 1];
      const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const u = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den;
      const v = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
      if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
      seen.add(key);
      const sy = a.y + (b.y - a.y) * u, ty = c.y + (d.y - c.y) * v;
      const sUp = s.e.layer > t.e.layer;
      out.push({
        upper: sUp ? s.e : t.e, lower: sUp ? t.e : s.e,
        upperSeg: sUp ? s.i : t.i, upperT: sUp ? u : v, lowerSeg: sUp ? t.i : s.i, lowerT: sUp ? v : u,
        x: a.x + rx * u, z: a.z + rz * u, upperY: sUp ? sy : ty, lowerY: sUp ? ty : sy,
      });
    }
  }
  out.sort((m, n) => m.upper.id - n.upper.id || m.lower.id - n.lower.id || m.upperSeg - n.upperSeg || m.lowerSeg - n.lowerSeg);
  return out;
}

/** Height of the edge point nearest (x, z) in plan, over the whole graph. */
export function heightNear(graph: RoadGraph, x: number, z: number): number {
  let best = Infinity, y = NaN;
  for (const e of graph.edges) for (const p of e.points) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) { best = d; y = p.y; }
  }
  return y;
}
