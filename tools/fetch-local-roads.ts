// Fetch WA & OR urban street grids (Portland, Tacoma, Spokane) + scenic rural/local roads (OSRM)
// and z12 AWS Terrarium DEM heights (20 m step) for P9.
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

const NODE_ID_BASE = 9_300_000_000;
const WAY_ID_BASE = 930_000_000;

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

async function fetchOsrm(waypoints: LatLon[], enu: ReturnType<typeof createEnu>, minStepM: number): Promise<TaggedPt[]> {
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
        if (prev && Math.hypot(loc.x - prev.x, loc.z - prev.z) < minStepM) continue;
        out.push({ lat, lon, x: loc.x, z: loc.z, name, ref });
      }
    }
  }
  return out;
}

async function main() {
  const loop = JSON.parse(readFileSync(resolve(ROOT, 'data', 'loop-roads.json'), 'utf8')) as LoopRoadsJson;
  const wa = JSON.parse(readFileSync(resolve(ROOT, 'data', 'wa-roads.json'), 'utf8')) as LoopRoadsJson;
  const or = JSON.parse(readFileSync(resolve(ROOT, 'data', 'or-roads.json'), 'utf8')) as LoopRoadsJson;
  const enu = createEnu({ lat: loop.meta.origin[0], lon: loop.meta.origin[1] });

  const allNodes: Record<string, [number, number]> = {};
  const knownNodes: { id: number; lat: number; lon: number; x: number; z: number }[] = [];
  for (const src of [wa, or]) {
    for (const [idStr, [lat, lon]] of Object.entries(src.nodes)) {
      const loc = enu.toLocal({ lat, lon });
      knownNodes.push({ id: Number(idStr), lat, lon, x: loc.x, z: loc.z });
    }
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

  const addRoad = (
    label: string,
    raw: TaggedPt[],
    highway: string,
    lanes: number,
    minStepM: number,
    maxPtsPerWay: number,
    defaultName: string,
  ) => {
    const startMatch = nearestNode(raw[0]);
    const endMatch = nearestNode(raw[raw.length - 1]);
    const attachStart = startMatch.dist < 1500;
    const attachEnd = endMatch.dist < 1500;

    let startIdx = 0;
    if (attachStart) {
      while (startIdx < raw.length - 2 && Math.hypot(raw[startIdx].x - startMatch.node.x, raw[startIdx].z - startMatch.node.z) < 40) startIdx++;
    }
    let endIdx = raw.length - 1;
    if (attachEnd) {
      while (endIdx > startIdx + 2 && Math.hypot(raw[endIdx].x - endMatch.node.x, raw[endIdx].z - endMatch.node.z) < 40) endIdx--;
    }

    const pts: TaggedPt[] = [];
    if (attachStart) {
      pts.push({ lat: startMatch.node.lat, lon: startMatch.node.lon, x: startMatch.node.x, z: startMatch.node.z, name: raw[startIdx].name, ref: raw[startIdx].ref });
    }
    for (let i = startIdx + (attachStart ? 1 : 0); i <= endIdx; i++) {
      const p = raw[i];
      const prev = pts[pts.length - 1];
      if (prev && Math.hypot(p.x - prev.x, p.z - prev.z) < minStepM) continue;
      pts.push(p);
    }
    if (attachEnd) {
      pts.push({ lat: endMatch.node.lat, lon: endMatch.node.lon, x: endMatch.node.x, z: endMatch.node.z, name: raw[endIdx].name, ref: raw[endIdx].ref });
    }
    if (pts.length < 2) return;

    const ids: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (i === 0 && attachStart) {
        ids.push(startMatch.node.id);
      } else if (i === pts.length - 1 && attachEnd) {
        ids.push(endMatch.node.id);
      } else {
        const near = nearestNode(pts[i]);
        if (near.dist < 22) {
          ids.push(near.node.id);
        } else {
          const id = nextNodeId++;
          allNodes[String(id)] = [Number(pts[i].lat.toFixed(6)), Number(pts[i].lon.toFixed(6))];
          knownNodes.push({ id, lat: pts[i].lat, lon: pts[i].lon, x: pts[i].x, z: pts[i].z });
          ids.push(id);
        }
      }
    }

    // Deduplicate consecutive identical node IDs
    const cleanIds: number[] = [];
    const cleanPts: TaggedPt[] = [];
    for (let i = 0; i < ids.length; i++) {
      if (cleanIds.length > 0 && cleanIds[cleanIds.length - 1] === ids[i]) continue;
      cleanIds.push(ids[i]);
      cleanPts.push(pts[i]);
    }
    if (cleanIds.length < 2) return;

    let chunkStart = 0;
    let totalKm = 0;
    for (let i = 1; i < cleanPts.length; i++) {
      totalKm += Math.hypot(cleanPts[i].x - cleanPts[i - 1].x, cleanPts[i].z - cleanPts[i - 1].z) / 1000;
    }

    let wayCount = 0;
    while (chunkStart < cleanIds.length - 1) {
      const baseName = cleanPts[chunkStart + 1]?.name || cleanPts[chunkStart]?.name || defaultName;
      let chunkEnd = Math.min(cleanIds.length - 1, chunkStart + maxPtsPerWay);
      for (let k = chunkStart + 2; k < chunkEnd; k++) {
        if (cleanPts[k].name && cleanPts[k].name !== baseName && k - chunkStart >= 3) {
          chunkEnd = k;
          break;
        }
      }
      const slice = cleanIds.slice(chunkStart, chunkEnd + 1);
      if (slice.length >= 2) {
        const ref = cleanPts[chunkStart + 1]?.ref || cleanPts[chunkStart]?.ref || '';
        ways.push({
          id: nextWayId++,
          name: baseName || defaultName,
          ref,
          highway: isInterstate(ref) ? 'trunk' : highway,
          lanes,
          oneway: false,
          bridge: false,
          tunnel: false,
          covered: false,
          layer: 0,
          nodes: slice,
        });
        wayCount++;
      }
      chunkStart = chunkEnd;
    }
    console.log(`  + ${label}: ${totalKm.toFixed(1)} km, ${wayCount} ways`);
  };

  console.log('Fetching P9 urban street grids & scenic rural roads via OSRM...');

  // 1. Portland downtown street grid (Burnside, Broadway, Morrison, Hawthorne, NW 23rd, Waterfront)
  const portlandLoops: [string, LatLon[], string][] = [
    ['Portland Burnside & Broadway Grid', [
      { lat: 45.5152, lon: -122.6784 }, // Pioneer Courthouse Sq
      { lat: 45.5231, lon: -122.6765 }, // W Burnside & 4th
      { lat: 45.5231, lon: -122.6855 }, // W Burnside & 13th
      { lat: 45.5266, lon: -122.6987 }, // NW 23rd Ave
      { lat: 45.5180, lon: -122.6850 }, // SW Yamhill / 12th
      { lat: 45.5122, lon: -122.6742 }, // SW Naito Pkwy / Waterfront
      { lat: 45.5152, lon: -122.6784 },
    ], 'tertiary'],
    ['Portland Eastside & Hawthorne', [
      { lat: 45.5231, lon: -122.6765 }, // Burnside Bridge
      { lat: 45.5231, lon: -122.6587 }, // E Burnside & MLK
      { lat: 45.5122, lon: -122.6587 }, // SE Hawthorne & MLK
      { lat: 45.5122, lon: -122.6420 }, // SE Hawthorne & 20th
      { lat: 45.5175, lon: -122.6620 }, // SE Morrison
      { lat: 45.5180, lon: -122.6750 }, // Downtown Waterfront
    ], 'tertiary'],
  ];

  // 2. Tacoma downtown street grid (Pacific Ave, Tacoma Ave, Ruston Way, S 15th)
  const tacomaLoops: [string, LatLon[], string][] = [
    ['Tacoma Downtown Pacific & Tacoma Ave Grid', [
      { lat: 47.2529, lon: -122.4443 }, // Downtown Tacoma
      { lat: 47.2580, lon: -122.4410 }, // Pacific Ave N
      { lat: 47.2635, lon: -122.4480 }, // Stadium Way / Ruston Way
      { lat: 47.2595, lon: -122.4535 }, // N Yakima Ave
      { lat: 47.2485, lon: -122.4485 }, // Tacoma Ave S
      { lat: 47.2455, lon: -122.4375 }, // Pacific Ave S / UWT
      { lat: 47.2529, lon: -122.4443 },
    ], 'tertiary'],
    ['Tacoma Waterfront & 6th Ave', [
      { lat: 47.2529, lon: -122.4443 },
      { lat: 47.2555, lon: -122.4355 }, // Dock St
      { lat: 47.2650, lon: -122.4460 }, // Ruston Way
      { lat: 47.2555, lon: -122.4640 }, // 6th Ave
      { lat: 47.2529, lon: -122.4443 },
    ], 'residential'],
  ];

  // 3. Spokane downtown street grid (Riverside, Sprague, Monroe, Division, Riverfront)
  const spokaneLoops: [string, LatLon[], string][] = [
    ['Spokane Downtown Riverside & Sprague Grid', [
      { lat: 47.6588, lon: -117.4260 }, // Downtown Spokane
      { lat: 47.6588, lon: -117.4112 }, // W Riverside & Division
      { lat: 47.6650, lon: -117.4112 }, // N Division St
      { lat: 47.6650, lon: -117.4260 }, // N Monroe St
      { lat: 47.6540, lon: -117.4260 }, // W 3rd Ave / Monroe
      { lat: 47.6540, lon: -117.4150 }, // W Sprague Ave
      { lat: 47.6588, lon: -117.4260 },
    ], 'tertiary'],
    ['Spokane Browne Addition & South Hill', [
      { lat: 47.6588, lon: -117.4260 },
      { lat: 47.6565, lon: -117.4380 }, // W Pacific Ave
      { lat: 47.6480, lon: -117.4260 }, // S Monroe St
      { lat: 47.6500, lon: -117.4112 }, // S Grand Blvd
      { lat: 47.6588, lon: -117.4150 },
    ], 'residential'],
  ];

  for (const [label, pts, hw] of [...portlandLoops, ...tacomaLoops, ...spokaneLoops]) {
    const raw = await fetchOsrm(pts, enu, 15);
    addRoad(label, raw, hw, 2, 18, 12, label);
  }

  // 4. Scenic WA & OR rural/local roads
  const ruralRoutes: [string, LatLon[], string][] = [
    ['Chuckanut Drive (SR-11 WA)', [
      { lat: 48.4779, lon: -122.3256 }, // Burlington I-5
      { lat: 48.6530, lon: -122.4950 }, // Larrabee State Park
      { lat: 48.7205, lon: -122.5015 }, // Fairhaven / Bellingham
    ], 'secondary'],
    ['Deception Pass Scenic Route (SR-20 WA)', [
      { lat: 48.4779, lon: -122.3256 }, // Burlington
      { lat: 48.4060, lon: -122.6445 }, // Deception Pass Bridge
      { lat: 48.2932, lon: -122.6432 }, // Oak Harbor
    ], 'secondary'],
    ['Yakima River Canyon (SR-821 WA)', [
      { lat: 46.9965, lon: -120.5478 }, // Ellensburg I-90
      { lat: 46.8180, lon: -120.4590 }, // Yakima Canyon
      { lat: 46.6021, lon: -120.5059 }, // Yakima
    ], 'secondary'],
    ['Hood River Fruit Loop (OR-35 OR)', [
      { lat: 45.7054, lon: -121.5215 }, // Hood River I-84
      { lat: 45.5190, lon: -121.5960 }, // Parkdale
      { lat: 45.3311, lon: -121.7113 }, // Mt. Hood US-26
    ], 'secondary'],
    ['Historic Columbia River Hwy (US-30 OR)', [
      { lat: 45.5415, lon: -122.3875 }, // Troutdale
      { lat: 45.5396, lon: -122.2442 }, // Vista House / Crown Point
      { lat: 45.5762, lon: -122.1158 }, // Multnomah Falls
    ], 'tertiary'],
  ];

  for (const [label, pts, hw] of ruralRoutes) {
    const raw = await fetchOsrm(pts, enu, 25);
    addRoad(label, raw, hw, 2, 30, 35, label);
  }

  // Build combined node lookup for DEM elevation sampling
  const nodeLookup: Record<string, [number, number]> = { ...wa.nodes, ...or.nodes, ...allNodes };

  // Also include any referenced WA/OR attachment nodes inside allNodes so local-roads.json is self-contained
  for (const w of ways) {
    for (const nid of w.nodes) {
      const k = String(nid);
      if (!allNodes[k] && nodeLookup[k]) allNodes[k] = nodeLookup[k];
    }
  }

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
  console.log(`${ways.length} local ways, ${plans.reduce((a, p) => a + p.samples.length, 0)} height samples, ${need.size} z${Z} terrain tiles`);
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

  const heightWays: Record<string, number[]> = {};
  let minDm = Infinity, maxDm = -Infinity;
  for (const p of plans) {
    heightWays[String(p.id)] = p.samples.map((s) => {
      const { gx, gy } = px(s.lat, s.lon);
      const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
      const v = hAt(x0, y0) * (1 - fx) * (1 - fy) + hAt(x0 + 1, y0) * fx * (1 - fy) + hAt(x0, y0 + 1) * (1 - fx) * fy + hAt(x0 + 1, y0 + 1) * fx * fy;
      const dm = Math.round(v * 10);
      minDm = Math.min(minDm, dm);
      maxDm = Math.max(maxDm, dm);
      return dm;
    });
  }
  const minY = (minDm / 10).toFixed(1);
  const maxY = (maxDm / 10).toFixed(1);

  const roadsOut: LoopRoadsJson = {
    meta: {
      origin: loop.meta.origin,
      gridBbox: loop.meta.gridBbox,
      source: 'OSRM (OpenStreetMap) P9 urban street grids + WA/OR scenic rural roads',
      fetchedAt: new Date().toISOString().slice(0, 10),
    },
    nodes: allNodes,
    ways,
  };
  const heightsOut: LoopHeightsJson = {
    meta: {
      step: STEP,
      source: `AWS Terrarium z${Z} DEM`,
      fetchedAt: new Date().toISOString().slice(0, 10),
    },
    ways: heightWays,
  };

  const roadsPath = resolve(ROOT, 'data', 'local-roads.json');
  const heightsPath = resolve(ROOT, 'data', 'local-heights.json');
  writeFileSync(roadsPath, JSON.stringify(roadsOut));
  writeFileSync(heightsPath, JSON.stringify(heightsOut));
  console.log(`Wrote data/local-roads.json (${(JSON.stringify(roadsOut).length / 1024).toFixed(1)} KB, ${ways.length} ways, ${Object.keys(allNodes).length} nodes)`);
  console.log(`Wrote data/local-heights.json (${(JSON.stringify(heightsOut).length / 1024).toFixed(1)} KB, elev ${minY}..${maxY} m)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
