// Tasks P1-4 (and the roadWorld half of P1-6): the game's road world and official loop, as functions of the road data.
// Tasks P2-4: cityWorld, the same roads with heights and a layered corridor.
import { createEnu, type Enu, type LatLon } from '../../engine/geo';
import type { Vec3 } from '../../engine/sim';
import { buildCorridor, buildRoadGraph, type Corridor, type LoopHeightsJson, type LoopRoadsJson, type RoadEdge, type RoadGraph } from '../../engine/world';
import { SPAWN_POSE } from './physics-scene';
import { SIDEWALK } from './sidewalk';
import roads from '../../../data/loop-roads.json';
import heights from '../../../data/loop-heights.json';
import rainierRoads from '../../../data/rainier-roads.json';
import rainierHeights from '../../../data/rainier-heights.json';
import waRoads from '../../../data/wa-roads.json';
import waHeights from '../../../data/wa-heights.json';
import orRoads from '../../../data/or-roads.json';
import orHeights from '../../../data/or-heights.json';
import localRoads from '../../../data/local-roads.json';
import localHeights from '../../../data/local-heights.json';

/** The Space Needle: local (0, 0, 0). */
export const ORIGIN: LatLon = { lat: 47.6205, lon: -122.3493 };

export interface RoadWorld { enu: Enu; graph: RoadGraph; corridor: Corridor }

/** Max gap between consecutive loop points, metres. */
const MAX_GAP = 50;

/**
 * Loop via points in driving order (I-5 + SR-518 out, SR-509 + SR-99 + Alaskan Way back). The closing leg runs from the
 * last point back to the first. Each point sits on the carriageway of the direction of travel (dual carriageways are
 * separate one-way ways); checked against data/loop-roads.json on phase/P1 (52.2 km).
 */
export const LOOP_VIA: LatLon[] = [
  ORIGIN, // Space Needle
  { lat: 47.5364, lon: -122.2982 }, // I-5 southbound at Boeing Field
  { lat: 47.4676, lon: -122.3046 }, // SR-518 westbound
  { lat: 47.444, lon: -122.301 }, // SeaTac Arrivals Drive
  { lat: 47.4921, lon: -122.3252 }, // SR-509 northbound
  { lat: 47.567, lon: -122.3393 }, // SR 99 northbound past the 1st Ave S Bridge
  { lat: 47.6032, lon: -122.3376 }, // Alaskan Way northbound
];

/** Hero route Space Needle to Paradise (P10-F10): out to I-5 at once, not down SR 99. */
export const HERO_VIA: LatLon[] = [
  { lat: 47.6198, lon: -122.3478 }, // John St eastbound (matches the car's start heading)
  { lat: 47.5364, lon: -122.2982 }, // I-5 southbound at Boeing Field
];

/** Olympic Peninsula US-101 loop via points (P7-2). */
export const OLYMPIC_VIA: LatLon[] = [
  { lat: 47.0379, lon: -122.9007 }, // Olympia
  { lat: 47.805, lon: -122.885 }, // Quilcene
  { lat: 48.1181, lon: -123.4307 }, // Port Angeles (Olympic NP)
  { lat: 47.9504, lon: -124.3855 }, // Forks
  { lat: 46.9754, lon: -123.8157 }, // Aberdeen
];

export type TeleportId =
  | 'spaceNeedle'
  | 'pikePlace'
  | 'stadiums'
  | 'seatac'
  | 'i5'
  | 'paradise'
  | 'tacoma'
  | 'bellevue'
  | 'olympia'
  | 'spokane'
  | 'bellingham'
  | 'leavenworth'
  | 'mtBaker'
  | 'olympic'
  | 'portland'
  | 'mtHood'
  | 'columbiaGorge'
  | 'cannonBeach'
  | 'bend'
  | 'craterLake'
  | 'eugene';

