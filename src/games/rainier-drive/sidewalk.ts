// Task P10-F6-T2: the soft strip beside streets is a sidewalk. Which edges have one, and how the car slows on it.
import type { ControlInput } from '../../engine/core';
import type { Enu } from '../../engine/geo';
import type { Vec3 } from '../../engine/sim';
import type { BarrierRule } from '../../engine/scenery';
import { createStreetMetres, isHardEdge, type RoadEdge, type RoadGraph, type SoftStrip } from '../../engine/world';
import { COUNTRY_M, openTown } from './town';

/** Metres of sidewalk beside every soft road edge. Not 3: the P2 crossing test probes points 3 m beside a road, which would lie exactly on the wall. */
export const SIDEWALK_M = 2.8;
/**
 * The curb: the sidewalk lies this far (m) above the street, a step the car climbs; level with it at crossings (user,
 * 2026-12-15). Not 0.12: that is the height of the car's floor, which then struck the curb first. Of 1,500 hits on the
 * walls behind it at 25 m/s, 50 flipped with 0.12, 18 with 0.1, 7 with 0.08 and 6 without a curb.
 */
export const CURB_M = 0.08;
export const SIDEWALK_COLOR = 0x8f8c84;
/** Medians (P10-F6-T3): drawn this far (m) above their level surface, so the planted part stands a little over the bare curb around it. */
export const MEDIAN_LIFT = 0.07;
export const GRASS_COLOR = 0x5c7a45;
export const BRICK_COLOR = 0x8c5a48;
/** It is drawn this far (m) under its collider. */
export const SIDEWALK_DROP = 0.06;
/** Card C11 = A: top speed on the sidewalk, as a part of the car's. */
export const SIDEWALK_SPEED = 0.7;
/** The map has no water; a road this low (m above the sea) is a dock or runs along the shore and keeps its wall (card C12). */
const SHORE_Y = 2;
const BRAKE = 0.7;

export const SIDEWALK: SoftStrip = {
  width: SIDEWALK_M,
  curb: CURB_M,
  medians: true,
  hard: (e: RoadEdge) => isHardEdge(e) || e.points.some((p) => p.y < SHORE_Y),
};

/** Beside a country road the strip is a paved shoulder (P10-F10-T2): no curb, the colour of worn asphalt. */
export const SHOULDER_COLOR = 0x67665f;

/** Whether (x, z) is in the country: few streets around, and not near the centre of a town. */
export function createCountry(graph: RoadGraph, enu: Enu): (x: number, z: number) => boolean {
  const streets = createStreetMetres(graph);
  return (x, z) => streets(x, z) < COUNTRY_M && openTown(enu.toLatLon({ x, y: 0, z })) > 0.5;
}

/** Whether a road has a sidewalk with a curb (town) or a level shoulder (country): its middle point decides for all of it. */
export function createCurbed(graph: RoadGraph, enu: Enu): (e: RoadEdge) => boolean {
  const country = createCountry(graph, enu);
  return (e) => {
    const p = e.points[Math.floor(e.points.length / 2)];
    return !country(p.x, p.z);
  };
}

/** The sidewalk of `graph`'s streets: with a curb in towns, level shoulders in the country. */
export const sidewalkOf = (graph: RoadGraph, enu: Enu): SoftStrip => ({ ...SIDEWALK, curbed: createCurbed(graph, enu) });

/** Half the width (m) of the widest road: a query with it finds every road whose edge is in the box; its centre line may lie outside. */
const widest = new WeakMap<RoadGraph, number>();
function halfWidest(graph: RoadGraph): number {
  let w = widest.get(graph);
  if (w === undefined) widest.set(graph, (w = graph.edges.reduce((m, e) => Math.max(m, e.width), 0) / 2));
  return w;
}

/**
 * Sorts triangles of the strip (three corners each, `P` = positions) into sidewalk and shoulder, as the curb of the road
 * beside them: one road that leaves the town keeps one material. Where two roads meet, `rise` (height of the curb at a
 * point) says whose strip it is.
 */
