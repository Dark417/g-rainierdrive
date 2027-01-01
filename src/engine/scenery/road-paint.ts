// P13-F1-T1: road paint. One cross-section rule per street (which strip is a driving lane, which is parking), and the
// flat strips that paint it: a yellow centre line on two-way roads, white lane lines between lanes of one direction,
// a white line where a parking strip begins. Pure geometry (no three.js, no collider): the scene draws it.
import type { RoadEdge, RoadGraph } from '../world';

/** Width (m) of a parking strip on each side of a parking street (card S3 = A). */
export const PARKING_M = 2.2;
/** Width (m) a painted line has. */
export const LINE_M = 0.15;
/** Paint lies this far (m) above the road's middle line. */
export const PAINT_LIFT = 0.05;
/** White lane lines are dashed: DASH_M painted, then DASH_GAP_M not. */
export const DASH_M = 3;
export const DASH_GAP_M = 9;
/** Paint stops this far (m) before a junction (3 or more streets), beyond the widest half width of a street there. */
export const JUNCTION_GAP_M = 1;
/** Crosswalks (P13-F1-T2): a band CROSSWALK_M deep, CROSSWALK_GAP_M past a junction's widest half width, of bars BAR_M wide with BAR_M between. */
export const CROSSWALK_M = 3;
export const CROSSWALK_GAP_M = 0.5;
export const BAR_M = 0.5;
/** Crosswalks only on street ends longer than this (m). */
export const CROSSWALK_MIN_EDGE_M = 25;
/** The stop line: STOP_GAP_M behind the crosswalk, STOP_M deep, across the lanes that come towards the junction. */
export const STOP_GAP_M = 0.5;
export const STOP_M = 0.4;
/** Lane paint at a crosswalk end starts this far behind the stop line (m). */
const AFTER_STOP_M = 0.5;

export interface CrossSection {
  /** Width (m) of the parking strip on each side; 0 = none. */
  parking: number;
  /** Width (m) of the part between the parking strips (the whole road without them). */
  drive: number;
  /** Driving lanes in the direction of the edge's points, and against it (0 on a one-way road). */
  forward: number;
  backward: number;
}

export interface PaintLine {
  /** Offset (m) from the middle line; positive = left of the direction of the edge's points. */
  d: number;
  color: 'yellow' | 'white';
  dashed: boolean;
  kind: 'centre' | 'lane' | 'parking';
}

const NO_PARKING = new Set(['primary', 'motorway', 'trunk']);

/** A parking street: 14 m or more, not primary, motorway, trunk or a link road, not a bridge or tunnel (card S3 = A). */
export function isParkingStreet(e: RoadEdge): boolean {
  return e.width >= 14 && !NO_PARKING.has(e.highway) && !e.highway.endsWith('_link') && !e.bridge && !e.tunnel;
}

/** The cross-section of a street. John Street (14 m, 4 lanes in the data): parking both sides, 1 lane each way. */
export function crossSection(e: RoadEdge): CrossSection {
  const parking = isParkingStreet(e) ? PARKING_M : 0;
  const drive = e.width - 2 * parking;
  const lanes = Math.max(1, e.lanes || 1);
  if (e.oneway) return { parking, drive, forward: Math.max(1, Math.min(lanes, Math.floor(drive / 3))), backward: 0 };
  const side = Math.max(1, Math.min(Math.floor(lanes / 2), Math.floor(drive / 6)));
  return { parking, drive, forward: side, backward: side };
}

/** The lines of a cross-section: n driving lanes have n - 1 lines between them, plus one line per parking strip. */
export function paintLines(s: CrossSection): PaintLine[] {
  const out: PaintLine[] = [];
  if (s.backward > 0) {
    out.push({ d: 0, color: 'yellow', dashed: false, kind: 'centre' });
    const w = s.drive / 2 / s.forward;
    for (let k = 1; k < s.forward; k++) {
      out.push({ d: -k * w, color: 'white', dashed: true, kind: 'lane' }); // the forward lanes lie right of the middle
      out.push({ d: k * w, color: 'white', dashed: true, kind: 'lane' });
    }
  } else {
    const w = s.drive / s.forward;
    for (let k = 1; k < s.forward; k++) out.push({ d: -s.drive / 2 + k * w, color: 'white', dashed: true, kind: 'lane' });
  }
  if (s.parking > 0) {
    out.push({ d: -s.drive / 2, color: 'white', dashed: false, kind: 'parking' });
    out.push({ d: s.drive / 2, color: 'white', dashed: false, kind: 'parking' });
  }
  return out;
}