export const TELEPORTS: Record<TeleportId, LatLon> = {
  spaceNeedle: ORIGIN,
  pikePlace: { lat: 47.6097, lon: -122.3422 },
  stadiums: { lat: 47.5933, lon: -122.3322 },
  seatac: { lat: 47.444, lon: -122.301 },
  i5: { lat: 47.5364, lon: -122.2982 },
  paradise: { lat: 46.7865, lon: -121.7366 },
  tacoma: { lat: 47.2529, lon: -122.4443 },
  bellevue: { lat: 47.6101, lon: -122.2015 },
  olympia: { lat: 47.0379, lon: -122.9007 },
  spokane: { lat: 47.6588, lon: -117.426 },
  bellingham: { lat: 48.7519, lon: -122.4787 },
  leavenworth: { lat: 47.5962, lon: -120.6615 },
  mtBaker: { lat: 48.8619, lon: -121.6789 },
  olympic: { lat: 48.1181, lon: -123.4307 },
  portland: { lat: 45.5152, lon: -122.6784 },
  mtHood: { lat: 45.3311, lon: -121.7113 },
  columbiaGorge: { lat: 45.5762, lon: -122.1158 },
  cannonBeach: { lat: 45.8918, lon: -123.9615 },
  bend: { lat: 44.0582, lon: -121.3153 },
  craterLake: { lat: 42.9118, lon: -122.1422 },
  eugene: { lat: 44.0521, lon: -123.0868 },
};

/** Three fine-detail rectangles [south, west, north, east] (Seattle Center, Downtown + Pike Place, SeaTac; Tasks P2-13). */
export const FINE_ZONES: [number, number, number, number][] = [
  [47.615, -122.358, 47.626, -122.341], // Seattle Center
  [47.598, -122.346, 47.615, -122.326], // Downtown + Pike Place
  [47.438, -122.313, 47.454, -122.295], // SeaTac
];

/** Graph and corridor of `data`, origin at the Space Needle; corridor poses at the car's spawn height. */
export function createRoadWorld(data: LoopRoadsJson): RoadWorld {
  const enu = createEnu(ORIGIN);
  const graph = buildRoadGraph(data, enu);
  // built on first use: the game module builds the loop route from the graph alone at import
  let corridor: Corridor | null = null;
  return { enu, graph, get corridor() { return (corridor ??= buildCorridor(graph, { spawnY: SPAWN_POSE.position.y })); } };
}

let built: RoadWorld | null = null;
/** The road world of data/loop-roads.json, built once. */
export const roadWorld = (): RoadWorld => (built ??= createRoadWorld(roads as unknown as LoopRoadsJson));

/** Graph with heights and layered corridor of `data` (Tasks P2-4); poses at the car's spawn height above the road. */
export function createCityWorld(data: LoopRoadsJson, h: LoopHeightsJson): RoadWorld {
  const enu = createEnu(ORIGIN);
  const graph = buildRoadGraph(data, enu, { heights: h });
  const corridor = buildCorridor(graph, { spawnY: SPAWN_POSE.position.y, layered: true, softStrip: SIDEWALK });
  return { enu, graph, corridor };
}

function mergeRoads(...parts: LoopRoadsJson[]): LoopRoadsJson {
  const nodes: Record<string, [number, number]> = {};
  const ways: LoopRoadsJson['ways'] = [];
  for (const p of parts) {
    Object.assign(nodes, p.nodes);
    ways.push(...p.ways);
  }
  return { meta: parts[0].meta, nodes, ways };
}

function mergeHeights(...parts: LoopHeightsJson[]): LoopHeightsJson {
  const ways: Record<string, number[]> = {};
  for (const p of parts) Object.assign(ways, p.ways);
  return { meta: parts[0].meta, ways };
}

