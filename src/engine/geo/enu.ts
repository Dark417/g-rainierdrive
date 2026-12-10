// Design Doc 4.4. Equirectangular approximation around the origin; fine within tens of km.
import type { Vec3 } from '../sim';

export interface LatLon {
  lat: number;
  lon: number;
}

const EARTH_RADIUS = 6_371_008.8;
const RAD = Math.PI / 180;

export function createEnu(origin: LatLon) {
  const mPerLat = EARTH_RADIUS * RAD;
  const mPerLon = mPerLat * Math.cos(origin.lat * RAD);
  return {
    /** x = east, y = 0, z = south (north is -z). */
    toLocal(p: LatLon): Vec3 {
      return { x: (p.lon - origin.lon) * mPerLon, y: 0, z: -(p.lat - origin.lat) * mPerLat };
    },
    toLatLon(p: Vec3): LatLon {
      return { lat: origin.lat - p.z / mPerLat, lon: origin.lon + p.x / mPerLon };
    },
  };
}
