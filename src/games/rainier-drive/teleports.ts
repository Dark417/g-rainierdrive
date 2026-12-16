// Fixed places of the game: the map's origin and the teleport destinations. Imports nothing from the game.
import type { LatLon } from '../../engine/core';

/** The Space Needle: local (0, 0, 0). */
export const ORIGIN: LatLon = { lat: 47.6205, lon: -122.3493 };

export type TeleportId =
  | 'spaceNeedle'
  | 'pikePlace'
  | 'stadiums'
  | 'seatac'
  | 'i5'
  | 'paradise'
  | 'tacoma'
  | 'bellevue'
  | 'olympia'
  | 'spokane'
  | 'bellingham'
  | 'leavenworth'
  | 'mtBaker'
  | 'olympic'
  | 'portland'
  | 'mtHood'
  | 'columbiaGorge'
  | 'cannonBeach'
  | 'bend'
  | 'craterLake'
  | 'eugene';

export const TELEPORTS: Record<TeleportId, LatLon> = {
  spaceNeedle: ORIGIN,
  pikePlace: { lat: 47.6097, lon: -122.3422 },
  stadiums: { lat: 47.5933, lon: -122.3322 },
  seatac: { lat: 47.444, lon: -122.301 },
  i5: { lat: 47.5364, lon: -122.2982 },
  paradise: { lat: 46.7865, lon: -121.7366 },
  tacoma: { lat: 47.2529, lon: -122.4443 },
  bellevue: { lat: 47.6101, lon: -122.2015 },
  olympia: { lat: 47.0379, lon: -122.9007 },
  spokane: { lat: 47.6588, lon: -117.426 },
  bellingham: { lat: 48.7519, lon: -122.4787 },
  leavenworth: { lat: 47.5962, lon: -120.6615 },
  mtBaker: { lat: 48.8619, lon: -121.6789 },
  olympic: { lat: 48.1181, lon: -123.4307 },
  portland: { lat: 45.5152, lon: -122.6784 },
  mtHood: { lat: 45.3311, lon: -121.7113 },
  columbiaGorge: { lat: 45.5762, lon: -122.1158 },
  cannonBeach: { lat: 45.8918, lon: -123.9615 },
  bend: { lat: 44.0582, lon: -121.3153 },
  craterLake: { lat: 42.9118, lon: -122.1422 },
  eugene: { lat: 44.0521, lon: -123.0868 },
};
