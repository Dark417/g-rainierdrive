// Fetch Oregon statewide highway backbone (OSRM) + z12 AWS Terrarium DEM heights (20 m step) for P8.
// Stitches cleanly to WA at Olympia (I-5 -> Columbia River Interstate Bridge -> Portland -> Eugene)
// and Aberdeen (US-101 -> Astoria-Megler Bridge -> Cannon Beach -> Brookings / CA border),
// plus I-84 Columbia River Gorge, US-26 Mt. Hood -> Bend -> Crater Lake -> Eugene, and US-26 Cannon Beach -> Portland.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnu, type LatLon } from '../src/engine/geo';
import type { LoopHeightsJson, LoopRoadsJson } from '../src/engine/world/roadgraph';
import { decodePng, type Png } from './lib/png';
import { getTile, lonLatToTile, mapLimit } from './lib/tiles';

const Z = 12;
const STEP = 20;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TERRARIUM = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

const NODE_ID_BASE = 9_200_000_000;
const WAY_ID_BASE = 920_000_000;

interface OsrmStep {
  name?: string;
  ref?: string;
  geometry: { coordinates: [number, number][] };
}

interface TaggedPt {
  lat: number;
  lon: number;
  x: number;
  z: number;
  name: string;
  ref: string;
}

function sampleDistances(len: number, step: number): number[] {
  const d: number[] = [];
  for (let s = 0; s < len; s += step) d.push(s);
  d.push(len);
  return d;
}

/** OSRM writes Interstates as "I 5" / "I 90; US 97" (no hyphen); business loops ("I 90 Bus") are streets. */
const isInterstate = (ref: string): boolean => ref.split(';').some((s) => /^I[ -]\d+$/.test(s.trim()));

async function fetchOsrm(waypoints: LatLon[], enu: ReturnType<typeof createEnu>): Promise<TaggedPt[]> {
  const coords = waypoints.map((w) => `${w.lon},${w.lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSRM HTTP ${res.status} for ${coords}`);
  const body = (await res.json()) as { code: string; routes: { distance: number; legs: { steps: OsrmStep[] }[] }[] };
  if (body.code !== 'Ok' || !body.routes[0]) throw new Error(`OSRM error ${body.code}`);
  const out: TaggedPt[] = [];
  for (const leg of body.routes[0].legs) {
    for (const st of leg.steps) {
      const name = (st.name ?? '').trim();
      const ref = (st.ref ?? '').trim();
      for (const [lon, lat] of st.geometry.coordinates) {
        const loc = enu.toLocal({ lat, lon });
        const prev = out[out.length - 1];
        if (prev && Math.hypot(loc.x - prev.x, loc.z - prev.z) < 25) continue;
        out.push({ lat, lon, x: loc.x, z: loc.z, name, ref });
      }
    }
  }
  return out;
}

