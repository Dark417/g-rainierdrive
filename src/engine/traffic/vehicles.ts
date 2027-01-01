// Tasks P4-1: Pure RoadGraph-following NPC vehicle simulation (no three.js, deterministic PRNG).
// Spawns in a ring around the player, follows lanes, turns at intersections, decelerates behind lead cars, despawns far away.
import { createRngWithState } from '../core';
import { crossSection } from '../scenery';
import type { Vec3 } from '../sim';
import { checkVehicleSnapshot } from './snapshot-check';
import type { RoadEdge, RoadGraph } from '../world';

export interface NpcVehicle {
  id: number;
  edgeId: number;
  /** 1 = from -> to; -1 = to -> from (only on two-way edges). */
  dir: 1 | -1;
  lane: number;
  position: Vec3;
  /** Radians clockwise from north (-z). */
  heading: number;
  speed: number;
  color: number;
  /** Catalog model (P5-3); 'generic' when the game gave no models. */
  modelId: string;
  body: 'sedan' | 'suv' | 'wagon' | 'pickup' | 'motorcycle';
  /** Width, height, length in metres. */
  visualSize: [number, number, number];
  /**
   * The pose to draw: eased through a junction from the old lane line onto the new one, so the drawn car never jumps
   * (Fix #12). `position` and `heading` stay on the lane centre line; the simulation and the collision boxes use those.
   * Absent until the car's first step.
   */
  drawPose?: { position: Vec3; heading: number };
}

export interface TrafficModel {
  id: string;
  body: 'sedan' | 'suv' | 'wagon' | 'pickup' | 'motorcycle';
  visualSize: [number, number, number];
  /** Paint palette: 0xRRGGBB numbers or '#rrggbb' strings. */
  colors: (number | string)[];
  /** How often it appears next to the others; 1 when not given. */
  weight?: number;
}

export interface VehicleTrafficOptions {
  /** Car models NPCs are drawn from; absent = one generic sedan in the default palette. */
  models?: TrafficModel[];
  seed?: number;
  maxVehicles?: number;
  spawnRadiusM?: number;
  minSpawnDistM?: number;
  despawnRadiusM?: number;
}

interface InternalNpc extends NpcVehicle {
  s: number; // distance along edge in direction of travel (0..edge.length)
  cruise: number;
  offset: number; // signed lateral offset to the right of travel direction (m)
  blockedSec: number; // time stalled nose-to-nose near player to prevent permanent gridlock
  aside?: number; // m pulled over to the right of `offset` for an oncoming player; absent = 0
  plan: OutLink[]; // edges chosen ahead of the car, nearest first, so it can follow a leader across joints
  /** Drawn pose at the end of the previous edge minus the lane pose at the start of this one; fades out over TURN_BLEND_M. */
  turn?: { x: number; y: number; z: number; h: number } | null;
}

interface OutLink {
  edgeId: number;
  dir: 1 | -1;
}

const CAR_COLORS = [
  0xd8dde3, // silver
  0x2c3440, // charcoal
  0xf2f4f7, // white
  0x23456b, // navy
  0x8f2828, // dark red
  0x355c4a, // forest green
  0x5a6e82, // slate blue
  0x8c7b6b, // warm grey
];

const CAR_MIN_SPACING = 6.5; // m center-to-center minimum gap
const CAR_HARD_GAP = 5.4; // m hard non-overlap clamp (> 4.8 m)
const CAR_BRAKE_ZONE = 22; // m car-following deceleration distance
const ACCEL = 4.5; // m/s^2
const BRAKE = 9.0; // m/s^2
const GRID_CELL = 150;
// An NPC whose own lane leads to the oncoming player within PULL_OVER_M pulls over to its right, keeping its box (F8.5),
// until PASS_CLEAR_M (centre to centre; the two cars are 1.78 m wide together) lies between them.
const PULL_OVER_M = 60;
const PASS_CLEAR_M = 2.4;
const PULL_OVER_RATE = 2.5; // m/s sideways
const PULL_OVER_EDGE_M = 0.5; // m from the road edge to the centre of a car pulled over as far as it goes
/** An NPC stops for the player's car, or a parked one, up to this far (m) beside its own line; for a person less: a sidewalk starts about 1.75 m beside it. */
const PLAYER_LAT_M = 3.2;
const WALKER_LAT_M = 1.75;
const JAM_M = 15;
const JAM_SEC = 1.5;
const WALKER_JAM_SEC = 8; // a person needs longer to cross, and sees the car close up
const PARKED_CLEAR_M = 16; // no NPC appears this near a parked car
const MAX_LOOK = 8; // edges after its own at most: short ones at a junction would branch on and on
const PASSED_M = 6; // m behind the NPC at which the player has passed it
/** P13-F3: an NPC keeps this far (m) from a car parked at the side (pulling over it keeps 1 cm more); it looks for them this far (m) ahead. */
const KERB_CLEAR_M = 0.4;
const KERB_ROOM_M = KERB_CLEAR_M + 0.01;
const KERB_AHEAD_M = 25;
const TURN_BLEND_M = 8; // m after a junction over which the drawn car eases from its old lane line onto the new one

