// Roadside OSM data (P10-F10-T6): guard rails (barrier=*) and land use (landuse=*, natural=*) along the hero route
// (Space Needle to Paradise) -> data/roadside.json (< 500 KB).
// Reads data/cache/geofabrik/washington-latest.osm.pbf, no network. Run: npx tsx tools/fetch-roadside.ts
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { game } from '../src/games/rainier-drive';
import { scanPbf } from './lib/pbf';
import { polylineLengthM, readRoadsideWays, roadsideJson, selectRoadside } from './lib/roadside-select';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXTRACT = resolve(ROOT, 'data', 'cache', 'geofabrik', 'washington-latest.osm.pbf');
const OUT = resolve(ROOT, 'data', 'roadside.json');
const MAX_BYTES = 500_000;

if (!existsSync(EXTRACT)) throw new Error(`missing ${EXTRACT}: download it from https://download.geofabrik.de/north-america/us/`);

const t0 = Date.now();
const hero = game.routes.hero;
const ways = readRoadsideWays([(h, opts) => scanPbf(EXTRACT, h, opts)], hero);
const data = selectRoadside(ways, hero, { maxBytes: MAX_BYTES - 10_000 });
const text = roadsideJson(data, MAX_BYTES);
writeFileSync(OUT, text);

const km = data.barriers.reduce((s, b) => s + polylineLengthM(b.pts), 0) / 1000;
const byLand = new Map<string, number>();
for (const l of data.land) byLand.set(l.kind, (byLand.get(l.kind) ?? 0) + 1);
console.log(
  `wrote data/roadside.json in ${((Date.now() - t0) / 1000).toFixed(1)}s: `
  + `${data.barriers.length} barriers (${km.toFixed(1)} km), ${data.land.length} land polygons `
  + `(${[...byLand.entries()].map(([k, v]) => `${k}=${v}`).join(', ')}), `
  + `${(Buffer.byteLength(text, 'utf8') / 1000).toFixed(1)} KB`,
);
