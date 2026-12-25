// P13-F0-T1: a car pinched by NPC boxes (two of them set it rolling at 1.7 rad/s on Aurora Avenue in the P7 Bellingham
// drive, and it went on over onto its side) has a fast roll damped down to ROLL_FREE in car.ts; away from NPC boxes a
// car rolls as before (kerbs and the sidewalk slow it with their bumps).
import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { createPhysicsWorld } from '../../src/engine/sim';
import { createTrafficColliders, type NpcVehicle } from '../../src/engine/traffic';
import { createCar } from '../../src/engine/vehicle';
import { carPhysics } from '../../src/games/rainier-drive';

/** Roll rate (rad/s) one tick after a push of 2 rad/s, and the car's upright 2.5 s later; `beside`: an NPC box touches its left side. */
async function pushed(side: number, beside: boolean): Promise<{ roll: number; upright: number }> {
  const physics = await createPhysicsWorld();
  try {
    physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 300, y: 0.5, z: 300 });
    const car = createCar(physics, carPhysics);
    const pool = createTrafficColliders(physics, 2);
    let body: RAPIER.RigidBody | null = null;
    (physics.raw as RAPIER.World).forEachRigidBody((b) => { if (b.isDynamic()) body = b; });
    const back = () => {
      const q = body!.rotation();
      return { x: 2 * (q.x * q.z + q.w * q.y), y: 2 * (q.y * q.z - q.w * q.x), z: 1 - 2 * (q.x * q.x + q.y * q.y) };
    };
    // the box's side 1 cm into the car's: the NPC drives beside it, as fast
    const gap = carPhysics.halfExtents.x + 0.88 - 0.01;
    const npc = (z: number): NpcVehicle => ({
      id: 1, edgeId: 0, dir: 1, lane: 0, position: { x: -gap, y: 0, z }, heading: 0, speed: 7, color: 0, modelId: 'generic', body: 'sedan',
      visualSize: [1.85, 1.45, 4.5],
    });
    car.spawn({ position: { x: 0, y: 0.9, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 7);
    let roll = 0;
    for (let i = 0; i < 180; i++) {
      pool.sync(beside && i < 40 ? [npc(car.state().pose.position.z)] : [], car.state().pose.position);
      car.applyInput({ throttle: 0.3, brake: 0, steer: 0, handbrake: 0 });
      if (i === 30) {
        // the push, after the car's own part of the tick as a contact's would be: roll 2 rad/s about its length
        const b = back(), w = body!.angvel();
        const add = side * 2 - (w.x * b.x + w.y * b.y + w.z * b.z);
        body!.setAngvel({ x: w.x + add * b.x, y: w.y + add * b.y, z: w.z + add * b.z }, true);
      }
      physics.step();
      car.postStep();
      if (i === 31) {
        const b = back(), w = body!.angvel();
        roll = Math.abs(w.x * b.x + w.y * b.y + w.z * b.z);
      }
    }
    const upright = car.state().upright;
    pool.dispose();
    car.dispose();
    return { roll, upright };
  } finally {
    physics.dispose();
  }
}

describe('car roll beside NPC boxes (P13-F0-T1)', () => {
  it('touching an NPC box, a roll of 2 rad/s is cut by a third of what is over 0.5 rad/s each tick; the car ends on its wheels', async () => {
    for (const side of [1, -1]) {
      const free = await pushed(side, false), held = await pushed(side, true);
      expect(free.roll, `side ${side}, alone`).toBeGreaterThan(1.3); // the wheels alone take it down slower
      expect(held.roll, `side ${side}, beside a box`).toBeLessThan(free.roll - 0.25);
      expect(held.upright, `side ${side}`).toBeGreaterThan(0.95);
      expect(free.upright, `side ${side}`).toBeGreaterThan(0.95);
    }
  }, 60_000);
});
