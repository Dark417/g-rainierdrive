// P10-F11-T1: the vehicle the player drives: the one car physics (F9.3) or the motorcycle's, swapped when the menu's choice changes.
import type { PhysicsWorld, Pose } from '../../engine/sim';
import { createCar, type Vehicle } from '../../engine/vehicle';
import { carPhysics, motorcyclePhysics } from './car-physics';

export interface PlayerVehicle extends Vehicle {
  /** Takes the physics that go with this body shape; from then on it stands where the old one stood, at its speed. */
  use(body: string): void;
  hold(pose: Pose | null): void;
}

export function createPlayerVehicle(physics: PhysicsWorld): PlayerVehicle {
  let spec = carPhysics;
  let car = createCar(physics, spec);
  let held = false;
  return {
    get kind() { return car.kind; },
    get topSpeed() { return car.topSpeed; },
    use(body) {
      const next = body === 'motorcycle' ? motorcyclePhysics : carPhysics;
      if (next === spec) return;
      const { pose, speed } = car.state();
      car.dispose();
      spec = next;
      car = createCar(physics, spec);
      car.spawn(pose, speed);
      if (held) car.hold!(pose);
    },
    hold(pose) {
      held = pose !== null;
      car.hold!(pose);
    },
    spawn: (pose, speed) => car.spawn(pose, speed),
    applyInput: (input) => car.applyInput(input),
    postStep: () => car.postStep(),
    state: () => car.state(),
    dispose: () => car.dispose(),
  };
}
