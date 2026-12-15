// Web Mercator tile maths and a disk-cached, concurrency-limited tile download for the fetch tools.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const USER_AGENT = 'rainier-drive-fetch/0.1';
export const CACHE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'cache');

/** Fractional tile coordinates of a point; `Math.floor` of them is the tile number. */
export function lonLatToTile(lat: number, lon: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
}

export function tileToLonLat(x: number, y: number, z: number): { lat: number; lon: number } {
  const n = 2 ** z;
  return { lon: (x / n) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI };
}

export function tileBounds(z: number, x: number, y: number): { north: number; south: number; west: number; east: number } {
  const nw = tileToLonLat(x, y, z), se = tileToLonLat(x + 1, y + 1, z);
  return { north: nw.lat, south: se.lat, west: nw.lon, east: se.lon };
}

export function cachePath(kind: string, z: number, x: number, y: number, ext: string): string {
  return resolve(CACHE_DIR, kind, String(z), String(x), `${y}.${ext}`);
}

/** Returns the tile bytes, from data/cache/<kind>/<z>/<x>/<y>.<ext> when present, else downloaded and stored there. */
export async function getTile(kind: string, ext: string, urlOf: (z: number, x: number, y: number) => string, z: number, x: number, y: number): Promise<Uint8Array> {
  const file = cachePath(kind, z, x, y, ext);
  if (existsSync(file)) return readFileSync(file);
  let last = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(urlOf(z, x, y), { headers: { 'User-Agent': USER_AGENT } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, bytes);
      return bytes;
    } catch (e) {
      last = (e as Error).message;
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  throw new Error(`tile ${kind}/${z}/${x}/${y} failed: ${last}`);
}

/** Runs `fn` over `items` with at most `limit` in flight. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) { const i = next++; if (i >= items.length) return; out[i] = await fn(items[i]); }
  }));
  return out;
}
