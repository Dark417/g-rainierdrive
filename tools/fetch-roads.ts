// Statewide road data from real OpenStreetMap ways (user card A, 2026-12-14): replaces the OSRM-geometry generators.
// Route choice: router.project-osrm.org with `annotations=nodes` (the OSM node ids each corridor drives through, both
// directions). Geometry and tags: the Geofabrik extracts in data/cache/geofabrik/ (washington- and oregon-latest.osm.pbf).
// Street networks: every public road inside the AREAS boxes. Heights: AWS Terrarium tiles, 20 m along each way.
// Writes data/{rainier,wa,or,local}-{roads,heights}.json (LoopRoadsJson / LoopHeightsJson). Run: npx tsx tools/fetch-roads.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnu, type LatLon } from '../src/engine/geo';
import type { LoopHeightsJson, LoopRoadsJson } from '../src/engine/world/roadgraph';
import { scanPbf } from './lib/pbf';
import { decodePng, type Png } from './lib/png';
import { getTile, lonLatToTile, mapLimit, USER_AGENT } from './lib/tiles';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EXTRACTS = ['washington', 'oregon'].map((s) => resolve(ROOT, 'data', 'cache', 'geofabrik', `${s}-latest.osm.pbf`));
const OSRM_CACHE = resolve(ROOT, 'data', 'cache', 'osrm');
const TERRARIUM = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const STEP = 20; // m between height samples
const SIMPLIFY_M = 1; // m; a dropped node is at most this far from the kept line
const MAX_SEG_M = 100; // m; no kept segment longer than this

type FileId = 'rainier' | 'wa' | 'or' | 'local';
const FILES: FileId[] = ['rainier', 'wa', 'or', 'local'];
const ZOOM: Record<FileId, number> = { rainier: 14, wa: 12, or: 12, local: 12 };

interface Corridor { file: FileId; label: string; via: LatLon[]; loop?: boolean; southLimit?: number }
interface Area { file: FileId; label: string; bbox: [number, number, number, number] } // S, W, N, E

const P = (lat: number, lon: number): LatLon => ({ lat, lon });
const SEATAC = P(47.444, -122.301), PARADISE = P(46.7865, -121.7366);
const NEEDLE_AURORA = P(47.6205, -122.344), NORTHGATE = P(47.705, -122.332), EVERETT = P(47.979, -122.202), BELLINGHAM = P(48.7519, -122.4787);
const BELLEVUE = P(47.6101, -122.2015), TACOMA = P(47.2529, -122.4443), OLYMPIA = P(47.0379, -122.9007), HOOD_CANAL = P(47.861, -122.625);
const PORTLAND = P(45.5152, -122.6784), MULTNOMAH = P(45.5762, -122.1158), HOOD_RIVER = P(45.7054, -121.5215), CANNON = P(45.8918, -123.9615);
const ABERDEEN = P(46.9754, -123.8157), EUGENE = P(44.0521, -123.0868), ELLENSBURG = P(46.9965, -120.5478), TIMBERLINE = P(45.3311, -121.7113);

