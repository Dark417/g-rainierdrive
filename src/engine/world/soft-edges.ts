// Task P10-F6-T1. Soft road edges: a drivable strip beside every street edge, as extra outline pieces and surface cells for
// `buildCorridor`. Bridges, tunnels, motorways and ramps keep their edge (card C12), and no strip touches another road
// than its own level's streets.
import polygonClipping from 'polygon-clipping';
import type { Pair, Polygon } from 'polygon-clipping';
import type { Vec3 } from '../sim';
import { offsetPolyline, ribbon } from './offset';
import type { RoadEdge, RoadGraph } from './roadgraph';

/**
 * Hard = the wall stays at the road edge: bridges and elevated roads, tunnels and covered roads, motorways and their
 * ramps. Everything else is soft. Water is not in the graph: the caller adds it (`SoftStrip.hard`).
 */
export const isHardEdge = (e: RoadEdge): boolean =>
  e.bridge || e.tunnel || e.covered || e.layer !== 0 || /^(motorway|motorway_link|trunk_link)$/.test(e.highway);

export interface SoftStrip {
  /** Width of the strip beyond the road edge (m), at most 4: the road surface height is known that far out. */
  width: number;
  /** Edges that keep their wall; `isHardEdge` when not given. */
  hard?(e: RoadEdge): boolean;
  /** Height (m) of the strip above the road, a curb the car climbs (P10-F6-T5); 0 when not given. */
  curb?: number;
}

/** A strip ends this far (m) from the edge of a road it may not touch: room for that road's wall and its own. */
const CLEAR = 1.5;
/** A road this much higher or lower (m) than the street does not cut its strip: one passes over the other. */
const LEVEL_DY = 4;
const CELL_M = 8; // longest surface cell along the road
const MIN_CUT = 0.8; // smallest cell where a cut runs through (less than CLEAR: no surface reaches the other road)
const MIN_OVER = 4; // smallest cell over a crossing street, which lies on the same surface
const MIN_BENT = 0.8; // smallest cell where the surface bends
const MIN_OWN = 2; // smallest cell with a curb that lies partly over its own road, inside a bend
const SIDES = 12;
/**
 * The curb's face leans over CURB_RUN m (0.12 m high: 34 degrees; a wheel ray does not take a face over 60 degrees for
 * ground). The strip lies level with the road where another road's edge is within FLUSH_0 m and has its full height from
 * FLUSH_1 on: no step lies across a side street, whose cells reach up to 5.7 m over it (MIN_OVER, corner to corner).
 */
const CURB_RUN = 0.18;
const FLUSH_0 = 6;
const FLUSH_1 = 9;

/** A cut: everything within `r` of segment a-b; an end at a node the street shares is flat, so the cut stays on the far side. */
interface Cut { ax: number; az: number; dx: number; dz: number; l2: number; r: number; flatA: boolean; flatB: boolean }

/** Whether (x, z) lies in cut c, made `less` m narrower. */
const inCut = (c: Cut, x: number, z: number, less: number): boolean => {
  const t = c.l2 === 0 ? 0 : ((x - c.ax) * c.dx + (z - c.az) * c.dz) / c.l2;
  const e = c.l2 === 0 ? 0 : less / Math.sqrt(c.l2);
  if ((t < e && c.flatA) || (t > 1 - e && c.flatB)) return false;
  const s = Math.max(0, Math.min(1, t));
  return (x - c.ax - s * c.dx) ** 2 + (z - c.az - s * c.dz) ** 2 < (c.r - less) ** 2;
};

const round = (v: number): number => Math.round(v * 100) / 100;

/** A 12-gon that holds the circle (`outside`) or is held by it. */
function gon(x: number, z: number, r: number, outside: boolean): Pair[] {
  const R = outside ? r / Math.cos(Math.PI / SIDES) : r;
  return Array.from({ length: SIDES }, (_, k): Pair => {
    const a = (k / SIDES) * 2 * Math.PI + 0.1;
    return [round(x + R * Math.cos(a)), round(z + R * Math.sin(a))];
  });
}

