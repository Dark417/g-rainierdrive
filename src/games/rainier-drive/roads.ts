// Tasks P1-4 (and the roadWorld half of P1-6): the game's road world and official loop, as functions of the road data.
import { createEnu, type Enu, type LatLon } from '../../engine/geo';
import type { Vec3 } from '../../engine/sim';
import { buildCorridor, buildRoadGraph, type Corridor, type LoopRoadsJson, type RoadEdge, type RoadGraph } from '../../engine/world';
import { SPAWN_POSE } from './physics-scene';

/** The Space Needle: local (0, 0, 0). */
export const ORIGIN: LatLon = { lat: 47.6205, lon: -122.3493 };

export interface RoadWorld { enu: Enu; graph: RoadGraph; corridor: Corridor }

/** Max gap between consecutive loop points, metres. */
const MAX_GAP = 50;

/**
 * Loop via points in driving order (I-5 + SR-518 out, SR-509 + SR-99 + Alaskan Way back). The closing leg runs from
 * the last point back to the first. UNVERIFIED: hand-picked coordinates; check them against data/loop-roads.json (P1-2).
 */
export const LOOP_VIA: LatLon[] = [
  ORIGIN, // Space Needle
  { lat: 47.525, lon: -122.296 }, // I-5 along Boeing Field
  { lat: 47.4645, lon: -122.285 }, // SR-518 midway
  { lat: 47.443, lon: -122.2961 }, // SeaTac terminal front
  { lat: 47.495, lon: -122.328 }, // SR-509 midway
  { lat: 47.529, lon: -122.334 }, // 1st Ave S Bridge
  { lat: 47.56, lon: -122.34 }, // SR-99 (East Marginal Way)
  { lat: 47.608, lon: -122.342 }, // Alaskan Way near Pike Place
];

export const TELEPORTS: Record<'spaceNeedle' | 'seatac' | 'i5', LatLon> = {
  spaceNeedle: ORIGIN,
  seatac: { lat: 47.443, lon: -122.2961 },
  i5: { lat: 47.55, lon: -122.3205 },
};

/** Graph and corridor of `data`, origin at the Space Needle; corridor poses at the car's spawn height. */
export function createRoadWorld(data: LoopRoadsJson): RoadWorld {
  const enu = createEnu(ORIGIN);
  const graph = buildRoadGraph(data, enu);
  const corridor = buildCorridor(graph, { spawnY: SPAWN_POSE.position.y });
  return { enu, graph, corridor };
}

// P1-2 wiring: once data/loop-roads.json exists, add
//   import roads from '../../../data/loop-roads.json';
//   let built: RoadWorld | null = null;
//   export const roadWorld = (): RoadWorld => (built ??= createRoadWorld(roads as LoopRoadsJson));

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
