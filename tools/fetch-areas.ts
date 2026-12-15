// Off-road areas (P10-F1-T1, card C2 = B): parking lots and squares of the fine zones plus three viewpoints -> data/areas.json.
// Reads the Geofabrik extracts in data/cache/geofabrik/ (the same files as tools/fetch-roads.ts), no network. Run: npx tsx tools/fetch-areas.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEWPOINTS, isCandidate, selectAreas, type ClosedWay } from './lib/area-select';
import { scanPbf } from './lib/pbf';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXTRACTS = ['washington', 'oregon'].map((s) => resolve(ROOT, 'data', 'cache', 'geofabrik', `${s}-latest.osm.pbf`));
const OUT = resolve(ROOT, 'data', 'areas.json');
const MAX_BYTES = 500_000;
const TAGS = ['name', 'amenity', 'parking', 'place', 'tourism', 'layer'];
const NEAR = 0.006; // degrees around a viewpoint, more than 300 m either way

for (const f of EXTRACTS) if (!existsSync(f)) throw new Error(`missing ${f}: download it from https://download.geofabrik.de/north-america/us/`);

const zones = (JSON.parse(readFileSync(resolve(ROOT, 'data', 'scenery-areas.json'), 'utf8')) as { fine: Record<string, [number, number, number, number]> }).fine;
const boxes = [...Object.values(zones), ...VIEWPOINTS.map((v) => [v.lat - NEAR, v.lon - NEAR, v.lat + NEAR, v.lon + NEAR])];

const nodes = new Map<number, [number, number]>();
const ways = new Map<number, ClosedWay>();
for (const f of EXTRACTS) {
  // the file is sorted nodes, then ways: one pass sees every node before the first way
  scanPbf(f, {
    node(id, lat, lon) {
      if (boxes.some(([s, w, n, e]) => lat >= s && lat <= n && lon >= w && lon <= e)) nodes.set(id, [lat, lon]);
    },
    way(id, refs, tag) {
      const tags: Record<string, string> = {};
      for (const k of TAGS) { const v = tag(k); if (v !== undefined) tags[k] = v; }
      if (!isCandidate(tags)) return;
      const r = refs();
      if (r.length < 4 || r[0] !== r[r.length - 1]) return;
      const ring = r.map((n) => nodes.get(n));
      if (ring.every((p) => p)) ways.set(id, { id, tags, ring: ring as [number, number][] });
    },
  });
}

const areas = selectAreas(ways.values(), zones);
const text = `{\n  "attribution": "© OpenStreetMap contributors (ODbL)",\n  "areas": [\n${areas.map((a) => `    ${JSON.stringify(a)}`).join(',\n')}\n  ]\n}\n`;
if (text.length > MAX_BYTES) throw new Error(`data/areas.json would be ${text.length} bytes, over ${MAX_BYTES}`);
writeFileSync(OUT, text);
for (const zone of new Set(areas.map((a) => a.zone))) console.log(`${zone}: ${areas.filter((a) => a.zone === zone).length} areas`);
console.log(`wrote data/areas.json: ${areas.length} areas, ${(text.length / 1000).toFixed(0)} KB`);
