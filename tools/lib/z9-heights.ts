// Heights of the land from z9 elevation tiles (AWS Terrarium, cached in data/cache/), for the tools that look to the horizon.
import { destination } from '../../src/engine/scenery/backdrop';
import { terrariumHeight } from '../../src/engine/scenery/tiles';
import { decodePng } from './png';
import { getTile, lonLatToTile, mapLimit } from './tiles';

export const Z = 9;
const SPIKE_M = 400; // a pixel is 200 m wide: no mountain stands this far over (or under) the middle height of the 5 x 5 pixels round it

/** The heights without the source's broken pixels (6,020 m beside the Columbia, 2,725 m beside Longview): each is replaced by the median round it. */
export function withoutSpikes(h: Float32Array, size: number): Float32Array {
  const out = h.slice(), near: number[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      near.length = 0;
      for (let v = Math.max(0, y - 2); v <= Math.min(size - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(size - 1, x + 2); u++) near.push(h[v * size + u]);
      const middle = near.sort((a, b) => a - b)[near.length >> 1];
      if (Math.abs(h[y * size + x] - middle) > SPIKE_M) out[y * size + x] = middle;
    }
  }
  return out;
}

/** Loads every tile within `far` metres of the centres; the function returned gives the height at a point there. */
export async function loadHeights(centres: readonly { lat: number; lon: number }[], far: number): Promise<(lat: number, lon: number) => number> {
  const need = new Set<string>();
  for (const c of centres) {
    const nw = lonLatToTile(destination(c.lat, c.lon, 0, far).lat, destination(c.lat, c.lon, -Math.PI / 2, far * 1.02).lon, Z);
    const se = lonLatToTile(destination(c.lat, c.lon, Math.PI, far).lat, destination(c.lat, c.lon, Math.PI / 2, far * 1.02).lon, Z);
    for (let x = Math.floor(nw.x) - 1; x <= Math.floor(se.x) + 1; x++) for (let y = Math.floor(nw.y); y <= Math.floor(se.y); y++) need.add(`${x},${y}`);
  }
  console.log(`${need.size} elevation tiles at z${Z}`);
  const tiles = new Map<string, Float32Array>();
  await mapLimit([...need], 8, async (key) => {
    const [x, y] = key.split(',').map(Number);
    const png = decodePng(await getTile('terrain', 'png', (z, a, b) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${a}/${b}.png`, Z, x, y));
    const h = new Float32Array(256 * 256);
    for (let i = 0; i < h.length; i++) h[i] = terrariumHeight(png.data[i * png.channels], png.data[i * png.channels + 1], png.data[i * png.channels + 2]);
    tiles.set(key, withoutSpikes(h, 256));
  });
  return (lat, lon) => {
    const t = lonLatToTile(lat, lon, Z), x = Math.floor(t.x), y = Math.floor(t.y);
    const h = tiles.get(`${x},${y}`);
    if (!h) throw new Error(`no tile for ${lat}, ${lon}`);
    return h[Math.min(255, Math.floor((t.y - y) * 256)) * 256 + Math.min(255, Math.floor((t.x - x) * 256))];
  };
}
