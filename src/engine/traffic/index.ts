// Traffic module barrel (Design Doc 4.8): pure NPC vehicles + urban pedestrians + D7 kinematic collider pool.
import type { Vec3 } from '../sim';
import type { RoadGraph } from '../world';
import { createPedestrianTraffic, type Pedestrian, type PedestrianOptions } from './pedestrians';
import { createVehicleTraffic, type NpcVehicle, type VehicleTrafficOptions } from './vehicles';

export { createVehicleTraffic } from './vehicles';
export type { NpcVehicle, TrafficModel, VehicleTrafficHandle, VehicleTrafficOptions } from './vehicles';
export { createTrafficColliders } from './colliders';
export type { TrafficColliderPool } from './colliders';
export { createPedestrianTraffic } from './pedestrians';
export type { Pedestrian, PedestrianOptions, PedestrianTrafficHandle } from './pedestrians';

export interface TrafficOptions extends VehicleTrafficOptions, Pick<PedestrianOptions, 'maxPedestrians'> {}

export interface TrafficSystem {
  step(dt: number, playerPos: Vec3, playerHeading: number): void;
  vehicles(): readonly NpcVehicle[];
  pedestrians(): readonly Pedestrian[];
  stats(): { vehicles: number; pedestrians: number };
  reset(): void;
}

/** Combined traffic system (NPC vehicles + urban sidewalk pedestrians). */
export function createTrafficSystem(graph: RoadGraph, opts: TrafficOptions = {}): TrafficSystem {
  const cars = createVehicleTraffic(graph, opts);
  const peds = createPedestrianTraffic(graph, { seed: opts.seed, maxPedestrians: opts.maxPedestrians });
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
  };
}
