// P10-F10-T3 / P10-F10-T6: where trees stand in Washington and Oregon. Uses OSM land-use polygons where available,
// falling back to regional rules elsewhere.
import type { LatLon } from '../../engine/geo';
import type { TreePlaceOptions } from '../../engine/scenery';
import type { RoadEdge } from '../../engine/world';
import type { LandKind } from './roadside-data';
import { SIDEWALK, SIDEWALK_M } from './sidewalk';
import { COUNTRY_M, openTown, ramp } from './town';

/** Trees get rare above the first and stop at the second height (m): the tree line on Rainier is at about 2,000 m. */
export const THIN_FROM_M = 1500;
export const TREE_LINE_M = 2000;
/** Metres of road in a 400 m square (see COUNTRY_M) from which on it is a city centre without firs. */
const CITY_M = 3200;
/** Up to this height (m) beside the sea or a dock there is no ground to stand on. */
const SHORE_Y = 2;

/** Longitude of the crest of the Cascades: wet forest to the west of it, dry land to the east. */
const crest = (lat: number): number => (lat > 47 ? -121.1 : lat > 45.8 ? -121.4 : -121.75);

/** Smooth noise 0..1 with patches of about `size` m: clearings and fields. */
function patches(x: number, z: number, size: number): number {
  const i = Math.floor(x / size), j = Math.floor(z / size);
  const s = (t: number): number => t * t * (3 - 2 * t);
  const u = s(x / size - i), v = s(z / size - j);
  const h = (a: number, b: number): number => {
    let k = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}

/** Share of tree places in use (0..1) at a point, given road height (m), nearby streets, noise (0..1), and optional OSM land class. */
export function forestDensity(at: LatLon, roadY: number, streetM: number, noise: number, landKind: LandKind | null = null): number {
  if (roadY < SHORE_Y || roadY >= TREE_LINE_M) return 0;
  const alpine = 1 - ramp(roadY, THIN_FROM_M, TREE_LINE_M);
  if (landKind !== null) {
    if (landKind === 'water') return 0;
    if (landKind === 'forest') return 0.9 * alpine;
    if (landKind === 'scrub') return 0.35 * alpine;
    if (landKind === 'open') return 0.06 * alpine;
    return 0.02 * (1 - ramp(streetM, COUNTRY_M, CITY_M)); // urban: sparse outside dense city centre
  }
  const west = 1 - ramp(at.lon, crest(at.lat), crest(at.lat) + 0.5);
  const hills = ramp(roadY, 120, 450); // the valleys are farmed, the hills are forest
  const open = ramp(noise, 0.62 - 0.6 * hills, 0.75 - 0.6 * hills); // how much of a field or clearing survives
  const wild = (0.1 + 0.75 * west) * alpine;
  return wild * (0.12 + 0.88 * Math.max(open, hills)) * (1 - ramp(streetM, COUNTRY_M, CITY_M)) * openTown(at);
}

/** Free space between a road's edge and the first trunk: the sidewalk and its wall, or the wall of a hard edge, then room for the crown. */
export const treeClear = (e: RoadEdge): number => (SIDEWALK.hard!(e) ? 4.5 : SIDEWALK_M + 2.5);

export const forest = (
  toLatLon: (p: { x: number; y: number; z: number }) => LatLon,
  taken: (x: number, z: number) => boolean,
  landKindAt?: (x: number, z: number) => LandKind | null,
): TreePlaceOptions => ({
  density: (x, z, roadY, streetM) => (taken(x, z) ? 0 : forestDensity(toLatLon({ x, y: 0, z }), roadY, streetM, patches(x, z, 500), landKindAt?.(x, z) ?? null)),
  clear: treeClear,
  cedars: 0.3,
});
