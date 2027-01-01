// Traffic module barrel (Design Doc 4.8): pure NPC vehicles + urban pedestrians + D7 kinematic collider pool.
import type { Vec3 } from '../sim';
import type { RoadGraph } from '../world';
import type { TrafficColliderSnapshot } from './colliders';
import { createPedestrianTraffic, type Pedestrian, type PedestrianOptions, type PedestrianTrafficSnapshot } from './pedestrians';
import { checkColliderSnapshot } from './snapshot-check';
import { createVehicleTraffic, type NpcVehicle, type TrafficAround, type VehicleTrafficOptions, type VehicleTrafficSnapshot } from './vehicles';

export { createVehicleTraffic } from './vehicles';
export type { NpcVehicle, TrafficAround, TrafficModel, VehicleTrafficHandle, VehicleTrafficOptions, VehicleTrafficSnapshot } from './vehicles';
export { createTrafficColliders } from './colliders';
export type { TrafficColliderPool, TrafficColliderSnapshot } from './colliders';
export { createPedestrianTraffic } from './pedestrians';
export { END_CLEAR_M, PARKED_ID0, PARKED_LEVEL_M, PLACE_M, TAKEN, carCorners, createParkedCarFinder, createParkedView, drawOrder, onLevel } from './parked';
export type { DrawnParkedCar, ParkedView } from './parked';
export type { ParkedCarFinder, ParkedCarOptions } from './parked';
export type { Pedestrian, PedestrianOptions, PedestrianTrafficHandle, PedestrianTrafficSnapshot } from './pedestrians';

export interface TrafficOptions extends VehicleTrafficOptions, Pick<PedestrianOptions, 'maxPedestrians'> {}

export interface TrafficSystem {
  /** `playerSpeed` (m/s along the nose): pedestrians step aside for the car when it is given. */
  step(dt: number, playerPos: Vec3, playerHeading: number, playerSpeed?: number, around?: TrafficAround): void;
  vehicles(): readonly NpcVehicle[];
  pedestrians(): readonly Pedestrian[];
  stats(): { vehicles: number; pedestrians: number };
  reset(): void;
  /** Deep copy of NPC cars, pedestrians, their rng states and spawn timers (F9 replay with traffic). */
  snapshot?(): TrafficSnapshot;
  /** Continues from a snapshot taken with `snapshot()` on a system built from the same graph and options. */
  restore?(s: TrafficSnapshot): void;
  /** The first problem that would stop `restore(s)` or the simulation after it, or null (review PR12 round 3). */
  check?(s: unknown): string | null;
}

export interface TrafficSnapshot {
  /** `roadNetworkId` of the graph the edge ids belong to (review PR12 round 6 finding 5). */
  network: string;
  vehicles: VehicleTrafficSnapshot;
  pedestrians: PedestrianTrafficSnapshot;
  /** The collider pool's jump history, added by the scene that owns the pool (review PR12 round 6 finding 4). */
  colliders?: TrafficColliderSnapshot;
  /** P13-F3: parked cars are on, with their own collider pool's history; absent (recordings before P13) = no parked cars. */
  parked?: {
    colliders: TrafficColliderSnapshot;
    /** Where the parked cars were last looked up (`ParkedView.centre`); absent (older recordings) = at the player. */
    at?: { x: number; y: number; z: number } | null;
  };
}

/**
 * Fingerprint of a road graph: edge order, end nodes, shape with heights (cm) and the tags traffic follows. Car and
 * pedestrian snapshots point at edges by index, so they only mean something on the same network: regenerated road data
 * moves every index, and a new height or bridge changes where cars and pedestrians may go.
 */
