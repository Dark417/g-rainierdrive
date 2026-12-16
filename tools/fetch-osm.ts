// One-off: fetch the OSM road network for the loop from the public Overpass API into data/loop-roads.json.
// Run: npm run fetch:osm. This is the only script that uses the network. See docs/Tasks.md 1.1, P1-2.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { roadSideTags } from './lib/road-tags';

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const USER_AGENT = 'road-data-fetch/1.0';
const ORIGIN: [number, number] = [47.6205, -122.3493];
const GRID_BBOX = [47.597, -122.362, 47.627, -122.325]; // S, W, N, E
const LOOP_BBOX = [47.43, -122.36, 47.63, -122.25];
const AIRPORT_BBOX = [47.43, -122.32, 47.48, -122.26];
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'loop-roads.json');

const HEAD = '[out:json][timeout:180][maxsize:536870912];';
const TAIL = 'out body; >; out skel qt;';
const bb = (b: number[]) => b.join(',');
const HIGHWAYS = `(way["highway"~"^(motorway|trunk|primary)$"]["ref"~"(^|;)(I 5|SR 518|SR 509|SR 99)(;|$)"](${bb(LOOP_BBOX)});)->.hw;`;

const QUERIES: Record<string, string> = {
  highways: `${HEAD}${HIGHWAYS}.hw;${TAIL}`,
  ramps: `${HEAD}${HIGHWAYS}(way(around.hw:300)["highway"~"_link$"];way["highway"~"^(motorway|trunk|primary|secondary|motorway_link|trunk_link|primary_link|secondary_link)$"](${bb(AIRPORT_BBOX)}););${TAIL}`,
  // Surface roads within 150 m of the highways: fills the gaps at interchanges and portals (loop must be routable).
  connect: `${HEAD}${HIGHWAYS}way(around.hw:150)["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"];${TAIL}`,
  grid: `${HEAD}way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](${bb(GRID_BBOX)});${TAIL}`,
};

interface El { type: string; id: number; lat?: number; lon?: number; nodes?: number[]; tags?: Record<string, string> }

async function query(q: string): Promise<El[]> {
  let last = '';
  for (const url of ENDPOINTS) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(q),
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
        const json = JSON.parse(text) as { elements: El[]; remark?: string };
        if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark);
        return json.elements;
      } catch (e) {
        last = `${url}: ${(e as Error).message}`;
        console.error(`attempt ${attempt} failed (${last})`);
        await new Promise((r) => setTimeout(r, 5000 * attempt));
      }
    }
  }
  throw new Error(`all Overpass endpoints failed, last error: ${last}`);
}

const flag = (v: string | undefined) => v !== undefined && v !== 'no';

async function main() {
  const wayEls = new Map<number, El>();
  const nodeEls = new Map<number, [number, number]>();
  for (const [name, q] of Object.entries(QUERIES)) {
    const els = await query(q);
    let w = 0;
    for (const e of els) {
      if (e.type === 'way') { wayEls.set(e.id, e); w++; }
      else if (e.type === 'node' && e.lat !== undefined && e.lon !== undefined) nodeEls.set(e.id, [e.lat, e.lon]);
    }
    console.log(`query ${name}: ${w} ways`);
  }

  const ways = [];
  const used = new Set<number>();
  for (const id of [...wayEls.keys()].sort((a, b) => a - b)) {
    const e = wayEls.get(id)!;
    const t = e.tags ?? {};
    if (!e.nodes || e.nodes.length < 2 || t.oneway === 'reversible') continue;
    if (t.tunnel === 'yes' && /(^|;)\s*SR 99\s*(;|$)/.test(t.ref ?? '')) continue; // Alaskan Way Tunnel: not drivable in the game
    let nodes = e.nodes;
    let oneway = t.oneway === 'yes' || t.oneway === '1' || t.oneway === 'true';
    if (t.oneway === '-1') { nodes = [...nodes].reverse(); oneway = true; }
    else if (t.oneway === undefined && (t.highway === 'motorway' || t.junction === 'roundabout')) oneway = true;
    const lanes = parseInt(t.lanes ?? '', 10);
    const bridge = flag(t.bridge), tunnel = t.tunnel === 'yes';
    const layerTag = parseInt(t.layer ?? '', 10);
    const layer = Number.isFinite(layerTag) ? layerTag : bridge ? 1 : tunnel ? -1 : 0;
    ways.push({
      id, name: t.name ?? '', ref: t.ref ?? '', highway: t.highway ?? '',
      lanes: Number.isFinite(lanes) ? lanes : null,
      oneway, bridge, tunnel, covered: t.covered === 'yes', layer, ...roadSideTags(t, t.oneway === '-1'), nodes,
    });
    for (const n of nodes) used.add(n);
  }

  const nodes: Record<string, [number, number]> = {};
  for (const n of [...used].sort((a, b) => a - b)) {
    const c = nodeEls.get(n);
    if (!c) throw new Error(`node ${n} missing from the response`);
    nodes[n] = [Math.round(c[0] * 1e7) / 1e7, Math.round(c[1] * 1e7) / 1e7];
  }

  const meta = { source: 'overpass-api.de', fetchedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), origin: ORIGIN, gridBbox: GRID_BBOX };
  const text = JSON.stringify({ meta, nodes, ways });
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, text);
  console.log(`wrote ${OUT}: ${ways.length} ways, ${used.size} nodes, ${(text.length / 1024 / 1024).toFixed(2)} MB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
