// P13-F2-T1: street trees. Rows of round city trees behind the sidewalk's wall of town streets, placed by rule from the
// road graph (there is no tree data): the same street gets the same trees in every run. Drawn by the tree layer.
import { createRng } from '../core';
import type { Vec3 } from '../sim';
import type { RoadEdge, RoadGraph } from '../world';
import type { Tree, TreeFinder, TreeKind } from './trees';

/** The three kinds of city tree (trees.ts draws them). */
export const STREET_TREE_KINDS: readonly TreeKind[] = ['maple', 'oak', 'cherry'];

export interface StreetTreeOptions {
  /** Whether `e` is a town street with a sidewalk: only those get trees. */
  street(e: RoadEdge): boolean;
  /** Places of road signs: no tree stands within SIGN_CLEAR m of one, so none hides it. */
  signs?: readonly { x: number; z: number }[];
  /** Whether a building stands within `r` m of (x, z); absent = not known (no building data loaded). */
  building?(x: number, z: number, r: number): boolean;
}

/** Trees stand this far (m) from the road's edge: behind the sidewalk's wall, so no car can reach a trunk. */
export const STREET_TREE_M = 3.2;
/** Metres between two trees of a row. */
export const STREET_TREE_STEP = 12;
/** No tree this close (m) to a road sign. */
export const SIGN_CLEAR = 15;
/** No tree this close (m) to a building. */
export const BUILDING_CLEAR = 1;
const END_CLEAR = 6; // m past the widest road at a junction, so no tree stands in the corner of two sidewalks
const CELL = 200;

/** Finds street trees in the 200 m squares round a point, made on first use from the roads in and near each square. */
export function createStreetTreeFinder(graph: RoadGraph, opts: StreetTreeOptions): TreeFinder {
  const cells = new Map<string, Tree[]>();
  const signCells = new Map<string, { x: number; z: number }[]>();
  for (const s of opts.signs ?? []) {
    const key = `${Math.floor(s.x / CELL)},${Math.floor(s.z / CELL)}`;
    const list = signCells.get(key);
    if (list) list.push(s); else signCells.set(key, [s]);
  }
  const nearSign = (x: number, z: number): boolean => {
    for (let i = Math.floor((x - SIGN_CLEAR) / CELL); i <= Math.floor((x + SIGN_CLEAR) / CELL); i++) {
      for (let j = Math.floor((z - SIGN_CLEAR) / CELL); j <= Math.floor((z + SIGN_CLEAR) / CELL); j++) {
        for (const s of signCells.get(`${i},${j}`) ?? []) if ((s.x - x) ** 2 + (s.z - z) ** 2 < SIGN_CLEAR * SIGN_CLEAR) return true;
      }
    }
    return false;
  };
  const ends = new Map<number, number>(); // node id -> road ends there
  const endsAt = (id: number): number => {
    let n = ends.get(id);
    if (n !== undefined) return n;
    const pos = graph.nodes.get(id)?.pos;
    n = 0;
    if (pos) for (const e of graph.edgesNear(pos.x - 1, pos.z - 1, pos.x + 1, pos.z + 1)) n += (e.from === id ? 1 : 0) + (e.to === id ? 1 : 0);
    ends.set(id, n);
    return n;
  };

  const make = (cx: number, cz: number): Tree[] => {
    const x0 = cx * CELL, z0 = cz * CELL, R = 40;
    const near = graph.edgesNear(x0 - R, z0 - R, x0 + CELL + R, z0 + CELL + R);
    const segs: { e: RoadEdge; a: Vec3; b: Vec3 }[] = [];
    for (const e of near) for (let i = 1; i < e.points.length; i++) segs.push({ e, a: e.points[i - 1], b: e.points[i] });
    const widest = (id: number): number => Math.max(0, ...near.filter((e) => e.from === id || e.to === id).map((e) => e.width / 2));
    const out: Tree[] = [];
    for (const e of near) {
      if (!opts.street(e) || e.bridge || e.tunnel || e.layer !== 0 || e.points.length < 2) continue;
      // trees hang on the edge's own seed: the same street gets the same row whichever square asks first
      const random = createRng(Math.imul(e.id + 1, 2654435761) ^ 0x5bd1e995);
      const free0 = endsAt(e.from) >= 3 ? widest(e.from) + END_CLEAR : 0;
      const free1 = endsAt(e.to) >= 3 ? widest(e.to) + END_CLEAR : 0;
      const d = e.width / 2 + STREET_TREE_M;
      let s = 0;
      for (const side of [1, -1] as const) {
        s = 0;
        let next = free0 + STREET_TREE_STEP / 2;
        for (let i = 1; i < e.points.length; i++) {
          const a = e.points[i - 1], b = e.points[i], len = Math.hypot(b.x - a.x, b.z - a.z);
          for (; len > 0 && next <= s + len; next += STREET_TREE_STEP) {
            // every place takes the same numbers from the sequence, whether a tree stands there or not
            const k = Math.floor(random() * STREET_TREE_KINDS.length), size = random(), turn = random() * Math.PI * 2, shade = random();
            if (next > e.length - free1) continue;
            const t = (next - s) / len, ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
            // right of the direction (ux, uz) is (-uz, ux): x = east, z = south
            const x = a.x + (b.x - a.x) * t - uz * d * side, z = a.z + (b.z - a.z) * t + ux * d * side;
            if (Math.floor(x / CELL) !== cx || Math.floor(z / CELL) !== cz) continue;
            if (!clearOfRoads(segs, x, z) || nearSign(x, z) || opts.building?.(x, z, BUILDING_CLEAR)) continue;
            const kind = STREET_TREE_KINDS[k];
            const height = kind === 'cherry' ? 5 + size * 2 : 8 + size * 5;
            out.push({ kind, x, z, roadY: a.y + (b.y - a.y) * t, height, radius: height * (kind === 'cherry' ? 0.4 : 0.32), turn, shade });
          }
          s += len;
        }
      }
    }
    return out;
  };

  return {
    near(p, radius) {
      const out: Tree[] = [];
      for (let cx = Math.floor((p.x - radius) / CELL); cx <= Math.floor((p.x + radius) / CELL); cx++) {
        for (let cz = Math.floor((p.z - radius) / CELL); cz <= Math.floor((p.z + radius) / CELL); cz++) {
          const key = `${cx},${cz}`;
          let trees = cells.get(key);
          if (!trees) cells.set(key, (trees = make(cx, cz)));
          for (const t of trees) if ((t.x - p.x) ** 2 + (t.z - p.z) ** 2 <= radius * radius) out.push(t);
        }
      }
      return out;
    },
  };
}

/** Whether (x, z) lies at least STREET_TREE_M from the edge of every road: on nobody's road or sidewalk. */
function clearOfRoads(segs: { e: RoadEdge; a: Vec3; b: Vec3 }[], x: number, z: number): boolean {
  for (const { e, a, b } of segs) {
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < e.width / 2 + STREET_TREE_M - 0.01) return false;
  }
  return true;
}
