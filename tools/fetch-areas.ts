// Off-road areas (P10-F1-T1, card C2 = B): parking lots and squares of the fine zones plus three viewpoints -> data/areas.json.
// Reads the Geofabrik extracts in data/cache/geofabrik/ (the same files as tools/fetch-roads.ts), no network. Run: npx tsx tools/fetch-areas.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VIEWPOINTS, areasJson, readAreaWays, selectAreas } from './lib/area-select';
import { scanPbf } from './lib/pbf';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXTRACTS = ['washington', 'oregon'].map((s) => resolve(ROOT, 'data', 'cache', 'geofabrik', `${s}-latest.osm.pbf`));
const OUT = resolve(ROOT, 'data', 'areas.json');
const MAX_BYTES = 500_000;
const NEAR = 0.006; // degrees around a viewpoint, more than 300 m either way

for (const f of EXTRACTS) if (!existsSync(f)) throw new Error(`missing ${f}: download it from https://download.geofabrik.de/north-america/us/`);

const zones = (JSON.parse(readFileSync(resolve(ROOT, 'data', 'scenery-areas.json'), 'utf8')) as { fine: Record<string, [number, number, number, number]> }).fine;
const boxes = [...Object.values(zones), ...VIEWPOINTS.map((v): [number, number, number, number] => [v.lat - NEAR, v.lon - NEAR, v.lat + NEAR, v.lon + NEAR])];

const areas = selectAreas(readAreaWays(EXTRACTS.map((f) => (h, opts) => scanPbf(f, h, opts)), boxes), zones);
const text = areasJson(areas, MAX_BYTES);
writeFileSync(OUT, text);
for (const zone of new Set(areas.map((a) => a.zone))) console.log(`${zone}: ${areas.filter((a) => a.zone === zone).length} areas`);
console.log(`wrote data/areas.json: ${areas.length} areas, ${(Buffer.byteLength(text, 'utf8') / 1000).toFixed(0)} KB`);
