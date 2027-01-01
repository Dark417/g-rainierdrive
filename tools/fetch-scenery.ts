// Download open-data scenery (terrain terrarium PNGs, USGS imagery JPEGs, OSM buildings) into data/cache/.
// Run: npm run fetch:scenery (PC only, resumable). See docs/Tasks.md P2-7.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnu } from '../src/engine/geo';
import type { LoopRoadsJson } from '../src/engine/world/roadgraph';
import { CACHE_DIR, USER_AGENT, cachePath, mapLimit, tileBounds } from './lib/tiles';
import { buildingHeights, buildingTags, planScenery, type Bbox, type SceneryAreasConfig, type TileCoord } from './lib/scenery-plan';
import { buildMultipolygons } from './lib/multipolygon';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const CONCURRENCY = 8;
const REFETCH_BUILDINGS = process.env.RD_REFETCH_BUILDINGS === '1';

const terrainUrl = (z: number, x: number, y: number) =>
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

const imageryTileUrl = (z: number, x: number, y: number) =>
  `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`;

const naipExportUrl = (z: number, x: number, y: number) => {
  const { south, west, north, east } = tileBounds(z, x, y);
  return `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bbox=${west},${south},${east},${north}&bboxSR=4326&imageSR=3857&size=256,256&format=jpg&f=image`;
};

async function fetchBytes(url: string): Promise<Uint8Array | null> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length < 100) throw new Error(`tiny body (${buf.length} B)`);
      return buf;
    } catch {
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  return null;
}

async function fetchTileSet(
  kind: 'terrain' | 'imagery',
  ext: 'png' | 'jpg',
  tiles: TileCoord[],
  primaryUrl: (z: number, x: number, y: number) => string,
  fallbackUrl?: (z: number, x: number, y: number) => string,
): Promise<{ fetched: number; cached: number; bytes: number; missing: string[] }> {
  let fetched = 0;
  let cached = 0;
  let bytes = 0;
  const missing: string[] = [];
  let done = 0;
  await mapLimit(tiles, CONCURRENCY, async ({ z, x, y }) => {
    const file = cachePath(kind, z, x, y, ext);
    if (existsSync(file) && statSync(file).size > 100) {
      cached++;
      bytes += statSync(file).size;
    } else {
      let buf = await fetchBytes(primaryUrl(z, x, y));
      if (!buf && fallbackUrl) buf = await fetchBytes(fallbackUrl(z, x, y));
      if (buf) {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, buf);
        fetched++;
        bytes += buf.length;
      } else {
        missing.push(`${kind}/${z}/${x}/${y}.${ext}`);
      }
    }
    done++;
    if (done % 250 === 0 || done === tiles.length) {
      console.log(`  ${kind}: ${done}/${tiles.length} (cached ${cached}, downloaded ${fetched}, missing ${missing.length})`);
    }
  });
  return { fetched, cached, bytes, missing };
}

interface OverpassGeomPt { lat: number; lon: number }
interface OverpassMember { type: string; role: string; geometry?: OverpassGeomPt[] }
interface OverpassEl {
  type: 'way' | 'relation';
  id: number;
  tags?: Record<string, string>;
  geometry?: OverpassGeomPt[];
  members?: OverpassMember[];
}

async function queryOverpass(bbox: Bbox): Promise<OverpassEl[] | null> {
  const bb = bbox.join(',');
  const q = `[out:json][timeout:120];(way["building"](${bb});relation["building"](${bb}););out geom;`;
  for (const url of OVERPASS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(q),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = JSON.parse(text) as { elements?: OverpassEl[]; remark?: string };
        if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark);
        return json.elements ?? [];
      } catch (e) {
        console.error(`  overpass attempt ${attempt} (${url}): ${(e as Error).message}`);
        await new Promise((r) => setTimeout(r, 4000 * attempt));
      }
    }
  }
  return null;
}