/** One painted piece: a straight strip of one line along one segment of an edge. Ends are on the line itself. */
export interface PaintStrip {
  edge: number;
  line: PaintLine;
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
}

/** Whether street end `atEnd` (false = its first point) of `e` gets a crosswalk: a town street over 25 m ending at a junction. */
export function hasCrossing(e: RoadEdge, atEnd: boolean, trims: JunctionTrims, town: (e: RoadEdge) => boolean): boolean {
  return trims.has(atEnd ? e.to : e.from) && e.length > CROSSWALK_MIN_EDGE_M && town(e);
}

/** How far paint stays from each node: the widest half width of the streets at a junction plus JUNCTION_GAP_M; 0 elsewhere. */
export function junctionTrims(graph: RoadGraph): Map<number, number> {
  const degree = new Map<number, number>(), half = new Map<number, number>();
  for (const e of graph.edges) {
    for (const n of [e.from, e.to]) {
      degree.set(n, (degree.get(n) ?? 0) + 1);
      half.set(n, Math.max(half.get(n) ?? 0, e.width / 2));
    }
  }
  const out = new Map<number, number>();
  for (const [n, d] of degree) if (d >= 3) out.set(n, half.get(n)! + JUNCTION_GAP_M);
  return out;
}

/** What the paint and the parked cars ask the trims: a junction's trim by node id. A `Map` from `junctionTrims` fits. */
export type JunctionTrims = Pick<ReadonlyMap<number, number>, 'get' | 'has'>;

const TRIM_CELL_M = 200;

/**
 * The trims of `junctionTrims`, worked out per 200 m cell on first use: only the cells round the player are ever
 * looked at, so a scene start costs nothing however big the graph is (review PR26 round 3 finding 1).
 */
export function junctionTrimsNear(graph: RoadGraph): JunctionTrims {
  const out = new Map<number, number>();
  const done = new Set<number>();
  const cell = (v: number) => Math.floor(v / TRIM_CELL_M);
  const fill = (n: number): void => {
    const node = graph.nodes.get(n);
    if (!node) return;
    const ci = cell(node.pos.x), cj = cell(node.pos.z), key = (ci + 2 ** 20) * 2 ** 21 + (cj + 2 ** 20);
    if (done.has(key)) return;
    done.add(key);
    // every edge at a node of this cell has a segment in it, so `edgesNear` returns it
    const degree = new Map<number, number>(), half = new Map<number, number>();
    for (const e of graph.edgesNear(ci * TRIM_CELL_M, cj * TRIM_CELL_M, (ci + 1) * TRIM_CELL_M, (cj + 1) * TRIM_CELL_M)) {
      for (const m of [e.from, e.to]) {
        const q = graph.nodes.get(m)?.pos;
        if (!q || cell(q.x) !== ci || cell(q.z) !== cj) continue;
        degree.set(m, (degree.get(m) ?? 0) + 1);
        half.set(m, Math.max(half.get(m) ?? 0, e.width / 2));
      }
    }
    for (const [m, d] of degree) if (d >= 3) out.set(m, half.get(m)! + JUNCTION_GAP_M);
  };
  return {
    get: (n) => (fill(n), out.get(n)),
    has: (n) => (fill(n), out.has(n)),
  };
}

/** Where lane paint ends at a street end: behind the stop line at a crosswalk, else the junction's trim (0 when none). */
function endTrim(e: RoadEdge, atEnd: boolean, trims: JunctionTrims, town?: (e: RoadEdge) => boolean): number {
  const t = trims.get(atEnd ? e.to : e.from) ?? 0;
  if (!town || !hasCrossing(e, atEnd, trims, town)) return t;
  return t - JUNCTION_GAP_M + CROSSWALK_GAP_M + CROSSWALK_M + STOP_GAP_M + STOP_M + AFTER_STOP_M;
}

