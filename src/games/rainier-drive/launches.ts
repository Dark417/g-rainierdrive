// P12-F3: where one can take off (card G1 = A) and the wind there (card G4 = A: one fixed wind per place).
import type { LatLon } from '../../engine/core';

export interface LaunchPlace {
  id: string;
  label: string;
  subtitle: string;
  at: LatLon;
  /** Height of the ground (m, zoom 12 elevation tiles), for the time before the terrain there is loaded. */
  height: number;
  /** Where the pilot looks and flies first, radians clockwise from north: a direction with a long glide. */
  heading: number;
  wind: { from: number; speed: number };
}

const DEG = Math.PI / 180;

/** Straight glides without lift, computed on the same tiles: Camp Muir 36 min, Mount Si 17 min, Tiger Mountain 11 min. */
export const LAUNCHES: readonly LaunchPlace[] = [
  { id: 'campMuir', label: 'Camp Muir', subtitle: 'Mt. Rainier, 10,100 ft', at: { lat: 46.8357, lon: -121.7328 }, height: 3077, heading: 150 * DEG, wind: { from: 225 * DEG, speed: 7 } },
  { id: 'mountSi', label: 'Mount Si', subtitle: 'North Bend, 4,160 ft', at: { lat: 47.5078, lon: -121.7397 }, height: 1267, heading: 300 * DEG, wind: { from: 270 * DEG, speed: 6 } },
  { id: 'tigerMountain', label: 'Tiger Mountain', subtitle: 'Issaquah, 2,940 ft', at: { lat: 47.5039, lon: -121.9753 }, height: 897, heading: 250 * DEG, wind: { from: 250 * DEG, speed: 6 } },
];
