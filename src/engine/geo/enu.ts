// Lat/lon <-> local metres (Design Doc 4.4). Equirectangular around the origin; x = east, z = south, y = 0.
import type { Vec3 } from '../sim';

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Enu {
  toLocal(p: LatLon): Vec3;
  toLatLon(p: Vec3): LatLon;
}

const EARTH_RADIUS = 6_371_008.8;
const RAD = Math.PI / 180;

export function createEnu(origin: LatLon): Enu {
  const mPerDeg = EARTH_RADIUS * RAD;
  const lonScale = mPerDeg * Math.cos(origin.lat * RAD);
  return {
    toLocal: (p) => ({ x: (p.lon - origin.lon) * lonScale, y: 0, z: -(p.lat - origin.lat) * mPerDeg }),
    toLatLon: (p) => ({ lat: origin.lat - p.z / mPerDeg, lon: origin.lon + p.x / lonScale }),
  };
}
