// P12-F4-T3: the land round each launch place as seen from there: ring by ring the point that looks highest in each direction. Writes data/high-horizon.json.
// Run: npx tsx tools/fetch-high-horizon.ts   (needs network the first time: z9 elevation tiles, cached in data/cache/). Run again after changing a launch place or the rings.
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { destination } from '../src/engine/scenery/backdrop';
import { curvatureDrop } from '../src/engine/scenery/far';
import { HIGH_BINS, HIGH_RINGS_KM, type HighHorizonJson } from '../src/engine/scenery/high-horizon';
import { LAUNCHES } from '../src/games/rainier-drive/launches';
import { Z, loadHeights } from './lib/z9-heights';

const STEP_M = 100;
const RAYS = 4; // lines of sight per direction

async function main(): Promise<void> {
  const heightAt = await loadHeights(LAUNCHES.map((l) => l.at), HIGH_RINGS_KM[HIGH_RINGS_KM.length - 1] * 1000);
  const out: HighHorizonJson = { meta: { source: `AWS Terrarium z${Z}`, fetchedAt: new Date().toISOString().slice(0, 10), ringsKm: [...HIGH_RINGS_KM], bins: HIGH_BINS }, places: {} };
  for (const l of LAUNCHES) {
    const rings = HIGH_RINGS_KM.slice(1).map((end, r) => {
      const ring: number[] = [], from = HIGH_RINGS_KM[r] * 1000;
      for (let bin = 0; bin < 360 * HIGH_BINS; bin++) {
        let best = { d: from, h: 0, look: -Infinity };
        for (let k = 0; k < RAYS; k++) {
          const az = (((bin + (k + 0.5) / RAYS) / HIGH_BINS) * Math.PI) / 180;
          for (let d = from; d < end * 1000; d += STEP_M) {
            const p = destination(l.at.lat, l.at.lon, az, d), h = Math.max(0, heightAt(p.lat, p.lon));
            const look = (h - l.height - curvatureDrop(d)) / d;
            if (look > best.look) best = { d, h, look };
          }
        }
        ring.push(Math.round((best.d - from) / 100), best.h > 0.5 ? Math.max(1, Math.round(best.h / 10)) : 0); // 0 = the sea
      }
      return ring;
    });
    out.places[l.id] = { ...l.at, alt: l.height, rings };
  }
  const file = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'high-horizon.json');
  const text = JSON.stringify(out) + '\n';
  writeFileSync(file, text);
  console.log(`${file}: ${(text.length / 1024).toFixed(0)} KB`);
}
void main();