export interface CachedBuilding {
  id: number;
  h: number;
  minH: number;
  ring: number[]; // [x0, z0, x1, z1, ...] in local metres (1 decimal)
  holes?: number[][];
  kind: string;
  /** P14-F4-T1: present only when the OSM way has the tag. */
  roofShape?: string;
  material?: string;
  colour?: string;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

function toRing(pts: OverpassGeomPt[], toLocal: (p: { lat: number; lon: number }) => { x: number; z: number }): number[] {
  const out: number[] = [];
  const n = pts.length;
  const end = n > 1 && pts[0].lat === pts[n - 1].lat && pts[0].lon === pts[n - 1].lon ? n - 1 : n;
  for (let i = 0; i < end; i++) {
    const p = toLocal(pts[i]);
    const x = r1(p.x), z = r1(p.z);
    if (out.length >= 2 && out[out.length - 2] === x && out[out.length - 1] === z) continue;
    out.push(x, z);
  }
  return out;
}

/** Spatial grid of road vertices so building proximity checks (<= 600 m) run in O(1). */
function roadProximity(roads: LoopRoadsJson, enu: ReturnType<typeof createEnu>, radiusM: number): (x: number, z: number) => boolean {
  const cell = radiusM;
  const pts: [number, number][] = [];
  const grid = new Map<string, number[]>();
  for (const [lat, lon] of Object.values(roads.nodes)) {
    const p = enu.toLocal({ lat, lon });
    const idx = pts.length;
    pts.push([p.x, p.z]);
    const k = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
    const list = grid.get(k);
    if (list) list.push(idx); else grid.set(k, [idx]);
  }
  const r2 = radiusM * radiusM;
  return (x, z) => {
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const i of grid.get(`${cx + dx},${cz + dz}`) ?? []) {
          const ex = x - pts[i][0], ez = z - pts[i][1];
          if (ex * ex + ez * ez <= r2) return true;
        }
      }
    }
    return false;
  };
}

