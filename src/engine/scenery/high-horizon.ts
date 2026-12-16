// P12-F4-T3: the land beyond the far terrain as seen from the air. The curtains of `backdrop.ts` are made for an eye near the
// ground: from 3,000 m one looks over them, and where a near ridge ends and a far one begins they stand like boxes.
// Here the same kind of points (the highest look in each direction, ring by ring) are joined into one continuous sheet of
// land, so there is no wall and no gap from anywhere above it. Pure geometry from data/high-horizon.json; no three.js.
import type { LatLon } from '../geo';
import { destination } from './backdrop';
import type { TileProjector } from './tiles';

/** Limits of the rings (km from the place). They start near the place: a pilot flies away from it, and the far terrain is drawn round the pilot. */
export const HIGH_RINGS_KM = [5, 10, 15, 20, 25, 30, 36, 44, 54, 66, 82, 104, 134, 190] as const;
/** Directions per degree. */
export const HIGH_BINS = 2;

export interface HighPlace extends LatLon {
  /** Height (m above the sea) of the eye the points were chosen for. */
  alt: number;
  /** Per ring, clockwise from north: distance beyond the ring's inner limit (100 m) and height above the sea (10 m) of each direction's point. */
  rings: number[][];
}
export interface HighHorizonJson {
  meta: { source: string; fetchedAt: string; ringsKm: number[]; bins: number };
  places: Record<string, HighPlace>;
}

/** The place nearest to local point (x, z); '' when there is none. */
export function highPlaceAt(data: HighHorizonJson, enu: TileProjector, x: number, z: number): string {
  let best = '', d = Infinity;
  for (const [id, p] of Object.entries(data.places)) {
    const c = enu.toLocal(p), e = Math.hypot(c.x - x, c.z - z);
    if (e < d) { d = e; best = id; }
  }
  return best;
}

// sRGB 0..1; the first is the mean of the aerial pictures of these forests, the last the colour of the farthest curtains
const FOREST = [0.25, 0.32, 0.29], HILL = [0.42, 0.53, 0.62], HAZE = [0.61, 0.72, 0.82], WATER = [0.23, 0.45, 0.58];
const HILL_M = 70_000; // by here the forest has turned blue
const SUN = [-0.5, 0.7, 0.5]; // light from the south-west for the relief: the mesh itself is unlit, like the curtains

/** One place's land as one mesh: positions (world x, height above the sea, world z), colours (sRGB), triangles facing up. */
export function buildHighHorizon(place: HighPlace, enu: TileProjector): { positions: Float32Array; colors: Float32Array; alts: Float32Array; indices: Uint32Array } {
  const n = 360 * HIGH_BINS, rings = place.rings.length, count = n * rings;
  const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), alts = new Float32Array(count), dist = new Float32Array(count);
  place.rings.forEach((ring, r) => {
    for (let k = 0; k < n; k++) {
      const v = r * n + k, d = HIGH_RINGS_KM[r] * 1000 + ring[k * 2] * 100;
      const p = enu.toLocal(destination(place.lat, place.lon, (((k + 0.5) / HIGH_BINS) * Math.PI) / 180, d));
      alts[v] = ring[k * 2 + 1] * 10;
      dist[v] = d;
      positions.set([p.x, alts[v], p.z], v * 3);
    }
  });
  const indices = new Uint32Array((rings - 1) * n * 6);
  let i = 0;
  for (let r = 0; r + 1 < rings; r++) {
    for (let k = 0; k < n; k++) {
      const a = r * n + k, b = r * n + ((k + 1) % n), c = a + n, d = b + n;
      indices.set([a, b, c, b, d, c], i);
      i += 6;
    }
  }
  for (let v = 0; v < count; v++) {
    const r = Math.floor(v / n), k = v % n;
    const at = (ring: number, bin: number): number => (Math.min(rings - 1, Math.max(0, ring)) * n + ((bin + n) % n)) * 3;
    const diff = (p: number, q: number): number[] => [0, 1, 2].map((c) => positions[q + c] - positions[p + c]);
    const u = diff(at(r, k - 1), at(r, k + 1)), w = diff(at(r - 1, k), at(r + 1, k));
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    const s = Math.sign(ny) / (Math.hypot(nx, ny, nz) || 1);
    const light = 1 + 0.35 * ((nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) * s - SUN[1]);
    const far = Math.min(1, dist[v] / (HIGH_RINGS_KM[HIGH_RINGS_KM.length - 1] * 1000)), blue = Math.min(1, dist[v] / HILL_M);
    for (let c = 0; c < 3; c++) {
      const near = alts[v] <= 0 ? WATER[c] : (FOREST[c] + blue * (HILL[c] - FOREST[c])) * (1 + (light - 1) * (1 - far));
      colors[v * 3 + c] = Math.min(1, Math.max(0, near + far * (HAZE[c] - near)));
    }
  }
  return { positions, colors, alts, indices };
}