function baseCruiseSpeed(highway: string): number {
  switch (highway) {
    case 'motorway': return 25;
    case 'trunk': return 19;
    case 'motorway_link':
    case 'trunk_link': return 15;
    case 'primary': return 13;
    case 'secondary': return 11.5;
    case 'tertiary': return 10;
    default: return 8.5;
  }
}

/** How many lanes NPCs use on `edge`: on a one-way road with 2 or more painted lanes the two outer ones, else 1. */
function npcLanes(edge: RoadEdge): number {
  return edge.oneway ? Math.min(2, crossSection(edge).forward) : 1;
}

/**
 * Lane count and offset (m, positive = right of the direction of travel) of NPC lane `lane` on `edge`: the middle of a
 * lane of the painted cross-section, so NPCs keep off the lane lines and out of the parking strips (review PR26 round 2).
 * One-way: at most the two outer lanes (a car in the middle lane met the player's line, hero drive). Two-way: the outer
 * lane of the right half; under 6 m wide the middle of the road, as before.
 */
function laneCountAndOffset(edge: RoadEdge, lane: number): { lanes: number; offset: number } {
  const maxSafe = Math.max(0, edge.width / 2 - 1.35);
  const cs = crossSection(edge);
  if (edge.oneway) {
    // NPC lane 0 = the painted lane on one side, 1 = the one on the other side (the middle lanes of a wider road stay free)
    const n = npcLanes(edge), w = cs.drive / cs.forward, off = n === 1 ? 0 : (lane % 2 === 0 ? -1 : 1) * (cs.drive / 2 - w / 2);
    return { lanes: n, offset: Math.sign(off) * Math.min(Math.abs(off), maxSafe) };
  }
  const w = cs.drive / 2 / cs.forward;
  return { lanes: 1, offset: edge.width >= 6 ? Math.min(cs.drive / 2 - w / 2, maxSafe) : 0 };
}

/** Precomputed cumulative arc lengths for fast polyline sampling along a RoadEdge. */
interface EdgeGeom {
  edge: RoadEdge;
  cum: Float32Array;
  midX: number;
  midZ: number;
}

function buildEdgeGeom(edge: RoadEdge): EdgeGeom {
  const pts = edge.points;
  const cum = new Float32Array(pts.length);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    cum[i] = total;
  }
  const mid = pts[Math.floor(pts.length / 2)] ?? { x: 0, y: 0, z: 0 };
  return { edge, cum, midX: mid.x, midZ: mid.z };
}

function sampleEdge(
  g: EdgeGeom,
  dir: 1 | -1,
  sTravel: number,
  rightOffset: number,
): { position: Vec3; heading: number } {
  const pts = g.edge.points;
  const n = pts.length;
  const total = g.cum[n - 1] || 1;
  const clamped = Math.max(0, Math.min(total, sTravel));
  const rawS = dir === 1 ? clamped : total - clamped;

  // Binary search for segment containing rawS
  let lo = 0;
  let hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (g.cum[mid] <= rawS) lo = mid;
    else hi = mid - 1;
  }
  const segLen = g.cum[lo + 1] - g.cum[lo];
  const u = segLen > 1e-6 ? (rawS - g.cum[lo]) / segLen : 0;
  const a = pts[lo], b = pts[lo + 1];
  const cx = a.x + (b.x - a.x) * u;
  const cy = a.y + (b.y - a.y) * u;
  const cz = a.z + (b.z - a.z) * u;

  const dx = (b.x - a.x) * dir;
  const dz = (b.z - a.z) * dir;
  const hLen = Math.hypot(dx, dz);
  const ux = hLen > 1e-6 ? dx / hLen : 0;
  const uz = hLen > 1e-6 ? dz / hLen : -1;
  // Right-hand perpendicular to (ux, uz) in x=east, z=south coordinates is (-uz, ux)
  const rx = -uz;
  const rz = ux;
  return {
    position: { x: cx + rx * rightOffset, y: cy, z: cz + rz * rightOffset },
    heading: Math.atan2(ux, -uz),
  };
}