/** The strips of one edge; `trims` from `junctionTrims`; with `town`, lane paint stops behind the stop lines (P13-F1-T2). */
export function edgeStrips(e: RoadEdge, trims: JunctionTrims, town?: (e: RoadEdge) => boolean): PaintStrip[] {
  const pts = e.points;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const total = cum[cum.length - 1];
  const s0 = endTrim(e, false, trims, town), s1 = total - endTrim(e, true, trims, town);
  if (!(s1 - s0 > 0.5)) return [];
  const out: PaintStrip[] = [];
  const lines = paintLines(crossSection(e));
  for (let i = 1; i < pts.length; i++) {
    const L = cum[i] - cum[i - 1];
    if (L < 1e-6) continue;
    const a = pts[i - 1], b = pts[i];
    const nx = (b.z - a.z) / L, nz = -(b.x - a.x) / L; // left normal (as in offset.ts)
    const lo = Math.max(cum[i - 1], s0), hi = Math.min(cum[i], s1);
    if (!(hi > lo)) continue;
    for (const line of lines) {
      // painted intervals of [lo, hi]: all of it, or the dashes (counted along the whole edge from s0)
      const parts: [number, number][] = [];
      if (!line.dashed) parts.push([lo, hi]);
      else {
        const P = DASH_M + DASH_GAP_M;
        for (let k = Math.floor((lo - s0) / P); s0 + k * P < hi; k++) {
          const u = Math.max(lo, s0 + k * P), v = Math.min(hi, s0 + k * P + DASH_M);
          if (v - u > 0.05) parts.push([u, v]);
        }
      }
      for (const [u, v] of parts) {
        const tu = (u - cum[i - 1]) / L, tv = (v - cum[i - 1]) / L;
        out.push({
          edge: e.id,
          line,
          ax: a.x + (b.x - a.x) * tu + nx * line.d, ay: a.y + (b.y - a.y) * tu, az: a.z + (b.z - a.z) * tu + nz * line.d,
          bx: a.x + (b.x - a.x) * tv + nx * line.d, by: a.y + (b.y - a.y) * tv, bz: a.z + (b.z - a.z) * tv + nz * line.d,
        });
      }
    }
  }
  return out;
}

/** The strips whose middle lies in the box [x0, x1) x [z0, z1) (a road square). */
export function stripsIn(graph: RoadGraph, trims: JunctionTrims, x0: number, z0: number, x1: number, z1: number, town?: (e: RoadEdge) => boolean): PaintStrip[] {
  const out: PaintStrip[] = [];
  for (const e of graph.edgesNear(x0, z0, x1, z1)) {
    for (const s of edgeStrips(e, trims, town)) {
      const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2;
      if (mx >= x0 && mx < x1 && mz >= z0 && mz < z1) out.push(s);
    }
  }
  return out;
}

/** Flat quads (two triangles each, facing up) of strips of one colour, `PAINT_LIFT` above the line, less `origin`. */
export function paintMesh(strips: readonly PaintStrip[], origin: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }): { positions: Float32Array; indices: Uint32Array } {
  const pos = new Float32Array(strips.length * 12), idx = new Uint32Array(strips.length * 6);
  const h = LINE_M / 2;
  strips.forEach((s, k) => {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
    const nx = ((s.bz - s.az) / L) * h, nz = (-(s.bx - s.ax) / L) * h;
    const ya = s.ay + PAINT_LIFT - origin.y, yb = s.by + PAINT_LIFT - origin.y;
    pos.set([
      s.ax + nx - origin.x, ya, s.az + nz - origin.z,
      s.ax - nx - origin.x, ya, s.az - nz - origin.z,
      s.bx - nx - origin.x, yb, s.bz - nz - origin.z,
      s.bx + nx - origin.x, yb, s.bz + nz - origin.z,
    ], k * 12);
    // left, right, right ahead, left ahead: (0, 1, 2) and (0, 2, 3) face up (+y) for a left normal
    idx.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3], k * 6);
  });
  return { positions: pos, indices: idx };
}

/** A flat four-cornered piece of paint (corners in order round it), at the heights given. */
export interface PaintQuad {
  x: [number, number, number, number];
  y: [number, number, number, number];
  z: [number, number, number, number];
}

