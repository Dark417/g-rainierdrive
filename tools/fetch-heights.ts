// Fetch road heights: samples every way of data/loop-roads.json every 20 m on z14 terrarium tiles and writes
// data/loop-heights.json (decimetres, integers). Tiles are cached in data/cache/terrain/. See docs/Tasks.md P2-1.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnu } from '../src/engine/geo';
import type { LoopRoadsJson } from '../src/engine/world/roadgraph';
import { decodePng, type Png } from './lib/png';
import { getTile, lonLatToTile, mapLimit } from './lib/tiles';

const Z = 14;
const STEP = 20;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const url = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

/** Sample positions along a polyline of length `len`: every `step` m plus the end. Count = floor(len / step) + 2 (or +1 when len is a multiple). */
function sampleDistances(len: number, step: number): number[] {
  const d: number[] = [];
  for (let s = 0; s < len; s += step) d.push(s);
  d.push(len);
  return d;
}

async function main() {
  const roads = JSON.parse(readFileSync(resolve(ROOT, 'data', 'loop-roads.json'), 'utf8')) as LoopRoadsJson;
  const enu = createEnu({ lat: roads.meta.origin[0], lon: roads.meta.origin[1] });

  // 1. sample points per way
  const plans = roads.ways.map((w) => {
    const pts = w.nodes.map((n) => { const c = roads.nodes[String(n)]; return { lat: c[0], lon: c[1], ...enu.toLocal({ lat: c[0], lon: c[1] }) }; });
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const samples = sampleDistances(cum[cum.length - 1], STEP).map((s) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < s) i++;
      const t = cum[i] > cum[i - 1] ? Math.min(1, Math.max(0, (s - cum[i - 1]) / (cum[i] - cum[i - 1]))) : 0;
      return { lat: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * t, lon: pts[i - 1].lon + (pts[i].lon - pts[i - 1].lon) * t };
    });
    return { id: w.id, samples };
  });

  // 2. tiles needed: the bilinear neighbourhood of every sample
  const need = new Set<string>();
  const px = (lat: number, lon: number) => { const t = lonLatToTile(lat, lon, Z); return { gx: t.x * 256 - 0.5, gy: t.y * 256 - 0.5 }; };
  for (const p of plans) for (const s of p.samples) {
    const { gx, gy } = px(s.lat, s.lon);
    for (const ox of [0, 1]) for (const oy of [0, 1]) need.add(`${Math.floor((Math.floor(gx) + ox) / 256)},${Math.floor((Math.floor(gy) + oy) / 256)}`);
  }
  console.log(`${plans.length} ways, ${plans.reduce((a, p) => a + p.samples.length, 0)} samples, ${need.size} tiles`);
  const tiles = new Map<string, Png>();
  await mapLimit([...need], 8, async (k) => {
    const [x, y] = k.split(',').map(Number);
    tiles.set(k, decodePng(await getTile('terrain', 'png', url, Z, x, y)));
  });

  // 3. bilinear heights
  const h = (gx: number, gy: number): number => {
    const t = tiles.get(`${Math.floor(gx / 256)},${Math.floor(gy / 256)}`)!;
    const i = (((gy % 256) + 256) % 256 * 256 + (((gx % 256) + 256) % 256)) * t.channels;
    return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768;
  };
  const ways: Record<string, number[]> = {};
  let min = Infinity, max = -Infinity;
  for (const p of plans) {
    ways[p.id] = p.samples.map((s) => {
      const { gx, gy } = px(s.lat, s.lon);
      const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const v = h(x0, y0) * (1 - fx) * (1 - fy) + h(x0 + 1, y0) * fx * (1 - fy) + h(x0, y0 + 1) * (1 - fx) * fy + h(x0 + 1, y0 + 1) * fx * fy;
      const dm = Math.round(v * 10);
      min = Math.min(min, dm); max = Math.max(max, dm);
      return dm;
    });
  }
  const meta = { step: STEP, source: `terrarium z${Z} (AWS open data, elevation-tiles-prod)`, fetchedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z') };
  const text = JSON.stringify({ meta, ways });
  writeFileSync(resolve(ROOT, 'data', 'loop-heights.json'), text);
  console.log(`wrote data/loop-heights.json: ${Object.keys(ways).length} ways, ${(text.length / 1024 / 1024).toFixed(2)} MB, ${min / 10} to ${max / 10} m`);
}

main().catch((e) => { console.error(e); process.exit(1); });
