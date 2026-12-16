// P10-F7: the far backdrop: for each region the ridges on its horizon, as one strip of curtains in haze colours. Pure
// geometry from data/backdrop.json (tools/fetch-backdrop.ts); runs without three.js.
// Every top vertex stands where that ridge point really is, so peaks keep their true bearing and height from anywhere in
// the region, not only from its centre.
import type { LatLon } from '../geo';
import { EARTH_RADIUS_M, curvatureDrop } from './far';
import type { TileProjector } from './tiles';

/** Distance bands (km from the region's centre) that each have their own ridge line. Nearer than 30 km is real terrain (card C14). */
export const BACKDROP_BANDS_KM = [30, 60, 110, 190] as const;

/** Centres: towns the roads pass, so that no road lies far from one; `alt` = the town's height above the sea (m). */
export const BACKDROP_REGIONS: readonly (LatLon & { id: string; alt: number })[] = [
  { id: 'seattle', lat: 47.6205, lon: -122.3493, alt: 45 },
  { id: 'olympia', lat: 47.0379, lon: -122.9007, alt: 30 },
  { id: 'portland', lat: 45.5152, lon: -122.6784, alt: 15 },
  { id: 'hoodRiver', lat: 45.7054, lon: -121.5215, alt: 50 },
  { id: 'bend', lat: 44.0582, lon: -121.3153, alt: 1105 },
  { id: 'eugene', lat: 44.0521, lon: -123.0868, alt: 130 },
  { id: 'medford', lat: 42.3265, lon: -122.8756, alt: 420 },
  { id: 'spokane', lat: 47.6588, lon: -117.426, alt: 575 },
  { id: 'ellensburg', lat: 46.9965, lon: -120.5478, alt: 470 },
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

const JUMP_M = 3000; // neighbouring ridge points farther apart than this along the line of sight belong to two ridges
const FOOT_Y = -3000; // the curtain's lower edge: under the horizon also from a town 1,100 m up
const NEAR_HILL = [0.42, 0.53, 0.62], FAR_HAZE = [0.61, 0.72, 0.82]; // sRGB, 0..1

/** One region's curtains as one mesh: world positions (heights as seen from the region's centre), each vertex's height above the sea (`alts`), vertex colours (sRGB) and triangles, farthest band first. `steps` = `indices` with the two ridges of a jump not joined: what to draw of a segment where its join would be a wall. `eyeAlt` = the height above the sea of the region's centre. */
export function buildBackdropStrip(region: BackdropRegion, enu: TileProjector, eyeAlt = 0): { positions: Float32Array; colors: Float32Array; indices: Uint32Array; steps: Uint32Array; alts: Float32Array } {
  const alts: number[] = [], pos: number[] = [], col: number[] = [], idx: number[] = [], steps: number[] = [];
  const far = BACKDROP_BANDS_KM[BACKDROP_BANDS_KM.length - 1] * 1000;
  /** A point of a curtain, with its foot; returns its vertex. */
  const add = (az: number, d: number, alt: number): number => {
    const p = enu.toLocal(destination(region.lat, region.lon, az, d));
    // roads carry no curvature drop, so the drop counts from the region's centre, not from the world's origin
    pos.push(p.x, alt - curvatureDrop(d), p.z, p.x, FOOT_Y - curvatureDrop(d), p.z);
    alts.push(alt, FOOT_Y);
    const haze = Math.min(1, d / far);
    const hill = [0, 1, 2].map((c) => NEAR_HILL[c] + haze * (FAR_HAZE[c] - NEAR_HILL[c]));
    col.push(...hill, ...hill);
    return alts.length - 2;
  };
  /** The height above the sea at distance `d` that looks from the centre as high as point `q`. */
  const sameLook = (q: { d: number; alt: number }, d: number): number => eyeAlt + ((q.alt - eyeAlt - curvatureDrop(q.d)) * d) / q.d + curvatureDrop(d);
  for (const band of [...region.bands].reverse()) {
    const ring: { az: number; d: number; alt: number; v: number }[] = [];
    for (let k = 0; k < band.length; k += 3) {
      const az = ((band[k] / 100) * Math.PI) / 180, d = band[k + 1] * 100, alt = band[k + 2];
      ring.push({ az, d, alt, v: add(az, d, alt) });
    }
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length];
      let a = p.v, b = q.v;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
      // One ridge ends and another begins far behind it: a curtain straight across stands along the line of sight, a wall
      // beside the roads that pass it. There the nearer ridge goes on at its own distance to the other's bearing instead; from the
      // centre the outline is the same.
      const step = Math.abs(q.d - p.d), width = ((q.az - p.az + 2 * Math.PI) % (2 * Math.PI)) * Math.min(p.d, q.d);
      if (step > JUMP_M && step > width) {
        if (p.d < q.d) b = add(q.az, p.d, sameLook(q, p.d));
        else a = add(p.az, q.d, sameLook(p, q.d));
      }
      steps.push(a, a + 1, b, b, a + 1, b + 1);
    });
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), indices: new Uint32Array(idx), steps: new Uint32Array(steps), alts: new Float32Array(alts) };
}