/** Every corridor is fetched in both directions, so divided roads get both carriageways. Order = file priority. */
const CORRIDORS: Corridor[] = [
  { file: 'rainier', label: 'SeaTac -> Paradise', via: [SEATAC, PARADISE] },
  { file: 'wa', label: 'Seattle -> Bellingham (SR 99, I-5)', via: [NEEDLE_AURORA, P(47.66, -122.347), NORTHGATE, EVERETT, BELLINGHAM] },
  { file: 'wa', label: 'Bellingham -> Mt. Baker (SR 542)', via: [BELLINGHAM, P(48.8619, -121.6789)] },
  { file: 'wa', label: 'Seattle -> Bellevue -> Spokane (I-90)', via: [P(47.5933, -122.3322), BELLEVUE, P(47.4244, -121.4139), ELLENSBURG, P(47.6588, -117.426)] },
  { file: 'wa', label: 'Bellevue -> Leavenworth (US 2)', via: [BELLEVUE, P(47.855, -121.971), P(47.7459, -121.089), P(47.5962, -120.6615)] },
  // via I-5 at S 200th St: straight south OSRM takes the new SR 509 spur, which passes under SR 99 at a point on the
  // Rainier route (P6 acceptance samples the road with y = 0 there and would find the spur)
  { file: 'wa', label: 'SeaTac -> Tacoma -> Olympia (I-5)', via: [SEATAC, P(47.4316, -122.2717), TACOMA, OLYMPIA] },
  { file: 'wa', label: 'Olympic Peninsula loop (US 101)', via: [OLYMPIA, P(47.8244, -122.8757), P(48.1181, -123.4307), P(47.9504, -124.3855), ABERDEEN], loop: true },
  { file: 'wa', label: 'Bainbridge ferry -> Hood Canal Bridge -> US 101', via: [P(47.6236, -122.5105), HOOD_CANAL, P(47.988, -122.882)] },
  { file: 'wa', label: 'Edmonds ferry -> I-5', via: [P(47.8133, -122.3852), NORTHGATE] },
  { file: 'wa', label: 'Kingston ferry -> Hood Canal Bridge (SR 104)', via: [P(47.79538, -122.49552), HOOD_CANAL] },
  { file: 'wa', label: 'Mukilteo ferry -> Everett', via: [P(47.9497, -122.3046), EVERETT] },
  { file: 'wa', label: 'Clinton ferry -> Oak Harbor -> Deception Pass -> Burlington -> Bellingham', via: [P(47.9746, -122.3517), P(48.2932, -122.6432), P(48.406, -122.6445), P(48.4779, -122.3256), BELLINGHAM] },
  { file: 'or', label: 'Olympia -> Portland -> Salem -> Eugene (I-5)', via: [OLYMPIA, PORTLAND, P(44.9429, -123.0351), EUGENE] },
  { file: 'or', label: 'Portland -> Columbia Gorge -> Hood River (I-84)', via: [PORTLAND, MULTNOMAH, HOOD_RIVER] },
  { file: 'or', label: 'Columbia Gorge -> I-205 Glenn Jackson Bridge -> Olympia', via: [MULTNOMAH, OLYMPIA] },
  { file: 'or', label: 'Bridge of the Gods -> SR 14 -> Hood River Bridge', via: [MULTNOMAH, P(45.6957, -121.8848), P(45.7276, -121.4865), HOOD_RIVER] },
  { file: 'or', label: 'Portland -> Mt. Hood -> Bend -> Crater Lake -> Eugene', via: [PORTLAND, TIMBERLINE, P(44.0582, -121.3153), P(42.9118, -122.1422), EUGENE] },
  { file: 'or', label: 'Aberdeen -> Astoria -> Oregon Coast -> California line (US 101)', via: [ABERDEEN, P(46.1879, -123.8313), CANNON, P(44.6368, -124.0535), P(43.3665, -124.2179), P(41.99, -124.207)], southLimit: 42 },
  { file: 'or', label: 'Cannon Beach -> Portland (US 26)', via: [CANNON, PORTLAND] },
  { file: 'local', label: 'Burlington -> Chuckanut Drive -> Bellingham', via: [P(48.4779, -122.3256), P(48.653, -122.495), P(48.7205, -122.5015), BELLINGHAM] },
  { file: 'local', label: 'Ellensburg -> Yakima Canyon -> Yakima', via: [ELLENSBURG, P(46.818, -120.459), P(46.6021, -120.5059)] },
  { file: 'local', label: 'Hood River -> Parkdale -> Mt. Hood', via: [HOOD_RIVER, P(45.519, -121.596), TIMBERLINE] },
  { file: 'local', label: 'Portland -> Troutdale -> Crown Point -> Multnomah Falls', via: [PORTLAND, P(45.5415, -122.3875), P(45.5396, -122.2442), MULTNOMAH] },
];

/** Street networks: every public road inside the box (finding "import the street network, not routes"). */
const dock = (label: string, lat: number, lon: number): Area => ({ file: 'wa', label: `${label} ferry dock`, bbox: [lat - 0.005, lon - 0.007, lat + 0.005, lon + 0.007] });
const AREAS: Area[] = [
  // the public roads around each ferry dock, so every dock joins the network at its real junctions
  dock('Kingston', 47.7952, -122.4946),
  dock('Edmonds', 47.8133, -122.3852),
  dock('Mukilteo', 47.9497, -122.3046),
  dock('Clinton', 47.9746, -122.3517),
  dock('Bainbridge', 47.6236, -122.5105),
  { file: 'local', label: 'Portland central city', bbox: [45.5, -122.7, 45.535, -122.62] },
  { file: 'local', label: 'Tacoma downtown', bbox: [47.238, -122.475, 47.272, -122.425] },
  { file: 'local', label: 'Spokane downtown', bbox: [47.645, -117.445, 47.672, -117.395] },
];
const PUBLIC = /^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$/;
const NOT_ROADS = /^(footway|path|cycleway|steps|pedestrian|track|bridleway|construction|proposed|platform|corridor|elevator|raceway|bus_guideway|busway|escape|abandoned|razed|rest_area|services)$/;

