// P0 acceptance: the car (Requirements F2.1 to F2.4, Roadmap P0 "加速、刹车、撞墙").
// Locked for implementers. Written against the contracts in docs/Design Doc.md 4.1 to 4.3
// and the planner conventions in docs/Tasks.md "P0 通用约定".
import { afterEach, describe, expect, it } from 'vitest';
import { createRng, type ControlInput } from '../../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../../src/engine/sim';
import { createCar, type Vehicle } from '../../../src/engine/vehicle';
import { carPhysics } from '../../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const GAS: ControlInput = { ...NONE, throttle: 1 };
const TOP = carPhysics.topSpeed;

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

/** Flat ground, car at the origin facing north (-z), settled. */
async function setup(): Promise<{ world: PhysicsWorld; car: Vehicle }> {
  world = await createPhysicsWorld();
  world.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 2000, y: 0.5, z: 2000 });
  const car = createCar(world, carPhysics);
  car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } });
  run(world, car, 120, NONE);
  return { world, car };
}

function run(w: PhysicsWorld, car: Vehicle, steps: number, input: ControlInput, each?: () => void): void {
  for (let i = 0; i < steps; i++) {
    car.applyInput(input);
    w.step();
    car.postStep();
    each?.();
  }
}

function expectFinite(car: Vehicle): void {
  const s = car.state();
  for (const v of [s.pose.position.x, s.pose.position.y, s.pose.position.z, s.velocity.x, s.velocity.y, s.velocity.z, s.speed]) {
    expect(Number.isFinite(v)).toBe(true);
  }
}

