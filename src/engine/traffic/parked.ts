// P13-F3-T1: parked cars. Places in the parking strips of the cross-section rule (road-paint.ts), one every PLACE_M,
// END_CLEAR_M clear of both street ends, about TAKEN of them with a car, by a seed per edge: the same street has the
// same cars in every run. They are NPC cars that do not move: the traffic mesh draws them and a collider pool of
// their own (colliders.ts) makes the nearest solid.
import { createRng } from '../core';
import type { Vec3 } from '../sim';
import { crossSection, junctionTrimsNear } from '../scenery';
import type { RoadEdge, RoadGraph } from '../world';
import type { NpcVehicle, TrafficModel } from './vehicles';

/** Length (m) of one parking place. */
export const PLACE_M = 6.5;
/** No place this near (m) a street end, counted past the junction's trim (road-paint.ts). */
export const END_CLEAR_M = 10;
/** About this share of the places has a car (card S3 = A). */
export const TAKEN = 0.6;
/** A parked car's corners keep this far (m) from any other road's surface. */
const OTHER_ROAD_CLEAR_M = 0.5;
/** Parked car ids start here, so they never meet an NPC's. */
export const PARKED_ID0 = 1 << 24;
const CELL = 100;
const DEFAULT_SIZE: [number, number, number] = [1.85, 1.45, 4.5];

export interface ParkedCarFinder {
  /** The parked cars whose middle lies within `radius` of `p` (plan), in a fixed order. */
  near(p: { x: number; z: number }, radius: number): NpcVehicle[];
}

export interface ParkedCarOptions {
  /** Which parking streets (crossSection with parking) get cars; absent = all of them. */
  street?(e: RoadEdge): boolean;
  /** Car models (no motorcycles are parked); absent = a grey sedan. */
  models?: TrafficModel[];
  seed?: number;
  /** A place is left empty when this is true at one of the car's plan corners (the city scene: off-road areas). */
  keepClear?(x: number, z: number): boolean;
}

