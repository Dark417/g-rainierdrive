// P10-F10: town or country, by rule, until land use comes from OSM (needs the PC).
import type { LatLon } from '../../engine/geo';
import { PLACES } from './places';

export const ramp = (v: number, a: number, b: number): number => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** Metres of road in a 400 m square (`createStreetMetres`) up to which it is country. */
export const COUNTRY_M = 900;

/** Outside Seattle only the main streets are in the data, so a town also thins the trees out by distance (m) from its centre. */
const CENTRE_M = 1200;
const SUBURB_M = 3500;
const CENTRES: readonly LatLon[] = [PLACES[0], { lat: 47.605, lon: -122.333 }, ...PLACES.filter((p) => p.kind === 'city')];

/** 0 in the centre of a town, 1 outside it. */
export function openTown(at: LatLon): number {
  let d = Infinity;
  for (const c of CENTRES) d = Math.min(d, Math.hypot((at.lat - c.lat) * 111_320, (at.lon - c.lon) * 111_320 * Math.cos((c.lat * Math.PI) / 180)));
  return ramp(d, CENTRE_M, SUBURB_M);
}