export function splitStrip(graph: RoadGraph, curbed: (e: RoadEdge) => boolean, rise: (p: Vec3) => number, P: Float32Array, indices: Uint32Array): { town: Uint32Array; country: Uint32Array } {
  const none = new Uint32Array(0), known = new Map<number, boolean>();
  const soft = (e: RoadEdge): boolean => !SIDEWALK.hard!(e);
  const rule = (e: RoadEdge): boolean => {
    let c = known.get(e.id);
    if (c === undefined) known.set(e.id, (c = curbed(e)));
    return c;
  };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const i of indices) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); }
  const reach = halfWidest(graph) + SIDEWALK_M;
  const kinds = new Set(graph.edgesNear(x0 - reach, z0 - reach, x1 + reach, z1 + reach).filter(soft).map(rule));
  if (kinds.size < 2) return kinds.has(false) ? { town: none, country: indices } : { town: indices, country: none };
  // the roads around, once per square of 50 m; most squares have only one kind
  // (P15-F1-T4: a number as key and the square of the triangle before kept, no string and no array per triangle)
  interface Square { roads: RoadEdge[]; only: boolean | null }
  const CELL = 50, cells = new Map<number, Square>();
  let lastKey = NaN, last: Square = { roads: [], only: null };
  const around = (x: number, z: number): Square => {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), key = (cx + 2 ** 20) * 2 ** 21 + (cz + 2 ** 20);
    if (key === lastKey) return last;
    let cell = cells.get(key);
    if (!cell) {
      const roads = graph.edgesNear(cx * CELL - 8, cz * CELL - 8, (cx + 1) * CELL + 8, (cz + 1) * CELL + 8).filter(soft), k = new Set(roads.map(rule));
      cells.set(key, (cell = { roads, only: k.size === 1 ? k.has(true) : null }));
    }
    lastKey = key;
    return (last = cell);
  };
  const town: number[] = [], country: number[] = [];
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k], b = indices[k + 1], c = indices[k + 2], x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
    const { roads, only } = around(x, z);
    let best = Infinity, isTown = only ?? rise({ x, y: (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, z }) > 0;
    if (only === null && !isTown) for (const e of roads) {
      for (let i = 1; i < e.points.length; i++) {
        const p = e.points[i - 1], q = e.points[i], ux = q.x - p.x, uz = q.z - p.z, l2 = ux * ux + uz * uz;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - p.x) * ux + (z - p.z) * uz) / l2));
        const d = Math.hypot(x - p.x - t * ux, z - p.z - t * uz) - e.width / 2; // from the road's edge
        if (d < best) { best = d; isTown = rule(e); }
      }
    }
    (isTown ? town : country).push(a, b, c);
  }
  return { town: new Uint32Array(town), country: new Uint32Array(country) };
}

/** Motorways and ramps have their shoulder inside the wall, which stays where it is: so much (m) of the drawn road, outside the white line. */
export const MOTORWAY_SHOULDER_M = 0.8;
/** It is drawn this far (m) under the white line, which lies 4 cm over the road. */
const UNDER_LINE = 0.02;
const hasShoulder = (e: RoadEdge): boolean => /^motorway/.test(e.highway) || e.highway === 'trunk_link';

/**
 * The shoulders of the motorways and ramps along `lines` (white lines at the road's edge, x1, y1, z1, x2, y2, z2): a strip
 * of asphalt between each line and where it belongs, MOTORWAY_SHOULDER_M further in, and all lines with those moved there.
 * Null when there is none. A strip lies only where the road has an edge, so none crosses the mouth of a ramp.
 */