export function roadNetworkId(graph: Pick<RoadGraph, 'edges'>): string {
  let h = 0x811c9dc5;
  const add = (v: number): void => {
    h = Math.imul(h ^ (v | 0), 0x01000193); // low 32 bits
    h = Math.imul(h ^ Math.floor(v / 0x1_0000_0000), 0x01000193); // the rest (OSM node ids pass 2^32)
  };
  for (const e of graph.edges) {
    add(e.from);
    add(e.to);
    add(Math.round(e.width * 100));
    add((e.oneway ? 1 : 0) | (e.bridge ? 2 : 0) | (e.tunnel ? 4 : 0) | (e.covered ? 8 : 0));
    add(e.lanes);
    add(e.layer);
    for (let i = 0; i < e.highway.length; i++) add(e.highway.charCodeAt(i));
    for (const p of e.points) { add(Math.round(p.x * 100)); add(Math.round(p.y * 100)); add(Math.round(p.z * 100)); }
  }
  return `${graph.edges.length}-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

/** How far (m) outside the road network's box a recording's `parked.at` may lie (review PR26 round 9). */
const PARKED_AT_MARGIN_M = 1000;

/** Combined traffic system (NPC vehicles + urban sidewalk pedestrians). */
export function createTrafficSystem(graph: RoadGraph, opts: TrafficOptions = {}): TrafficSystem {
  const cars = createVehicleTraffic(graph, opts);
  const peds = createPedestrianTraffic(graph, { seed: opts.seed, maxPedestrians: opts.maxPedestrians });
  let networkId: string | null = null;
  const network = (): string => (networkId ??= roadNetworkId(graph));
  let box: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;
  /**
   * `parked.at` of a recording: absent or null, or a finite place within PARKED_AT_MARGIN_M of the road network. The
   * parked car lookup loops over map cells from it, and would not end from `"Infinity"` or 1e300 (review PR26 round 9).
   */
  const checkAt = (at: unknown): string | null => {
    if (at === undefined || at === null) return null;
    const p = at as { x?: unknown; y?: unknown; z?: unknown };
    const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (typeof at !== 'object' || !num(p.x) || !num(p.y) || !num(p.z)) return 'parked.at must be null or a place {x, y, z} of finite numbers';
    if (!box) {
      box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
      for (const e of graph.edges) for (const q of e.points) {
        if (q.x < box.minX) box.minX = q.x;
        if (q.x > box.maxX) box.maxX = q.x;
        if (q.z < box.minZ) box.minZ = q.z;
        if (q.z > box.maxZ) box.maxZ = q.z;
      }
    }
    const m = PARKED_AT_MARGIN_M;
    return p.x >= box.minX - m && p.x <= box.maxX + m && p.z >= box.minZ - m && p.z <= box.maxZ + m ? null : 'parked.at is far outside the road network';
  };
  const check = (s: unknown): string | null => {
    const t = s as Partial<TrafficSnapshot> | null;
    if (!t || typeof t !== 'object') return 'traffic must be an object with vehicles and pedestrians';
    if (t.network !== network()) {
      return `traffic was recorded on another road network (${t.network ?? 'no version'}, this one is ${network()}); remove \`traffic\` from the recording to replay it without the recorded cars`;
    }
    return cars.check!(t.vehicles) ?? peds.check!(t.pedestrians) ?? checkColliderSnapshot(t.colliders)
      ?? (t.parked === undefined ? null : !t.parked || typeof t.parked !== 'object' ? 'parked must be an object with colliders' : checkColliderSnapshot(t.parked.colliders ?? null) ?? checkAt(t.parked.at));
  };
  return {
    step(dt, playerPos, playerHeading, playerSpeed, around) {
      cars.step(dt, playerPos, playerHeading, around);
      peds.step(dt, playerPos, playerSpeed === undefined ? undefined : { heading: playerHeading, speed: playerSpeed });
    },
    vehicles: () => cars.vehicles(),
    pedestrians: () => peds.pedestrians(),
    stats: () => ({ vehicles: cars.vehicles().length, pedestrians: peds.pedestrians().length }),
    reset() {
      cars.reset();
      peds.reset();
    },
    snapshot: () => ({ network: network(), vehicles: cars.snapshot!(), pedestrians: peds.snapshot!() }),
    check,
    restore(s) {
      const err = check(s);
      if (err) throw new Error(`traffic restore: ${err}`);
      cars.restore!(s.vehicles);
      peds.restore!(s.pedestrians);
    },
  };
}
