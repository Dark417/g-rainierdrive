// Task P10-F6-T1. Soft road edges: a drivable strip beside every street edge, as extra outline pieces and surface cells for
// `buildCorridor`. Bridges, tunnels, motorways and ramps keep their edge (card C12), and no strip touches another road
// than its own level's streets.
import polygonClipping from 'polygon-clipping';
import type { Pair, Polygon } from 'polygon-clipping';
import type { Vec3 } from '../sim';
import { isSharp, offsetPolyline, ribbon } from './offset';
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
  /** Soft edges with that curb; on the others the strip is a shoulder, level with the road (P10-F10-T2). All when not given. */
  curbed?(e: RoadEdge): boolean;
  /** Fill the gap between the two carriageways of one street, up to MEDIAN_MAX m, so the car can cross it (P10-F6-T3). */
  medians?: boolean;
}

/** The look of a median: the ground between two carriageways, cells like `edgeCells`; `brick` where it is narrow, else grass. */
export interface MedianTop { grass: number[]; brick: number[] }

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
 * The curb's face leans over CURB_RUN m (0.08 m high: 24 degrees; a wheel ray does not take a face over 60 degrees for
 * ground). The strip lies level with the road where another road's edge is within FLUSH_0 m and has its full height from
 * FLUSH_1 on: no step lies across a side street, whose cells reach up to 5.7 m over it (MIN_OVER, corner to corner).
 */
const CURB_RUN = 0.18;
const FLUSH_0 = 6;
const FLUSH_1 = 9;
/**
 * Medians. The surface height is known up to 5.3 m beside a road and passes from one carriageway's to the other's where
 * both reach, so a gap is at most MEDIAN_MAX wide and that passage at most MEDIAN_SLOPE steep.
 */
const MEDIAN_MAX = 10;
const MEDIAN_REACH = 10.6;
const MEDIAN_SLOPE = 0.25;
const MEDIAN_STEP = 6; // m between two looks across
const MEDIAN_BRICK = 3; // m; a narrower one is brick
const MEDIAN_KERB = 0.35; // m of bare curb beside the grass or brick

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
  /** What is drawn on the median beside edge i (each median belongs to one of its two roads). */
  medianTop(i: number, yAt: (x: number, z: number) => number): MedianTop;
  /** The curb of edge i: pieces `x1, z1, x2, z2` along the road edge where the strip begins; not across a junction. */
  curb(i: number): number[];
}

/**
 * The outer corner of a bend at b, which the road's surface fills out to a mitre and not just to a circle: the outward
 * normals of the two segments and the second one's direction; zeros where the road has no mitre there (`isSharp`).
 */
function corner(a: Vec3, b: Vec3, c: Vec3 | undefined, r: number): [number, number, number, number, number, number] {
  const ux = b.x - a.x, uz = b.z - a.z, l = Math.hypot(ux, uz);
  const vx = c ? c.x - b.x : 0, vz = c ? c.z - b.z : 0, m = Math.hypot(vx, vz);
  const turn = ux * vz - uz * vx;
  if (!c || l === 0 || m === 0 || turn === 0 || isSharp(a, b, c, r)) return [0, 0, 0, 0, 0, 0];
  const out = Math.sign(turn);
  return [(out * uz) / l, (-out * ux) / l, (out * vz) / m, (-out * vx) / m, vx, vz];
}
/** Distance to a bend's corner for a point (ex, ez) from it, measured square to the nearer road edge; -1 = not outside the bend. `o` = where the corner's six numbers start. */
const cornerDist = (segs: Float64Array, o: number, ex: number, ez: number): number =>
  (ex * segs[o + 4] + ez * segs[o + 5] < 0 ? Math.max(ex * segs[o] + ez * segs[o + 1], ex * segs[o + 2] + ez * segs[o + 3]) : -1);

/**
 * Whether a point lies on a road proper (within its outline, at its level), not on a strip. Made per 200 m square when
 * first asked.
 */
