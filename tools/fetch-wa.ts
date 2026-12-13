// Fetch Washington State highway backbone (OSRM) + z12 AWS Terrarium elevation heights for P7.
// Connects Seattle loop to Bellingham, Mt. Baker, Bellevue, Leavenworth, Spokane, Tacoma, Olympia,
// Olympic Peninsula US-101 loop, and Bainbridge Island ferry dock.
// Writes data/wa-roads.json + data/wa-heights.json (LoopRoadsJson / LoopHeightsJson schema).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEnu, type LatLon } from '../src/engine/geo';
import { buildRoadGraph, type LoopHeightsJson, type LoopRoadsJson } from '../src/engine/world/roadgraph';
import { decodePng, type Png } from './lib/png';
import { getTile, lonLatToTile, mapLimit } from './lib/tiles';

const Z = 12;
const STEP = 20;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TERRARIUM = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

const NODE_ID_BASE = 9_100_000_000;
const WAY_ID_BASE = 910_000_000;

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
        if (prev && Math.hypot(loc.x - prev.x, loc.z - prev.z) < 20) continue;
        out.push({ lat, lon, x: loc.x, z: loc.z, name, ref });
      }
    }
  }
  return out;
}

async function main() {
  const loop = JSON.parse(readFileSync(resolve(ROOT, 'data', 'loop-roads.json'), 'utf8')) as LoopRoadsJson;
  const rainier = JSON.parse(readFileSync(resolve(ROOT, 'data', 'rainier-roads.json'), 'utf8')) as LoopRoadsJson;
  const enu = createEnu({ lat: loop.meta.origin[0], lon: loop.meta.origin[1] });

  // Build base graph (Seattle loop + Rainier) to find reachable attachment nodes
  const baseRoads: LoopRoadsJson = {
    meta: loop.meta,
    nodes: { ...loop.nodes, ...rainier.nodes },
    ways: [...loop.ways, ...rainier.ways],
  };
  const baseGraph = buildRoadGraph(baseRoads, enu);
  const needleNode = baseGraph.nearestNode(enu.toLocal({ lat: 47.6205, lon: -122.3493 }));

  // Collect ground-level (layer 0) Seattle loop nodes reachable from Space Needle so WA layer-0 ways never hit a bridge layer-mismatch wall
  const elevatedNodes = new Set<number>();
  for (const w of loop.ways) {
    if ((w.layer ?? 0) !== 0 || w.bridge || w.tunnel) {
      for (const n of w.nodes) elevatedNodes.add(n);
    }
  }
  const loopBox = { minLat: 47.42, maxLat: 47.63, minLon: -122.37, maxLon: -122.28 };
  const reachableLoopNodes: { id: number; lat: number; lon: number; x: number; z: number }[] = [];
  for (const [id, node] of baseGraph.nodes) {
    if (id >= 9_000_000_000 || elevatedNodes.has(id)) continue;
    const ll = enu.toLatLon(node.pos);
    // Quick border filter so we attach near the perimeter of the loop
    const nearPerimeter = ll.lat > 47.618 || ll.lat < 47.45 || ll.lon > -122.325;
    if (!nearPerimeter) continue;
    if (baseGraph.route(needleNode, id).length > 0) {
      reachableLoopNodes.push({ id, lat: ll.lat, lon: ll.lon, x: node.pos.x, z: node.pos.z });
    }
  }
  console.log(`reachable Seattle perimeter nodes: ${reachableLoopNodes.length}`);

  const allNodes: Record<string, [number, number]> = {};
  const addedNodes: { id: number; lat: number; lon: number; x: number; z: number }[] = [];
  const ways: LoopRoadsJson['ways'] = [];
  let nextNodeId = NODE_ID_BASE;
  let nextWayId = WAY_ID_BASE;

  // Include Rainier nodes as potential attachment points (e.g. Tacoma/I-5)
  for (const [idStr, [lat, lon]] of Object.entries(rainier.nodes)) {
    const loc = enu.toLocal({ lat, lon });
    addedNodes.push({ id: Number(idStr), lat, lon, x: loc.x, z: loc.z });
  }

  const nearestFrom = (pool: { id: number; lat: number; lon: number; x: number; z: number }[], p: { x: number; z: number }) => {
    let best = pool[0];
    let bestD = Infinity;
    for (const n of pool) {
      const d = Math.hypot(p.x - n.x, p.z - n.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return { node: best, dist: bestD };
  };

  const addCorridor = (
    label: string,
    raw: TaggedPt[],
    attachStart: 'loop' | 'added' | 'none',
    attachEnd: 'added' | 'none' = 'none',
    defaultName = 'WA State Highway',
  ) => {
    let startIdx = 0;
    let startNode: { id: number; lat: number; lon: number; x: number; z: number } | null = null;
    if (attachStart === 'loop') {
      // Find the LAST point near a reachable Seattle perimeter node so we don't overlap Seattle streets
      for (let i = 0; i < Math.min(raw.length, 300); i++) {
        const { node, dist } = nearestFrom(reachableLoopNodes, raw[i]);
        if (dist < 250) { startIdx = i; startNode = node; }
      }
      if (!startNode) {
        startNode = nearestFrom(reachableLoopNodes, raw[0]).node;
      }
    } else if (attachStart === 'added') {
      const { node } = nearestFrom(addedNodes, raw[0]);
      startNode = node;
      while (startIdx < raw.length - 2 && Math.hypot(raw[startIdx].x - node.x, raw[startIdx].z - node.z) < 80) startIdx++;
    }

    let endIdx = raw.length - 1;
    let endNode: { id: number; lat: number; lon: number; x: number; z: number } | null = null;
    if (attachEnd === 'added') {
      const { node } = nearestFrom(addedNodes, raw[endIdx]);
      endNode = node;
      while (endIdx > startIdx + 2 && Math.hypot(raw[endIdx].x - node.x, raw[endIdx].z - node.z) < 80) endIdx--;
    }

    const pts: TaggedPt[] = [];
    if (startNode) {
      pts.push({ lat: startNode.lat, lon: startNode.lon, x: startNode.x, z: startNode.z, name: raw[startIdx].name, ref: raw[startIdx].ref });
    }
    for (let i = startIdx + (startNode ? 1 : 0); i <= endIdx; i++) {
      const p = raw[i];
      // Skip points that re-enter Seattle loop bbox if attaching to loop
      if (attachStart === 'loop' && i < startIdx + 80 && p.lat > loopBox.minLat && p.lat < loopBox.maxLat && p.lon > loopBox.minLon && p.lon < loopBox.maxLon) {
        continue;
      }
      const prev = pts[pts.length - 1];
      if (prev && Math.hypot(p.x - prev.x, p.z - prev.z) < 25) continue;
      pts.push(p);
    }
    if (endNode) {
      pts.push({ lat: endNode.lat, lon: endNode.lon, x: endNode.x, z: endNode.z, name: raw[endIdx].name, ref: raw[endIdx].ref });
    }

    const nodeIds: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      let id: number;
      if (i === 0 && startNode) {
        id = startNode.id;
      } else if (i === pts.length - 1 && endNode) {
        id = endNode.id;
      } else {
        id = nextNodeId++;
        addedNodes.push({ id, lat: pts[i].lat, lon: pts[i].lon, x: pts[i].x, z: pts[i].z });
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
      const isHwy = isInterstate(ref) || /I-5|I-90|I-405|SR 520|US 2|US 101/i.test(ref + ' ' + name);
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
      if (segLen >= 3000) flush(i);
    }
    flush(pts.length - 1);
    console.log(`  + ${label}: ${pts.length} pts`);
  };

  console.log('Fetching WA highway corridors from OSRM...');
  // 1. Seattle -> Bellingham (Aurora Ave N / SR-99 -> I-5 North)
  const bhamPts = await fetchOsrm([
    { lat: 47.6205, lon: -122.344 }, // Aurora Ave N / SR-99 (wide arterial near Space Needle)
    { lat: 47.660, lon: -122.347 }, // Aurora Ave N at Woodland Park (bypasses tight Mercer I-5 ramp)
    { lat: 47.705, lon: -122.332 }, // Northgate I-5 N
    { lat: 47.979, lon: -122.202 }, // Everett
    { lat: 48.7519, lon: -122.4787 }, // Bellingham
  ], enu);
  addCorridor('Seattle -> Bellingham (I-5 N)', bhamPts, 'loop', 'none', 'I-5');

  // 2. Bellingham -> Mt. Baker (SR-542)
  const bakerPts = await fetchOsrm([
    { lat: 48.7519, lon: -122.4787 },
    { lat: 48.8619, lon: -121.6789 }, // Mt. Baker (Heather Meadows / Artist Point)
  ], enu);
  addCorridor('Bellingham -> Mt. Baker (SR-542)', bakerPts, 'added', 'none', 'Mt. Baker Highway');

  // 3. Seattle -> Bellevue -> Snoqualmie Pass -> Spokane (I-90 East)
  const spokanePts = await fetchOsrm([
    { lat: 47.590, lon: -122.318 },
    { lat: 47.6101, lon: -122.2015 }, // Bellevue
    { lat: 47.4244, lon: -121.4139 }, // Snoqualmie Pass
    { lat: 46.9965, lon: -120.5478 }, // Ellensburg
    { lat: 47.6588, lon: -117.4260 }, // Spokane
  ], enu);
  addCorridor('Seattle -> Bellevue -> Spokane (I-90)', spokanePts, 'loop', 'none', 'I-90');

  // 4. Bellevue -> Leavenworth (US-2 Stevens Pass)
  const leavPts = await fetchOsrm([
    { lat: 47.6101, lon: -122.2015 },
    { lat: 47.855, lon: -121.971 }, // Monroe
    { lat: 47.7459, lon: -121.0890 }, // Stevens Pass
    { lat: 47.5962, lon: -120.6615 }, // Leavenworth
  ], enu);
  addCorridor('Bellevue -> Leavenworth (US-2)', leavPts, 'added', 'none', 'US-2');

  // 5. Tacoma -> Olympia (attaching to Rainier corridor near Tacoma / I-5 South)
  const olyPts = await fetchOsrm([
    { lat: 47.2529, lon: -122.4443 }, // Tacoma
    { lat: 47.0379, lon: -122.9007 }, // Olympia
  ], enu);
  addCorridor('Tacoma -> Olympia (I-5 S)', olyPts, 'added', 'none', 'I-5');

  // 6. Olympic Peninsula Loop (US-101: Olympia -> Port Angeles -> Forks -> Aberdeen -> Olympia)
  const olympicPts = await fetchOsrm([
    { lat: 47.0379, lon: -122.9007 }, // Olympia
    { lat: 47.805, lon: -122.885 }, // Quilcene
    { lat: 48.1181, lon: -123.4307 }, // Port Angeles (Olympic NP)
    { lat: 47.9504, lon: -124.3855 }, // Forks
    { lat: 46.9754, lon: -123.8157 }, // Aberdeen
    { lat: 47.0379, lon: -122.9007 }, // back to Olympia
  ], enu);
  addCorridor('Olympic Peninsula Loop (US-101)', olympicPts, 'added', 'added', 'US-101');

  // 7. Bainbridge Island Ferry Dock -> US-101 (via SR-305 & Hood Canal Bridge)
  const bainbridgePts = await fetchOsrm([
    { lat: 47.6236, lon: -122.5105 }, // Bainbridge Island Ferry Terminal
    { lat: 47.861, lon: -122.625 }, // Hood Canal Bridge
    { lat: 47.988, lon: -122.882 }, // Discovery Bay (US-101)
  ], enu);
  addCorridor('Bainbridge Ferry -> US-101', bainbridgePts, 'none', 'added', 'SR-305');

  // 8. Fetch z12 Terrarium DEM elevation samples along all WA ways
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
  console.log(`${ways.length} WA ways, ${plans.reduce((a, p) => a + p.samples.length, 0)} height samples, ${need.size} z${Z} terrain tiles`);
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
    meta: { source: 'router.project-osrm.org (OSM ODbL) WA Statewide Highways', fetchedAt: now, origin: loop.meta.origin, gridBbox: loop.meta.gridBbox },
    nodes: allNodes,
    ways,
  };
  const heightsOut: LoopHeightsJson = {
    meta: { step: STEP, source: `terrarium z${Z} (AWS open data, elevation-tiles-prod)`, fetchedAt: now },
    ways: heightsWays,
  };

  const roadsText = JSON.stringify(roadsOut);
  const heightsText = JSON.stringify(heightsOut);
  writeFileSync(resolve(ROOT, 'data', 'wa-roads.json'), roadsText);
  writeFileSync(resolve(ROOT, 'data', 'wa-heights.json'), heightsText);
  console.log(`wrote data/wa-roads.json (${(roadsText.length / 1024).toFixed(1)} KB, ${ways.length} ways)`);
  console.log(`wrote data/wa-heights.json (${(heightsText.length / 1024).toFixed(1)} KB, ${minDm / 10} to ${maxDm / 10} m)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
