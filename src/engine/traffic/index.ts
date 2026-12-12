// Traffic module barrel (Design Doc 4.8): pure NPC vehicles + urban pedestrians + D7 kinematic collider pool.
import type { Vec3 } from '../sim';
import type { RoadGraph } from '../world';
import { createVehicleTraffic, type NpcVehicle, type VehicleTrafficOptions } from './vehicles';

export { createVehicleTraffic } from './vehicles';
export type { NpcVehicle, VehicleTrafficHandle, VehicleTrafficOptions } from './vehicles';
export { createTrafficColliders } from './colliders';
export type { TrafficColliderPool } from './colliders';

export interface Pedestrian {
  id: number;
  edgeId: number;
  position: Vec3;
  heading: number;
  speed: number;
  color: number;
}

export interface TrafficOptions extends VehicleTrafficOptions {
  maxPedestrians?: number;
}

export interface TrafficSystem {
  step(dt: number, playerPos: Vec3, playerHeading: number): void;
  vehicles(): readonly NpcVehicle[];
  pedestrians(): readonly Pedestrian[];
  stats(): { vehicles: number; pedestrians: number };
  reset(): void;
}

/** Combined traffic system (vehicles in P4-1; pedestrians wired in P4-3). */
export function createTrafficSystem(graph: RoadGraph, opts: TrafficOptions = {}): TrafficSystem {
  const cars = createVehicleTraffic(graph, opts);
  return {
    step(dt, playerPos, playerHeading) {
      cars.step(dt, playerPos, playerHeading);
    },
    vehicles: () => cars.vehicles(),
    pedestrians: () => [],
    stats: () => ({ vehicles: cars.vehicles().length, pedestrians: 0 }),
    reset() {
      cars.reset();
    },
  };
}