async function main(): Promise<void> {
  const t0 = Date.now();
  const cfg = JSON.parse(readFileSync(resolve(ROOT, 'data', 'scenery-areas.json'), 'utf8')) as SceneryAreasConfig;
  const roads = JSON.parse(readFileSync(resolve(ROOT, 'data', 'loop-roads.json'), 'utf8')) as LoopRoadsJson;
  const enu = createEnu({ lat: cfg.origin[0], lon: cfg.origin[1] });
  const plan = planScenery(cfg);

  console.log(`Plan: ${plan.terrain.length} terrain tiles, ${plan.imagery.length} imagery tiles, ${plan.buildingCells.length} building cells`);
  const terrainRes = await fetchTileSet('terrain', 'png', plan.terrain, terrainUrl);
  const imageryRes = await fetchTileSet('imagery', 'jpg', plan.imagery, imageryTileUrl, (z, x, y) => (z >= 17 ? naipExportUrl(z, x, y) : imageryTileUrl(z, x, y)));

  // Buildings
  const nearRoad = roadProximity(roads, enu, cfg.buildings.roadRadiusM);
  const bDir = resolve(CACHE_DIR, 'buildings');
  mkdirSync(bDir, { recursive: true });
  const buildingMissing: string[] = [];
  const buildingFiles: { file: string; count: number; bounds: [number, number, number, number] }[] = [];
  let buildingBytes = 0;
  let totalBuildings = 0;

  for (let i = 0; i < plan.buildingCells.length; i++) {
    const cell = plan.buildingCells[i];
    const file = resolve(bDir, `${cell.id}.json`);
    const nw = enu.toLocal({ lat: cell.bbox[2], lon: cell.bbox[1] });
    const se = enu.toLocal({ lat: cell.bbox[0], lon: cell.bbox[3] });
    const bounds: [number, number, number, number] = [r1(Math.min(nw.x, se.x)), r1(Math.max(nw.x, se.x)), r1(Math.min(nw.z, se.z)), r1(Math.max(nw.z, se.z))];
    const keepCached = (): void => {
      const existing = JSON.parse(readFileSync(file, 'utf8')) as CachedBuilding[];
      const sz = statSync(file).size;
      buildingBytes += sz;
      totalBuildings += existing.length;
      buildingFiles.push({ file: `buildings/${cell.id}.json`, count: existing.length, bounds });
      console.log(`  buildings ${i + 1}/${plan.buildingCells.length} (${cell.id}): cached (${existing.length} buildings)`);
    };
    // RD_REFETCH_BUILDINGS=1 (P14-F4-T1): fetch cached cells again, for the tag fields; a failed cell keeps its old file.
    if (existsSync(file) && !REFETCH_BUILDINGS) {
      keepCached();
      continue;
    }
    const els = await queryOverpass(cell.bbox);
    if (!els && existsSync(file)) {
      console.error(`  buildings ${i + 1}/${plan.buildingCells.length} (${cell.id}): refetch FAILED, old file kept`);
      keepCached();
      continue;
    }
    if (!els) {
      buildingMissing.push(`buildings/${cell.id}.json`);
      console.error(`  buildings ${i + 1}/${plan.buildingCells.length} (${cell.id}): FAILED`);
      continue;
    }
    const seen = new Set<number>();
    const list: CachedBuilding[] = [];
    for (const el of els) {
      if (seen.has(el.id)) continue;
      seen.add(el.id);
      const { h, minH, kind } = buildingHeights(el.tags);
      const tagFields = buildingTags(el.tags);
      const polys: { outer: number[]; holes: number[][] }[] = [];
      if (el.type === 'way' && el.geometry && el.geometry.length >= 3) {
        polys.push({ outer: toRing(el.geometry, (p) => enu.toLocal(p)), holes: [] });
      } else if (el.type === 'relation' && el.members) {
        for (const mp of buildMultipolygons(el.members)) {
          polys.push({
            outer: toRing(mp.outer, (p) => enu.toLocal(p)),
            holes: mp.holes.map((hr) => toRing(hr, (p) => enu.toLocal(p))).filter((r) => r.length >= 6),
          });
        }
      }
      polys.forEach(({ outer, holes }, pi) => {
        if (outer.length < 6) return;
        // Centroid for distance filter
        let cx = 0, cz = 0;
        const nv = outer.length / 2;
        for (let k = 0; k < outer.length; k += 2) { cx += outer[k]; cz += outer[k + 1]; }
        cx /= nv; cz /= nv;
        if (h < cfg.buildings.tallMinM && !nearRoad(cx, cz)) return;
        // Further outers of one relation get a derived id, unique within the cell file.
        const b: CachedBuilding = { id: pi === 0 ? el.id : el.id * 100 + pi, h, minH, ring: outer, kind };
        if (holes.length) b.holes = holes;
        Object.assign(b, tagFields);
        list.push(b);
      });
    }
    const text = JSON.stringify(list);
    writeFileSync(file, text);
    buildingBytes += text.length;
    totalBuildings += list.length;
    buildingFiles.push({ file: `buildings/${cell.id}.json`, count: list.length, bounds });
    console.log(`  buildings ${i + 1}/${plan.buildingCells.length} (${cell.id}): ${list.length} buildings (${(text.length / 1024).toFixed(0)} KB)`);
    if (i + 1 < plan.buildingCells.length) await new Promise((r) => setTimeout(r, 2000));
  }

  const missing = [...terrainRes.missing, ...imageryRes.missing, ...buildingMissing];
  const totalPlanned = plan.terrain.length + plan.imagery.length + plan.buildingCells.length;
  const totalBytes = terrainRes.bytes + imageryRes.bytes + buildingBytes;
  const manifest = {
    fetchedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    origin: cfg.origin,
    areas: {
      near: cfg.near, far: cfg.far, fine: cfg.fine,
      sites: Object.values(cfg.sites ?? {}).map((s) => ({ box: s.box, terrainZoom: Math.max(...s.terrain), imageryZoom: Math.max(...s.imagery), ...(s.reachM ? { reachM: s.reachM } : {}) })),
    },
    terrain: { zooms: [...cfg.terrain.far, ...cfg.terrain.near], count: plan.terrain.length - terrainRes.missing.length, bytes: terrainRes.bytes },
    imagery: { zooms: [...cfg.imagery.far, ...cfg.imagery.near, ...cfg.imagery.fine], count: plan.imagery.length - imageryRes.missing.length, bytes: imageryRes.bytes },
    buildings: { cells: buildingFiles.length, count: totalBuildings, bytes: buildingBytes, files: buildingFiles },
    totalBytes,
    missing,
    attribution: [
      'Map data © OpenStreetMap contributors (ODbL)',
      'Imagery: USGS The National Map (NAIP / USGSImageryOnly)',
      'Elevation: Mapzen / AWS Open Data Terrain Tiles (Terrarium)',
    ],
  };
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(resolve(CACHE_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  const elapsedS = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`Done in ${elapsedS} s: ${manifest.terrain.count} terrain, ${manifest.imagery.count} imagery, ${totalBuildings} buildings (${(totalBytes / 1024 / 1024).toFixed(1)} MB), missing ${missing.length}/${totalPlanned}`);
  // start.cmd downloads again while this marker exists: the manifest alone does not say the cache is usable.
  const incomplete = resolve(CACHE_DIR, 'incomplete.txt');
  if (missing.length / Math.max(1, totalPlanned) > 0.02) {
    writeFileSync(incomplete, `${missing.length}/${totalPlanned} files missing at ${manifest.fetchedAt}; run npm run fetch:scenery again to resume\n`);
    console.error(`Too many missing tiles (${missing.length}/${totalPlanned} > 2%)`);
    process.exit(1);
  }
  rmSync(incomplete, { force: true });
}

main().catch((e) => { console.error(e); process.exit(1); });