/** Plan distance of segments a-b and c-d, and the heights at the closest spot. */
export type SegSeg = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => { d: number; y1: number; y2: number };

export interface SoftEdges {
  readonly width: number;
  /** Outline pieces of the strip beside edge i (they reach over the road itself too); [] on a hard edge. */
  edgePieces(i: number): Polygon[];
  /** The same round node n, where only soft edges of one group meet; [] elsewhere. */
  nodePieces(n: number): Polygon[];
  /** Whether those pieces are uncut, so they cover the road's own outline there and can stand in for it. */
  wholeEdge(i: number): boolean;
  wholeNode(n: number): boolean;
  /** Surface cells (four corners x, y, z in turn, 12 numbers a cell) of the strip beside edge i. `yAt` = the surface height, NaN where unknown. */
  edgeCells(i: number, yAt: (x: number, z: number) => number): number[];
  nodeCells(n: number, yAt: (x: number, z: number) => number): number[];
  /** How far (m) the strip lies above the road's height at (x, z) of group g: 0 on a road and at junctions, up to `curb`. */
  rise(g: number, x: number, z: number): number;
  /** The curb of edge i: pieces `x1, z1, x2, z2` along the road edge where the strip begins; not across a junction. */
  curb(i: number): number[];
}

/**
 * Whether a point lies on a road proper (within half its width of the centre line, at its level), not on a strip. Made
 * per 200 m square when first asked.
 */
export function createOnRoad(graph: RoadGraph): (p: Vec3) => boolean {
  const CELL = 200, FIELDS = 8;
  const cells = new Map<string, Float64Array>();
  return (p) => {
    const ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL), key = `${ci},${cj}`;
    let segs = cells.get(key);
    if (!segs) {
      const out: number[] = [];
      const x0 = ci * CELL, z0 = cj * CELL;
      for (const e of graph.edgesNear(x0 - 20, z0 - 20, x0 + CELL + 20, z0 + CELL + 20)) {
        const r = e.width / 2;
        for (let k = 1; k < e.points.length; k++) {
          const a = e.points[k - 1], b = e.points[k];
          if (Math.max(a.x, b.x) + r < x0 || Math.min(a.x, b.x) - r > x0 + CELL || Math.max(a.z, b.z) + r < z0 || Math.min(a.z, b.z) - r > z0 + CELL) continue;
          const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
          out.push(a.x, a.z, a.y, dx, dz, b.y - a.y, l2 === 0 ? 0 : 1 / l2, r * r);
        }
      }
      cells.set(key, (segs = new Float64Array(out)));
    }
    for (let o = 0; o < segs.length; o += FIELDS) {
      const ex = p.x - segs[o], ez = p.z - segs[o + 1], dx = segs[o + 3], dz = segs[o + 4];
      const s = Math.max(0, Math.min(1, (ex * dx + ez * dz) * segs[o + 6]));
      if ((ex - s * dx) ** 2 + (ez - s * dz) ** 2 <= segs[o + 7] && Math.abs(p.y - segs[o + 2] - s * segs[o + 5]) < LEVEL_DY) return true;
    }
    return false;
  };
}