/** OSRM prints node ids with 10 significant digits: the printed values a real id may appear as. */
function fuzzy(id: number): number[] {
  if (id < 1e10) return [id];
  const lo = Math.floor((id + 4) / 10) * 10, hi = Math.floor((id + 5) / 10) * 10;
  return lo === hi ? [lo] : [lo, hi];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Node id sequence of each leg of the OSRM route through `via` (cached in data/cache/osrm/). */
async function osrmLegs(via: LatLon[]): Promise<number[][]> {
  const coords = via.map((v) => `${v.lon},${v.lat}`).join(';');
  const file = resolve(OSRM_CACHE, `${coords.replace(/[^0-9.,;-]/g, '').replace(/[;,]/g, '_')}.json`);
  let text: string;
  if (existsSync(file)) text = readFileSync(file, 'utf8');
  else {
    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=false&annotations=nodes`;
    let last = '';
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
        text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 120)}`);
        break;
      } catch (e) {
        last = (e as Error).message;
        if (attempt >= 4) throw new Error(`OSRM failed for ${coords}: ${last}`);
        await sleep(3000 * attempt);
      }
    }
    mkdirSync(OSRM_CACHE, { recursive: true });
    writeFileSync(file, text!);
    await sleep(1100);
  }
  const body = JSON.parse(text!) as { code: string; routes: { legs: { annotation: { nodes: number[] } }[] }[] };
  if (body.code !== 'Ok' || !body.routes[0]) throw new Error(`OSRM ${body.code} for ${coords}`);
  return body.routes[0].legs.map((l) => l.annotation.nodes);
}

interface OsmWay { id: number; refs: number[]; tags: Record<string, string> }
const TAG_KEYS = ['highway', 'name', 'ref', 'lanes', 'oneway', 'junction', 'bridge', 'tunnel', 'covered', 'layer', 'access', 'motor_vehicle', 'area'];

