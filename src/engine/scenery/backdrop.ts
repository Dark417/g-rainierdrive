// P10-F7: the far backdrop: for each region the ridges on its horizon, as one strip of curtains in haze colours. Pure
// geometry from data/backdrop.json (tools/fetch-backdrop.ts); runs without three.js.
// Every top vertex stands where that ridge point really is, so peaks keep their true bearing and height from anywhere in
// the region, not only from its centre.
import type { LatLon } from '../geo';
import { EARTH_RADIUS_M, curvatureDrop } from './far';
import type { TileProjector } from './tiles';

/** Distance bands (km from the region's centre) that each have their own ridge line. Nearer than 30 km is real terrain (card C14). */
export const BACKDROP_BANDS_KM = [30, 60, 110, 190] as const;

/** Centres: towns the roads pass, so that no road lies far from one. */
export const BACKDROP_REGIONS: readonly (LatLon & { id: string })[] = [
  { id: 'seattle', lat: 47.6205, lon: -122.3493 },
  { id: 'olympia', lat: 47.0379, lon: -122.9007 },
  { id: 'portland', lat: 45.5152, lon: -122.6784 },
  { id: 'hoodRiver', lat: 45.7054, lon: -121.5215 },
  { id: 'bend', lat: 44.0582, lon: -121.3153 },
  { id: 'eugene', lat: 44.0521, lon: -123.0868 },
  { id: 'medford', lat: 42.3265, lon: -122.8756 },
  { id: 'spokane', lat: 47.6588, lon: -117.426 },
  { id: 'ellensburg', lat: 46.9965, lon: -120.5478 },
];

export interface BackdropRegion {
  lat: number;
  lon: number;
  /** Per band, clockwise from north: bearing (hundredths of a degree), distance (100 m), height above the sea (m) of each point. */
  bands: number[][];
}
export interface BackdropJson {
  meta: { source: string; fetchedAt: string; bandsKm: number[] };
  regions: Record<string, BackdropRegion>;
}

/** The point `d` m from (lat, lon) at `az` radians clockwise from north, on the sphere. */
export function destination(lat: number, lon: number, az: number, d: number): LatLon {
  const p = (lat * Math.PI) / 180, a = d / EARTH_RADIUS_M;
  const q = Math.asin(Math.sin(p) * Math.cos(a) + Math.cos(p) * Math.sin(a) * Math.cos(az));
  const dl = Math.atan2(Math.sin(az) * Math.sin(a) * Math.cos(p), Math.cos(a) - Math.sin(p) * Math.sin(q));
  return { lat: (q * 180) / Math.PI, lon: lon + (dl * 180) / Math.PI };
}

/** The region whose centre is nearest to local point (x, z). */
export function backdropRegionAt(data: BackdropJson, enu: TileProjector, x: number, z: number): string {
  let best = '', d = Infinity;
  for (const [id, r] of Object.entries(data.regions)) {
    const c = enu.toLocal({ lat: r.lat, lon: r.lon }), e = Math.hypot(c.x - x, c.z - z);
    if (e < d) { d = e; best = id; }
  }
  return best;
}

const FOOT_Y = -400; // the curtain's lower edge, under every horizon
const NEAR_HILL = [0.42, 0.53, 0.62], FAR_HAZE = [0.61, 0.72, 0.82], SNOW = [0.8, 0.86, 0.93]; // sRGB, 0..1
const SNOW_FROM_M = 2000, SNOW_FULL_M = 3000;

/** One region's curtains as one mesh: world positions (heights as seen from the region's centre), each vertex's height above the sea (`alts`), vertex colours (sRGB) and triangles, farthest band first. */
export function buildBackdropStrip(region: BackdropRegion, enu: TileProjector): { positions: Float32Array; colors: Float32Array; indices: Uint32Array; alts: Float32Array } {
  const alts: number[] = [], pos: number[] = [], col: number[] = [], idx: number[] = [];
  const far = BACKDROP_BANDS_KM[BACKDROP_BANDS_KM.length - 1] * 1000;
  for (const band of [...region.bands].reverse()) {
    const first = pos.length / 3, n = band.length / 3;
    for (let k = 0; k < n; k++) {
      const d = band[k * 3 + 1] * 100, alt = band[k * 3 + 2];
      const p = enu.toLocal(destination(region.lat, region.lon, ((band[k * 3] / 100) * Math.PI) / 180, d));
      // roads carry no curvature drop, so the drop counts from the region's centre, not from the world's origin
      pos.push(p.x, alt - curvatureDrop(d), p.z, p.x, FOOT_Y - curvatureDrop(d), p.z);
      alts.push(alt, FOOT_Y);
      const haze = Math.min(1, d / far), snow = 0.7 * Math.max(0, Math.min(1, (alt - SNOW_FROM_M) / (SNOW_FULL_M - SNOW_FROM_M)));
      const hill = [0, 1, 2].map((c) => NEAR_HILL[c] + haze * (FAR_HAZE[c] - NEAR_HILL[c]));
      col.push(...hill.map((v, c) => v + snow * (SNOW[c] - v)), ...hill);
      const a = first + k * 2, b = first + ((k + 1) % n) * 2;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), indices: new Uint32Array(idx), alts: new Float32Array(alts) };
}