/** `groupOf` = surface group of each edge; `pad` = how far the road's own surface reaches past its edge; `tol` = allowed height error (m). */
export function createSoftEdges(graph: RoadGraph, groupOf: number[], opts: SoftStrip, pad: number, tol: number, segSeg: SegSeg): SoftEdges {
  const width = opts.width;
  if (!(width > 0 && width <= 4)) throw new Error(`buildCorridor: a soft strip of ${width} m (0 to 4)`);
  const hard = graph.edges.map((e) => (opts.hard ?? isHardEdge)(e));
  const at = new Map<number, number[]>();
  graph.edges.forEach((e, i) => {
    for (const n of e.from === e.to ? [e.from] : [e.from, e.to]) {
      const l = at.get(n);
      if (l) l.push(i); else at.set(n, [i]);
    }
  });

  // Roads of several edges are one road (chain) where they only go on into each other: no gap in the curb at a way's end.
  const chain = graph.edges.map((_, i) => i);
  const chainOf = (i: number): number => { while (chain[i] !== i) i = chain[i] = chain[chain[i]]; return i; };
  if (opts.curb) for (const l of at.values()) if (l.length === 2) chain[chainOf(l[0])] = chainOf(l[1]);
  // Segments and junction discs per group in 50 m squares, each made when first asked: ax, az, dx, dz, 1 / l2, half width, chain, hard
  const NEAR = 50, FIELDS = 8;
  const squares = new Map<string, Float64Array>();
  const squareAt = (g: number, ci: number, cj: number): Float64Array => {
    const key = `${g},${ci},${cj}`;
    let segs = squares.get(key);
    if (segs) return segs;
    const out: number[] = [];
    const x0 = ci * NEAR - FLUSH_1, z0 = cj * NEAR - FLUSH_1, x1 = x0 + NEAR + 2 * FLUSH_1, z1 = z0 + NEAR + 2 * FLUSH_1;
    const add = (ax: number, az: number, dx: number, dz: number, r: number, i: number): void => {
      if (Math.max(ax, ax + dx) + r < x0 || Math.min(ax, ax + dx) - r > x1 || Math.max(az, az + dz) + r < z0 || Math.min(az, az + dz) - r > z1) return;
      const l2 = dx * dx + dz * dz;
      out.push(ax, az, dx, dz, l2 === 0 ? 0 : 1 / l2, r, chainOf(i), hard[i] ? 1 : 0);
    };
    for (const e of graph.edgesNear(x0 - 20, z0 - 20, x1 + 20, z1 + 20)) {
      if (groupOf[e.id] !== g) continue;
      for (let k = 1; k < e.points.length; k++) {
        const a = e.points[k - 1], b = e.points[k];
        add(a.x, a.z, b.x - a.x, b.z - a.z, e.width / 2, e.id);
      }
      for (const n of [e.from, e.to]) {
        const r = Math.max(...at.get(n)!.map((i) => graph.edges[i].width / 2));
        if (r > e.width / 2) { const c = graph.nodes.get(n)!.pos; add(c.x, c.z, 0, 0, r, e.id); }
      }
    }
    squares.set(key, (segs = new Float64Array(out)));
    return segs;
  };
  /** Distance from the edge of the nearest road of group g (negative = on it), the curb's full height there, and that road's kind. */
  let edgeDist = 0;
  const curbAt = (g: number, x: number, z: number): number => {
    const segs = squareAt(g, Math.floor(x / NEAR), Math.floor(z / NEAR));
    let d1 = Infinity, c1 = -1, h1 = 0, d2 = Infinity; // nearest road, and the nearest other one
    for (let o = 0; o < segs.length; o += FIELDS) {
      const ex = x - segs[o], ez = z - segs[o + 1], dx = segs[o + 2], dz = segs[o + 3];
      const t = Math.max(0, Math.min(1, (ex * dx + ez * dz) * segs[o + 4]));
      const d = Math.sqrt((ex - t * dx) ** 2 + (ez - t * dz) ** 2) - segs[o + 5], c = segs[o + 6];
      if (d < d1) {
        if (c !== c1) d2 = d1;
        d1 = d; c1 = c; h1 = segs[o + 7];
      } else if (d < d2 && c !== c1) d2 = d;
    }
    edgeDist = d1;
    if (h1 === 1 || d1 > width + 2) return 0;
    const t = Math.max(0, Math.min(1, (d2 - FLUSH_0) / (FLUSH_1 - FLUSH_0)));
    return opts.curb! * t * t * (3 - 2 * t);
  };

  /** Part of the curb's height reached at `edgeDist` (its face leans). */
  const face = (): number => Math.max(0, Math.min(1, edgeDist / CURB_RUN));

  const boxOf = (pts: Vec3[], r: number): [number, number, number, number] => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    return [x0 - r, z0 - r, x1 + r, z1 + r];
  };

  /** The roads that a strip of half width `h` along `pts` (of group g, edges `own`) must keep clear of, and the streets that already cover it. */
  const around = (pts: Vec3[], h: number, g: number, own: number[]): { cuts: Cut[]; roads: Cut[] } => {
    const cuts: Cut[] = [], roads: Cut[] = [];
    const box = boxOf(pts, h + CLEAR);
    const nodes = new Set(own.flatMap((i) => [graph.edges[i].from, graph.edges[i].to]));
    for (const f of graph.edgesNear(...box)) {
      const j = f.id;
      const blocks = hard[j] || groupOf[j] !== g;
      if (own.includes(j) && !blocks) continue;
      const r = f.width / 2 + (blocks ? CLEAR : 0);
      for (let k = 1; k < f.points.length; k++) {
        const a = f.points[k - 1], b = f.points[k];
        if (Math.min(a.x, b.x) - r > box[2] || Math.max(a.x, b.x) + r < box[0] || Math.min(a.z, b.z) - r > box[3] || Math.max(a.z, b.z) + r < box[1]) continue;
        let best = { d: Infinity, y1: 0, y2: 0 };
        for (let m = 1; m < pts.length; m++) { const c = segSeg(pts[m - 1], pts[m], a, b); if (c.d < best.d) best = c; }
        if (best.d >= h + r || Math.abs(best.y1 - best.y2) >= LEVEL_DY) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        (blocks ? cuts : roads).push({
          ax: a.x, az: a.z, dx, dz, l2: dx * dx + dz * dz, r,
          flatA: k === 1 && nodes.has(f.from), flatB: k === f.points.length - 1 && nodes.has(f.to),
        });
      }
    }
    return { cuts, roads };
  };

  const cutOut = (pieces: Polygon[], cuts: Cut[]): Polygon[] => {
    if (!cuts.length) return pieces;
    const clip: Polygon[] = [];
    for (const c of cuts) {
      const l = Math.sqrt(c.l2);
      if (l > 0) {
        const nx = (-c.dz / l) * c.r, nz = (c.dx / l) * c.r;
        const bx = c.ax + c.dx, bz = c.az + c.dz;
        clip.push([[[round(c.ax + nx), round(c.az + nz)], [round(bx + nx), round(bz + nz)], [round(bx - nx), round(bz - nz)], [round(c.ax - nx), round(c.az - nz)]]]);
      }
      if (!c.flatA) clip.push([gon(c.ax, c.az, c.r, true)]);
      if (!c.flatB) clip.push([gon(c.ax + c.dx, c.az + c.dz, c.r, true)]);
    }
    return pieces.flatMap((p): Polygon[] => {
      try { return polygonClipping.difference(p, ...clip); } catch { return []; } // no strip there rather than one that may touch a hard road
    });
  };

  /** The edge's line, half a metre longer at nodes where it goes on, as `buildCorridor` draws the road. */
  const lineOf = (i: number): Vec3[] => {
    const e = graph.edges[i];
    const pts: Vec3[] = [];
    for (const p of e.points) {
      const q = pts[pts.length - 1];
      if (!q || Math.hypot(p.x - q.x, p.z - q.z) >= 0.05) pts.push(p);
    }
    if (pts.length < 2) return [];
    const beyond = (a: Vec3, b: Vec3): Vec3 => {
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      return { x: b.x + ((b.x - a.x) / l) * 0.5, y: b.y, z: b.z + ((b.z - a.z) / l) * 0.5 };
    };
    const n = pts.length;
    if (at.get(e.to)!.length > 1) pts.push(beyond(pts[n - 2], pts[n - 1]));
    if (at.get(e.from)!.length > 1) pts.unshift(beyond(pts[1], pts[0]));
    return pts;
  };

  interface Beside { pts: Vec3[]; h: number; cuts: Cut[]; roads: Cut[] }
  const besides = new Map<number, Beside | null>();
  const beside = (i: number): Beside | null => {
    const known = besides.get(i);
    if (known !== undefined) return known;
    const pts = hard[i] ? [] : lineOf(i);
    const h = graph.edges[i].width / 2 + width;
    const b = pts.length ? { pts, h, ...around(pts, h, groupOf[i], [i]) } : null;
    besides.set(i, b);
    return b;
  };
  const rounds = new Map<number, (Beside & { c: Vec3; r0: number }) | null>();
  const roundNode = (n: number): (Beside & { c: Vec3; r0: number }) | null => {
    const known = rounds.get(n);
    if (known !== undefined) return known;
    const own = at.get(n) ?? [];
    let res: (Beside & { c: Vec3; r0: number }) | null = null;
    if (own.length && own.every((i) => !hard[i] && groupOf[i] === groupOf[own[0]])) {
      const c = graph.nodes.get(n)!.pos, r0 = Math.max(...own.map((i) => graph.edges[i].width / 2));
      const pts = [c, { ...c, x: c.x + 0.01 }];
      const near = around(pts, r0 + width, groupOf[own[0]], own);
      // its own streets and their strips cover most of it: only the corners between them are left
      for (const i of own) {
        const line = lineOf(i);
        for (let k = 1; k < line.length; k++) {
          const a = line[k - 1], dx = line[k].x - a.x, dz = line[k].z - a.z;
          near.roads.push({ ax: a.x, az: a.z, dx, dz, l2: dx * dx + dz * dz, r: graph.edges[i].width / 2 + width - 0.3, flatA: true, flatB: true });
        }
      }
      res = { pts, h: r0 + width, ...near, c, r0 };
    }
    rounds.set(n, res);
    return res;
  };

  /** `pts` cut into runs on which an offset of h never crosses itself; a 12-gon covers each joint between two runs. */
  const runs = (pts: Vec3[], h: number): Polygon[] => {
    const out: Polygon[] = [];
    const ring = (p: Vec3[]): void => { const r = ribbon(p, h).map((q): Pair => [round(q.x), round(q.z)]); if (r.length >= 3) out.push([r]); };
    const turn = (k: number): number => {
      const a = pts[k - 1], b = pts[k], c = pts[k + 1];
      const ux = b.x - a.x, uz = b.z - a.z, vx = c.x - b.x, vz = c.z - b.z;
      return Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
    };
    let start = 0, used = 0; // `used` = length of the next segment that the joint before it takes on the inner side
    for (let k = 1; k < pts.length - 1; k++) {
      const t = turn(k);
      const need = h * Math.tan(Math.min(t, 3) / 2);
      const before = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      const after = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].z - pts[k].z);
      if (t > 0.5 || used + need > before || need > after) {
        ring(pts.slice(start, k + 1));
        out.push([gon(pts[k].x, pts[k].z, h, false)]);
        start = k;
        used = 0;
      } else used = need;
    }
    ring(pts.slice(start));
    return out;
  };

  /**
   * Cells of the (s, q) rectangle mapped by `to`, split where a cut or another street's road runs through them or the
   * surface bends. `test` maps the same rectangle onto the outline proper, so the last 0.3 m of surface past it do not count.
   */
  const cells = (
    b: Beside, yAt: (x: number, z: number) => number, to: (s: number, q: number) => [number, number], test: (s: number, q: number) => [number, number],
    s0: number, s1: number, q0: number, q1: number, out: number[], g: number, foot: (s: number) => [number, number],
  ): void => {
    const at5 = (f: typeof to): [number, number][] => [f(s0, q0), f(s1, q0), f(s1, q1), f(s0, q1), f((s0 + s1) / 2, (q0 + q1) / 2)];
    const probe = at5(test);
    let least = Infinity; // the size down to which this cell is split
    for (const list of [b.cuts, b.roads]) {
      for (const c of list) {
        let n = 0;
        for (const [x, z] of probe) if (inCut(c, x, z, 0.1)) n++; // (0.1: the probes lie a little inside the cell)
        if (n === 5) return; // wholly inside one convex cut
        if (n > 0) least = Math.min(least, list === b.cuts ? MIN_CUT : MIN_OVER);
      }
    }
    const corner = at5(to);
    const ds = Math.hypot(corner[1][0] - corner[0][0], corner[1][1] - corner[0][1]), dq = Math.hypot(corner[3][0] - corner[0][0], corner[3][1] - corner[0][1]);
    let ys: number[] | null = null;
    if (Math.max(ds, dq) <= least) {
      ys = corner.map(([x, z]) => yAt(x, z));
      // a warped or curved cell, most of all where it lies over a street and would stick out of it (a NaN height: no)
      if (Math.abs(ys[4] - (ys[0] + ys[1] + ys[2] + ys[3]) / 4) > tol || Math.abs(ys[0] + ys[2] - ys[1] - ys[3]) > (least === MIN_OVER ? 1 : 4) * tol) least = MIN_BENT;
    }
    let up: number[] | null = null; // the curb's height at the corners
    if (opts.curb && Math.max(ds, dq) <= least) {
      let on = 0;
      up = corner.slice(0, 4).map(([x, z]) => { const h = curbAt(g, x, z); if (edgeDist < 0) on++; return h * face(); });
      if (on > 0 && up.some((h) => h > 0.01)) { // partly over this road itself, at a bend: no step on the road
        if (Math.max(ds, dq) > MIN_OWN) least = MIN_OWN;
        else up = null;
      }
    }
    if (Math.max(ds, dq) > least) {
      const sm = (s0 + s1) / 2, qm = (q0 + q1) / 2;
      const ss = ds > least ? [[s0, sm], [sm, s1]] : [[s0, s1]], qs = dq > least ? [[q0, qm], [qm, q1]] : [[q0, q1]];
      for (const [a, c] of ss) for (const [d, e] of qs) cells(b, yAt, to, test, a, c, d, e, out, g, foot);
      return;
    }
    for (let k = 0; k < 4; k++) out.push(corner[k][0], ys![k] + (up ? up[k] : 0), corner[k][1]);
    if (up && q0 === 0 && Math.max(up[0], up[1]) > 0.01) { // the curb's face, from the road up to the strip
      const a = foot(s0), c = foot(s1);
      out.push(a[0], ys![0], a[1], c[0], ys![1], c[1], corner[1][0], ys![1] + up[1], corner[1][1], corner[0][0], ys![0] + up[0], corner[0][1]);
    }
  };

  return {
    width,
    edgePieces(i) {
      const b = beside(i);
      return b ? cutOut(runs(b.pts, b.h), b.cuts) : [];
    },
    wholeEdge: (i) => beside(i)?.cuts.length === 0,
    wholeNode: (n) => roundNode(n)?.cuts.length === 0,
    nodePieces(n) {
      const b = roundNode(n);
      return b ? cutOut([[gon(b.c.x, b.c.z, b.h, false)]], b.cuts) : [];
    },
    rise(g, x, z) {
      if (!opts.curb) return 0;
      const h = curbAt(g, x, z);
      return h * face();
    },
    curb(i) {
      const b = beside(i);
      const out: number[] = [];
      if (!b) return out;
      for (const sgn of [1, -1]) {
        const line = offsetPolyline(b.pts, sgn * (graph.edges[i].width / 2));
        for (let k = 1; k < line.length; k++) {
          const a = line[k - 1], c = line[k];
          const n = Math.max(1, Math.ceil(Math.hypot(c.x - a.x, c.z - a.z) / 2));
          let from = -1;
          for (let m = 0; m <= n; m++) {
            const x = a.x + ((c.x - a.x) * (m + 0.5)) / n, z = a.z + ((c.z - a.z) * (m + 0.5)) / n;
            const on = m < n && ![b.cuts, b.roads].some((l) => l.some((q) => inCut(q, x, z, 0)));
            if (on && from < 0) from = m;
            if (!on && from >= 0) {
              out.push(a.x + ((c.x - a.x) * from) / n, a.z + ((c.z - a.z) * from) / n, a.x + ((c.x - a.x) * m) / n, a.z + ((c.z - a.z) * m) / n);
              from = -1;
            }
          }
        }
      }
      return out;
    },
    edgeCells(i, yAt) {
      const b = beside(i);
      const out: number[] = [];
      if (!b) return out;
      const half = graph.edges[i].width / 2, { pts } = b;
      const memo = new Map<number, number>(); // neighbour cells share corners; key: mm from the edge's start, up to 60 km
      const height = (x: number, z: number): number => {
        const key = Math.round((x - pts[0].x) * 1000) * 2 ** 26 + Math.round((z - pts[0].z) * 1000);
        let y = memo.get(key);
        if (y === undefined) memo.set(key, (y = yAt(x, z)));
        return y;
      };
      // the sideways vector at each point of the line: mitred, at most 2 long, as in the road's own mesh
      const side = pts.map((p, k): [number, number] => {
        const nrm = (a: Vec3, c: Vec3): [number, number] => { const l = Math.hypot(c.x - a.x, c.z - a.z); return [(c.z - a.z) / l, -(c.x - a.x) / l]; };
        if (k === 0) return nrm(p, pts[1]);
        if (k === pts.length - 1) return nrm(pts[k - 1], p);
        const u = nrm(pts[k - 1], p), v = nrm(p, pts[k + 1]);
        const x = u[0] + v[0], z = u[1] + v[1], l = Math.hypot(x, z);
        if (l < 1e-9) return u;
        const scale = Math.min(2, 1 / Math.max(0.5, (x * u[0] + z * u[1]) / l));
        return [(x / l) * scale, (z / l) * scale];
      });
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], c = pts[k], na = side[k - 1], nc = side[k];
        const n = Math.ceil(Math.hypot(c.x - a.x, c.z - a.z) / CELL_M);
        for (const sgn of [1, -1]) {
          const map = (q0: number, q1: number) => (s: number, q: number): [number, number] => {
            const d = sgn * (q0 + q * (q1 - q0));
            return [a.x + s * (c.x - a.x) + d * (na[0] + s * (nc[0] - na[0])), a.z + s * (c.z - a.z) + d * (na[1] + s * (nc[1] - na[1]))];
          };
          const to = map(half + pad - 0.1, half + width + pad), test = map(half + 0.05, half + width - 0.05);
          const foot = map(half + 0.02, half + 0.02);
          for (let m = 0; m < n; m++) cells(b, height, to, test, m / n, (m + 1) / n, 0, 1, out, groupOf[i], (s) => foot(s, 0));
        }
      }
      return out;
    },
    nodeCells(n, yAt) {
      const b = roundNode(n);
      const out: number[] = [];
      if (!b) return out;
      // straight between two corners of the 12-gon, so a split cell leaves no crack beside a whole one
      const map = (k: number, r0: number, r1: number) => (u: number, q: number): [number, number] => {
        const r = r0 + q * (r1 - r0), a = (k / SIDES) * 2 * Math.PI, c = ((k + 1) / SIDES) * 2 * Math.PI;
        return [b.c.x + r * (Math.cos(a) + u * (Math.cos(c) - Math.cos(a))), b.c.z + r * (Math.sin(a) + u * (Math.sin(c) - Math.sin(a)))];
      };
      // chords: the road's own fan has 12 sides too, turned a little
      const flat = Math.cos(Math.PI / SIDES);
      for (let k = 0; k < SIDES; k++) cells(b, yAt, map(k, (b.r0 + pad) * flat - 0.1, (b.h + pad) / flat), map(k, b.r0 + 0.05, b.h - 0.05), 0, 1, 0, 1, out, groupOf[at.get(n)![0]], (u) => map(k, b.r0 + 0.02, b.r0 + 0.02)(u, 0));
      return out;
    },
  };
}
