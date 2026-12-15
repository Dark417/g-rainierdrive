// P10-F7-T1: the far backdrop's data. For each region's centre, the ridge line on the horizon in three distance bands, from z9 elevation tiles (AWS Terrarium, cached in data/cache/). Writes data/backdrop.json.
// Run: npx tsx tools/fetch-backdrop.ts   (needs network; about 400 tiles the first time)
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BACKDROP_BANDS_KM, BACKDROP_REGIONS, destination, type BackdropJson } from '../src/engine/scenery/backdrop';
import { curvatureDrop } from '../src/engine/scenery/far';
import { terrariumHeight } from '../src/engine/scenery/tiles';
import { decodePng } from './lib/png';
import { getTile, lonLatToTile, mapLimit } from './lib/tiles';

const Z = 9;
const STEP_M = 125; // along a line of sight, half a pixel
const BINS = 5; // per degree: the highest point of each counts
const RAYS = 4; // lines of sight per bin
const POINTS = 1100; // per region, all bands together: 2,200 triangles, under 20,000 for all regions

interface Ridge { az: number; d: number; h: number; angle: number }

/** Drops the points that change the skyline least (smallest triangle with both neighbours) until `count` are left in all rings. */
function thin(rings: Ridge[][], count: number): void {
  let total = rings.reduce((n, r) => n + r.length, 0);
  const area = (r: Ridge[], k: number): number => {
    const a = r[(k + r.length - 1) % r.length], b = r[k], c = r[(k + 1) % r.length];
    const turn = (x: number): number => ((x % 360) + 360) % 360;
    const x1 = turn(b.az - a.az), x2 = x1 + turn(c.az - b.az);
    return Math.abs(x1 * (c.angle - a.angle) - x2 * (b.angle - a.angle)) / 2;
  };
  const areas = rings.map((r) => r.map((_, k) => area(r, k)));
  for (; total > count; total--) {
    let ri = 0, k = 0, least = Infinity;
    areas.forEach((l, i) => l.forEach((v, m) => { if (v < least) { least = v; ri = i; k = m; } }));
    const r = rings[ri], l = areas[ri];
    r.splice(k, 1);
    l.splice(k, 1);
    // (an area never falls below the one just dropped: otherwise a whole slope goes point by point)
    for (const m of [(k + r.length - 1) % r.length, k % r.length]) l[m] = Math.max(least, area(r, m));
  }
}

async function main(): Promise<void> {
  const far = BACKDROP_BANDS_KM[BACKDROP_BANDS_KM.length - 1] * 1000;
  const need = new Set<string>();
  for (const c of BACKDROP_REGIONS) {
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
    tiles.set(key, h);
  });
  const heightAt = (lat: number, lon: number): number => {
    const t = lonLatToTile(lat, lon, Z), x = Math.floor(t.x), y = Math.floor(t.y);
    const h = tiles.get(`${x},${y}`);
    if (!h) throw new Error(`no tile for ${lat}, ${lon}`);
    return h[Math.min(255, Math.floor((t.y - y) * 256)) * 256 + Math.min(255, Math.floor((t.x - x) * 256))];
  };
  const out: BackdropJson = { meta: { source: `AWS Terrarium z${Z}`, fetchedAt: new Date().toISOString().slice(0, 10), bandsKm: [...BACKDROP_BANDS_KM] }, regions: {} };
  for (const c of BACKDROP_REGIONS) {
    const eye = Math.max(0, heightAt(c.lat, c.lon));
    const rings = BACKDROP_BANDS_KM.slice(1).map((end, b) => {
      const ring: Ridge[] = [];
      for (let bin = 0; bin < 360 * BINS; bin++) {
        let best: Ridge = { az: (bin + 0.5) / BINS, d: end * 1000, h: 0, angle: -Infinity };
        for (let r = 0; r < RAYS; r++) {
          const az = (bin + r / RAYS) / BINS;
          for (let d = BACKDROP_BANDS_KM[b] * 1000; d < end * 1000; d += STEP_M) {
            const p = destination(c.lat, c.lon, (az * Math.PI) / 180, d), h = Math.max(0, heightAt(p.lat, p.lon));
            const angle = (Math.atan((h - eye - curvatureDrop(d)) / d) * 180) / Math.PI;
            if (angle > best.angle) best = { az, d, h, angle };
          }
        }
        ring.push(best);
      }
      return ring;
    });
    thin(rings, POINTS);
    const bands = rings.map((ring) => ring.flatMap((q) => [Math.round(q.az * 100), Math.round(q.d / 100), Math.round(q.h)]));
    out.regions[c.id] = { lat: c.lat, lon: c.lon, bands };
    console.log(`${c.id}: eye ${eye.toFixed(0)} m`);
  }
  const file = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'backdrop.json');
  const text = JSON.stringify(out) + '\n';
  writeFileSync(file, text);
  console.log(`${file}: ${(text.length / 1024).toFixed(0)} KB`);
}
void main();