/** Plan distance from (x, z) to the polyline `pts`. */
function toLine(pts: readonly Vec3[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return best;
}

/** The point at arc length `s` of an edge's centre line. */
function at(pts: readonly Vec3[], cum: readonly number[], s: number): Vec3 {
  let i = 1;
  while (i < pts.length - 1 && cum[i] < s) i++;
  const L = cum[i] - cum[i - 1], t = L > 1e-9 ? (s - cum[i - 1]) / L : 0, a = pts[i - 1], b = pts[i];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

/** The four plan corners of a car box (half width `hw`, half length `hl`) at (x, z), heading clockwise from north. */
export function carCorners(x: number, z: number, heading: number, hw: number, hl: number): { x: number; z: number }[] {
  const fx = Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx;
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([f, r]) => ({ x: x + fx * hl * f + rx * hw * r, z: z + fz * hl * f + rz * hw * r }));
}

/** Finds the parked cars of the parking streets of `graph`; cells of CELL m are made once and kept. */
export function createParkedCarFinder(graph: RoadGraph, opts: ParkedCarOptions = {}): ParkedCarFinder {
  const trims = junctionTrimsNear(graph);
  const models = opts.models?.filter((m) => m.body !== 'motorcycle');
  const weights = models?.map((m) => m.weight ?? 1) ?? [];
  const total = weights.reduce((a, b) => a + b, 0);
  const cells = new Map<string, NpcVehicle[]>();

  const make = (cx: number, cz: number): NpcVehicle[] => {
    const x0 = cx * CELL, z0 = cz * CELL, R = 60;
    const near = graph.edgesNear(x0 - R, z0 - R, x0 + CELL + R, z0 + CELL + R);
    const out: NpcVehicle[] = [];
    for (const e of near) {
      const cs = crossSection(e);
      if (cs.parking === 0 || e.points.length < 2 || (opts.street && !opts.street(e))) continue;
      const pts = e.points, cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
      const s0 = (trims.get(e.from) ?? 0) + END_CLEAR_M, s1 = cum[cum.length - 1] - (trims.get(e.to) ?? 0) - END_CLEAR_M;
      const n = Math.floor((s1 - s0) / PLACE_M);
      if (n < 1) continue;
      const random = createRng(Math.imul(e.id + 1, 2654435761) ^ Math.imul((opts.seed ?? 0) + 7, 2246822519));
      const others = near.filter((o) => o !== e && o.layer === e.layer && !o.bridge && !o.tunnel);
      const d = cs.drive / 2 + cs.parking / 2;
      for (const side of [1, -1] as const) {
        for (let k = 0; k < n; k++) {
          // every place takes the same numbers from the sequence, taken or not
          const take = random(), pickModel = random(), pickColor = random();
          if (take >= TAKEN) continue;
          const sa = s0 + k * PLACE_M, a = at(pts, cum, sa + 0.5), b = at(pts, cum, sa + PLACE_M - 0.5);
          const L = Math.hypot(b.x - a.x, b.z - a.z);
          if (L < 1) continue;
          const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
          // side 1 = right of the edge's direction (-uz, ux); a car faces the way the traffic on its side goes
          const x = (a.x + b.x) / 2 - uz * d * side, z = (a.z + b.z) / 2 + ux * d * side;
          if (Math.floor(x / CELL) !== cx || Math.floor(z / CELL) !== cz) continue;
          const forward = e.oneway || side === 1;
          const heading = forward ? Math.atan2(ux, -uz) : Math.atan2(-ux, uz);
          let model: TrafficModel | null = null;
          if (models && models.length > 0) {
            let left = pickModel * total;
            model = models[models.length - 1];
            for (let i = 0; i < models.length; i++) if ((left -= weights[i]) < 0) { model = models[i]; break; }
          }
          const size = model ? model.visualSize : DEFAULT_SIZE;
          // the whole car in its own strip (bends), and off every other road
          const corners = carCorners(x, z, heading, size[0] / 2, size[2] / 2);
          if (corners.some((c) => { const t = toLine(pts, c.x, c.z); return t < cs.drive / 2 || t > e.width / 2; })) continue;
          if (others.some((o) => corners.some((c) => toLine(o.points, c.x, c.z) < o.width / 2 + OTHER_ROAD_CLEAR_M))) continue;
          if (opts.keepClear && corners.some((c) => opts.keepClear!(c.x, c.z))) continue;
          const c = model && model.colors.length > 0 ? model.colors[Math.floor(pickColor * model.colors.length)] : 0x8a9099;
          out.push({
            id: PARKED_ID0 + e.id * 1024 + k * 2 + (side === 1 ? 0 : 1),
            edgeId: e.id, dir: forward ? 1 : -1, lane: -1,
            position: { x, y: (a.y + b.y) / 2, z }, heading, speed: 0,
            color: typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c,
            modelId: model?.id ?? 'generic', body: model?.body ?? 'sedan', visualSize: [size[0], size[1], size[2]],
          });
        }
      }
    }
    return out;
  };

  return {
    near(p, radius) {
      const out: NpcVehicle[] = [];
      for (let cx = Math.floor((p.x - radius) / CELL); cx <= Math.floor((p.x + radius) / CELL); cx++) {
        for (let cz = Math.floor((p.z - radius) / CELL); cz <= Math.floor((p.z + radius) / CELL); cz++) {
          const key = `${cx},${cz}`;
          let items = cells.get(key);
          if (!items) cells.set(key, (items = make(cx, cz)));
          for (const v of items) if ((v.position.x - p.x) ** 2 + (v.position.z - p.z) ** 2 <= radius * radius) out.push(v);
        }
      }
      return out;
    },
  };
}

/** Height (m) within which a parked car counts as on the player's road level; a viaduct deck is higher than this above the street below (review PR26 finding 1). */
export const PARKED_LEVEL_M = 4;

/** The parked cars on the level of `p`: those whose road lies within PARKED_LEVEL_M of it in height. Only these get collider slots. */
export function onLevel(cars: readonly NpcVehicle[], p: Vec3): NpcVehicle[] {
  return cars.filter((v) => Math.abs(v.position.y - p.y) < PARKED_LEVEL_M);
}

/** The order parked cars are drawn in: those on the level of `p` first, then the rest, each nearest first (ties by id). */
export function drawOrder(cars: readonly NpcVehicle[], p: Vec3): NpcVehicle[] {
  const key = (v: NpcVehicle) => (Math.abs(v.position.y - p.y) < PARKED_LEVEL_M ? 0 : 1);
  const d2 = (v: NpcVehicle) => (v.position.x - p.x) ** 2 + (v.position.z - p.z) ** 2;
  return [...cars].sort((a, b) => key(a) - key(b) || d2(a) - d2(b) || a.id - b.id);
}

/** A parked car as it is drawn: never with its lamps on. */
export type DrawnParkedCar = NpcVehicle & { lamps: false };

export interface ParkedView {
  /**
   * Call with the player's position before the colliders are synced. Looks the cars round `p` up again once the player
   * is `moveM` in plan or half PARKED_LEVEL_M in height from the last lookup (or `again`); sets the drawn cars from `p` every time.
   */
  update(p: Vec3, again?: boolean): void;
  /** The cars within `range` of the last lookup, nearest to it first (ties by id). */
  around(): NpcVehicle[];
  /** The first `max` of `drawOrder` from the last `p`: every car `onLevel(around(), p)` can give a collider is among them (`max` is more than the collider slots). */
  drawn(): DrawnParkedCar[];
  /** Where the cars were last looked up (null before the first lookup). A replay starts with `update(centre, true)` of its recording, then the player's position: `around()` is then the recording's (review PR26 round 4 finding 1). */
  centre(): Vec3 | null;
  /** Forgets everything (parked cars off). */
  clear(): void;
}

/**
 * The parked cars round the player. Only the range query is kept between lookups; which cars are drawn is decided from
 * the current position, the one the colliders are picked from, so no car is solid without being drawn
 * (review PR26 round 3 finding 2).
 */
export function createParkedView(finder: ParkedCarFinder, opts: { range: number; moveM: number; max: number }): ParkedView {
  let at: Vec3 | null = null, last: Vec3 | null = null;
  let around: NpcVehicle[] = [];
  let order: DrawnParkedCar[] = [];
  let drawn: DrawnParkedCar[] = [];
  return {
    update(p, again = false) {
      const look = again || !at || Math.hypot(p.x - at.x, p.z - at.z) >= opts.moveM || Math.abs(p.y - at.y) >= PARKED_LEVEL_M / 2;
      if (look) {
        at = { ...p };
        const d2 = (v: NpcVehicle) => (v.position.x - p.x) ** 2 + (v.position.z - p.z) ** 2;
        around = finder.near(p, opts.range).sort((a, b) => d2(a) - d2(b) || a.id - b.id);
        order = around.map((v) => ({ ...v, lamps: false as const }));
      } else if (last && last.x === p.x && last.y === p.y && last.z === p.z) return;
      last = { ...p };
      const key = (v: NpcVehicle) => (Math.abs(v.position.y - p.y) < PARKED_LEVEL_M ? 0 : 1);
      const d2 = (v: NpcVehicle) => (v.position.x - p.x) ** 2 + (v.position.z - p.z) ** 2;
      order.sort((a, b) => key(a) - key(b) || d2(a) - d2(b) || a.id - b.id); // the order of `drawOrder`, in place
      drawn = order.slice(0, opts.max);
    },
    around: () => around,
    drawn: () => drawn,
    centre: () => (at ? { ...at } : null),
    clear() {
      at = last = null;
      around = [];
      order = drawn = [];
    },
  };
}

