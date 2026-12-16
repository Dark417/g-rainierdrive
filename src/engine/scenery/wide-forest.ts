// P12-F4-T1: the forest as seen from the air: trees on all the land around, not only beside the roads. Thinner than the
// roadside rows (one place in 400 m²), so that 1.5 km around the player stay under MAX_TREES.
import { createRng } from '../core';
import type { Vec3 } from '../sim';
import { createStreetMetres, type RoadGraph } from '../world';
import type { Tree, TreeFinder } from './trees';

export interface WideForestOptions {
  /** Height of the land; null where it is not known: nothing grows there yet. */
  groundAt(x: number, z: number): number | null;
  /** As in TreePlaceOptions, with the height of the land itself. */
  density(x: number, z: number, groundY: number, streetM: number): number;
  cedars?: number;
}

const CELL = 200; // m, one seed each
const SPOT = 20; // m between two possible trunks before they are shifted
/** Free space (m) from the edge of a road to a trunk. */
export const ROAD_CLEAR_M = 6;
/** Trees get rare above the first steepness (rise over run) and stop at the second: rock. */
const STEEP = [0.8, 1.2] as const;
const SLOPE_SPAN = 15; // m to each side, for the steepness
const KEEP = 600; // squares remembered; a circle of 1.5 km touches about 200

/** Cost per new square: its 100 places times the road pieces in it. */
export function createWideForestFinder(graph: RoadGraph, opts: WideForestOptions): TreeFinder {
  const cells = new Map<string, Tree[]>();
  const streetM = createStreetMetres(graph);

  /** null while some of the land is not known: the square is asked for again. */
  const make = (cx: number, cz: number): Tree[] | null => {
    const x0 = cx * CELL, z0 = cz * CELL, n = CELL / SPOT;
    const segs: { a: Vec3; b: Vec3; r: number }[] = [];
    for (const e of graph.edgesNear(x0 - 40, z0 - 40, x0 + CELL + 40, z0 + CELL + 40)) {
      if (e.tunnel) continue;
      for (let i = 1; i < e.points.length; i++) segs.push({ a: e.points[i - 1], b: e.points[i], r: e.width / 2 + ROAD_CLEAR_M });
    }
    const onRoad = (x: number, z: number): boolean => segs.some(({ a, b, r }) => {
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
      return (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2 < r * r;
    });
    const town = streetM(x0 + CELL / 2, z0 + CELL / 2);
    const random = createRng(Math.imul(cx, 83492791) ^ Math.imul(cz, 39916801));
    const out: Tree[] = [];
    for (let k = 0; k < n * n; k++) {
      // every place takes the same numbers from the sequence, whether a tree stands there or not
      const x = x0 + ((k % n) + random()) * SPOT, z = z0 + (Math.floor(k / n) + random()) * SPOT;
      const chance = random(), kind = random() < (opts.cedars ?? 0.3) ? 'cedar' as const : 'fir' as const;
      const size = random(), turn = random() * Math.PI * 2, shade = random();
      const y = opts.groundAt(x, z);
      if (y === null) return null;
      if (chance >= opts.density(x, z, y, town)) continue;
      const [e, w, s, north] = [opts.groundAt(x + SLOPE_SPAN, z), opts.groundAt(x - SLOPE_SPAN, z), opts.groundAt(x, z + SLOPE_SPAN), opts.groundAt(x, z - SLOPE_SPAN)];
      const steep = Math.hypot((e ?? y) - (w ?? y), (s ?? y) - (north ?? y)) / (2 * SLOPE_SPAN);
      if (steep > STEEP[0] + size * (STEEP[1] - STEEP[0]) || onRoad(x, z)) continue;
      const height = kind === 'fir' ? 18 + size * size * 24 : 14 + size * 15;
      out.push({ kind, x, z, roadY: y, height, radius: height * (kind === 'fir' ? 0.15 : 0.2), turn, shade });
    }
    return out;
  };

  return {
    near(p, radius) {
      const out: Tree[] = [];
      for (let cx = Math.floor((p.x - radius) / CELL); cx <= Math.floor((p.x + radius) / CELL); cx++) {
        for (let cz = Math.floor((p.z - radius) / CELL); cz <= Math.floor((p.z + radius) / CELL); cz++) {
          const dx = Math.max(cx * CELL - p.x, 0, p.x - (cx + 1) * CELL), dz = Math.max(cz * CELL - p.z, 0, p.z - (cz + 1) * CELL);
          if (dx * dx + dz * dz > radius * radius) continue;
          const key = `${cx},${cz}`;
          let trees = cells.get(key);
          if (trees) cells.delete(key); // keeps the order of use
          else {
            const made = make(cx, cz);
            if (!made) continue;
            trees = made;
          }
          cells.set(key, trees);
          for (const t of trees) out.push(t);
        }
      }
      for (const key of cells.keys()) {
        if (cells.size <= KEEP) break;
        cells.delete(key);
      }
      return out;
    },
  };
}