/** A crosswalk with its stop line, at one street end. `band` is its outline (for overlap checks), `bars` what is painted. */
export interface Crossing {
  edge: number;
  node: number;
  band: PaintQuad;
  bars: PaintQuad[];
  stop: PaintQuad | null;
}

/** Point, height and unit direction (away from the end) at distance `s` from one end of an edge, along it. */
function along(e: RoadEdge, atEnd: boolean, s: number): { x: number; y: number; z: number; tx: number; tz: number } {
  const pts = atEnd ? [...e.points].reverse() : e.points;
  let left = s;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 1e-6) continue;
    if (left <= L || i === pts.length - 1) {
      const t = Math.min(1, left / L);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, tx: (b.x - a.x) / L, tz: (b.z - a.z) / L };
    }
    left -= L;
  }
  const p = pts[0];
  return { x: p.x, y: p.y, z: p.z, tx: 0, tz: -1 };
}

/** The rectangle from `u0` to `u1` along direction (tx, tz) and from `v0` to `v1` across it (left of it), around point c. */
function rect(c: { x: number; y: number; z: number }, tx: number, tz: number, u0: number, u1: number, v0: number, v1: number): PaintQuad {
  const nx = tz, nz = -tx; // left of (tx, tz), as in offset.ts
  const at = (u: number, v: number): [number, number] => [c.x + tx * u + nx * v, c.z + tz * u + nz * v];
  const k = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  return { x: [k[0][0], k[1][0], k[2][0], k[3][0]], y: [c.y, c.y, c.y, c.y], z: [k[0][1], k[1][1], k[2][1], k[3][1]] };
}

/** Whether two convex quads overlap (more than touching), by separating axes. */
export function quadsOverlap(a: PaintQuad, b: PaintQuad): boolean {
  for (const q of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const ax = -(q.z[j] - q.z[i]), az = q.x[j] - q.x[i];
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (let k = 0; k < 4; k++) {
        const pa = a.x[k] * ax + a.z[k] * az, pb = b.x[k] * ax + b.z[k] * az;
        amin = Math.min(amin, pa); amax = Math.max(amax, pa); bmin = Math.min(bmin, pb); bmax = Math.max(bmax, pb);
      }
      if (amax <= bmin + 1e-6 || bmax <= amin + 1e-6) return false;
    }
  }
  return true;
}

/** The edge's point at that end (its node). */
function graph0(e: RoadEdge, atEnd: boolean): { x: number; z: number } {
  return atEnd ? e.points[e.points.length - 1] : e.points[0];
}

/** The crosswalk and stop line at one street end (no overlap check); null where `hasCrossing` says none. */
export function crossingAt(e: RoadEdge, atEnd: boolean, trims: JunctionTrims, town: (e: RoadEdge) => boolean): Crossing | null {
  if (!hasCrossing(e, atEnd, trims, town)) return null;
  const r = trims.get(atEnd ? e.to : e.from)! - JUNCTION_GAP_M;
  const s0 = r + CROSSWALK_GAP_M;
  const mid = along(e, atEnd, s0 + CROSSWALK_M / 2);
  const hw = e.width / 2 - 0.3;
  const band = rect(mid, mid.tx, mid.tz, -CROSSWALK_M / 2, CROSSWALK_M / 2, -hw, hw);
  // where the street bends near the junction the straight band can reach back into it: no crosswalk there
  const n0 = graph0(e, atEnd);
  for (let k = 0; k < 4; k++) if (Math.hypot(band.x[k] - n0.x, band.z[k] - n0.z) <= r) return null;
  const bars: PaintQuad[] = [];
  const n = Math.floor((2 * hw + BAR_M) / (2 * BAR_M));
  const first = -((n - 1) * 2 * BAR_M) / 2;
  for (let k = 0; k < n; k++) {
    const v = first + k * 2 * BAR_M;
    bars.push(rect(mid, mid.tx, mid.tz, -CROSSWALK_M / 2, CROSSWALK_M / 2, v - BAR_M / 2, v + BAR_M / 2));
  }
  // the stop line spans the lanes that come towards the junction: seen from the junction looking along the street
  // (tx, tz), they are on its left; on a one-way street all of it, or none where traffic leaves the junction
  const s = crossSection(e);
  const towards = e.oneway ? (atEnd ? s.drive : 0) : s.drive / 2;
  let stop: PaintQuad | null = null;
  if (towards > 0) {
    const st = along(e, atEnd, s0 + CROSSWALK_M + STOP_GAP_M + STOP_M / 2);
    const lo = e.oneway ? -s.drive / 2 : 0;
    stop = rect(st, st.tx, st.tz, -STOP_M / 2, STOP_M / 2, lo + 0.1, lo + towards - 0.1);
  }
  return { edge: e.id, node: atEnd ? e.to : e.from, band, bars, stop };
}

