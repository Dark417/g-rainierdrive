// Fetch SeaTac -> Mt. Rainier Paradise road geometry (OSRM) and z14 Terrarium elevation heights (AWS open data).
// Connects cleanly to the southernmost matching node of data/loop-roads.json and writes data/rainier-roads.json + data/rainier-heights.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnu } from '../src/engine/geo';
import { buildRoadGraph, type LoopHeightsJson, type LoopRoadsJson } from '../src/engine/world/roadgraph';
import { decodePng, type Png } from './lib/png';
import { getTile, lonLatToTile, mapLimit } from './lib/tiles';

const Z = 14;
const STEP = 20;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TERRARIUM = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

const SEATAC = { lat: 47.444, lon: -122.301 };
const PARADISE = { lat: 46.7865, lon: -121.7366 };
const NODE_ID_BASE = 9_000_000_000;
const WAY_ID_BASE = 900_000_000;

interface OsrmStep {
  name?: string;
  ref?: string;
  geometry: { coordinates: [number, number][] };
}

function sampleDistances(len: number, step: number): number[] {
  const d: number[] = [];
  for (let s = 0; s < len; s += step) d.push(s);
  d.push(len);
  return d;
}

async function main() {
  const loop = JSON.parse(readFileSync(resolve(ROOT, 'data', 'loop-roads.json'), 'utf8')) as LoopRoadsJson;
  const enu = createEnu({ lat: loop.meta.origin[0], lon: loop.meta.origin[1] });
  const loopGraph = buildRoadGraph(loop, enu);
  const seatacNodeId = loopGraph.nearestNode(enu.toLocal(SEATAC));

  // 1. Fetch OSRM route SeaTac -> Paradise with step-level geometry and road names
  const osrmUrl =
    `https://router.project-osrm.org/route/v1/driving/${SEATAC.lon},${SEATAC.lat};${PARADISE.lon},${PARADISE.lat}` +
    '?overview=full&geometries=geojson&steps=true';
  console.log('fetching OSRM route SeaTac -> Paradise...');
  const res = await fetch(osrmUrl);
  if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
  const body = (await res.json()) as { code: string; routes: { distance: number; legs: { steps: OsrmStep[] }[] }[] };
  if (body.code !== 'Ok' || !body.routes[0]) throw new Error(`OSRM error: ${body.code}`);

  const route = body.routes[0];
  console.log(`OSRM route: ${(route.distance / 1000).toFixed(1)} km, ${route.legs[0].steps.length} steps`);

  // Flatten steps into tagged points (deduplicating coincident boundary vertices)
  interface TaggedPt { lat: number; lon: number; x: number; z: number; name: string; ref: string }
  const rawPts: TaggedPt[] = [];
  for (const st of route.legs[0].steps) {
    const name = (st.name ?? '').trim();
    const ref = (st.ref ?? '').trim();
    for (const [lon, lat] of st.geometry.coordinates) {
      const loc = enu.toLocal({ lat, lon });
      const prev = rawPts[rawPts.length - 1];
      if (prev && Math.hypot(loc.x - prev.x, loc.z - prev.z) < 2) continue;
      rawPts.push({ lat, lon, x: loc.x, z: loc.z, name, ref });
    }
  }

  // 2. Find the last point on the OSRM route that is near a graph node reachable from SeaTac
  // so graph.route(seatac, paradise) succeeds without creating mid-network crossings.
  const reachableNodes: { id: number; lat: number; lon: number; x: number; z: number }[] = [];
  for (const [id, node] of loopGraph.nodes) {
    // Only check south of SeaTac-ish (lat < 47.48) so reachability check is instant
    const ll = enu.toLatLon(node.pos);
    if (ll.lat > 47.48) continue;
    if (loopGraph.route(seatacNodeId, id).length > 0) {
      reachableNodes.push({ id, lat: ll.lat, lon: ll.lon, x: node.pos.x, z: node.pos.z });
    }
  }
  console.log(`reachable SeaTac-area graph nodes: ${reachableNodes.length}`);

  let attachIdx = 0;
  let attachNode = reachableNodes[0];
  for (let i = 0; i < Math.min(rawPts.length, 400); i++) {
    const p = rawPts[i];
    let bestD = Infinity;
    let bestN = reachableNodes[0];
    for (const n of reachableNodes) {
      const d = Math.hypot(p.x - n.x, p.z - n.z);
      if (d < bestD) { bestD = d; bestN = n; }
    }
    if (bestD < 150) {
      attachIdx = i;
      attachNode = bestN;
    }
  }
  console.log(`attaching at rawPt[${attachIdx}] -> reachable loop node ${attachNode.id} (${attachNode.lat.toFixed(5)}, ${attachNode.lon.toFixed(5)})`);

  // Build trimmed polyline starting at attachNode, dropping any point still within 30 m of attachNode
  const pts: TaggedPt[] = [
    { lat: attachNode.lat, lon: attachNode.lon, x: attachNode.x, z: attachNode.z, name: rawPts[attachIdx].name, ref: rawPts[attachIdx].ref },
  ];
  for (let i = attachIdx + 1; i < rawPts.length; i++) {
    const p = rawPts[i];
    const prev = pts[pts.length - 1];
    if (Math.hypot(p.x - prev.x, p.z - prev.z) < 8) continue;
    pts.push(p);
  }

  // Smooth sharp 180-degree micro-kinks / resample so no segment is shorter than 8 m and corners are clean
  // Also split into ways of ~2 km each (or on road name/ref change) so heights and chunks stay compact.
  const nodes: Record<string, [number, number]> = {};
  const nodeIds: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const id = i === 0 ? attachNode.id : NODE_ID_BASE + i;
    nodes[String(id)] = [Number(pts[i].lat.toFixed(7)), Number(pts[i].lon.toFixed(7))];
    nodeIds.push(id);
  }

  const ways: LoopRoadsJson['ways'] = [];
  let segStart = 0;
  let segLen = 0;
  const flushWay = (endIdx: number) => {
    if (endIdx <= segStart) return;
    const mid = pts[Math.floor((segStart + endIdx) / 2)];
    const ref = mid.ref || '';
    const name = mid.name || (ref ? ref : 'Mt. Rainier Highway');
    const isHwy = /I-5|SR 512|SR 518|WA 512/i.test(ref + ' ' + name);
    ways.push({
      id: WAY_ID_BASE + ways.length + 1,
      name,
      ref,
      highway: isHwy ? 'trunk' : 'primary',
      lanes: 2,
      oneway: false,
      bridge: false,
      tunnel: false,
      covered: false,
      layer: 0,
      nodes: nodeIds.slice(segStart, endIdx + 1),
    });
    segStart = endIdx;
    segLen = 0;
  };

  for (let i = 1; i < pts.length; i++) {
    segLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const nameChanged = (pts[i].name !== pts[i - 1].name || pts[i].ref !== pts[i - 1].ref) && segLen > 200;
    if (segLen >= 2000 || nameChanged) flushWay(i);
  }
  flushWay(pts.length - 1);

  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const roadsOut: LoopRoadsJson = {
    meta: {
      source: 'router.project-osrm.org (OSM ODbL) SeaTac -> Mt. Rainier Paradise',
      fetchedAt: now,
      origin: loop.meta.origin,
      gridBbox: loop.meta.gridBbox,
    },
    nodes,
    ways,
  };

  // 3. Fetch z14 Terrarium elevation samples every 20 m along each way
  const plans = ways.map((w) => {
    const wpts = w.nodes.map((n) => {
      const c = nodes[String(n)];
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
  console.log(`${plans.length} ways, ${plans.reduce((a, p) => a + p.samples.length, 0)} samples, ${need.size} terrain tiles`);
  const tiles = new Map<string, Png>();
  await mapLimit([...need], 8, async (k) => {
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

  const heightsOut: LoopHeightsJson = {
    meta: { step: STEP, source: `terrarium z${Z} (AWS open data, elevation-tiles-prod)`, fetchedAt: now },
    ways: heightsWays,
  };

  const roadsText = JSON.stringify(roadsOut);
  const heightsText = JSON.stringify(heightsOut);
  writeFileSync(resolve(ROOT, 'data', 'rainier-roads.json'), roadsText);
  writeFileSync(resolve(ROOT, 'data', 'rainier-heights.json'), heightsText);
  console.log(`wrote data/rainier-roads.json (${(roadsText.length / 1024).toFixed(1)} KB, ${ways.length} ways, ${pts.length} pts)`);
  console.log(`wrote data/rainier-heights.json (${(heightsText.length / 1024).toFixed(1)} KB, ${minDm / 10} to ${maxDm / 10} m)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
