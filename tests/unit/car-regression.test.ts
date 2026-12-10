// Regression tests for play-test findings (reports/playtest/261209-2257/Playtester.md). Written by the planner; they fail until fixed.
import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createCar, DEFAULT_CAR_PHYSICS as spec, type Vehicle } from '../../src/engine/vehicle';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const GAS: ControlInput = { ...NONE, throttle: 1 };

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

async function setup(): Promise<{ world: PhysicsWorld; car: Vehicle }> {
  world = await createPhysicsWorld();
  world.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 4000, y: 0.5, z: 4000 });
  const car = createCar(world, spec);
  car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } });
  step(world, car, 120, () => NONE);
  return { world, car };
}

function step(w: PhysicsWorld, car: Vehicle, steps: number, input: (i: number) => ControlInput): void {
  for (let i = 0; i < steps; i++) {
    car.applyInput(input(i));
    w.step();
    car.postStep();
  }
}

describe('play-test regressions: car', () => {
  // F1 (S2): mashing A/D at full throttle stalled the car (0.3 m/s after 10 s with a 1-tick period).
  for (const period of [1, 5, 20]) {
    it(`F1: alternating full steer every ${period} tick(s) at full throttle still accelerates`, async () => {
      const { world: w, car } = await setup();
      step(w, car, 600, (i) => ({ ...GAS, steer: Math.floor(i / period) % 2 === 0 ? -1 : 1 }));
      const s = car.state();
      expect(s.speed).toBeGreaterThan(15);
      expect(s.upright).toBeGreaterThan(0.5);
    });
  }

  it('F1: mashing steer at speed does not kill the speed', async () => {
    const { world: w, car } = await setup();
    step(w, car, 400, () => GAS);
    const v0 = car.state().speed;
    step(w, car, 300, (i) => ({ ...GAS, steer: Math.floor(i / 5) % 2 === 0 ? -1 : 1 }));
    expect(car.state().speed).toBeGreaterThan(v0 * 0.7);
  });

  // F2 (S2): the handbrake did nothing while the throttle was held.
  it('F2: handbrake slows the car even with the throttle held', async () => {
    const a = await setup();
    step(a.world, a.car, 200, () => GAS);
    const v0 = a.car.state().speed;
    step(a.world, a.car, 120, () => ({ ...GAS, handbrake: 1 }));
    const withHandbrake = a.car.state().speed;
    expect(withHandbrake).toBeLessThan(v0 - 2);
  });

  // F7 (S4): NaN inputs changed the car's behaviour silently.
  it('F7: non-finite inputs are treated as 0', async () => {
    const a = await setup();
    step(a.world, a.car, 300, () => ({ ...GAS, steer: NaN, brake: NaN, handbrake: NaN }));
    const nan = a.car.state().speed;
    a.world.dispose();
    const b = await setup();
    step(b.world, b.car, 300, () => GAS);
    expect(nan).toBeCloseTo(b.car.state().speed, 6);
  });
});