/**
 * The crosswalks of the junctions in the box [x0, x1) x [z0, z1). Where crosswalks overlap, the whole group of them
 * (each overlapping some other of the group, however far it reaches out of the box) is looked at in node then edge
 * order, and one that overlaps an earlier kept one is left out: so every box makes the same choice (Fix #26 round 8).
 */
export function crossingsIn(graph: RoadGraph, trims: JunctionTrims, town: (e: RoadEdge) => boolean, x0: number, z0: number, x1: number, z1: number): Crossing[] {
  // a band that overlaps another has a corner within REACH of a point of the other's street (no street is 80 m wide)
  const REACH = 40;
  const inBox = (n: number): boolean => {
    const p = graph.nodes.get(n)!.pos;
    return p.x >= x0 && p.x < x1 && p.z >= z0 && p.z < z1;
  };
  const seen = new Map<string, Crossing | null>();
  const at = (e: RoadEdge, atEnd: boolean): Crossing | null => {
    const key = `${e.id}:${atEnd ? 1 : 0}`;
    let c = seen.get(key);
    if (c === undefined) seen.set(key, c = crossingAt(e, atEnd, trims, town));
    return c;
  };
  const group = new Set<Crossing>();
  const todo: Crossing[] = [];
  const add = (c: Crossing | null): void => {
    if (c && !group.has(c)) { group.add(c); todo.push(c); }
  };
  // every edge at a node of the box has a segment in it, so `edgesNear` returns it
  for (const e of graph.edgesNear(x0, z0, x1, z1)) {
    for (const atEnd of [false, true]) if (inBox(atEnd ? e.to : e.from)) add(at(e, atEnd));
  }
  while (todo.length > 0) {
    const c = todo.pop()!;
    const bx0 = Math.min(...c.band.x) - REACH, bx1 = Math.max(...c.band.x) + REACH;
    const bz0 = Math.min(...c.band.z) - REACH, bz1 = Math.max(...c.band.z) + REACH;
    for (const e of graph.edgesNear(bx0, bz0, bx1, bz1)) {
      for (const atEnd of [false, true]) {
        const o = at(e, atEnd);
        if (o && o !== c && quadsOverlap(o.band, c.band)) add(o);
      }
    }
  }
  const cands = [...group].sort((a, b) => a.node - b.node || a.edge - b.edge || (a.band.x[0] - b.band.x[0]));
  const kept: Crossing[] = [];
  for (const c of cands) if (!kept.some((k) => quadsOverlap(k.band, c.band))) kept.push(c);
  return kept.filter((c) => inBox(c.node));
}

/** Flat quads (two triangles each, facing up), `PAINT_LIFT` above their heights, less `origin`. */
export function quadMesh(quads: readonly PaintQuad[], origin: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }): { positions: Float32Array; indices: Uint32Array } {
  const pos = new Float32Array(quads.length * 12), idx = new Uint32Array(quads.length * 6);
  quads.forEach((q, k) => {
    for (let i = 0; i < 4; i++) pos.set([q.x[i] - origin.x, q.y[i] + PAINT_LIFT - origin.y, q.z[i] - origin.z], k * 12 + i * 3);
    // facing up whichever way round the corners go
    const up = (q.z[1] - q.z[0]) * (q.x[2] - q.x[0]) - (q.x[1] - q.x[0]) * (q.z[2] - q.z[0]) > 0;
    idx.set(up ? [k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3] : [k * 4, k * 4 + 2, k * 4 + 1, k * 4, k * 4 + 3, k * 4 + 2], k * 6);
  });
  return { positions: pos, indices: idx };
}