async function main() {
  const loop = JSON.parse(readFileSync(resolve(ROOT, 'data', 'loop-roads.json'), 'utf8')) as LoopRoadsJson;
  const wa = JSON.parse(readFileSync(resolve(ROOT, 'data', 'wa-roads.json'), 'utf8')) as LoopRoadsJson;
  const enu = createEnu({ lat: loop.meta.origin[0], lon: loop.meta.origin[1] });

  const allNodes: Record<string, [number, number]> = {};
  const knownNodes: { id: number; lat: number; lon: number; x: number; z: number }[] = [];
  for (const [idStr, [lat, lon]] of Object.entries(wa.nodes)) {
    const loc = enu.toLocal({ lat, lon });
    knownNodes.push({ id: Number(idStr), lat, lon, x: loc.x, z: loc.z });
  }

  const ways: LoopRoadsJson['ways'] = [];
  let nextNodeId = NODE_ID_BASE;
  let nextWayId = WAY_ID_BASE;

  const nearestNode = (p: { x: number; z: number }) => {
    let best = knownNodes[0];
    let bestD = Infinity;
    for (const n of knownNodes) {
      const d = Math.hypot(p.x - n.x, p.z - n.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return { node: best, dist: bestD };
  };

  const addCorridor = (
    label: string,
    raw: TaggedPt[],
    attachStart: boolean,
    attachEnd: boolean,
    defaultName = 'Oregon Highway',
  ) => {
    let startIdx = 0;
    let startNode: { id: number; lat: number; lon: number; x: number; z: number } | null = null;
    if (attachStart) {
      startNode = nearestNode(raw[0]).node;
      while (startIdx < raw.length - 2 && Math.hypot(raw[startIdx].x - startNode.x, raw[startIdx].z - startNode.z) < 100) startIdx++;
    }

    let endIdx = raw.length - 1;
    let endNode: { id: number; lat: number; lon: number; x: number; z: number } | null = null;
    if (attachEnd) {
      endNode = nearestNode(raw[endIdx]).node;
      while (endIdx > startIdx + 2 && Math.hypot(raw[endIdx].x - endNode.x, raw[endIdx].z - endNode.z) < 100) endIdx--;
    }

    const pts: TaggedPt[] = [];
    if (startNode) pts.push({ lat: startNode.lat, lon: startNode.lon, x: startNode.x, z: startNode.z, name: raw[startIdx].name, ref: raw[startIdx].ref });
    for (let i = startIdx + (startNode ? 1 : 0); i <= endIdx; i++) {
      const p = raw[i];
      const prev = pts[pts.length - 1];
      if (prev && Math.hypot(p.x - prev.x, p.z - prev.z) < 30) continue;
      pts.push(p);
    }
    if (endNode) pts.push({ lat: endNode.lat, lon: endNode.lon, x: endNode.x, z: endNode.z, name: raw[endIdx].name, ref: raw[endIdx].ref });

    const nodeIds: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      let id: number;
      if (i === 0 && startNode) id = startNode.id;
      else if (i === pts.length - 1 && endNode) id = endNode.id;
      else {
        id = nextNodeId++;
        knownNodes.push({ id, lat: pts[i].lat, lon: pts[i].lon, x: pts[i].x, z: pts[i].z });
      }
      allNodes[String(id)] = [Number(pts[i].lat.toFixed(6)), Number(pts[i].lon.toFixed(6))];
      nodeIds.push(id);
    }

    let segStart = 0;
    let segLen = 0;
    const flush = (end: number) => {
      if (end <= segStart) return;
      const mid = pts[Math.floor((segStart + end) / 2)];
      const ref = mid.ref || '';
      const name = mid.name || ref || defaultName;
      const isHwy = isInterstate(ref) || /I-5|I-84|US 26|US 97|US 101/i.test(ref + ' ' + name);
      ways.push({
        id: nextWayId++,
        name,
        ref,
        highway: isHwy ? 'trunk' : 'primary',
        lanes: 2,
        oneway: false,
        bridge: false,
        tunnel: false,
        covered: false,
        layer: 0,
        nodes: nodeIds.slice(segStart, end + 1),
      });
      segStart = end;
      segLen = 0;
    };

    for (let i = 1; i < pts.length; i++) {
      segLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      if (segLen >= 3500) flush(i);
    }
    flush(pts.length - 1);
    console.log(`  + ${label}: ${pts.length} pts`);
  };

  console.log('Fetching Oregon highway corridors from OSRM...');
  // 1. Olympia WA -> Columbia River I-5 Bridge -> Portland -> Salem -> Eugene
  const i5Or = await fetchOsrm([
    { lat: 47.0379, lon: -122.9007 }, // Olympia WA
    { lat: 45.618, lon: -122.675 }, // Columbia River I-5 Interstate Bridge
    { lat: 45.5152, lon: -122.6784 }, // Portland
    { lat: 44.9429, lon: -123.0351 }, // Salem
    { lat: 44.0521, lon: -123.0868 }, // Eugene
  ], enu);
  addCorridor('Olympia WA -> Portland -> Eugene (I-5)', i5Or, true, false, 'I-5');

  // 2. Portland -> Columbia River Gorge (I-84)
  const gorge = await fetchOsrm([
    { lat: 45.5152, lon: -122.6784 }, // Portland
    { lat: 45.5762, lon: -122.1158 }, // Multnomah Falls / Columbia Gorge
    { lat: 45.7054, lon: -121.5215 }, // Hood River
  ], enu);
  addCorridor('Portland -> Columbia River Gorge (I-84)', gorge, true, false, 'I-84');

  // 3. Portland -> Mt. Hood Timberline -> Bend -> Crater Lake Rim -> Eugene
  const cascades = await fetchOsrm([
    { lat: 45.5152, lon: -122.6784 }, // Portland
    { lat: 45.3311, lon: -121.7113 }, // Mt. Hood Timberline Lodge (~1,800 m)
    { lat: 44.0582, lon: -121.3153 }, // Bend
    { lat: 42.9118, lon: -122.1422 }, // Crater Lake Rim (~2,150 m)
    { lat: 44.0521, lon: -123.0868 }, // Eugene
  ], enu);
  addCorridor('Portland -> Mt. Hood -> Bend -> Crater Lake -> Eugene', cascades, true, true, 'US-97 / Cascade Lakes');

  // 4. Aberdeen WA -> Astoria-Megler Bridge -> Cannon Beach -> Newport -> Brookings / CA Border (US-101)
  const us101 = await fetchOsrm([
    { lat: 46.9754, lon: -123.8157 }, // Aberdeen WA
    { lat: 46.1879, lon: -123.8313 }, // Astoria (Astoria-Megler Bridge across Columbia River)
    { lat: 45.8918, lon: -123.9615 }, // Cannon Beach
    { lat: 44.6368, lon: -124.0535 }, // Newport
    { lat: 43.3665, lon: -124.2179 }, // Coos Bay
    { lat: 42.005, lon: -124.212 }, // Oregon / California border (US-101)
  ], enu);
  addCorridor('Aberdeen WA -> Astoria -> Cannon Beach -> CA Border (US-101)', us101, true, false, 'US-101');

  // 5. Cannon Beach -> Portland (US-26)
  const us26 = await fetchOsrm([
    { lat: 45.8918, lon: -123.9615 }, // Cannon Beach
    { lat: 45.5152, lon: -122.6784 }, // Portland
  ], enu);
  addCorridor('Cannon Beach -> Portland (US-26)', us26, true, true, 'US-26');

  // 6. Fetch z12 Terrarium DEM elevation samples at 20 m step
  const plans = ways.map((w) => {
    const wpts = w.nodes.map((n) => {
      const c = allNodes[String(n)];
      return { lat: c[0], lon: c[1], ...enu.toLocal({ lat: c[0], lon: c[1] }) };
    });
    const cum = [0];
    for (let i = 1; i < wpts.length; i++) cum.push(cum[i - 1] + Math.hypot(wpts[i].x - wpts[i - 1].x, wpts[i].z - wpts[i - 1].z));
    const samples = sampleDistances(cum[cum.length - 1], STEP).map((s) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < s) i++;
      const t = cum[i] > cum[i - 1] ? Math.min(1, Math.max(0, (s - cum[i - 1]) / (cum[i] - cum[i - 1]))) : 0;
      return { lat: wpts[i - 1].lat + (wpts[i].lat - wpts[i - 1].lat) * t, lon: wpts[i - 1].lon + (wpts[i].lon - wpts[i - 1].lon) * t };
    });
    return { id: w.id, samples };
  });

  const need = new Set<string>();
  const px = (lat: number, lon: number) => { const t = lonLatToTile(lat, lon, Z); return { gx: t.x * 256 - 0.5, gy: t.y * 256 - 0.5 }; };
  for (const p of plans) for (const s of p.samples) {
    const { gx, gy } = px(s.lat, s.lon);
    for (const ox of [0, 1]) for (const oy of [0, 1]) need.add(`${Math.floor((Math.floor(gx) + ox) / 256)},${Math.floor((Math.floor(gy) + oy) / 256)}`);
  }
  console.log(`${ways.length} OR ways, ${plans.reduce((a, p) => a + p.samples.length, 0)} height samples, ${need.size} z${Z} terrain tiles`);
  const tiles = new Map<string, Png>();
  await mapLimit([...need], 10, async (k) => {
    const [x, y] = k.split(',').map(Number);
    tiles.set(k, decodePng(await getTile('terrain', 'png', TERRARIUM, Z, x, y)));
  });

  const hAt = (gx: number, gy: number): number => {
    const t = tiles.get(`${Math.floor(gx / 256)},${Math.floor(gy / 256)}`)!;
    const i = (((gy % 256) + 256) % 256 * 256 + (((gx % 256) + 256) % 256)) * t.channels;
    return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768;
  };

  const heightsWays: Record<string, number[]> = {};
  let minDm = Infinity, maxDm = -Infinity;
  for (const p of plans) {
    heightsWays[String(p.id)] = p.samples.map((s) => {
      const { gx, gy } = px(s.lat, s.lon);
      const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const v = hAt(x0, y0) * (1 - fx) * (1 - fy) + hAt(x0 + 1, y0) * fx * (1 - fy) + hAt(x0, y0 + 1) * (1 - fx) * fy + hAt(x0 + 1, y0 + 1) * fx * fy;
      const dm = Math.round(v * 10);
      minDm = Math.min(minDm, dm);
      maxDm = Math.max(maxDm, dm);
      return dm;
    });
  }

  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const roadsOut: LoopRoadsJson = {
    meta: { source: 'router.project-osrm.org (OSM ODbL) Oregon Statewide Highways', fetchedAt: now, origin: loop.meta.origin, gridBbox: loop.meta.gridBbox },
    nodes: allNodes,
    ways,
  };
  const heightsOut: LoopHeightsJson = {
    meta: { step: STEP, source: `terrarium z${Z} (AWS open data, elevation-tiles-prod)`, fetchedAt: now },
    ways: heightsWays,
  };

  const roadsText = JSON.stringify(roadsOut);
  const heightsText = JSON.stringify(heightsOut);
  writeFileSync(resolve(ROOT, 'data', 'or-roads.json'), roadsText);
  writeFileSync(resolve(ROOT, 'data', 'or-heights.json'), heightsText);
  console.log(`wrote data/or-roads.json (${(roadsText.length / 1024).toFixed(1)} KB, ${ways.length} ways)`);
  console.log(`wrote data/or-heights.json (${(heightsText.length / 1024).toFixed(1)} KB, ${minDm / 10} to ${maxDm / 10} m)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
