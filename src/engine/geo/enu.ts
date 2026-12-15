// Lat/lon <-> local metres (Design Doc 4.4, P7-1). Spherical Lambert Conformal Conic (2 standard parallels,
// 44.5°N / 47.5°N for WA + OR): x = east, z = south, y = 0, origin -> (0, 0, 0), <0.3% scale error across 600+ km.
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
const DEG = 180 / Math.PI;
const QTR_PI = Math.PI / 4;

export function createEnu(origin: LatLon): Enu {
  const phi0 = origin.lat * RAD;
  const lam0 = origin.lon * RAD;
  // Use WA/OR optimal standard parallels (44.5°N, 47.5°N) for PNW origins; otherwise bracket origin.lat by +-1.5°.
  const inPnw = origin.lat >= 40 && origin.lat <= 52;
  const sp1 = (inPnw ? 44.5 : Math.max(-80, Math.min(80, origin.lat - 1.5))) * RAD;
  const sp2 = (inPnw ? 47.5 : Math.max(-80, Math.min(80, origin.lat + 1.5))) * RAD;

  // Near-equator fallback (where |sp1 + sp2| ~ 0 and cone flattens to cylinder)
  if (Math.abs(sp1 + sp2) < 1e-3) {
    const mPerDeg = EARTH_RADIUS * RAD;
    const lonScale = mPerDeg * Math.cos(phi0);
    return {
      toLocal: (p) => ({ x: (p.lon - origin.lon) * lonScale, y: 0, z: -(p.lat - origin.lat) * mPerDeg }),
      toLatLon: (p) => ({ lat: origin.lat - p.z / mPerDeg, lon: origin.lon + p.x / lonScale }),
    };
  }

  // Both parallels clamped to the same value (origins beyond +-81.5°): the two-parallel formula is 0 / 0; its limit
  // is the cone tangent at that parallel, n = sin(sp1).
  const n = Math.abs(sp2 - sp1) < 1e-12
    ? Math.sin(sp1)
    : Math.log(Math.cos(sp1) / Math.cos(sp2)) / Math.log(Math.tan(QTR_PI + sp2 / 2) / Math.tan(QTR_PI + sp1 / 2));
  const F = (Math.cos(sp1) * Math.pow(Math.tan(QTR_PI + sp1 / 2), n)) / n;
  const rhoOf = (phi: number): number => (EARTH_RADIUS * F) / Math.pow(Math.tan(QTR_PI + phi / 2), n);
  const rho0 = rhoOf(phi0);

  return {
    toLocal(p) {
      const phi = p.lat * RAD;
      const theta = n * (p.lon * RAD - lam0);
      const rho = rhoOf(phi);
      const x = rho * Math.sin(theta);
      const z = rho * Math.cos(theta) - rho0;
      return { x: Object.is(x, -0) ? 0 : x, y: 0, z: Object.is(z, -0) ? 0 : z };
    },
    toLatLon(p) {
      const dx = p.x;
      const dy = rho0 + p.z;
      const sgn = n >= 0 ? 1 : -1;
      const rho = sgn * Math.hypot(dx, dy);
      const theta = sgn >= 0 ? Math.atan2(dx, dy) : Math.atan2(-dx, -dy);
      const phi = 2 * Math.atan(Math.pow((EARTH_RADIUS * F) / rho, 1 / n)) - Math.PI / 2;
      const lam = lam0 + theta / n;
      return { lat: phi * DEG, lon: lam * DEG };
    },
  };
}
