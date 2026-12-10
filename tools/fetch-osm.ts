// One-off tool: fetch the OSM road network from Overpass into data/loop-roads.json.
// Run: npm run fetch:osm   (behind a proxy: NODE_USE_ENV_PROXY=1 npm run fetch:osm)
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ORIGIN: [number, number] = [47.6205, -122.3493];
export const GRID_BBOX: [number, number, number, number] = [47.597, -122.362, 47.627, -122.325];
const LOOP_BBOX = '47.43,-122.36,47.63,-122.28';
const SEATAC_BBOX = '47.425,-122.31,47.46,-122.275';
const REFS = '(^|;)(I 5|SR 518|SR 509|SR 99)(;|$)';
const HEAD = '[out:json][timeout:180][maxsize:536870912];';
const OUT = 'out body; >; out skel qt;';
const g = GRID_BBOX.join(',');

// Query 1: the loop motorways by ref (surface tunnels excluded). Query 2: links within 300 m of query 1,
// plus the SeaTac terminal roads. Query 3: the city grid.
export const QUERIES: string[] = [
  `${HEAD}way["highway"~"^(motorway|trunk|primary)$"]["ref"~"${REFS}"]["tunnel"!="yes"](${LOOP_BBOX});${OUT}`,
  `${HEAD}way["highway"~"^(motorway|trunk|primary)$"]["ref"~"${REFS}"]["tunnel"!="yes"](${LOOP_BBOX})->.main;` +
    `(way(around.main:300)["highway"~"_link$"]["tunnel"!="yes"];` +
    `way["highway"~"^(trunk|primary|secondary)$"](${SEATAC_BBOX}););${OUT}`,
  `${HEAD}way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](${g});${OUT}`,
];

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const UA = 'rainier-drive-map-fetch/1.0';
const DRIVABLE = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)(_link)?$/;

export interface OsmElement {
  type: 'node' | 'way';
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  tags?: Record<string, string>;
}
export interface RoadWay {
  id: number; name: string; ref: string; highway: string; lanes: number | null; oneway: boolean;
  bridge: boolean; tunnel: boolean; covered: boolean; nodes: number[];
}
export interface RoadData {
  meta: { source: string; fetchedAt: string; origin: [number, number]; gridBbox: [number, number, number, number] };
  nodes: Record<string, [number, number]>;
  ways: RoadWay[];
}

const yes = (v: string | undefined): boolean => v === 'yes' || v === 'true' || v === '1';

/** Returns the normalised way, or null when it must be skipped. */
export function normaliseWay(el: OsmElement): RoadWay | null {
  const t = el.tags ?? {};
  if (el.type !== 'way' || !el.nodes || el.nodes.length < 2) return null;
  if (!DRIVABLE.test(t.highway ?? '')) return null;
  if (t.oneway === 'reversible') return null;
  const ref = t.ref ?? '';
  const tunnel = (t.tunnel ?? 'no') !== 'no';
  if (tunnel && /(^|;)SR 99(;|$)/.test(ref)) return null;
  const lanesN = /^\d+$/.test(t.lanes ?? '') ? parseInt(t.lanes!, 10) : NaN;
  let nodes = el.nodes.slice();
  let oneway: boolean;
  if (t.oneway === '-1') { nodes = nodes.reverse(); oneway = true; }
  else if (t.oneway !== undefined) oneway = yes(t.oneway);
  else oneway = t.highway === 'motorway' || t.junction === 'roundabout';
  return {
    id: el.id, name: t.name ?? '', ref, highway: t.highway!, lanes: lanesN > 0 ? lanesN : null, oneway,
    bridge: (t.bridge ?? 'no') !== 'no', tunnel, covered: (t.covered ?? 'no') !== 'no', nodes,
  };
}

/** Merges element lists from several queries into the file format; output is sorted by id. */
export function buildRoadData(lists: OsmElement[][], fetchedAt: string): RoadData {
  const coords = new Map<number, [number, number]>();
  const ways = new Map<number, RoadWay>();
  for (const el of lists.flat()) {
    if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) coords.set(el.id, [el.lat, el.lon]);
    else {
      const w = normaliseWay(el);
      if (w) ways.set(w.id, w);
    }
  }
  const sorted = [...ways.values()].sort((a, b) => a.id - b.id);
  const used = new Set(sorted.flatMap((w) => w.nodes));
  const nodes: Record<string, [number, number]> = {};
  for (const id of [...used].sort((a, b) => a - b)) {
    const c = coords.get(id);
    if (!c) throw new Error(`node ${id} used by a way has no coordinates`);
    nodes[String(id)] = [Number(c[0].toFixed(7)), Number(c[1].toFixed(7))];
  }
  return { meta: { source: 'overpass-api.de', fetchedAt, origin: ORIGIN, gridBbox: GRID_BBOX }, nodes, ways: sorted };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function runQuery(query: string, label: string): Promise<OsmElement[]> {
  const errors: string[] = [];
  for (let round = 0; round < 3; round++) {
    for (const url of MIRRORS) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(200_000),
        });
        if (res.status === 403) { errors.push(`${url}: 403 (skipped)`); continue; }
        if (!res.ok) { errors.push(`${url}: HTTP ${res.status}`); continue; }
        const json = (await res.json()) as { elements?: OsmElement[]; remark?: string };
        if (json.remark?.includes('runtime error')) { errors.push(`${url}: ${json.remark}`); continue; }
        console.log(`${label}: ${json.elements?.length ?? 0} elements from ${url}`);
        return json.elements ?? [];
      } catch (e) {
        const err = e as Error & { cause?: { code?: string; message?: string } };
        errors.push(`${url}: ${err.message}${err.cause ? ` (${err.cause.code ?? err.cause.message})` : ''}`);
      }
    }
    if (round < 2) await sleep(round === 0 ? 5_000 : 30_000);
  }
  throw new Error(`${label} failed:\n  ${errors.join('\n  ')}`);
}

async function main(): Promise<void> {
  const lists: OsmElement[][] = [];
  for (let i = 0; i < QUERIES.length; i++) lists.push(await runQuery(QUERIES[i]!, `query ${i + 1}`));
  const data = buildRoadData(lists, new Date().toISOString().replace(/\.\d+Z$/, 'Z'));
  const file = fileURLToPath(new URL('../data/loop-roads.json', import.meta.url));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data) + '\n');
  console.log(`ways: ${data.ways.length}, nodes: ${Object.keys(data.nodes).length}, size: ${statSync(file).size} bytes`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