export function motorwayShoulders(graph: RoadGraph, lines: Float32Array): { positions: Float32Array; indices: Uint32Array; lines: Float32Array } | null {
  const own: number[] = [], inward = new Map<string, { x: number; z: number }>();
  const key = (k: number): string => `${Math.round(lines[k] * 20)},${Math.round(lines[k + 1] * 5)},${Math.round(lines[k + 2] * 20)}`;
  const reach = halfWidest(graph) + 1;
  // P15-F1-T4: the roads are asked for once for all lines, not once a line (a square of 1 km has thousands). A line
  // takes the first road in the order of their ids that fits, as before: a road that fits has a point of its centre
  // line within half its width + 0.3 m of the line's middle, so the line's own query held it too.
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < lines.length; k += 6) {
    const x = (lines[k] + lines[k + 3]) / 2, z = (lines[k + 2] + lines[k + 5]) / 2;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  if (!(x0 <= x1 && z0 <= z1)) return null; // no line
  const near = graph.edgesNear(x0 - reach, z0 - reach, x1 + reach, z1 + reach).filter(hasShoulder);
  if (near.length === 0) return null;
  const box = new Float64Array(near.length * 4); // of each road's centre line, half its width + 1 m wider
  near.forEach((e, n) => {
    let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
    for (const p of e.points) { ax = Math.min(ax, p.x); bx = Math.max(bx, p.x); az = Math.min(az, p.z); bz = Math.max(bz, p.z); }
    const r = e.width / 2 + 1;
    box[n * 4] = ax - r; box[n * 4 + 1] = bx + r; box[n * 4 + 2] = az - r; box[n * 4 + 3] = bz + r;
  });
  for (let k = 0; k < lines.length; k += 6) {
    const x = (lines[k] + lines[k + 3]) / 2, y = (lines[k + 1] + lines[k + 4]) / 2, z = (lines[k + 2] + lines[k + 5]) / 2;
    for (let n = 0; n < near.length; n++) {
      if (x < box[n * 4] || x > box[n * 4 + 1] || z < box[n * 4 + 2] || z > box[n * 4 + 3]) continue;
      const e = near[n];
      let best = Infinity, dx = 0, dz = 0;
      for (let i = 1; i < e.points.length; i++) {
        const a = e.points[i - 1], b = e.points[i], ux = b.x - a.x, uz = b.z - a.z, l2 = ux * ux + uz * uz;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / l2));
        const qx = a.x + t * ux - x, qz = a.z + t * uz - z, d = Math.hypot(qx, qz);
        if (d < best && Math.abs(a.y + t * (b.y - a.y) - y) < 2) { best = d; dx = qx / d; dz = qz / d; }
      }
      // the line along this road's own edge, not the end wall of a side road
      const L = Math.hypot(lines[k + 3] - lines[k], lines[k + 5] - lines[k + 2]);
      if (Math.abs(best - e.width / 2) > 0.3 || L === 0 || Math.abs((lines[k + 3] - lines[k]) * dx + (lines[k + 5] - lines[k + 2]) * dz) > 0.5 * L) continue;
      own.push(k);
      for (const v of [k, k + 3]) {
        const n = inward.get(key(v));
        if (n) { n.x += dx; n.z += dz; } else inward.set(key(v), { x: dx, z: dz });
      }
      break;
    }
  }
  if (own.length === 0) return null;
  const out = lines.slice(), positions: number[] = [], indices: number[] = [];
  for (const k of own) {
    const base = positions.length / 3;
    for (const v of [k, k + 3]) {
      const n = inward.get(key(v))!, l = Math.hypot(n.x, n.z) || 1;
      out[v] = lines[v] + (n.x / l) * MOTORWAY_SHOULDER_M;
      out[v + 2] = lines[v + 2] + (n.z / l) * MOTORWAY_SHOULDER_M;
      const y = lines[v + 1] - UNDER_LINE;
      positions.push(lines[v], y, lines[v + 2], out[v], y, out[v + 2]);
    }
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices), lines: out };
}

/** Roads this high (m) have guard rails on the outside of their bends: below it the land beside them is mostly flat. */
const HILLS_Y = 150;

/**
 * Guard rails (P10-F10-T2), by rule until OSM's own come with the next road data: motorways and ramps have steel on the
 * right and concrete towards the other carriageway, bridges concrete on both sides, country roads in the hills steel on
 * the outside of bends. They stand where the corridor's wall is.
 */
export const barrierRule: BarrierRule = (e, side) => {
  if (e.tunnel || e.covered) return null;
  if (e.bridge || e.layer > 0) return { kind: 'concrete', offset: 0.35, bendsOnly: false };
  if (/^motorway/.test(e.highway) || e.highway === 'trunk_link') {
    return { kind: e.oneway && side === -1 && e.highway === 'motorway' ? 'concrete' : 'steel', offset: 0.35, bendsOnly: false };
  }
  if (e.points[0].y < HILLS_Y || /^(residential|living_street|service)$/.test(e.highway)) return null;
  return { kind: 'steel', offset: SIDEWALK_M + 0.35, bendsOnly: true };
};

/** The driver's input on the sidewalk: less throttle near the limit, brakes above it. Slower than that nothing changes. */
export function onSidewalk(input: ControlInput, speed: number, topSpeed: number): ControlInput {
  const over = speed - SIDEWALK_SPEED * topSpeed;
  if (over <= -1) return input;
  if (over <= 0) return { ...input, throttle: input.throttle * -over };
  return { ...input, throttle: 0, brake: Math.max(input.brake, BRAKE * Math.min(1, over)) };
}
