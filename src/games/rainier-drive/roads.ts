// Tasks P1-4 (and the roadWorld half of P1-6): the game's road world and official loop, as functions of the road data.
// Tasks P2-4: cityWorld, the same roads with heights and a layered corridor.
import { createEnu, type Enu, type LatLon } from '../../engine/geo';
import type { Vec3 } from '../../engine/sim';
import { buildCorridor, buildRoadGraph, type Corridor, type LoopHeightsJson, type LoopRoadsJson, type RoadEdge, type RoadGraph } from '../../engine/world';
import { SPAWN_POSE } from './physics-scene';
import roads from '../../../data/loop-roads.json';
import heights from '../../../data/loop-heights.json';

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

export type TeleportId = 'spaceNeedle' | 'pikePlace' | 'stadiums' | 'seatac' | 'i5';

export const TELEPORTS: Record<TeleportId, LatLon> = {
  spaceNeedle: ORIGIN,
  pikePlace: { lat: 47.6097, lon: -122.3422 },
  stadiums: { lat: 47.5933, lon: -122.3322 },
  seatac: { lat: 47.444, lon: -122.301 },
  i5: { lat: 47.5364, lon: -122.2982 },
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
  const corridor = buildCorridor(graph, { spawnY: SPAWN_POSE.position.y });
  return { enu, graph, corridor };
}

let built: RoadWorld | null = null;
/** The road world of data/loop-roads.json, built once. */
export const roadWorld = (): RoadWorld => (built ??= createRoadWorld(roads as unknown as LoopRoadsJson));

/** Graph with heights and layered corridor of `data` (Tasks P2-4); poses at the car's spawn height above the road. */
export function createCityWorld(data: LoopRoadsJson, h: LoopHeightsJson): RoadWorld {
  const enu = createEnu(ORIGIN);
  const graph = buildRoadGraph(data, enu, { heights: h });
  const corridor = buildCorridor(graph, { spawnY: SPAWN_POSE.position.y, layered: true });
  return { enu, graph, corridor };
}

let city: RoadWorld | null = null;
/** The city world of data/loop-roads.json + data/loop-heights.json, built once (about 3 s; the surface mesh on first use). */
export const cityWorld = (): RoadWorld =>
  (city ??= createCityWorld(roads as unknown as LoopRoadsJson, heights as unknown as LoopHeightsJson));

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

/**
 * The closed loop through `via` (nearest graph node of each, shortest route between neighbours, last back to first),
 * densified so no gap exceeds 50 m, as lat/lon. Throws naming the two via points of a leg that has no path.
 */
export function buildLoopRoute(world: RoadWorld, via: LatLon[]): LatLon[] {
  const { enu, graph } = world;
  const edge = edgeLookup(graph);
  const ids = via.map((v) => graph.nearestNode(enu.toLocal(v)));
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
  const at = (i: number): string => `via ${i} (${via[i].lat.toFixed(5)}, ${via[i].lon.toFixed(5)})`;
  for (let i = 0; i < ids.length; i++) {
    const j = (i + 1) % ids.length;
    const path = graph.route(ids[i], ids[j]);
    if (path.length === 0) throw new Error(`loop route: no path from ${at(i)} to ${at(j)}`);
    if (pts.length === 0) push(graph.nodes.get(path[0])!.pos);
    for (let k = 1; k < path.length; k++) for (const p of edge(path[k - 1], path[k])) push(p);
  }
  return pts.map((p) => enu.toLatLon(p));
}
