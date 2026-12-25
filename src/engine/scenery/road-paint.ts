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

/** The strips of one edge; `trims` from `junctionTrims`. */
export function edgeStrips(e: RoadEdge, trims: ReadonlyMap<number, number>): PaintStrip[] {
  const pts = e.points;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const total = cum[cum.length - 1];
  const s0 = trims.get(e.from) ?? 0, s1 = total - (trims.get(e.to) ?? 0);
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
export function stripsIn(graph: RoadGraph, trims: ReadonlyMap<number, number>, x0: number, z0: number, x1: number, z1: number): PaintStrip[] {
  const out: PaintStrip[] = [];
  for (const e of graph.edgesNear(x0, z0, x1, z1)) {
    for (const s of edgeStrips(e, trims)) {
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
