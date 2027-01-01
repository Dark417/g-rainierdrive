// P10-F10-T6: loads OSM guard rails and land-use polygons along the hero route (data/roadside.json) and indexes them
// spatially so barrier and tree queries stay O(1) without scanning all ways or polygons on every frame.
import roadsideRaw from '../../../data/roadside.json';
import type { Enu } from '../../engine/geo';
import type { BarrierKind, BarrierOsmOptions, BarrierPolyline } from '../../engine/scenery';

export type LandKind = 'forest' | 'scrub' | 'open' | 'urban' | 'water';

export interface RoadsideData {
  attribution: string;
  barrierCorridorM: number;
  route: [number, number][];
  barriers: { kind: BarrierKind; pts: [number, number][] }[];
  land: { kind: LandKind; ring: [number, number][] }[];
}

export const ROADSIDE_DATA = roadsideRaw as RoadsideData;

const CORRIDOR_CELL = 400; // m
const LAND_CELL = 500; // m

/** Higher number wins when OSM land-use polygons overlap at a point (e.g. a lake or town inside a forest). */
const LAND_PRIORITY: Record<LandKind, number> = {
  forest: 1,
  scrub: 2,
  open: 3,
  urban: 4,
  water: 5,
};

function segDistSq(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  const ex = px - ax - t * dx, ez = pz - az - t * dz;
  return ex * ex + ez * ez;
}

/** Builds `BarrierOsmOptions` from `data`: local polylines plus an O(1) corridor predicate replacing `barrierRule`. */
export function createOsmBarriers(enu: Enu, data: RoadsideData = ROADSIDE_DATA): BarrierOsmOptions {
  const polylines: BarrierPolyline[] = data.barriers.map((b) => ({
    kind: b.kind,
    points: b.pts.map(([lat, lon]) => enu.toLocal({ lat, lon })),
  }));
  const routePts = data.route.map(([lat, lon]) => enu.toLocal({ lat, lon }));
  const radius = data.barrierCorridorM;
  const r2 = radius * radius;
  const grid = new Map<string, number[]>();
  for (let i = 1; i < routePts.length; i++) {
    const a = routePts[i - 1], b = routePts[i];
    const x0 = Math.floor((Math.min(a.x, b.x) - radius) / CORRIDOR_CELL);
    const x1 = Math.floor((Math.max(a.x, b.x) + radius) / CORRIDOR_CELL);
    const z0 = Math.floor((Math.min(a.z, b.z) - radius) / CORRIDOR_CELL);
    const z1 = Math.floor((Math.max(a.z, b.z) + radius) / CORRIDOR_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = `${cx},${cz}`;
        let list = grid.get(key);
        if (!list) grid.set(key, (list = []));
        list.push(i);
      }
    }
  }
  const covered = (x: number, z: number): boolean => {
    const list = grid.get(`${Math.floor(x / CORRIDOR_CELL)},${Math.floor(z / CORRIDOR_CELL)}`);
    if (!list) return false;
    for (const i of list) {
      const a = routePts[i - 1], b = routePts[i];
      if (segDistSq(x, z, a.x, a.z, b.x, b.z) <= r2) return true;
    }
    return false;
  };
  return { polylines, covered };
}

interface IndexedLand {
  kind: LandKind;
  priority: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Interleaved [x0, z0, x1, z1, ...]. */
  ring: Float64Array;
}

function pointInFlatRing(ring: Float64Array, x: number, z: number): boolean {
  let odd = false;
  const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
  }
  return odd;
}

/** Builds an O(1) spatial lookup returning the OSM land-use class at local `(x, z)`, or null outside OSM polygons. */
export function createOsmLandUse(enu: Enu, data: RoadsideData = ROADSIDE_DATA): (x: number, z: number) => LandKind | null {
  const polys: IndexedLand[] = [];
  const grid = new Map<string, IndexedLand[]>();
  for (const area of data.land) {
    if (area.ring.length < 3) continue;
    const flat = new Float64Array(area.ring.length * 2);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < area.ring.length; i++) {
      const p = enu.toLocal({ lat: area.ring[i][0], lon: area.ring[i][1] });
      flat[i * 2] = p.x;
      flat[i * 2 + 1] = p.z;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const item: IndexedLand = { kind: area.kind, priority: LAND_PRIORITY[area.kind], minX, maxX, minZ, maxZ, ring: flat };
    polys.push(item);
    for (let cx = Math.floor(minX / LAND_CELL); cx <= Math.floor(maxX / LAND_CELL); cx++) {
      for (let cz = Math.floor(minZ / LAND_CELL); cz <= Math.floor(maxZ / LAND_CELL); cz++) {
        const key = `${cx},${cz}`;
        let list = grid.get(key);
        if (!list) grid.set(key, (list = []));
        list.push(item);
      }
    }
  }
  return (x, z) => {
    const list = grid.get(`${Math.floor(x / LAND_CELL)},${Math.floor(z / LAND_CELL)}`);
    if (!list) return null;
    let best: IndexedLand | null = null;
    for (const p of list) {
      if (best && p.priority <= best.priority) continue;
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      if (pointInFlatRing(p.ring, x, z)) best = p;
    }
    return best ? best.kind : null;
  };
}