function endHeading(g: EdgeGeom, dir: 1 | -1): number {
  const pts = g.edge.points;
  const a = dir === 1 ? pts[pts.length - 2] : pts[1];
  const b = dir === 1 ? pts[pts.length - 1] : pts[0];
  return Math.atan2(b.x - a.x, -(b.z - a.z));
}

function startHeading(g: EdgeGeom, dir: 1 | -1): number {
  const pts = g.edge.points;
  const a = dir === 1 ? pts[0] : pts[pts.length - 1];
  const b = dir === 1 ? pts[1] : pts[pts.length - 2];
  return Math.atan2(b.x - a.x, -(b.z - a.z));
}

function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/** Everything the vehicle simulation needs to continue exactly from a moment (F9 replay with traffic); JSON-safe. */
export interface VehicleTrafficSnapshot {
  rng: number;
  nextId: number;
  spawnCooldown: number;
  cars: (NpcVehicle & { s: number; cruise: number; offset: number; blockedSec: number; aside?: number; plan: { edgeId: number; dir: 1 | -1 }[] })[];
}

/** What else is in the way of the traffic (P11). */
export interface TrafficAround {
  /** Cars that stand still: NPCs stop behind one, and a queue there dissolves as it does behind the player's car. */
  parked?: readonly Vec3[];
  /** The player walks: an NPC brakes only for somebody in its own path, not for one on the sidewalk beside it. */
  onFoot?: boolean;
  /**
   * P13-F3: cars parked at the side of the street (their boxes: middle, heading, width x height x length). An NPC pulls
   * over for the player only as far as it stays KERB_CLEAR_M from them, and stops where its own box would touch one.
   */
  kerb?: readonly Pick<NpcVehicle, 'position' | 'heading' | 'visualSize'>[];
}

export interface VehicleTrafficHandle {
  step(dt: number, playerPos: Vec3, playerHeading: number, around?: TrafficAround): void;
  vehicles(): readonly NpcVehicle[];
  reset(): void;
  /** A deep copy of the current state. */
  snapshot?(): VehicleTrafficSnapshot;
  /** Continues from a snapshot (the snapshot is copied, never shared). Throws, changing nothing, when `check` fails. */
  restore?(s: VehicleTrafficSnapshot): void;
  /** The first problem that would stop `restore(s)` or the simulation after it, or null when `s` is complete. */
  check?(s: unknown): string | null;
}

const copyNpc = (c: InternalNpc): InternalNpc => ({
  ...c,
  position: { ...c.position },
  visualSize: [c.visualSize[0], c.visualSize[1], c.visualSize[2]],
  plan: c.plan.map((l) => ({ edgeId: l.edgeId, dir: l.dir })),
});