export function createOnRoad(graph: RoadGraph): (p: Vec3) => boolean {
  const CELL = 200, FIELDS = 14;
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
          const a = e.points[k - 1], b = e.points[k], R = 2 * r; // (a mitre reaches that far)
          if (Math.max(a.x, b.x) + R < x0 || Math.min(a.x, b.x) - R > x0 + CELL || Math.max(a.z, b.z) + R < z0 || Math.min(a.z, b.z) - R > z0 + CELL) continue;
          const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
          out.push(a.x, a.z, a.y, dx, dz, b.y - a.y, l2 === 0 ? 0 : 1 / l2, r, ...corner(a, b, e.points[k + 1], r));
        }
      }
      cells.set(key, (segs = new Float64Array(out)));
    }
    for (let o = 0; o < segs.length; o += FIELDS) {
      const ex = p.x - segs[o], ez = p.z - segs[o + 1], dx = segs[o + 3], dz = segs[o + 4];
      const t = (ex * dx + ez * dz) * segs[o + 6], s = Math.max(0, Math.min(1, t)), r = segs[o + 7];
      const tip = t > 1 ? cornerDist(segs, o + 8, ex - dx, ez - dz) : -1;
      if ((tip >= 0 ? tip <= r : (ex - s * dx) ** 2 + (ez - s * dz) ** 2 <= r * r) && Math.abs(p.y - segs[o + 2] - s * segs[o + 5]) < LEVEL_DY) return true;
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
  // Segments and junction discs per group in 50 m squares, each made when first asked: ax, az, dx, dz, 1 / l2, half width, chain, no curb, has a median, corner at its end (6)
  const NEAR = 50, FIELDS = 15;
  const squares = new Map<number, Float64Array>();
  let lastKey = NaN, lastSegs: Float64Array = new Float64Array(0); // the square asked for last: most calls are for the same one again
  const squareAt = (g: number, ci: number, cj: number): Float64Array => {
    const key = (g * 65536 + (ci + 32768)) * 65536 + (cj + 32768); // (squares of 50 m: +-1,600 km)
    if (key === lastKey) return lastSegs;
    let segs = squares.get(key);
    lastKey = key;
    if (segs) return (lastSegs = segs);
    const out: number[] = [];
    const x0 = ci * NEAR - FLUSH_1, z0 = cj * NEAR - FLUSH_1, x1 = x0 + NEAR + 2 * FLUSH_1, z1 = z0 + NEAR + 2 * FLUSH_1;
    const add = (ax: number, az: number, dx: number, dz: number, r: number, i: number, tip: number[]): void => {
      const R = 2 * r; // (a mitre reaches that far)
      if (Math.max(ax, ax + dx) + R < x0 || Math.min(ax, ax + dx) - R > x1 || Math.max(az, az + dz) + R < z0 || Math.min(az, az + dz) - R > z1) return;
      const l2 = dx * dx + dz * dz;
      out.push(ax, az, dx, dz, l2 === 0 ? 0 : 1 / l2, r, chainOf(i), hard[i] || opts.curbed?.(graph.edges[i]) === false ? 1 : 0, across(i).length > 0 ? 1 : 0, ...tip);
    };
    const noCorner = [0, 0, 0, 0, 0, 0];
    for (const e of graph.edgesNear(x0 - 20, z0 - 20, x1 + 20, z1 + 20)) {
      if (groupOf[e.id] !== g) continue;
      for (let k = 1; k < e.points.length; k++) {
        const a = e.points[k - 1], b = e.points[k];
        add(a.x, a.z, b.x - a.x, b.z - a.z, e.width / 2, e.id, corner(a, b, e.points[k + 1], e.width / 2));
      }
      for (const n of [e.from, e.to]) {
        const r = Math.max(...at.get(n)!.map((i) => graph.edges[i].width / 2));
        if (r > e.width / 2) { const c = graph.nodes.get(n)!.pos; add(c.x, c.z, 0, 0, r, e.id, noCorner); }
      }
    }
    squares.set(key, (segs = new Float64Array(out)));
    return (lastSegs = segs);
  };
  /** Distance from the edge of the nearest road of group g (negative = on it), the curb's full height there, and that road's kind. */
  let edgeDist = 0;
  const curbAt = (g: number, x: number, z: number): number => {
    const segs = squareAt(g, Math.floor(x / NEAR), Math.floor(z / NEAR));
    let d1 = Infinity, c1 = -1, h1 = 0, d2 = Infinity, m1 = 0, m2 = 0; // nearest road, and the nearest other one
    for (let o = 0; o < segs.length; o += FIELDS) {
      const ex = x - segs[o], ez = z - segs[o + 1], dx = segs[o + 2], dz = segs[o + 3];
      const s = (ex * dx + ez * dz) * segs[o + 4], t = Math.max(0, Math.min(1, s));
      const tip = s > 1 ? cornerDist(segs, o + 9, ex - dx, ez - dz) : -1;
      const q = (ex - t * dx) ** 2 + (ez - t * dz) ** 2;
      // squared first: further off than the nearest other road (d2 >= d1 always), so nothing below would change
      const far = d2 + segs[o + 5];
      if (tip < 0 && far > 0 && q > far * far * 1.000001) continue;
      const d = (tip >= 0 ? tip : Math.sqrt(q)) - segs[o + 5], c = segs[o + 6];
      if (d < d1) {
        if (c !== c1) { d2 = d1; m2 = m1; }
        d1 = d; c1 = c; h1 = segs[o + 7]; m1 = segs[o + 8];
      } else if (d < d2 && c !== c1) { d2 = d; m2 = segs[o + 8]; }
    }
    edgeDist = d1;
    if (h1 === 1 || d1 > width + 2 || (m1 === 1 && m2 === 1 && d1 + d2 < MEDIAN_REACH)) return 0; // (a median is level)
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

  /** A look across from edge i: the two road edges of the gap, the gap's width, and the road on the far side. */
  interface Across { a: Vec3; b: Vec3; gap: number; to: number }
  const looks = new Map<number, (Across | null)[]>();
  /** The looks across along edge i, null where it has no median; [] for a road without any. */
  const across = (i: number): (Across | null)[] => {
    const known = looks.get(i);
    if (known) return known;
    const e = graph.edges[i];
    const out: (Across | null)[] = [];
    const pts = opts.medians && !hard[i] && e.oneway && (e.name || e.ref) ? lineOf(i) : [];
    if (pts.length) {
      const cum = [0];
      for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
      const L = cum[cum.length - 1];
      const at = (s: number): Vec3 => {
        let k = 1;
        while (k < pts.length - 1 && cum[k] < s) k++;
        const t = Math.max(0, Math.min(1, (s - cum[k - 1]) / (cum[k] - cum[k - 1]))), a = pts[k - 1], b = pts[k];
        return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: a.z + t * (b.z - a.z) };
      };
      const reach = e.width / 2 + MEDIAN_MAX + 15;
      const others = graph.edgesNear(...boxOf(pts, reach)).filter((f) =>
        f.id !== i && f.oneway && !hard[f.id] && groupOf[f.id] === groupOf[i] && (e.name ? f.name === e.name : f.ref === e.ref));
      const n = others.length ? Math.max(1, Math.ceil(L / MEDIAN_STEP)) : -1;
      for (let m = 0; m <= n; m++) {
        const p = at((L * m) / n), q0 = at(Math.max(0, (L * m) / n - 1.5)), q1 = at(Math.min(L, (L * m) / n + 1.5));
        const ul = Math.hypot(q1.x - q0.x, q1.z - q0.z), ux = (q1.x - q0.x) / ul, uz = (q1.z - q0.z) / ul;
        let best: Across | null = null;
        for (const f of others) {
          for (let k = 1; k < f.points.length; k++) {
            const c = f.points[k - 1], d = f.points[k], dx = d.x - c.x, dz = d.z - c.z, l = Math.hypot(dx, dz);
            if (l === 0 || (dx * ux + dz * uz) / l > -0.94) continue; // the other way, within 20 degrees
            // where the line across from p meets it: v along it, w metres to the right of p
            const v = -((c.x - p.x) * ux + (c.z - p.z) * uz) / (dx * ux + dz * uz);
            if (v < -0.5 / l || v > 1 + 0.5 / l) continue;
            const w = (c.x + v * dx - p.x) * -uz + (c.z + v * dz - p.z) * ux;
            const gap = Math.abs(w) - e.width / 2 - f.width / 2;
            if (gap <= 0.3 || gap > MEDIAN_MAX || (best && gap >= best.gap)) continue;
            const y = c.y + v * (d.y - c.y);
            if (Math.abs(y - p.y) > MEDIAN_SLOPE * (MEDIAN_REACH - gap)) continue;
            const sgn = Math.sign(w), qa = sgn * (e.width / 2), qb = sgn * (e.width / 2 + gap);
            best = { a: { x: p.x - uz * qa, y: p.y, z: p.z + ux * qa }, b: { x: p.x - uz * qb, y, z: p.z + ux * qb }, gap, to: f.id };
          }
        }
        out.push(best);
      }
      if (!out.some((x, k) => x && out[k + 1])) out.length = 0;
    }
    looks.set(i, out);
    return out;
  };
  interface Median { looks: Across[]; cuts: Cut[]; roads: Cut[] }
  const medians = new Map<number, Median[]>();
  /** The medians that edge i fills: stretches where the gap goes on evenly. Of two roads the one with the lower id fills it. */
  const mediansOf = (i: number): Median[] => {
    const known = medians.get(i);
    if (known) return known;
    const out: Median[] = [];
    let run: Across[] = [];
    const close = (): void => {
      if (run.length > 1) {
        const mid = run.map(({ a, b }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }));
        const near = around(mid, Math.max(...run.map((l) => l.gap)) / 2 + 0.5, groupOf[i], [i]);
        out.push({ looks: run, ...near });
      }
      run = [];
    };
    for (const l of across(i)) {
      const last = run[run.length - 1];
      if (last && l && (Math.abs(l.gap - last.gap) > 2 || (l.b.x - last.b.x) * (l.a.x - last.a.x) + (l.b.z - last.b.z) * (l.a.z - last.a.z) <= 0)) close();
      if (l && i < l.to) run.push(l); else close();
    }
    close();
    medians.set(i, out);
    return out;
  };
  const noFoot = (): void => {}; // (no curb on a median: never asked)
  /** Cells of a median between its road edges moved `inset` m inwards, stretch by stretch; `take` gets each stretch's least and greatest width. */
  const medianCells = (i: number, yAt: (x: number, z: number) => number, inset: number, take: (gap: number, widest: number) => number[] | null, drawn = false): void => {
    for (const m of mediansOf(i)) {
      for (let k = 1; k < m.looks.length; k++) {
        const p = m.looks[k - 1], q = m.looks[k], gap = Math.min(p.gap, q.gap);
        const out = gap > 2 * inset + 0.2 ? take(gap, Math.max(p.gap, q.gap)) : null;
        if (!out) continue;
        const to = (s: number, t: number): void => {
          const g = p.gap + s * (q.gap - p.gap), u = (inset + t * (g - 2 * inset)) / g;
          const ax = p.a.x + s * (q.a.x - p.a.x), az = p.a.z + s * (q.a.z - p.a.z), bx = p.b.x + s * (q.b.x - p.b.x), bz = p.b.z + s * (q.b.z - p.b.z);
          mx = ax + u * (bx - ax);
          mz = az + u * (bz - az);
        };
        if (!drawn) { cells({ pts: [], h: 0, cuts: m.cuts, roads: m.roads }, yAt, to, to, 0, 1, 0, 1, out, -1, noFoot); continue; }
        // nothing is drawn on a street that crosses: its road counts as a cut, and small cells that still touch it go
        const c: number[] = [];
        cells({ pts: [], h: 0, cuts: [...m.cuts, ...m.roads], roads: [] }, yAt, to, to, 0, 1, 0, 1, c, -1, noFoot);
        const onRoad = (x: number, z: number): boolean => { curbAt(groupOf[i], x, z); return edgeDist < 0; };
        for (let o = 0; o < c.length; o += 12) {
          if (onRoad(c[o], c[o + 2]) || onRoad(c[o + 3], c[o + 5]) || onRoad(c[o + 6], c[o + 8]) || onRoad(c[o + 9], c[o + 11]) || onRoad((c[o] + c[o + 6]) / 2, (c[o + 2] + c[o + 8]) / 2)) continue;
          for (let v = 0; v < 12; v++) out.push(c[o + v]);
        }
      }
    }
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
  // What a mapping (`to`, `test`, `foot`) last gave: they set these two, so no pair is made per point (P15-F1-T3).
  let mx = 0, mz = 0;
  type To = (s: number, q: number) => void;
  const cells = ( // g = surface group, for the curb; -1 = no curb
    b: Beside, yAt: (x: number, z: number) => number, to: To, test: To,
    s0: number, s1: number, q0: number, q1: number, out: number[], g: number, foot: (s: number) => void,
  ): void => {
    const sm = (s0 + s1) / 2, qm = (q0 + q1) / 2;
    // the four corners and the middle, on the outline proper
    test(s0, q0); const p0x = mx, p0z = mz;
    test(s1, q0); const p1x = mx, p1z = mz;
    test(s1, q1); const p2x = mx, p2z = mz;
    test(s0, q1); const p3x = mx, p3z = mz;
    test(sm, qm); const px = mx, pz = mz;
    // of the probes from the middle one: a cut further off holds none of them
    const reach = Math.max(0, Math.hypot(p0x - px, p0z - pz), Math.hypot(p1x - px, p1z - pz), Math.hypot(p2x - px, p2z - pz), Math.hypot(p3x - px, p3z - pz), Math.hypot(px - px, pz - pz));
    let least = Infinity; // the size down to which this cell is split
    for (let li = 0; li < 2; li++) {
      const list = li === 0 ? b.cuts : b.roads;
      for (let ci = 0; ci < list.length; ci++) {
        const c = list[ci];
        const t = c.l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - c.ax) * c.dx + (pz - c.az) * c.dz) / c.l2));
        if ((px - c.ax - t * c.dx) ** 2 + (pz - c.az - t * c.dz) ** 2 > (c.r + reach) ** 2) continue;
        // (0.1: the probes lie a little inside the cell)
        const n = (inCut(c, p0x, p0z, 0.1) ? 1 : 0) + (inCut(c, p1x, p1z, 0.1) ? 1 : 0) + (inCut(c, p2x, p2z, 0.1) ? 1 : 0) + (inCut(c, p3x, p3z, 0.1) ? 1 : 0) + (inCut(c, px, pz, 0.1) ? 1 : 0);
        if (n === 5) return; // wholly inside one convex cut
        if (n > 0) least = Math.min(least, li === 0 ? MIN_CUT : MIN_OVER);
      }
    }
    to(s0, q0); const c0x = mx, c0z = mz;
    to(s1, q0); const c1x = mx, c1z = mz;
    to(s1, q1); const c2x = mx, c2z = mz;
    to(s0, q1); const c3x = mx, c3z = mz;
    to(sm, qm); const c4x = mx, c4z = mz;
    const ds = Math.hypot(c1x - c0x, c1z - c0z), dq = Math.hypot(c3x - c0x, c3z - c0z);
    let y0 = 0, y1 = 0, y2 = 0, y3 = 0;
    if (Math.max(ds, dq) <= least) {
      y0 = yAt(c0x, c0z); y1 = yAt(c1x, c1z); y2 = yAt(c2x, c2z); y3 = yAt(c3x, c3z);
      const y4 = yAt(c4x, c4z);
      // a warped or curved cell, most of all where it lies over a street and would stick out of it (a NaN height: no)
      if (Math.abs(y4 - (y0 + y1 + y2 + y3) / 4) > tol || Math.abs(y0 + y2 - y1 - y3) > (least === MIN_OVER ? 1 : 4) * tol) least = MIN_BENT;
    }
    let up = false, u0 = 0, u1 = 0, u2 = 0, u3 = 0; // the curb's height at the corners
    if (opts.curb && g !== -1 && Math.max(ds, dq) <= least) {
      let on = 0;
      up = true;
      u0 = curbAt(g, c0x, c0z); if (edgeDist < 0) on++; u0 *= face();
      u1 = curbAt(g, c1x, c1z); if (edgeDist < 0) on++; u1 *= face();
      u2 = curbAt(g, c2x, c2z); if (edgeDist < 0) on++; u2 *= face();
      u3 = curbAt(g, c3x, c3z); if (edgeDist < 0) on++; u3 *= face();
      if (on > 0 && (u0 > 0.01 || u1 > 0.01 || u2 > 0.01 || u3 > 0.01)) { // partly over this road itself, at a bend: no step on the road
        if (Math.max(ds, dq) > MIN_OWN) least = MIN_OWN;
        else up = false;
      }
    }
    if (Math.max(ds, dq) > least) {
      const halveS = ds > least, halveQ = dq > least;
      for (let a = 0; a < (halveS ? 2 : 1); a++) {
        const sa = halveS && a === 1 ? sm : s0, sc = halveS && a === 0 ? sm : s1;
        for (let d = 0; d < (halveQ ? 2 : 1); d++) cells(b, yAt, to, test, sa, sc, halveQ && d === 1 ? qm : q0, halveQ && d === 0 ? qm : q1, out, g, foot);
      }
      return;
    }
    out.push(c0x, y0 + (up ? u0 : 0), c0z, c1x, y1 + (up ? u1 : 0), c1z, c2x, y2 + (up ? u2 : 0), c2z, c3x, y3 + (up ? u3 : 0), c3z);
    if (up && q0 === 0 && Math.max(u0, u1) > 0.01) { // the curb's face, from the road up to the strip
      foot(s0); const ax = mx, az = mz;
      foot(s1);
      out.push(ax, y0, az, mx, y1, mz, c1x, y1 + u1, c1z, c0x, y0 + u0, c0z);
    }
  };

  /** Cells of the ring of strip round c, outside a road of half width r0. */
  const ringCells = (b: Beside, mid: Vec3, r0: number, yAt: (x: number, z: number) => number, out: number[], g: number): void => {
    // straight between two corners of the 12-gon, so a split cell leaves no crack beside a whole one
    const map = (k: number, r0: number, r1: number) => (u: number, q: number): void => {
      const r = r0 + q * (r1 - r0), a = (k / SIDES) * 2 * Math.PI, c = ((k + 1) / SIDES) * 2 * Math.PI;
      mx = mid.x + r * (Math.cos(a) + u * (Math.cos(c) - Math.cos(a)));
      mz = mid.z + r * (Math.sin(a) + u * (Math.sin(c) - Math.sin(a)));
    };
    // chords: the road's own fan has 12 sides too, turned a little
    const flat = Math.cos(Math.PI / SIDES);
    for (let k = 0; k < SIDES; k++) {
      const foot = map(k, r0 + 0.02, r0 + 0.02);
      cells(b, yAt, map(k, (r0 + pad) * flat - 0.1, (b.h + pad) / flat), map(k, r0 + 0.05, b.h - 0.05), 0, 1, 0, 1, out, g, (u) => foot(u, 0));
    }
  };

  return {
    width,
    edgePieces(i) {
      const b = beside(i);
      if (!b) return [];
      const out = cutOut(runs(b.pts, b.h), b.cuts);
      for (const m of mediansOf(i)) { // 0.3 m into both roads, so that the outlines join
        const side = (from: 'a' | 'b', to: 'a' | 'b'): Pair[] => m.looks.map((l): Pair => {
          const t = 0.3 / l.gap;
          return [round(l[from].x - t * (l[to].x - l[from].x)), round(l[from].z - t * (l[to].z - l[from].z))];
        });
        out.push(...cutOut([[[...side('a', 'b'), ...side('b', 'a').reverse()]]], m.cuts));
      }
      return out;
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
      const nrm = (a: Vec3, c: Vec3): [number, number] => { const l = Math.hypot(c.x - a.x, c.z - a.z); return [(c.z - a.z) / l, -(c.x - a.x) / l]; };
      const side = pts.map((p, k): [number, number] => {
        if (k === 0) return nrm(p, pts[1]);
        if (k === pts.length - 1) return nrm(pts[k - 1], p);
        const u = nrm(pts[k - 1], p), v = nrm(p, pts[k + 1]);
        const x = u[0] + v[0], z = u[1] + v[1], l = Math.hypot(x, z);
        if (l < 1e-9) return u;
        const scale = Math.min(2, 1 / Math.max(0.5, (x * u[0] + z * u[1]) / l));
        return [(x / l) * scale, (z / l) * scale];
      });
      // too sharp to mitre: the strip ends square there, and a ring goes round the joint, as the outline does
      const sharp = pts.map((p, k) => k > 0 && k < pts.length - 1 && isSharp(pts[k - 1], p, pts[k + 1], b.h));
      /** Segment k (its end is pts[k]) as a road of half width r; flat where it ends at joint `flat`. */
      const leg = (k: number, r: number, flat = -1): Cut => {
        const a = pts[k - 1], dx = pts[k].x - a.x, dz = pts[k].z - a.z;
        return { ax: a.x, az: a.z, dx, dz, l2: dx * dx + dz * dz, r, flatA: flat === k - 1, flatB: flat === k };
      };
      for (let k = 1; k < pts.length; k++) {
        const a = pts[k - 1], c = pts[k], na = sharp[k - 1] ? nrm(a, c) : side[k - 1], nc = sharp[k] ? nrm(a, c) : side[k];
        // on the inner side of a sharp joint it lies over the next segment's road
        const on: Beside = sharp[k - 1] || sharp[k] ? { ...b, roads: [...b.roads, ...(sharp[k - 1] ? [leg(k - 1, half)] : []), ...(sharp[k] ? [leg(k + 1, half)] : [])] } : b;
        const n = Math.ceil(Math.hypot(c.x - a.x, c.z - a.z) / CELL_M);
        for (const sgn of [1, -1]) {
          const map = (q0: number, q1: number) => (s: number, q: number): void => {
            const d = sgn * (q0 + q * (q1 - q0));
            mx = a.x + s * (c.x - a.x) + d * (na[0] + s * (nc[0] - na[0]));
            mz = a.z + s * (c.z - a.z) + d * (na[1] + s * (nc[1] - na[1]));
          };
          const to = map(half + pad - 0.1, half + width + pad), test = map(half + 0.05, half + width - 0.05);
          const foot = map(half + 0.02, half + 0.02);
          for (let m = 0; m < n; m++) cells(on, height, to, test, m / n, (m + 1) / n, 0, 1, out, groupOf[i], (s) => foot(s, 0));
        }
        if (sharp[k]) ringCells({ ...b, roads: [...b.roads, leg(k, b.h - 0.3, k), leg(k + 1, b.h - 0.3, k)] }, c, half, height, out, groupOf[i]);
      }
      medianCells(i, height, 0.1, (_, widest) => (widest > 2 * width ? out : null)); // (narrower all along: the two strips cover it)
      return out;
    },
    medianTop(i, yAt) {
      const top: MedianTop = { grass: [], brick: [] };
      medianCells(i, yAt, MEDIAN_KERB, (gap) => (gap < MEDIAN_BRICK ? top.brick : top.grass), true);
      return top;
    },
    nodeCells(n, yAt) {
      const b = roundNode(n);
      const out: number[] = [];
      if (!b) return out;
      ringCells(b, b.c, b.r0, yAt, out, groupOf[at.get(n)![0]]);
      return out;
    },
  };
}