let city: RoadWorld | null = null;
/** The two-state WA + OR road world (Seattle loop + Rainier + WA highways + OR highways, built once). */
export const cityWorld = (): RoadWorld =>
  (city ??= createCityWorld(
    mergeRoads(
      roads as unknown as LoopRoadsJson,
      rainierRoads as unknown as LoopRoadsJson,
      waRoads as unknown as LoopRoadsJson,
      orRoads as unknown as LoopRoadsJson,
      localRoads as unknown as LoopRoadsJson,
    ),
    mergeHeights(
      heights as unknown as LoopHeightsJson,
      rainierHeights as unknown as LoopHeightsJson,
      waHeights as unknown as LoopHeightsJson,
      orHeights as unknown as LoopHeightsJson,
      localHeights as unknown as LoopHeightsJson,
    ),
  ));

/** Points of the shortest drivable edge a -> b, in driving order (oneway edges only forward). */
function edgeLookup(graph: RoadGraph): (a: number, b: number) => Vec3[] {
  const best = new Map<string, RoadEdge & { reversed: boolean }>();
  const put = (k: string, e: RoadEdge, reversed: boolean): void => {
    const old = best.get(k);
    if (!old || e.length < old.length) best.set(k, { ...e, reversed });
  };
  for (const e of graph.edges) {
    put(`${e.from},${e.to}`, e, false);
    if (!e.oneway) put(`${e.to},${e.from}`, e, true);
  }
  return (a, b) => {
    const e = best.get(`${a},${b}`);
    if (!e) throw new Error(`no edge from node ${a} to node ${b}`);
    return e.reversed ? e.points.slice().reverse() : e.points;
  };
}

const SPUR_TURN = (150 * Math.PI) / 180; // a route vertex turning more than this is the tip of an out-and-back spur
const SPUR_GAP = 12; // m; the two legs of a spur count as one road while they stay this close
const SPUR_STEP = 5; // m; spacing of the pairs compared along the two legs
const SPUR_MARGIN = 1; // m; the join between the legs keeps this far from the corridor walls

/**
 * Cuts out-and-back spurs: where the path runs to a point and turns straight back (a via point at the end of a side
 * road, or the far end of a divided street), the autopilot cannot make the U-turn inside the corridor and stops at
 * the wall. From each such tip the two legs are walked outward in step; the path is joined at the outermost pair
 * that is at most SPUR_GAP apart with the straight join inside the corridor. A tip with no such pair is kept.
 */
function cutSpurs(world: RoadWorld, path: Vec3[]): Vec3[] {
  let pts = path;
  const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  const inside = (p: Vec3, q: Vec3): boolean => {
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z)));
    for (let k = 0; k <= n; k++) if (!world.corridor.contains(lerp(p, q, k / n), SPUR_MARGIN)) return false;
    return true;
  };
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const turn = Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z);
    if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < SPUR_TURN) continue;
    // Walk back from the tip (lo) and forward from it (hi), SPUR_STEP at a time.
    let lo = i, hi = i; // the pair lies on segments lo-1..lo and hi..hi+1
    let loLeft = 0, hiLeft = 0; // metres of those segments still ahead of the walk
    let p = b, q = b;
    let cut: { lo: number; hi: number; p: Vec3; q: Vec3 } | null = null;
    for (;;) {
      let need = SPUR_STEP;
      while (lo > 0 && loLeft < need) { need -= loLeft; lo--; loLeft = Math.hypot(pts[lo + 1].x - pts[lo].x, pts[lo + 1].z - pts[lo].z); }
      if (loLeft < need) break;
      loLeft -= need;
      const loLen = Math.hypot(pts[lo + 1].x - pts[lo].x, pts[lo + 1].z - pts[lo].z);
      p = lerp(pts[lo], pts[lo + 1], loLeft / loLen);
      need = SPUR_STEP;
      while (hi < pts.length - 1 && hiLeft < need) { need -= hiLeft; hi++; hiLeft = Math.hypot(pts[hi].x - pts[hi - 1].x, pts[hi].z - pts[hi - 1].z); }
      if (hiLeft < need) break;
      hiLeft -= need;
      const hiLen = Math.hypot(pts[hi].x - pts[hi - 1].x, pts[hi].z - pts[hi - 1].z);
      q = lerp(pts[hi], pts[hi - 1], hiLeft / hiLen);
      if (Math.hypot(q.x - p.x, q.z - p.z) > SPUR_GAP) break;
      if (inside(p, q)) cut = { lo, hi, p, q };
    }
    if (!cut) continue;
    // Keep pts[0..cut.lo], then p, q, then pts[cut.hi..]; look at the join again (a spur can sit on a spur).
    pts = [...pts.slice(0, cut.lo + 1), cut.p, cut.q, ...pts.slice(cut.hi)].filter(
      (v, k, all) => k === 0 || Math.hypot(v.x - all[k - 1].x, v.z - all[k - 1].z) >= 1e-6,
    );
    i = Math.max(0, cut.lo - 1);
  }
  return pts;
}

