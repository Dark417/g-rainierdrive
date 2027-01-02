// Task P2-2. Road heights along the graph: bridge and tunnel chains, smoothing with a grade limit, clearance where
// roads on different layers cross. Pure; works on the densified edge points and writes their `y`.
import type { Vec3 } from '../sim';

/** Upper road surface at least this far above the lower one where layers cross (m). */
export const CLEARANCE = 5.5;
const MAX_GRADE = 0.12;
const LIFT_GRADE = 0.06;
/** Half of the ~60 m smoothing window (m). */
const SMOOTH_HALF = 30;
const MARGIN = 0.01;
const CROSS_CELL = 50;
const MAX_ROUNDS = 50;

export class MinHeap {
  private a: [number, number][] = [];
  get size(): number { return this.a.length; }
  push(k: number, v: number): void {
    const a = this.a;
    a.push([k, v]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a;
    const top = a[0];
    const last = a.pop() as [number, number];
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/** Distances of the height samples along a way of length `len` (same rule as tools/fetch-heights.ts). */
export function sampleDistances(len: number, step: number): number[] {
  const d: number[] = [];
  for (let s = 0; s < len; s += step) d.push(s);
  d.push(len);
  return d;
}

/** Piecewise-linear value at x through (xs, ys); xs ascending; clamped at both ends. */
export function interp(xs: number[], ys: number[], x: number): number {
  const n = xs.length;
  if (n === 1 || x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (xs[m] <= x) lo = m; else hi = m;
  }
  const t = xs[hi] > xs[lo] ? (x - xs[lo]) / (xs[hi] - xs[lo]) : 0;
  return ys[lo] + (ys[hi] - ys[lo]) * t;
}

export interface ProfileEdge {
  from: number; to: number; layer: number;
  bridge: boolean; tunnel: boolean; covered: boolean;
  points: Vec3[];
}

/** Segment `uk` of edge `upper` (at `us` 0..1) crosses segment `lk` of edge `lower` (at `ls`) in plan. */
export interface Crossing { upper: number; uk: number; us: number; lower: number; lk: number; ls: number }

/** Plan crossings of edges on different layers that share no node. Indices are positions in `edges`. */
export function findCrossings(edges: ProfileEdge[]): Crossing[] {
  const cells = new Map<number, number[]>();
  edges.forEach((e, ei) => {
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1];
      const b = e.points[k];
      for (let i = Math.floor(Math.min(a.x, b.x) / CROSS_CELL); i <= Math.floor(Math.max(a.x, b.x) / CROSS_CELL); i++) {
        for (let j = Math.floor(Math.min(a.z, b.z) / CROSS_CELL); j <= Math.floor(Math.max(a.z, b.z) / CROSS_CELL); j++) {
          const key = (i + 50_000) * 100_000 + (j + 50_000);
          const c = cells.get(key);
          if (c) c.push(ei, k - 1); else cells.set(key, [ei, k - 1]);
        }
      }
    }
  });
  const seen = new Set<string>();
  const out: Crossing[] = [];
  for (const c of cells.values()) {
    for (let i = 0; i < c.length; i += 2) {
      for (let j = i + 2; j < c.length; j += 2) {
        let ea = c[i], ka = c[i + 1], eb = c[j], kb = c[j + 1];
        const A = edges[ea];
        const B = edges[eb];
        if (ea === eb || A.layer === B.layer) continue;
        if (A.from === B.from || A.from === B.to || A.to === B.from || A.to === B.to) continue;
        if (ea > eb) { [ea, eb] = [eb, ea]; [ka, kb] = [kb, ka]; }
        const key = `${ea}:${ka}:${eb}:${kb}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const p = edges[ea].points[ka], p2 = edges[ea].points[ka + 1];
        const q = edges[eb].points[kb], q2 = edges[eb].points[kb + 1];
        const rx = p2.x - p.x, rz = p2.z - p.z, sx = q2.x - q.x, sz = q2.z - q.z;
        const den = rx * sz - rz * sx;
        if (Math.abs(den) < 1e-12) continue;
        const qpx = q.x - p.x, qpz = q.z - p.z;
        const t = (qpx * sz - qpz * sx) / den;
        const u = (qpx * rz - qpz * rx) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        out.push(edges[ea].layer > edges[eb].layer
          ? { upper: ea, uk: ka, us: t, lower: eb, lk: kb, ls: u }
          : { upper: eb, uk: kb, us: u, lower: ea, lk: ka, ls: t });
      }
    }
  }
  return out;
}

const kindOf = (e: ProfileEdge): number => (e.bridge ? 1 : e.tunnel || e.covered ? 2 : 0);

/**
 * Steps 3 to 5 of P2-2. `raw[i][k]` = raw height of `edges[i].points[k]`; `nodeY` = node heights (mean of the ways'
 * samples). Sets every point's `y`; points shared between edges (graph nodes) must be the same object.
 */
export function applyProfile(edges: ProfileEdge[], raw: number[][], nodeY: Map<number, number>): void {
  // vertex ids: graph nodes first, then edge interior points
  const vid = new Map<number, number>();
  let V = 0;
  for (const e of edges) for (const n of [e.from, e.to]) if (!vid.has(n)) vid.set(n, V++);
  const vids = edges.map((e) => {
    const a = new Int32Array(e.points.length);
    for (let k = 1; k < a.length - 1; k++) a[k] = V++;
    a[0] = vid.get(e.from)!;
    a[a.length - 1] = vid.get(e.to)!;
    return a;
  });
  const along = edges.map((e) => {
    const a = new Float64Array(e.points.length);
    for (let k = 1; k < a.length; k++) a[k] = a[k - 1] + Math.hypot(e.points[k].x - e.points[k - 1].x, e.points[k].z - e.points[k - 1].z);
    return a;
  });
  const y = new Float64Array(V);
  for (const [n, v] of vid) y[v] = nodeY.get(n)!;

  // 3. bridge and tunnel chains: interior nodes by inverse along-chain distance to the anchors (linear on a path)
  for (const K of [1, 2]) {
    const adj = new Map<number, [number, number][]>();
    const other = new Set<number>();
    for (const e of edges) if (kindOf(e) !== K) { other.add(e.from); other.add(e.to); }
    edges.forEach((e, i) => {
      if (kindOf(e) !== K) return;
      const len = along[i][along[i].length - 1];
      for (const [a, b] of [[e.from, e.to], [e.to, e.from]]) {
        let l = adj.get(a);
        if (!l) adj.set(a, (l = []));
        l.push([b, len]);
      }
    });
    const done = new Set<number>();
    for (const start of adj.keys()) {
      if (done.has(start)) continue;
      const comp: number[] = [];
      const stack = [start];
      done.add(start);
      while (stack.length) {
        const n = stack.pop()!;
        comp.push(n);
        for (const [m] of adj.get(n)!) if (!done.has(m)) { done.add(m); stack.push(m); }
      }
      const anchors = comp.filter((n) => other.has(n));
      if (!anchors.length) continue;
      const sumW = new Map<number, number>();
      const sumWH = new Map<number, number>();
      const exact = new Map<number, number>();
      for (const a of anchors) {
        const ha = y[vid.get(a)!];
        const dist = new Map<number, number>([[a, 0]]);
        const heap = new MinHeap();
        heap.push(0, a);
        while (heap.size) {
          const [d, n] = heap.pop();
          if (d > dist.get(n)!) continue;
          if (n !== a && other.has(n)) continue;
          for (const [m, len] of adj.get(n)!) {
            const nd = d + len;
            if (nd < (dist.get(m) ?? Infinity)) { dist.set(m, nd); heap.push(nd, m); }
          }
        }
        for (const [n, d] of dist) {
          if (other.has(n)) continue;
          if (d === 0) { if (!exact.has(n)) exact.set(n, ha); continue; }
          sumW.set(n, (sumW.get(n) ?? 0) + 1 / d);
          sumWH.set(n, (sumWH.get(n) ?? 0) + ha / d);
        }
      }
      for (const n of comp) {
        if (other.has(n)) continue;
        const h = exact.get(n) ?? (sumW.has(n) ? sumWH.get(n)! / sumW.get(n)! : undefined);
        if (h !== undefined) y[vid.get(n)!] = h;
      }
    }
  }

  edges.forEach((e, i) => {
    const v = vids[i];
    const a = along[i];
    const n = v.length - 1;
    if (n < 2) return;
    const y0 = y[v[0]];
    const y1 = y[v[n]];
    if (kindOf(e) !== 0) {
      for (let k = 1; k < n; k++) y[v[k]] = a[n] > 0 ? y0 + (y1 - y0) * (a[k] / a[n]) : y0;
      return;
    }
    // 4. smoothing: over +-30 m of the piecewise-linear raw profile (clamped to the edge), ends fixed. The value is a
    // straight line fitted to the window, taken at the point: the same as the window's mean where the window is whole,
    // and no bias on a slope where an end cuts it (a plain mean there pulls a slope down or up next to a junction).
    const r = raw[i].slice();
    r[0] = y0;
    r[n] = y1;
    const s = r.slice();
    // segments wholly before the window add nothing: start at the first one that ends after `lo` (a is ascending)
    let j0 = 0;
    for (let k = 1; k < n; k++) {
      const lo = Math.max(0, a[k] - SMOOTH_HALF);
      const hi = Math.min(a[n], a[k] + SMOOTH_HALF);
      if (hi <= lo) continue;
      while (j0 < n - 1 && a[j0 + 1] <= lo) j0++;
      const c = (lo + hi) / 2;
      let area = 0;
      let moment = 0; // integral of (x - c) * f
      for (let j = j0; j < n && a[j] < hi; j++) {
        const x0 = Math.max(lo, a[j]);
        const x1 = Math.min(hi, a[j + 1]);
        if (x1 <= x0) continue;
        const f = (x: number): number => (a[j + 1] > a[j] ? r[j] + (r[j + 1] - r[j]) * ((x - a[j]) / (a[j + 1] - a[j])) : r[j]);
        const f0 = f(x0), f1 = f(x1), u0 = x0 - c, u1 = x1 - c;
        area += (x1 - x0) * (f0 + f1) / 2;
        moment += (x1 - x0) * (2 * u0 * f0 + u0 * f1 + u1 * f0 + 2 * u1 * f1) / 6;
      }
      const L = hi - lo;
      s[k] = area / L + (moment / (L ** 3 / 12)) * (a[k] - c);
    }
    // grade limit: clamp from the start, then from the end. When the fixed ends are steeper than 12% apart, the limit
    // is their own grade, so the edge becomes a straight ramp instead of one steep step next to an end.
    const limit = Math.max(MAX_GRADE, a[n] > 0 ? (Math.abs(y1 - y0) / a[n]) * (1 + 1e-12) : 0);
    for (let k = 1; k < n; k++) {
      const g = limit * (a[k] - a[k - 1]);
      s[k] = Math.min(s[k - 1] + g, Math.max(s[k - 1] - g, s[k]));
    }
    for (let k = n - 1; k >= 1; k--) {
      const g = limit * (a[k + 1] - a[k]);
      s[k] = Math.min(s[k + 1] + g, Math.max(s[k + 1] - g, s[k]));
    }
    for (let k = 1; k < n; k++) y[v[k]] = s[k];
  });

  // 5. graph-wide slope limit and clearance on the point graph (points along edges, edges joined at nodes).
  // mid = (upper + lower 12% envelope of the base) / 2: the closest 12% profile that cuts as much as it fills.
  // Clearance: each crossing short of 5.5 m asks for a lift of the upper road (or a sink of a tunnel below), added as
  // a tent that fades at 6% (amounts, not absolute heights, so a lift does not ride down a steep street); then a
  // raise-only 12% limiter after the lifts and a lower-only one after the sinks put every segment back <= 12%
  // without undoing either. Requests only grow, from the same base, round by round until no crossing is short.
  // Neighbours of vertex v: `next` and `dist` from first[v] to first[v + 1] (flat arrays: they are swept several times, 60,000 vertices each).
  const first = new Int32Array(V + 1);
  for (const v of vids) for (let k = 1; k < v.length; k++) { first[v[k - 1] + 1]++; first[v[k] + 1]++; }
  for (let v = 0; v < V; v++) first[v + 1] += first[v];
  const next = new Int32Array(first[V]), dist = new Float64Array(first[V]), fill = first.slice();
  vids.forEach((v, i) => {
    for (let k = 1; k < v.length; k++) {
      const len = along[i][k] - along[i][k - 1];
      let o = fill[v[k - 1]]++;
      next[o] = v[k]; dist[o] = len;
      o = fill[v[k]]++;
      next[o] = v[k - 1]; dist[o] = len;
    }
  });
  /** Smallest profile >= `vals` with grade <= g on every segment: out_i = max_j(vals_j - g * dist_ij). */
  const upper = (vals: Float64Array, g: number): Float64Array => {
    const out = vals.slice();
    const heap = new MinHeap();
    // only vertices that raise a neighbour start the search: any other one is dominated through that neighbour
    for (let v = 0; v < V; v++) {
      for (let j = first[v]; j < first[v + 1]; j++) {
        if (out[v] - g * dist[j] > out[next[j]]) { heap.push(-out[v], v); break; }
      }
    }
    while (heap.size) {
      const [neg, v] = heap.pop();
      if (-neg < out[v]) continue;
      for (let j = first[v]; j < first[v + 1]; j++) {
        const n = next[j], nv = -neg - g * dist[j];
        if (nv > out[n]) { out[n] = nv; heap.push(-nv, n); }
      }
    }
    return out;
  };
  const lower = (vals: Float64Array, g: number): Float64Array => upper(vals.map((x) => -x), g).map((x) => -x);
  const up = upper(y, MAX_GRADE);
  const lo = lower(y, MAX_GRADE);
  const mid = y.map((_, v) => (up[v] + lo[v]) / 2);
  const crossings = findCrossings(edges);
  const asked = new Float64Array(crossings.length);
  const at = (e: number, k: number, s: number): number => y[vids[e][k]] + s * (y[vids[e][k + 1]] - y[vids[e][k]]);
  /** A tent of height d at s on segment k of edge e, put on the segment's two vertices (fades at 6% from there). */
  const tent = (arr: Float64Array, e: number, k: number, s: number, d: number): void => {
    const len = along[e][k + 1] - along[e][k];
    const peak = d + LIFT_GRADE * 2 * s * (1 - s) * len;
    arr[vids[e][k]] = Math.max(arr[vids[e][k]], peak - LIFT_GRADE * s * len);
    arr[vids[e][k + 1]] = Math.max(arr[vids[e][k + 1]], peak - LIFT_GRADE * (1 - s) * len);
  };
  y.set(mid);
  for (let round = 0; round < MAX_ROUNDS; round++) {
    let short = false;
    crossings.forEach((c, i) => {
      const gap = at(c.upper, c.uk, c.us) - at(c.lower, c.lk, c.ls);
      if (gap >= CLEARANCE - 1e-9) return;
      short = true;
      asked[i] += CLEARANCE + MARGIN - gap;
    });
    if (!short) break;
    const lift = new Float64Array(V);
    const sink = new Float64Array(V);
    crossings.forEach((c, i) => {
      if (asked[i] === 0) return;
      if (edges[c.lower].tunnel) tent(sink, c.lower, c.lk, c.ls, asked[i]);
      else tent(lift, c.upper, c.uk, c.us, asked[i]);
    });
    const liftEnv = upper(lift, LIFT_GRADE);
    const sinkEnv = upper(sink, LIFT_GRADE);
    const raised = upper(mid.map((m, v) => m + liftEnv[v]), MAX_GRADE);
    y.set(lower(raised.map((r, v) => r - sinkEnv[v]), MAX_GRADE));
  }

  edges.forEach((e, i) => { for (let k = 0; k < e.points.length; k++) e.points[k].y = y[vids[i][k]]; });
}
