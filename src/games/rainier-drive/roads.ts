import { createEnu, type LatLon } from '../../engine/geo';
import { buildCorridor, buildRoadGraph, type Corridor, type LoopRoadsJson, type RoadGraph } from '../../engine/world';
import type { Vec3 } from '../../engine/sim';
import roadsJson from '../../../data/loop-roads.json';

export const ORIGIN: LatLon = { lat: 47.6205, lon: -122.3493 };

// Each via point sits on the carriageway of the direction of travel (dual carriageways are separate one-way ways).
export const LOOP_VIA: LatLon[] = [
  ORIGIN,
  { lat: 47.5364, lon: -122.2982 }, // I-5 southbound at Boeing Field
  { lat: 47.4676, lon: -122.3046 }, // SR-518 westbound
  { lat: 47.444, lon: -122.301 }, // SeaTac Arrivals Drive
  { lat: 47.4921, lon: -122.3252 }, // SR-509 northbound
  { lat: 47.5670, lon: -122.3393 }, // SR 99 northbound past the 1st Ave S Bridge
  { lat: 47.6032, lon: -122.3376 }, // Alaskan Way northbound
  ORIGIN,
];

export const TELEPORTS: Record<string, LatLon> = {
  spaceNeedle: ORIGIN,
  seatac: { lat: 47.444, lon: -122.301 },
  i5: { lat: 47.5364, lon: -122.2982 },
};

const MAX_GAP = 50;

export interface RoadWorld {
  enu: ReturnType<typeof createEnu>;
  graph: RoadGraph;
  /** Built on first access (about 1 s), so importing the game stays fast for scenes that do not need it. */
  readonly corridor: Corridor;
}

let cached: RoadWorld | undefined;

export function roadWorld(): RoadWorld {
  if (!cached) {
    const enu = createEnu(ORIGIN);
    const graph = buildRoadGraph(roadsJson as unknown as LoopRoadsJson, enu);
    let corridor: Corridor | undefined;
    cached = {
      enu,
      graph,
      get corridor() {
        return (corridor ??= buildCorridor(graph));
      },
    };
  }
  return cached;
}

function legPoints(graph: RoadGraph, path: number[]): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    let best: { pts: Vec3[]; len: number } | undefined;
    for (const e of graph.edges) {
      let pts: Vec3[] | undefined;
      if (e.from === a && e.to === b) pts = e.points;
      else if (e.from === b && e.to === a && !e.oneway) pts = [...e.points].reverse();
      if (!pts) continue;
      let len = 0;
      for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
      if (!best || len < best.len) best = { pts, len };
    }
    if (!best) throw new Error(`no edge between graph nodes ${a} and ${b}`);
    out.push(...(out.length ? best.pts.slice(1) : best.pts));
  }
  return out;
}

function densify(pts: Vec3[]): Vec3[] {
  const out: Vec3[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / MAX_GAP);
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: 0, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}

/** Route through each pair of via points; returns per-leg densified polylines in ENU (also used by tests). */
export function buildLoopLegs(via: LatLon[] = LOOP_VIA): Vec3[][] {
  const { enu, graph } = roadWorld();
  const nodes = via.map((v) => graph.nearestNode(enu.toLocal(v)));
  const legs: Vec3[][] = [];
  for (let i = 1; i < nodes.length; i++) {
    const path = graph.route(nodes[i - 1], nodes[i]);
    if (path.length === 0) throw new Error(`loop leg ${i - 1} -> ${i} cannot route (via ${JSON.stringify(via[i - 1])} -> ${JSON.stringify(via[i])})`);
    legs.push(densify(legPoints(graph, path)));
  }
  return legs;
}

export function buildLoop(): LatLon[] {
  const { enu } = roadWorld();
  const pts: Vec3[] = [];
  for (const leg of buildLoopLegs()) pts.push(...(pts.length ? leg.slice(1) : leg));
  return pts.map((p) => enu.toLatLon(p));
}