async function main() {
  const loop = JSON.parse(readFileSync(resolve(ROOT, 'data', 'loop-roads.json'), 'utf8')) as LoopRoadsJson;
  const enu = createEnu({ lat: loop.meta.origin[0], lon: loop.meta.origin[1] });
  const loopPairs = new Set<string>();
  const loopNodes = new Set<number>();
  for (const w of loop.ways) for (let i = 0; i < w.nodes.length; i++) {
    loopNodes.add(w.nodes[i]);
    if (i > 0) { loopPairs.add(`${w.nodes[i - 1]},${w.nodes[i]}`); loopPairs.add(`${w.nodes[i]},${w.nodes[i - 1]}`); }
  }

  // 1. Routes: node sequences, both directions.
  const seqs: { file: FileId; label: string; nodes: number[]; southLimit?: number }[] = [];
  for (const c of CORRIDORS) {
    const fwd = c.loop ? [...c.via, c.via[0]] : c.via;
    for (const via of [fwd, [...fwd].reverse()]) {
      const legs = await osrmLegs(via);
      for (const nodes of legs) seqs.push({ file: c.file, label: c.label, nodes, southLimit: c.southLimit });
    }
    console.log(`route ${c.label}: ${seqs.filter((s) => s.label === c.label).reduce((a, s) => a + s.nodes.length, 0)} nodes`);
  }
  const routeIds = new Set<number>();
  for (const s of seqs) for (const n of s.nodes) routeIds.add(n);

  // 2. Nodes: coordinates of route nodes (fuzzy) and of every node inside an area.
  const inArea = (lat: number, lon: number): boolean => AREAS.some(({ bbox: [s, w, n, e] }) => lat >= s && lat <= n && lon >= w && lon <= e);
  const coords = new Map<number, [number, number]>();
  for (const f of EXTRACTS) {
    const t0 = Date.now();
    scanPbf(f, {
      node(id, lat, lon) {
        if (inArea(lat, lon) || fuzzy(id).some((v) => routeIds.has(v))) coords.set(id, [Math.round(lat * 1e7) / 1e7, Math.round(lon * 1e7) / 1e7]);
      },
    }, { nodesOnly: true });
    console.log(`nodes ${f.split(/[\\/]/).pop()}: ${coords.size} kept so far, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }

  // 3. Ways: every road way touching a kept node.
  const ways = new Map<number, OsmWay>();
  for (const f of EXTRACTS) {
    scanPbf(f, {
      way(id, refs, tag) {
        const hw = tag('highway');
        if (!hw || NOT_ROADS.test(hw) || ways.has(id)) return;
        const r = refs();
        if (!r.some((n) => coords.has(n))) return;
        const tags: Record<string, string> = {};
        for (const k of TAG_KEYS) { const v = tag(k); if (v !== undefined) tags[k] = v; }
        if (tags.area === 'yes') return;
        ways.set(id, { id, refs: r, tags });
      },
    });
  }
  console.log(`candidate ways: ${ways.size}`);

  // A way of the loop file is skipped only where the loop file has the same node pair: the loop data is older, so a
  // way edited since then (a node added at a new ramp) still gets its new segments here.
  const excluded = (w: OsmWay): boolean =>
    w.tags.oneway === 'reversible' || (w.tags.tunnel === 'yes' && /(^|;)\s*SR 99\s*(;|$)/.test(w.tags.ref ?? ''));

  // 4. Mark the way segments each route drives on. owner[way][i] = file index + 1 of the first user of segment i..i+1.
  const owner = new Map<number, Uint8Array>();
  const claim = (w: OsmWay, i: number, file: FileId): void => {
    if (excluded(w) || loopPairs.has(`${w.refs[i]},${w.refs[i + 1]}`)) return;
    let o = owner.get(w.id);
    if (!o) { o = new Uint8Array(w.refs.length - 1); owner.set(w.id, o); }
    if (o[i] === 0) o[i] = FILES.indexOf(file) + 1;
  };
  const pairIndex = new Map<string, { w: OsmWay; i: number; dir: 1 | -1 }[]>();
  const addPair = (a: number, b: number, v: { w: OsmWay; i: number; dir: 1 | -1 }) => {
    for (const fa of fuzzy(a)) for (const fb of fuzzy(b)) {
      if (!routeIds.has(fa) || !routeIds.has(fb)) continue;
      const k = `${fa},${fb}`;
      const l = pairIndex.get(k);
      if (l) l.push(v); else pairIndex.set(k, [v]);
    }
  };
  for (const w of ways.values()) for (let i = 0; i + 1 < w.refs.length; i++) {
    addPair(w.refs[i], w.refs[i + 1], { w, i, dir: 1 });
    addPair(w.refs[i + 1], w.refs[i], { w, i, dir: -1 });
  }
  // Ways through each real node, to step over a route node that is gone or a node added since the OSRM snapshot:
  // from the last matched node, along one way (at most 4 segments) to one of the next few route nodes.
  const through = new Map<number, { w: OsmWay; idx: number }[]>();
  for (const w of ways.values()) w.refs.forEach((n, idx) => { const l = through.get(n); if (l) l.push({ w, idx }); else through.set(n, [{ w, idx }]); });
  let bridged = 0;
  let gaps = 0;
  const gapNotes: string[] = [];
  const gapsBy = new Map<string, number>();
  for (const s of seqs) {
    let at: number | null = null; // real id of the node the walk stands on
    let prev: number | null = null; // the real node before it
    // OSRM never drives against a one-way way: only steps in the way's legal direction(s)
    const legal = (c: { w: OsmWay; i: number; dir: 1 | -1 }): boolean => {
      const t = c.w.tags;
      if (t.oneway === '-1') return c.dir === -1;
      const one = t.oneway === 'yes' || t.oneway === '1' || t.oneway === 'true' || (t.oneway === undefined && (t.highway === 'motorway' || t.junction === 'roundabout'));
      return !one || c.dir === 1;
    };
    const fromOf = (c: { w: OsmWay; i: number; dir: 1 | -1 }) => c.w.refs[c.dir === 1 ? c.i : c.i + 1];
    const toOf = (c: { w: OsmWay; i: number; dir: 1 | -1 }) => c.w.refs[c.dir === 1 ? c.i + 1 : c.i];
    for (let k = 0; k + 1 < s.nodes.length; k++) {
      // Ids printed with 10 digits can stand for several neighbouring real nodes: keep to the node the walk stands
      // on, never step back to the node before it, and prefer a step the next route node continues from.
      let cands = (pairIndex.get(`${s.nodes[k]},${s.nodes[k + 1]}`) ?? []).filter(legal);
      if (at !== null) cands = cands.filter((c) => fromOf(c) === at && toOf(c) !== prev);
      const next = k + 2 < s.nodes.length ? pairIndex.get(`${s.nodes[k + 1]},${s.nodes[k + 2]}`) ?? [] : null;
      const pick = (next && cands.find((c) => next.some((d) => fromOf(d) === toOf(c) && toOf(d) !== fromOf(c)))) || cands[0];
      if (!pick && at !== null) {
        // Step over a gone or added node: breadth-first along candidate ways from the node the walk stands on (at most
        // 8 segments) to the first of the next 8 route nodes.
        const want = new Map<number, number>();
        for (let m = 1; m <= 8 && k + m < s.nodes.length; m++) if (!want.has(s.nodes[k + m])) want.set(s.nodes[k + m], m);
        const back: Map<number, { n: number; w: OsmWay; i: number }> = new Map([[at, { n: -1, w: null as unknown as OsmWay, i: -1 }]]);
        let frontier: number[] = [at];
        let found: { n: number; m: number } | null = null;
        for (let depth = 0; depth < 8 && !found && frontier.length; depth++) {
          const nextF: number[] = [];
          for (const n of frontier) {
            for (const { w, idx } of through.get(n) ?? []) for (const t of [idx - 1, idx + 1]) {
              if (t < 0 || t >= w.refs.length || back.has(w.refs[t])) continue;
              back.set(w.refs[t], { n, w, i: Math.min(idx, t) });
              const m = fuzzy(w.refs[t]).map((v) => want.get(v)).find((v) => v !== undefined);
              if (m !== undefined && !found) found = { n: w.refs[t], m };
              nextF.push(w.refs[t]);
            }
          }
          frontier = nextF;
        }
        if (found) {
          bridged++;
          let n: number = found.n;
          while (n !== at) { const b: { n: number; w: OsmWay; i: number } = back.get(n)!; claim(b.w, b.i, s.file); n = b.n; }
          prev = back.get(found.n)!.n;
          at = found.n;
          k += found.m - 1;
          continue;
        }
      }
      if (!pick) {
        gaps++;
        gapsBy.set(s.label, (gapsBy.get(s.label) ?? 0) + 1);
        if (!gapNotes.some((g) => g.startsWith(s.label))) {
          const c = coords.get(at ?? -1);
          gapNotes.push(`${s.label}: after node ${at ?? s.nodes[k]}${c ? ` (${c[0]}, ${c[1]})` : ''}, route ${s.nodes.slice(Math.max(0, k - 2), k + 4).join(' ')}`);
        }
        at = null;
        prev = null;
        continue;
      }
      const from = fromOf(pick), to = toOf(pick);
      prev = from;
      at = to;
      if (s.southLimit !== undefined) {
        const cf = coords.get(from), ct = coords.get(to);
        if (cf && ct && cf[0] < s.southLimit && ct[0] < s.southLimit) continue; // both ends past the state line
      }
      claim(pick.w, pick.i, s.file);
    }
  }
  console.log(`route nodes stepped over (gone since the OSRM snapshot): ${bridged}`);
  console.log(`route segments with no OSM road way (tracks, ferries, edits since the OSRM snapshot): ${gaps}`);
  for (const [l, n] of gapsBy) console.log(`  ${n} in ${l}`);
  for (const g of gapNotes) console.log(`  gap: ${g}`);

  // 5. Areas: every public road segment with both ends inside the box.
  for (const a of AREAS) {
    const [s0, w0, n0, e0] = a.bbox;
    const inside = (n: number) => { const c = coords.get(n); return !!c && c[0] >= s0 && c[0] <= n0 && c[1] >= w0 && c[1] <= e0; };
    for (const w of ways.values()) {
      if (!PUBLIC.test(w.tags.highway) || /^(private|no)$/.test(w.tags.access ?? '') || /^(private|no)$/.test(w.tags.motor_vehicle ?? '')) continue;
      for (let i = 0; i + 1 < w.refs.length; i++) if (inside(w.refs[i]) && inside(w.refs[i + 1])) claim(w, i, a.file);
    }
  }

  // 6. Pieces: maximal runs of claimed segments with one owner.
  interface Piece { file: FileId; w: OsmWay; nodes: number[] }
  const pieces: Piece[] = [];
  for (const [id, o] of owner) {
    const w = ways.get(id)!;
    let i = 0;
    while (i < o.length) {
      if (o[i] === 0) { i++; continue; }
      let j = i;
      while (j + 1 < o.length && o[j + 1] === o[i]) j++;
      pieces.push({ file: FILES[o[i] - 1], w, nodes: w.refs.slice(i, j + 2) });
      i = j + 1;
    }
  }
  const uses = new Map<number, number>();
  for (const n of loopNodes) uses.set(n, 2);
  for (const p of pieces) p.nodes.forEach((n, k) => uses.set(n, (uses.get(n) ?? 0) + (k === 0 || k === p.nodes.length - 1 ? 2 : 1)));
  const missing = new Set<number>();
  for (const p of pieces) for (const n of p.nodes) if (!coords.has(n)) missing.add(n);
  if (missing.size) {
    for (const f of EXTRACTS) scanPbf(f, { node(id, lat, lon) { if (missing.has(id)) coords.set(id, [Math.round(lat * 1e7) / 1e7, Math.round(lon * 1e7) / 1e7]); } }, { nodesOnly: true });
    console.log(`coordinates of ${missing.size} nodes added since the OSRM snapshot read`);
  }
  for (const p of pieces) for (const n of p.nodes) if (!coords.has(n)) throw new Error(`node ${n} of way ${p.w.id} has no coordinates`);

  // 7. Simplify each piece between its junctions (Douglas-Peucker, SIMPLIFY_M, no segment over MAX_SEG_M).
  const xz = (n: number) => { const c = coords.get(n)!; const p = enu.toLocal({ lat: c[0], lon: c[1] }); return { x: p.x, z: p.z }; };
  const simplify = (run: number[]): number[] => {
    if (run.length <= 2) return run;
    const pts = run.map(xz);
    const keep = new Uint8Array(run.length);
    keep[0] = keep[run.length - 1] = 1;
    const stack: [number, number][] = [[0, run.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop()!;
      if (b - a < 2) continue;
      const A = pts[a], B = pts[b];
      const L = Math.hypot(B.x - A.x, B.z - A.z);
      let worst = -1, wd = -1;
      for (let k = a + 1; k < b; k++) {
        const d = L < 1e-9 ? Math.hypot(pts[k].x - A.x, pts[k].z - A.z) : Math.abs((B.x - A.x) * (A.z - pts[k].z) - (A.x - pts[k].x) * (B.z - A.z)) / L;
        if (d > wd) { wd = d; worst = k; }
      }
      if (wd > SIMPLIFY_M || L > MAX_SEG_M) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
    }
    return run.filter((_, k) => keep[k]);
  };

  const flag = (v: string | undefined) => v !== undefined && v !== 'no';
  const out: Record<FileId, LoopRoadsJson['ways']> = { rainier: [], wa: [], or: [], local: [] };
  const perWay = new Map<number, number>();
  for (const p of pieces) perWay.set(p.w.id, (perWay.get(p.w.id) ?? 0) + 1);
  const pieceNo = new Map<number, number>();
  for (const p of pieces) {
    const t = p.w.tags;
    const kept: number[] = [];
    let start = 0;
    for (let k = 1; k < p.nodes.length; k++) {
      if (k === p.nodes.length - 1 || (uses.get(p.nodes[k]) ?? 0) > 1) {
        const run = simplify(p.nodes.slice(start, k + 1));
        kept.push(...(kept.length ? run.slice(1) : run));
        start = k;
      }
    }
    let nodes = kept;
    let oneway = t.oneway === 'yes' || t.oneway === '1' || t.oneway === 'true';
    if (t.oneway === '-1') { nodes = [...nodes].reverse(); oneway = true; }
    else if (t.oneway === undefined && (t.highway === 'motorway' || t.junction === 'roundabout')) oneway = true;
    const lanes = parseInt(t.lanes ?? '', 10);
    const bridge = flag(t.bridge), tunnel = t.tunnel === 'yes' || t.tunnel === 'building_passage';
    const layerTag = parseInt(t.layer ?? '', 10);
    const n = (pieceNo.get(p.w.id) ?? 0);
    pieceNo.set(p.w.id, n + 1);
    out[p.file].push({
      id: perWay.get(p.w.id) === 1 ? p.w.id : 1e11 + p.w.id * 100 + n,
      name: t.name ?? '', ref: t.ref ?? '', highway: t.highway,
      lanes: Number.isFinite(lanes) ? lanes : null,
      oneway, bridge, tunnel, covered: t.covered === 'yes',
      layer: Number.isFinite(layerTag) ? layerTag : bridge ? 1 : tunnel ? -1 : 0,
      nodes,
    });
  }

  // 8. Heights along each way, and the files.
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  for (const file of FILES) {
    const wl = out[file].sort((a, b) => a.id - b.id);
    const nodes: Record<string, [number, number]> = {};
    for (const w of wl) for (const n of w.nodes) nodes[n] = coords.get(n)!;
    const heights = await sampleHeights(wl, nodes, ZOOM[file], enu);
    const roads: LoopRoadsJson = {
      meta: { source: 'OpenStreetMap contributors (ODbL), Geofabrik extracts washington + oregon; corridors chosen with router.project-osrm.org', fetchedAt: now, origin: loop.meta.origin, gridBbox: loop.meta.gridBbox },
      nodes,
      ways: wl,
    };
    const h: LoopHeightsJson = { meta: { step: STEP, source: `terrarium z${ZOOM[file]} (AWS open data, elevation-tiles-prod)`, fetchedAt: now }, ways: heights };
    const rt = JSON.stringify(roads), ht = JSON.stringify(h);
    writeFileSync(resolve(ROOT, 'data', `${file}-roads.json`), rt);
    writeFileSync(resolve(ROOT, 'data', `${file}-heights.json`), ht);
    console.log(`wrote data/${file}-roads.json: ${wl.length} ways, ${Object.keys(nodes).length} nodes, ${(rt.length / 1024).toFixed(0)} KB; heights ${(ht.length / 1024).toFixed(0)} KB`);
  }
}

async function sampleHeights(wl: LoopRoadsJson['ways'], nodes: Record<string, [number, number]>, Z: number, enu: ReturnType<typeof createEnu>): Promise<Record<string, number[]>> {
  const plans = wl.map((w) => {
    const pts = w.nodes.map((n) => { const [lat, lon] = nodes[n]; return { lat, lon, ...enu.toLocal({ lat, lon }) }; });
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const len = cum[cum.length - 1];
    const ds: number[] = [];
    for (let s = 0; s < len; s += STEP) ds.push(s);
    ds.push(len);
    let i = 1;
    const samples = ds.map((s) => {
      while (i < cum.length - 1 && cum[i] < s) i++;
      const t = cum[i] > cum[i - 1] ? Math.min(1, Math.max(0, (s - cum[i - 1]) / (cum[i] - cum[i - 1]))) : 0;
      return { lat: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * t, lon: pts[i - 1].lon + (pts[i].lon - pts[i - 1].lon) * t };
    });
    return { id: w.id, samples };
  });
  const px = (lat: number, lon: number) => { const t = lonLatToTile(lat, lon, Z); return { gx: t.x * 256 - 0.5, gy: t.y * 256 - 0.5 }; };
  const need = new Set<string>();
  for (const p of plans) for (const s of p.samples) {
    const { gx, gy } = px(s.lat, s.lon);
    for (const ox of [0, 1]) for (const oy of [0, 1]) need.add(`${Math.floor((Math.floor(gx) + ox) / 256)},${Math.floor((Math.floor(gy) + oy) / 256)}`);
  }
  const tiles = new Map<string, Png>();
  await mapLimit([...need], 10, async (k) => {
    const [x, y] = k.split(',').map(Number);
    tiles.set(k, decodePng(await getTile('terrain', 'png', TERRARIUM, Z, x, y)));
  });
  const hAt = (gx: number, gy: number): number => {
    const t = tiles.get(`${Math.floor(gx / 256)},${Math.floor(gy / 256)}`)!;
    const i = ((((gy % 256) + 256) % 256) * 256 + (((gx % 256) + 256) % 256)) * t.channels;
    return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768;
  };
  const out: Record<string, number[]> = {};
  for (const p of plans) {
    out[String(p.id)] = p.samples.map((s) => {
      const { gx, gy } = px(s.lat, s.lon);
      const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const v = hAt(x0, y0) * (1 - fx) * (1 - fy) + hAt(x0 + 1, y0) * fx * (1 - fy) + hAt(x0, y0 + 1) * (1 - fx) * fy + hAt(x0 + 1, y0 + 1) * fx * fy;
      return Math.round(v * 10);
    });
  }
  return out;
}

main().catch((e) => { console.error(e); process.exit(1); });
