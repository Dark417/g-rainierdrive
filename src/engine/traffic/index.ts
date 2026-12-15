// Traffic module barrel (Design Doc 4.8): pure NPC vehicles + urban pedestrians + D7 kinematic collider pool.
import type { Vec3 } from '../sim';
import type { RoadGraph } from '../world';
import type { TrafficColliderSnapshot } from './colliders';
import { createPedestrianTraffic, type Pedestrian, type PedestrianOptions, type PedestrianTrafficSnapshot } from './pedestrians';
import { checkColliderSnapshot } from './snapshot-check';
import { createVehicleTraffic, type NpcVehicle, type VehicleTrafficOptions, type VehicleTrafficSnapshot } from './vehicles';

export { createVehicleTraffic } from './vehicles';
export type { NpcVehicle, TrafficModel, VehicleTrafficHandle, VehicleTrafficOptions, VehicleTrafficSnapshot } from './vehicles';
export { createTrafficColliders } from './colliders';
export type { TrafficColliderPool, TrafficColliderSnapshot } from './colliders';
export { createPedestrianTraffic } from './pedestrians';
export type { Pedestrian, PedestrianOptions, PedestrianTrafficHandle, PedestrianTrafficSnapshot } from './pedestrians';

export interface TrafficOptions extends VehicleTrafficOptions, Pick<PedestrianOptions, 'maxPedestrians'> {}

export interface TrafficSystem {
  step(dt: number, playerPos: Vec3, playerHeading: number): void;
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
  vehicles: VehicleTrafficSnapshot;
  pedestrians: PedestrianTrafficSnapshot;
  /** The collider pool's jump history, added by the scene that owns the pool (review PR12 round 6 finding 4). */
  colliders?: TrafficColliderSnapshot;
}

/** Combined traffic system (NPC vehicles + urban sidewalk pedestrians). */
export function createTrafficSystem(graph: RoadGraph, opts: TrafficOptions = {}): TrafficSystem {
  const cars = createVehicleTraffic(graph, opts);
  const peds = createPedestrianTraffic(graph, { seed: opts.seed, maxPedestrians: opts.maxPedestrians });
  const check = (s: unknown): string | null => {
    const t = s as Partial<TrafficSnapshot> | null;
    if (!t || typeof t !== 'object') return 'traffic must be an object with vehicles and pedestrians';
    return cars.check!(t.vehicles) ?? peds.check!(t.pedestrians) ?? checkColliderSnapshot(t.colliders);
  };
  return {
    step(dt, playerPos, playerHeading) {
      cars.step(dt, playerPos, playerHeading);
      peds.step(dt, playerPos);
    },
    vehicles: () => cars.vehicles(),
    pedestrians: () => peds.pedestrians(),
    stats: () => ({ vehicles: cars.vehicles().length, pedestrians: peds.pedestrians().length }),
    reset() {
      cars.reset();
      peds.reset();
    },
    snapshot: () => ({ vehicles: cars.snapshot!(), pedestrians: peds.snapshot!() }),
    check,
    restore(s) {
      const err = check(s);
      if (err) throw new Error(`traffic restore: ${err}`);
      cars.restore!(s.vehicles);
      peds.restore!(s.pedestrians);
    },
  };
}
