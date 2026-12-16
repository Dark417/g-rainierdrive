// Real heights around and below Camp Muir (Rainier) for the play-test and unit tests in Node: three zoom 12 Terrarium tiles (AWS open data).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Enu } from '../../src/engine/geo';
import { latLonToTile, terrariumHeight } from '../../src/engine/scenery/tiles';
import { decodePng } from '../lib/png';

const Z = 12;
const TILES = ['662_1443', '663_1443', '663_1444'];
export const CAMP_MUIR = { lat: 46.8357, lon: -121.7328 };

/** Height of the land at local (x, z), bilinear between the tile's pixels; null outside the three tiles. */
export function muirHeights(enu: Enu): (x: number, z: number) => number | null {
  const tiles = new Map(TILES.map((name) => {
    const png = decodePng(readFileSync(resolve(fileURLToPath(import.meta.url), `../../../tests/fixtures/terrain/${Z}_${name}.png`)));
    const h = new Float32Array(png.width * png.height);
    for (let i = 0; i < h.length; i++) h[i] = terrariumHeight(png.data[i * png.channels], png.data[i * png.channels + 1], png.data[i * png.channels + 2]);
    return [name, { n: png.width, h }];
  }));
  return (x, z) => {
    const { lat, lon } = enu.toLatLon({ x, y: 0, z });
    const t = latLonToTile(lat, lon, Z);
    const tile = tiles.get(`${Math.floor(t.x)}_${Math.floor(t.y)}`);
    if (!tile) return null;
    const { n, h } = tile;
    const u = (t.x % 1) * (n - 1), v = (t.y % 1) * (n - 1);
    const c = Math.min(n - 2, Math.floor(u)), r = Math.min(n - 2, Math.floor(v)), fu = u - c, fv = v - r, i = r * n + c;
    return (h[i] * (1 - fu) + h[i + 1] * fu) * (1 - fv) + (h[i + n] * (1 - fu) + h[i + n + 1] * fu) * fv;
  };
}