function densifyPath(world: RoadWorld, nodePath: number[]): LatLon[] {
  const { enu, graph } = world;
  const edge = edgeLookup(graph);
  const raw: Vec3[] = [];
  const add = (p: Vec3): void => {
    const q = raw[raw.length - 1];
    if (!q || Math.hypot(p.x - q.x, p.z - q.z) >= 1e-6) raw.push(p);
  };
  if (nodePath.length > 0) add(graph.nodes.get(nodePath[0])!.pos);
  for (let k = 1; k < nodePath.length; k++) for (const p of edge(nodePath[k - 1], nodePath[k])) add(p);
  const pts: Vec3[] = [];
  const push = (p: Vec3): void => {
    const q = pts[pts.length - 1];
    if (q && Math.hypot(p.x - q.x, p.z - q.z) < 1e-6) return;
    if (q) {
      const k = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / MAX_GAP);
      for (let i = 1; i < k; i++) pts.push({ x: q.x + ((p.x - q.x) * i) / k, y: 0, z: q.z + ((p.z - q.z) * i) / k });
    }
    pts.push({ x: p.x, y: 0, z: p.z });
  };
  for (const p of cutSpurs(world, raw)) push(p);
  return pts.map((p) => enu.toLatLon(p));
}

/**
 * The closed loop through `via` (nearest graph node of each, shortest route between neighbours, last back to first),
 * densified so no gap exceeds 50 m, as lat/lon. Throws naming the two via points of a leg that has no path.
 */
export function buildLoopRoute(world: RoadWorld, via: LatLon[]): LatLon[] {
  const { enu, graph } = world;
  const ids = via.map((v) => graph.nearestNode(enu.toLocal(v)));
  const at = (i: number): string => `via ${i} (${via[i].lat.toFixed(5)}, ${via[i].lon.toFixed(5)})`;
  const allNodes: number[] = [];
  for (let i = 0; i < ids.length; i++) {
    const j = (i + 1) % ids.length;
    const path = graph.route(ids[i], ids[j]);
    if (path.length === 0) throw new Error(`loop route: no path from ${at(i)} to ${at(j)}`);
    if (allNodes.length === 0) allNodes.push(...path);
    else allNodes.push(...path.slice(1));
  }
  return densifyPath(world, allNodes);
}

/** Open point-to-point route from `from` through optional `via` points to `to` (densified <= 50 m). */
export function buildPointRoute(world: RoadWorld, from: LatLon, to: LatLon, via: LatLon[] = []): LatLon[] {
  const { enu, graph } = world;
  const stops = [from, ...via, to];
  const ids = stops.map((s) => graph.nearestNode(enu.toLocal(s)));
  const allNodes: number[] = [];
  for (let i = 0; i < ids.length - 1; i++) {
    const path = graph.route(ids[i], ids[i + 1]);
    if (path.length === 0) {
      throw new Error(`point route: no path from (${stops[i].lat}, ${stops[i].lon}) to (${stops[i + 1].lat}, ${stops[i + 1].lon})`);
    }
    if (allNodes.length === 0) allNodes.push(...path);
    else allNodes.push(...path.slice(1));
  }
  return densifyPath(world, allNodes);
}
