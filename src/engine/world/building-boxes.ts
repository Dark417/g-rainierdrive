// P10-F2-T1: building collision. One oriented box per OSM building footprint that touches a drivable area, filed into
// the 2 km road chunk of its centre and capped per chunk; the road chunk manager loads them with the chunk's walls.
import type { StaticBox } from '../sim';
import { chunkKey } from './chunks';

/** Most building boxes one road chunk holds (decisions.md 2026-12-29); the largest footprints are kept. */
export const MAX_BUILDING_BOXES_PER_CHUNK = 400;
/** How far out from a footprint's outline (m) a drivable surface still counts as touching it. */
export const BUILDING_TOUCH_M = 1.5;
/** Box below the footprint's lowest ground point (m), so slopes leave no gap under the wall. */
const BURY_M = 2;

export interface BuildingFootprint {
  /** Flat [x0, z0, x1, z1, ...] in local metres (as `BuildingInput.ring`). */
  ring: readonly number[];
  /** Ground height (m) under the footprint. */
  baseY: number;
  /** Height above the ground (m). */
  height: number;
}

/** The smallest-area box whose sides follow one of the footprint's edges (exact for rectangles). */
export function footprintBox(f: BuildingFootprint): StaticBox & { area: number } {
  const r = f.ring, n = r.length / 2;
  let best = { area: Infinity, a: 0, cu: 0, cv: 0, hu: 0, hv: 0 };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1];
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    const ux = dx / len, uz = dz / len;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = r[k * 2], z = r[k * 2 + 1];
      const u = x * ux + z * uz, v = -x * uz + z * ux;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best.area) best = { area, a: Math.atan2(uz, ux), cu: (u0 + u1) / 2, cv: (v0 + v1) / 2, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2 };
  }
  const c = Math.cos(best.a), s = Math.sin(best.a);
  const bottom = f.baseY - BURY_M, top = f.baseY + Math.max(f.height, 1);
  return {
    // box x axis along (c, s) in x-z; Rapier's rotation about +y by θ maps x to (cos θ, -sin θ): θ = -a
    center: { x: best.cu * c - best.cv * s, y: (bottom + top) / 2, z: best.cu * s + best.cv * c },
    halfExtents: { x: best.hu, y: (top - bottom) / 2, z: best.hv },
    rotationY: -best.a,
    area: best.area,
  };
}

/**
 * Boxes of the footprints whose outline (pushed out by `BUILDING_TOUCH_M`) reaches a drivable point, by road chunk key
 * of the box centre; at most `cap` per chunk, largest first. `drivable(x, z)` answers from the game's corridor.
 */
export function buildingBoxesByChunk(
  footprints: readonly BuildingFootprint[],
  drivable: (x: number, z: number) => boolean,
  chunkSize: number,
  cap = MAX_BUILDING_BOXES_PER_CHUNK,
): Map<string, StaticBox[]> {
  const byChunk = new Map<string, (StaticBox & { area: number })[]>();
  for (const f of footprints) {
    if (f.ring.length < 6) continue;
    const box = footprintBox(f);
    if (!touches(box, drivable)) continue;
    const key = chunkKey(Math.floor(box.center.x / chunkSize), Math.floor(box.center.z / chunkSize));
    let list = byChunk.get(key);
    if (!list) byChunk.set(key, (list = []));
    list.push(box);
  }
  const out = new Map<string, StaticBox[]>();
  for (const [key, list] of byChunk) {
    list.sort((a, b) => b.area - a.area);
    out.set(key, list.slice(0, cap).map(({ center, halfExtents, rotationY }) => ({ center, halfExtents, rotationY })));
  }
  return out;
}

/**
 * The boxes a road chunk keeps after one more building cell loaded (review PR28 finding 1): `old` and `add` together,
 * largest footprint first (a box's plan area, 4 hx hz), at most `cap`; the same set whatever order the cells load in.
 */
export function mergeChunkBoxes(old: readonly StaticBox[] | undefined, add: readonly StaticBox[], cap = MAX_BUILDING_BOXES_PER_CHUNK): StaticBox[] {
  const area = (b: StaticBox): number => b.halfExtents.x * b.halfExtents.z;
  return [...(old ?? []), ...add].sort((a, b) => area(b) - area(a)).slice(0, cap);
}

/** Whether a point every ~2 m along the box outline, `BUILDING_TOUCH_M` outside it, is drivable. */
function touches(b: StaticBox, drivable: (x: number, z: number) => boolean): boolean {
  const a = -(b.rotationY ?? 0), c = Math.cos(a), s = Math.sin(a);
  const hu = b.halfExtents.x + BUILDING_TOUCH_M, hv = b.halfExtents.z + BUILDING_TOUCH_M;
  const corners: [number, number][] = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]];
  for (let k = 0; k < 4; k++) {
    const [u0, v0] = corners[k], [u1, v1] = corners[(k + 1) % 4];
    const steps = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 2));
    for (let t = 0; t < steps; t++) {
      const u = u0 + ((u1 - u0) * t) / steps, v = v0 + ((v1 - v0) * t) / steps;
      if (drivable(b.center.x + u * c - v * s, b.center.z + u * s + v * c)) return true;
    }
  }
  return false;
}