describe('P0 car', () => {
  it('uses one shared spec with a top speed of about 67 mph (F2.4, F2.7)', () => {
    expect(TOP).toBeGreaterThanOrEqual(29);
    expect(TOP).toBeLessThanOrEqual(31);
  });

  it('settles on the ground, upright and still', async () => {
    const { car } = await setup();
    const s = car.state();
    expect(s.onGround).toBe(true);
    expect(s.upright).toBeGreaterThan(0.95);
    expect(Math.abs(s.speed)).toBeLessThan(0.2);
  });

  it('reaches 90% to 105% of top speed after 10 s of full throttle, heading north (F2.1, F2.4)', async () => {
    const { world: w, car } = await setup();
    let max = 0;
    run(w, car, 600, GAS, () => { max = Math.max(max, car.state().speed); });
    const s = car.state();
    expect(s.speed).toBeGreaterThanOrEqual(0.9 * TOP);
    expect(max).toBeLessThanOrEqual(1.05 * TOP);
    expect(s.pose.position.z).toBeLessThan(-100);
    expect(Math.abs(s.pose.position.x)).toBeLessThan(1);
    expectFinite(car);
  });

  it('brakes from top speed to a stop in 20 to 90 m without swerving (F2.1)', async () => {
    const { world: w, car } = await setup();
    run(w, car, 900, GAS);
    const z0 = car.state().pose.position.z;
    let steps = 0;
    while (car.state().speed > 0.5 && steps < 600) { run(w, car, 1, { ...NONE, brake: 1 }); steps++; }
    const s = car.state();
    expect(s.speed).toBeLessThanOrEqual(0.5);
    const dist = Math.abs(s.pose.position.z - z0);
    expect(dist).toBeGreaterThan(20);
    expect(dist).toBeLessThan(90);
    expect(Math.abs(s.pose.position.x)).toBeLessThan(1);
  });

  it('coasts slowly to a stop when the throttle is released (F2.2)', async () => {
    const { world: w, car } = await setup();
    run(w, car, 900, GAS);
    const v0 = car.state().speed;
    run(w, car, 180, NONE);
    expect(car.state().speed).toBeGreaterThan(0.5 * v0);   // slowly: still rolling after 3 s
    expect(car.state().speed).toBeLessThan(v0);
    let steps = 0;
    while (Math.abs(car.state().speed) > 0.5 && steps < 5400) { run(w, car, 1, NONE); steps++; }
    expect(Math.abs(car.state().speed)).toBeLessThanOrEqual(0.5); // stops within 90 s
  });

  it('reverses when the brake is held at a standstill, then drives forward again (F2.1)', async () => {
    const { world: w, car } = await setup();
    run(w, car, 180, { ...NONE, brake: 1 });
    expect(car.state().speed).toBeLessThan(-1);
    expect(car.state().pose.position.z).toBeGreaterThan(0.5);
    run(w, car, 300, GAS);
    expect(car.state().speed).toBeGreaterThan(1);
  });

  it('stops with the handbrake from top speed and stays upright (F2.1)', async () => {
    const { world: w, car } = await setup();
    run(w, car, 900, GAS);
    let minUp = 1;
    let steps = 0;
    while (Math.abs(car.state().speed) > 0.5 && steps < 900) {
      run(w, car, 1, { ...NONE, handbrake: 1 });
      minUp = Math.min(minUp, car.state().upright);
      steps++;
    }
    expect(Math.abs(car.state().speed)).toBeLessThanOrEqual(0.5);
    expect(minUp).toBeGreaterThan(0.5);
  });

  it('turns right with positive steer and left with negative steer (F2.1)', async () => {
    for (const dir of [1, -1]) {
      const { world: w, car } = await setup();
      run(w, car, 150, GAS);
      run(w, car, 90, { ...NONE, throttle: 0.3, steer: dir });
      const s = car.state();
      expect(Math.sin(s.heading) * dir).toBeGreaterThan(0.1);   // heading: 0 = north, clockwise positive
      expect(s.pose.position.x * dir).toBeGreaterThan(0.5);     // +x = east
      w.dispose(); world = null;
    }
  });

  it('stays planted with full steering lock at top speed: no spin, no roll-over (F2.3)', async () => {
    const { world: w, car } = await setup();
    run(w, car, 900, GAS);
    let minUp = 1;
    let maxSlip = 0;
    run(w, car, 180, { ...GAS, steer: 1 }, () => {
      const s = car.state();
      minUp = Math.min(minUp, s.upright);
      const hSpeed = Math.hypot(s.velocity.x, s.velocity.z);
      if (hSpeed > 3) {
        const fx = Math.sin(s.heading), fz = -Math.cos(s.heading);
        const cos = (s.velocity.x * fx + s.velocity.z * fz) / hSpeed;
        maxSlip = Math.max(maxSlip, Math.acos(Math.max(-1, Math.min(1, cos))));
      }
    });
    expect(minUp).toBeGreaterThan(0.5);
    expect(maxSlip).toBeLessThan(Math.PI / 4);
    expect(Math.sin(car.state().heading)).toBeGreaterThan(0.05);  // it does still turn
  });

  it('hits a wall at top speed without tunnelling or flying', async () => {
    const { world: w, car } = await setup();
    run(w, car, 900, GAS);
    const s0 = car.state();
    expect(s0.speed).toBeGreaterThanOrEqual(0.9 * TOP);
    const wallZ = s0.pose.position.z - 30;
    w.addStaticBox({ x: s0.pose.position.x, y: 1, z: wallZ }, { x: 20, y: 1, z: 0.25 });   // 2 m high, 0.5 m thick
    const y0 = s0.pose.position.y;
    run(w, car, 300, GAS, () => {
      const s = car.state();
      expect(s.pose.position.z).toBeGreaterThan(wallZ);            // centre never passes the wall centre line
      expect(Math.abs(s.pose.position.y - y0)).toBeLessThan(0.5);
    });
    expect(car.state().upright).toBeGreaterThan(0.3);
    expectFinite(car);
  });

  it('is deterministic: the same inputs give bit-identical results in two fresh worlds', async () => {
    const drive = async () => {
      const { world: w, car } = await setup();
      const rng = createRng(42);
      let input = NONE;
      for (let i = 0; i < 1200; i++) {
        if (i % 30 === 0) input = { throttle: rng(), brake: rng() < 0.1 ? 1 : 0, steer: rng() * 2 - 1, handbrake: 0 };
        run(w, car, 1, input);
      }
      const pose = car.state().pose;
      w.dispose(); world = null;
      return pose;
    };
    const a = await drive();
    const b = await drive();
    expect(a.position.x).toBe(b.position.x);
    expect(a.position.y).toBe(b.position.y);
    expect(a.position.z).toBe(b.position.z);
    expect(a.rotation.w).toBe(b.rotation.w);
    expect(a.rotation.y).toBe(b.rotation.y);
  });
});