/** Creates the pure RoadGraph NPC vehicle traffic simulation (F8.1, F8.2, F8.4). */
export function createVehicleTraffic(graph: RoadGraph, opts: VehicleTrafficOptions = {}): VehicleTrafficHandle {
  const rngState = createRngWithState(opts.seed ?? 20261212);
  const rng = rngState.next;
  const maxVehicles = opts.maxVehicles ?? 36;
  const models = opts.models && opts.models.length > 0 ? opts.models : null;
  const weights = models?.map((m) => m.weight ?? 1) ?? [];
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  /** The model at `r` (0..1) when they are laid end to end by weight. */
  const modelAt = (list: TrafficModel[], r: number): TrafficModel => {
    let left = r * totalWeight;
    for (let i = 0; i < list.length; i++) if ((left -= weights[i]) < 0) return list[i];
    return list[list.length - 1];
  };
  const spawnRadius = opts.spawnRadiusM ?? 320;
  const minSpawnDist = opts.minSpawnDistM ?? 45;
  const despawnRadius = opts.despawnRadiusM ?? 380;

  const geoms: EdgeGeom[] = graph.edges.map(buildEdgeGeom);
  const grid = new Map<string, number[]>();
  const outgoing = new Map<number, OutLink[]>();

  const addOut = (nodeId: number, link: OutLink): void => {
    let list = outgoing.get(nodeId);
    if (!list) { list = []; outgoing.set(nodeId, list); }
    list.push(link);
  };

  for (const g of geoms) {
    if (g.edge.points.length < 2) continue;
    // Short edges are no spawn candidates, but stay connected so NPCs drive through them (Fix #12).
    if (g.edge.length >= 10) {
      const key = `${Math.floor(g.midX / GRID_CELL)},${Math.floor(g.midZ / GRID_CELL)}`;
      const cell = grid.get(key);
      if (cell) cell.push(g.edge.id); else grid.set(key, [g.edge.id]);
    }
    addOut(g.edge.from, { edgeId: g.edge.id, dir: 1 });
    if (!g.edge.oneway) addOut(g.edge.to, { edgeId: g.edge.id, dir: -1 });
  }

  let nextId = 1;
  const list: InternalNpc[] = [];
  let spawnCooldown = 0;

  const laneKey = (edgeId: number, dir: 1 | -1, lane: number) => `${edgeId}:${dir}:${lane}`;

  const hasClearanceOnLane = (edgeId: number, dir: 1 | -1, lane: number, s: number, minGap: number): boolean => {
    for (const c of list) {
      if (c.edgeId === edgeId && c.dir === dir && c.lane === lane && Math.abs(c.s - s) < minGap) return false;
    }
    return true;
  };

  /** Whether a car box (width `w`, length `l`) at `p` with `heading` keeps KERB_CLEAR_M in plan from every box of `kerb` on its level (an axis that separates them by that much). */
  const clearOfKerb = (p: Vec3, heading: number, w: number, l: number, kerb: NonNullable<TrafficAround['kerb']>): boolean => {
    const ax = Math.sin(heading), az = -Math.cos(heading);
    for (const k of kerb) {
      const dx = k.position.x - p.x, dz = k.position.z - p.z;
      if (dx * dx + dz * dz > 100 || Math.abs(k.position.y - p.y) >= 3) continue; // two car boxes 10 m apart never touch
      const bx = Math.sin(k.heading), bz = -Math.cos(k.heading), kw = k.visualSize[0] / 2, kl = k.visualSize[2] / 2;
      let apart = false;
      // the four axes of the two boxes: forward (x, z) and right (-z, x) of each
      for (const [x, z] of [[ax, az], [-az, ax], [bx, bz], [-bz, bx]]) {
        const ra = Math.abs(ax * x + az * z) * (l / 2) + Math.abs(-az * x + ax * z) * (w / 2);
        const rb = Math.abs(bx * x + bz * z) * kl + Math.abs(-bz * x + bx * z) * kw;
        if (Math.abs(dx * x + dz * z) - ra - rb >= KERB_CLEAR_M) { apart = true; break; }
      }
      if (!apart) return false;
    }
    return true;
  };

  const trySpawn = (playerPos: Vec3, allowInner: boolean, parked: readonly Vec3[], kerb: NonNullable<TrafficAround['kerb']>): boolean => {
    const cx = Math.floor(playerPos.x / GRID_CELL);
    const cz = Math.floor(playerPos.z / GRID_CELL);
    const rCells = Math.ceil(spawnRadius / GRID_CELL);
    const candidates: number[] = [];
    for (let dx = -rCells; dx <= rCells; dx++) {
      for (let dz = -rCells; dz <= rCells; dz++) {
        const cell = grid.get(`${cx + dx},${cz + dz}`);
        if (cell) {
          for (let i = 0; i < cell.length; i++) candidates.push(cell[i]);
        }
      }
    }
    if (candidates.length === 0) return false;
    // Scale density on sparse rural/mountain highways (few roads in spawn ring) so 36 cars never pack onto one 2-lane road.
    const localCap = Math.min(maxVehicles, Math.max(4, candidates.length * 4));
    if (list.length >= localCap) return false;

    const minD = allowInner ? minSpawnDist : Math.max(minSpawnDist, 100);
    const clearance = candidates.length <= 3 ? 45 : 16;
    for (let attempt = 0; attempt < 16; attempt++) {
      const edgeId = candidates[Math.floor(rng() * candidates.length)];
      const g = geoms[edgeId];
      if (!g || g.edge.length < 14) continue;
      const dir: 1 | -1 = g.edge.oneway ? 1 : (rng() < 0.5 ? 1 : -1);
      const laneChoice = npcLanes(g.edge) === 2 ? (rng() < 0.5 ? 0 : 1) : 0;
      const { offset } = laneCountAndOffset(g.edge, laneChoice);
      const s = 4 + rng() * Math.max(1, g.edge.length - 8);
      if (!hasClearanceOnLane(edgeId, dir, laneChoice, s, clearance)) continue;

      const sample = sampleEdge(g, dir, s, offset);
      const dist = Math.hypot(sample.position.x - playerPos.x, sample.position.z - playerPos.z);
      if (dist < minD || dist > spawnRadius) continue;
      if (parked.some((p) => Math.hypot(sample.position.x - p.x, sample.position.z - p.z) < PARKED_CLEAR_M)) continue;

      const cruise = baseCruiseSpeed(g.edge.highway) * (0.9 + rng() * 0.2);
      let color: number;
      let modelId = 'generic';
      let body: NpcVehicle['body'] = 'sedan';
      let visualSize: [number, number, number] = [1.85, 1.45, 4.5];
      if (models) {
        const m = modelAt(models, rng());
        const c = m.colors.length > 0 ? m.colors[Math.floor(rng() * m.colors.length)] : 0xd8dde3;
        color = typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c;
        modelId = m.id;
        body = m.body;
        visualSize = [m.visualSize[0], m.visualSize[1], m.visualSize[2]];
      } else {
        color = CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)];
      }
      // P13-F3-T2: never appear in or within KERB_CLEAR_M of a car parked at the side (a bend, a neighbouring road): the
      // brake for parked cars only works for one ahead (review PR26 round 4 finding 2)
      if (kerb.length > 0 && !clearOfKerb(sample.position, sample.heading, visualSize[0], visualSize[2], kerb)) continue;
      list.push({
        id: nextId++,
        edgeId,
        dir,
        lane: laneChoice,
        s,
        cruise,
        offset,
        position: sample.position,
        heading: sample.heading,
        speed: cruise * 0.75,
        color,
        modelId,
        body,
        visualSize,
        blockedSec: 0,
        plan: [],
      });
      return true;
    }
    return false;
  };

  /** The edges a car can go on to from `from`: all that leave its end, without turning back along it. */
  const nextEdges = (from: OutLink): OutLink[] => {
    const { edge } = geoms[from.edgeId];
    const links = outgoing.get(from.dir === 1 ? edge.to : edge.from) ?? [];
    return links.filter((l) => !(l.edgeId === from.edgeId && l.dir === -from.dir));
  };

  const pickNextEdge = (from: OutLink): OutLink | null => {
    const pool = nextEdges(from);
    if (pool.length === 0) return null;
    const curHeading = endHeading(geoms[from.edgeId], from.dir);

    // Weight by heading alignment so NPCs prefer straight or natural turns over sharp turnarounds
    let totalW = 0;
    const weights = pool.map((l) => {
      const diff = angleDiff(curHeading, startHeading(geoms[l.edgeId], l.dir));
      const w = diff < 0.5 ? 4 : diff < 1.8 ? 1.5 : 0.2;
      totalW += w;
      return w;
    });
    let r = rng() * totalW;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  };

  const geomLen = (g: EdgeGeom): number => g.cum[g.cum.length - 1] || g.edge.length;
  const laneOn = (edge: RoadEdge, lane: number): number => lane % npcLanes(edge);

  /** Drawn pose for the lane pose `sample` at `s`, eased from where the car was drawn leaving the previous edge (Fix #12). */
  const drawPoseAt = (c: InternalNpc, s: number, sample: { position: Vec3; heading: number }): { position: Vec3; heading: number } => {
    const t = s / TURN_BLEND_M;
    if (!c.turn || t >= 1) return sample;
    const w = 1 - t * t * (3 - 2 * t);
    let heading = sample.heading + c.turn.h * w;
    if (heading > Math.PI) heading -= Math.PI * 2;
    else if (heading < -Math.PI) heading += Math.PI * 2;
    return {
      position: { x: sample.position.x + c.turn.x * w, y: sample.position.y + c.turn.y * w, z: sample.position.z + c.turn.z * w },
      heading,
    };
  };

  /**
   * Nearest car ahead of `c` in its lane on the edges after its own (Fix #12, F8.2): walks `c.plan`, choosing more
   * edges as needed, until the brake zone is covered. `gap` is the distance along the lane.
   */
  const leaderAhead = (c: InternalNpc, removed: Set<number>): { car: InternalNpc; gap: number } | null => {
    let dist = geomLen(geoms[c.edgeId]) - c.s;
    let lane = c.lane;
    let cur: OutLink = c;
    for (let k = 0; dist < CAR_BRAKE_ZONE; k++) {
      if (k >= c.plan.length) {
        const next = pickNextEdge(cur);
        if (!next) return null;
        c.plan.push(next);
      }
      cur = c.plan[k];
      lane = laneOn(geoms[cur.edgeId].edge, lane);
      let best: InternalNpc | null = null;
      for (const o of list) {
        if (o === c || o.edgeId !== cur.edgeId || o.dir !== cur.dir || o.lane !== lane || removed.has(o.id)) continue;
        if (!best || o.s < best.s) best = o;
      }
      if (best) return { car: best, gap: dist + best.s };
      dist += geomLen(geoms[cur.edgeId]);
    }
    return null;
  };

  /**
   * Where the player is on the lane `c` follows (its edge, then every one that goes on from there, up to PULL_OVER_M
   * ahead; where several do, one on which the player comes towards it counts first): metres to
   * the right of the centre line, and whether it drives the other way there. Null when it is not on that road. Measured
   * along the road, so a bend or a crossing road does not count as the player's line (review PR12 round 6 finding 3).
   * Not only the edges it has planned: a car about to turn off still meets the player on the edge it is on.
   * Only reads: choosing edges here would use random numbers and so change traffic even when nothing is oncoming.
   */
  const playerOnLane = (c: InternalNpc, p: Vec3, pfx: number, pfz: number): { right: number; oncoming: boolean } | null => {
    /** `before` = lane distance from the car to the start of `cur`, the k-th edge after its own. */
    const look = (cur: OutLink, before: number, k: number): { right: number; oncoming: boolean } | null => {
      const g = geoms[cur.edgeId];
      const pts = g.edge.points;
      const len = geomLen(g);
      let best = Infinity;
      let hit: { right: number; oncoming: boolean } | null = null;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dz = b.z - a.z;
        const l = Math.hypot(dx, dz);
        if (l < 1e-6) continue;
        const along = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l;
        const t = Math.max(0, Math.min(l, along));
        const d = Math.hypot(p.x - a.x - (dx / l) * t, p.z - a.z - (dz / l) * t);
        if (d >= best || d > g.edge.width / 2 + 1 || Math.abs(p.y - a.y - ((b.y - a.y) * t) / l) > 3) continue;
        const s = cur.dir === 1 ? g.cum[i - 1] + t : len - g.cum[i - 1] - t;
        const ahead = before + s;
        if (ahead < -PASSED_M || ahead > PULL_OVER_M) continue;
        best = d;
        const ux = (dx / l) * cur.dir, uz = (dz / l) * cur.dir;
        hit = { right: (p.x - a.x) * -uz + (p.z - a.z) * ux, oncoming: ux * pfx + uz * pfz < -0.7 };
      }
      if (hit) return hit;
      const then = before + len;
      if (then > PULL_OVER_M || k >= MAX_LOOK) return null;
      for (const next of nextEdges(cur)) {
        const on = look(next, then, k + 1);
        if (on && (on.oncoming || !hit)) hit = on;
        if (hit?.oncoming) break;
      }
      return hit;
    };
    return look(c, -c.s, 0);
  };

  /** Metres `c` should pull over for the player: 0 when nothing is oncoming in its lane or there is no room to pass. */
  const pullOver = (c: InternalNpc, p: Vec3, pfx: number, pfz: number): number => {
    const edge = geoms[c.edgeId].edge;
    if (edge.oneway) return 0; // a wrong-way player: the NPC only stops
    const on = playerOnLane(c, p, pfx, pfz);
    const most = edge.width / 2 - PULL_OVER_EDGE_M;
    if (!on?.oncoming || on.right > most - 1) return 0; // the player is at that road edge itself
    return Math.max(0, Math.min(most, on.right + PASS_CLEAR_M) - c.offset);
  };

  const despawn2 = despawnRadius * despawnRadius;

  return {
    step(dt, playerPos, playerHeading, around) {
      const parked = around?.parked ?? [];
      const kerb = around?.kerb ?? [];
      const pfx = Math.sin(playerHeading), pfz = -Math.cos(playerHeading);
      // 1. Despawn vehicles outside despawnRadius
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i];
        const dx = c.position.x - playerPos.x, dz = c.position.z - playerPos.z;
        if (dx * dx + dz * dz > despawn2) list.splice(i, 1);
      }

      // 2. Spawn up to maxVehicles (rapid initial fill, then steady trickle)
      spawnCooldown -= dt;
      if (list.length < maxVehicles && spawnCooldown <= 0) {
        const allowInner = list.length < Math.min(12, maxVehicles);
        const batch = list.length < 10 ? 4 : 1;
        for (let k = 0; k < batch && list.length < maxVehicles; k++) {
          if (!trySpawn(playerPos, allowInner, parked, kerb)) break;
        }
        spawnCooldown = list.length < 10 ? 0.05 : 0.25;
      }

      // 3. Group by (edgeId, dir, lane) for O(N) car-following headway checks
      const byLane = new Map<string, InternalNpc[]>();
      for (const c of list) {
        const k = laneKey(c.edgeId, c.dir, c.lane);
        const arr = byLane.get(k);
        if (arr) arr.push(c); else byLane.set(k, [c]);
      }

      const toRemove = new Set<number>();

      for (const laneCars of byLane.values()) {
        laneCars.sort((a, b) => b.s - a.s); // leader first (largest s)
        for (let i = 0; i < laneCars.length; i++) {
          const c = laneCars[i];
          // The car ahead in this list was stepped first: it is the leader only while it is still on this edge.
          const prevCar = i > 0 ? laneCars[i - 1] : null;
          const leader = prevCar && prevCar.edgeId === c.edgeId && prevCar.dir === c.dir && prevCar.lane === c.lane ? prevCar : null;
          let targetSpeed = c.cruise;

          // Car-following behind same-lane leader (F8.2); with no leader on this edge, behind one past the joint.
          const ahead = leader ? null : leaderAhead(c, toRemove);
          const lead = leader ?? ahead?.car ?? null;
          if (lead) {
            const gap = leader ? leader.s - c.s : ahead!.gap;
            if (gap < CAR_BRAKE_ZONE) {
              const frac = Math.max(0, (gap - CAR_MIN_SPACING) / (CAR_BRAKE_ZONE - CAR_MIN_SPACING));
              targetSpeed = Math.min(targetSpeed, Math.min(lead.speed, c.cruise * frac));
            }
          }

          // Yield if player vehicle is ahead or crossing in our path
          const pdx = playerPos.x - c.position.x;
          const pdz = playerPos.z - c.position.z;
          const pdy = Math.abs(playerPos.y - c.position.y);
          const fx = Math.sin(c.heading), fz = -Math.cos(c.heading);
          const yieldTo = (dx: number, dz: number, reach: number): void => {
            const fwd = dx * fx + dz * fz;
            const lat = Math.abs(dx * (-fz) + dz * fx);
            if (fwd > -1.5 && fwd < 22 && lat < reach) {
              const frac = Math.max(0, (fwd - 7.5) / 14.5);
              targetSpeed = Math.min(targetSpeed, c.cruise * frac);
              if (fwd < 6.5) c.speed = 0;
            }
          };
          if (pdy < 3) yieldTo(pdx, pdz, around?.onFoot ? WALKER_LAT_M : PLAYER_LAT_M);
          let jam = pdy < 3 && pdx * pdx + pdz * pdz < JAM_M * JAM_M;
          for (const p of parked) {
            const dx = p.x - c.position.x, dz = p.z - c.position.z;
            if (Math.abs(p.y - c.position.y) >= 3) continue;
            yieldTo(dx, dz, PLAYER_LAT_M);
            jam ||= dx * dx + dz * dz < JAM_M * JAM_M;
          }

          // P13-F3: the parked cars ahead: how much farther right it may go (room), and how far its own box is from one in its path
          let room = Infinity;
          const asideNow = c.aside ?? 0;
          if (kerb.length > 0) {
            const hw = c.visualSize[0] / 2, hl = c.visualSize[2] / 2;
            for (const k of kerb) {
              const dx = k.position.x - c.position.x, dz = k.position.z - c.position.z;
              if (dx * dx + dz * dz > (KERB_AHEAD_M + 5) ** 2 || Math.abs(k.position.y - c.position.y) >= 3) continue;
              // the parked box in this car's frame: along its heading (fwd) and to its right (lat)
              const kf = Math.sin(k.heading), kz = -Math.cos(k.heading), khw = k.visualSize[0] / 2, khl = k.visualSize[2] / 2;
              let f0 = Infinity, f1 = -Infinity, l0 = Infinity, l1 = -Infinity;
              for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
                const x = dx + kf * khl * a - kz * khw * b, z = dz + kz * khl * a + kf * khw * b;
                const f = x * fx + z * fz, l = x * -fz + z * fx;
                f0 = Math.min(f0, f); f1 = Math.max(f1, f); l0 = Math.min(l0, l); l1 = Math.max(l1, l);
              }
              if (f1 < -hl - KERB_CLEAR_M || f0 > KERB_AHEAD_M) continue;
              // on its right and clear of its own lane line: it limits pulling over (negative = back towards the lane line)
              if (l0 > 0 && l0 + asideNow >= hw + KERB_CLEAR_M) room = Math.min(room, l0 - hw - KERB_ROOM_M);
              else if (l1 > -hw - KERB_CLEAR_M && l0 + asideNow < hw + KERB_CLEAR_M && f0 > hl) {
                // in its path: stop short of it, as behind a car in its lane
                const gap = f0 - hl - KERB_CLEAR_M;
                targetSpeed = Math.min(targetSpeed, c.cruise * Math.max(0, gap / CAR_BRAKE_ZONE));
                if (gap < 1) c.speed = 0;
                jam ||= gap < JAM_M;
              }
            }
          }

          // Pull over for an oncoming player in this car's path: the player on a two-lane road's centre line overlaps
          // both lanes, and a car stopped there is a wall it hits head-on (P6 drive, PR #12).
          const near = pdx * pdx + pdz * pdz < PULL_OVER_M * PULL_OVER_M;
          const aside = c.aside ?? 0;
          if (near || aside > 0) {
            let want = near ? pullOver(c, playerPos, pfx, pfz) : 0;
            if (room !== Infinity) want = Math.max(0, Math.min(want, aside + room));
            const next = aside + Math.max(-PULL_OVER_RATE * dt, Math.min(PULL_OVER_RATE * dt, want - aside));
            c.aside = next > 0 ? next : undefined;
          }

          // Smooth speed update
          if (c.speed < targetSpeed) c.speed = Math.min(targetSpeed, c.speed + ACCEL * dt);
          else c.speed = Math.max(targetSpeed, c.speed - BRAKE * dt);

          // Dissolve prolonged deadlock/queue right next to the player or a parked car (after JAM_SEC within JAM_M)
          if (c.speed < 0.8 && jam) {
            c.blockedSec += dt;
            if (c.blockedSec > (around?.onFoot ? WALKER_JAM_SEC : JAM_SEC)) {
              toRemove.add(c.id);
              continue;
            }
          } else {
            c.blockedSec = 0;
          }

          const sBefore = c.s;
          c.s += c.speed * dt;
          if (ahead) {
            // Hard gap across the joint: stop short instead of closing in on the car past it (never move back).
            const over = CAR_HARD_GAP - (ahead.gap - (c.s - sBefore));
            if (over > 0) {
              c.s = Math.max(sBefore, c.s - over);
              c.speed = Math.min(c.speed, ahead.car.speed);
            }
          }
          if (leader && c.s > leader.s - CAR_HARD_GAP) {
            c.s = leader.s - CAR_HARD_GAP;
            c.speed = Math.min(c.speed, leader.speed);
            if (c.s < 0) {
              toRemove.add(c.id);
              continue;
            }
          }

          // Advance onto next connected edge at intersection
          const g = geoms[c.edgeId];
          const edgeLen = geomLen(g);
          if (c.s >= edgeLen) {
            const overflow = c.s - edgeLen;
            const next = c.plan[0] ?? pickNextEdge(c);
            if (!next) {
              toRemove.add(c.id);
              continue;
            }
            const nextGeom = geoms[next.edgeId];
            const nextLen = geomLen(nextGeom);
            const nextLane = laneOn(nextGeom.edge, c.lane);
            const targetS = Math.min(overflow, Math.max(0, nextLen - 0.1));
            if (!hasClearanceOnLane(next.edgeId, next.dir, nextLane, targetS, CAR_MIN_SPACING)) {
              // Wait cleanly at junction entry without stacking into followers
              const holdS = Math.max(0, edgeLen - 0.5);
              if (leader && holdS > leader.s - CAR_HARD_GAP) {
                toRemove.add(c.id);
                continue;
              }
              c.s = holdS;
              c.speed = 0;
              c.plan[0] = next; // keep the choice while waiting
            } else {
              c.plan.shift();
              const end = drawPoseAt(c, edgeLen, sampleEdge(g, c.dir, edgeLen, c.offset + (c.aside ?? 0)));
              c.edgeId = next.edgeId;
              c.dir = next.dir;
              c.lane = nextLane;
              c.offset = laneCountAndOffset(nextGeom.edge, nextLane).offset;
              c.cruise = baseCruiseSpeed(nextGeom.edge.highway) * (0.9 + rng() * 0.2);
              c.s = targetS;
              const start = sampleEdge(nextGeom, c.dir, 0, c.offset + (c.aside ?? 0));
              let h = end.heading - start.heading;
              if (h > Math.PI) h -= Math.PI * 2;
              else if (h < -Math.PI) h += Math.PI * 2;
              c.turn = { x: end.position.x - start.position.x, y: end.position.y - start.position.y, z: end.position.z - start.position.z, h };
            }
          }

          const sample = sampleEdge(geoms[c.edgeId], c.dir, c.s, c.offset + (c.aside ?? 0));
          c.position = sample.position;
          c.heading = sample.heading;
          c.drawPose = drawPoseAt(c, c.s, sample);
          if (c.turn && c.s >= TURN_BLEND_M) c.turn = null;
        }
      }

      if (toRemove.size > 0) {
        for (let i = list.length - 1; i >= 0; i--) {
          if (toRemove.has(list[i].id)) list.splice(i, 1);
        }
      }
    },
    vehicles: () => list,
    reset() {
      list.length = 0;
      spawnCooldown = 0;
    },
    snapshot: () => ({ rng: rngState.state(), nextId, spawnCooldown, cars: list.map(copyNpc) }),
    check: (snap) => checkVehicleSnapshot(snap, geoms.length),
    restore(snap) {
      const err = checkVehicleSnapshot(snap, geoms.length);
      if (err) throw new Error(`traffic restore: ${err}`);
      rngState.setState(snap.rng);
      nextId = snap.nextId;
      spawnCooldown = snap.spawnCooldown;
      list.length = 0;
      for (const c of snap.cars) list.push(copyNpc(c));
    },
  };
}
