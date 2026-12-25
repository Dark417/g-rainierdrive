// P13-F0-T1: a car on the ground that something sets rolling fast (two NPC boxes pinched it on Aurora Avenue in the P7
// Bellingham drive, 1.7 rad/s, and it went on over onto its side) has that roll damped down to ROLL_FREE in car.ts.
import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { createPhysicsWorld } from '../../src/engine/sim';
import { createCar } from '../../src/engine/vehicle';
import { carPhysics } from '../../src/games/rainier-drive';

describe('car roll on the ground (P13-F0-T1)', () => {
  it('a roll of 2 rad/s from a push is cut by a third of what is over 0.5 rad/s each tick, and the car ends on its wheels', async () => {
    const physics = await createPhysicsWorld();
    try {
      physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 300, y: 0.5, z: 300 });
      const car = createCar(physics, carPhysics);
      let body: RAPIER.RigidBody | null = null;
      (physics.raw as RAPIER.World).forEachRigidBody((b) => { if (b.isDynamic()) body = b; });
      const back = () => {
        const q = body!.rotation();
        return { x: 2 * (q.x * q.z + q.w * q.y), y: 2 * (q.y * q.z - q.w * q.x), z: 1 - 2 * (q.x * q.x + q.y * q.y) };
      };
      for (const side of [1, -1]) {
        car.spawn({ position: { x: 0, y: 0.9, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 7);
        let rollAfter = 0;
        for (let i = 0; i < 180; i++) {
          car.applyInput({ throttle: 1, brake: 0, steer: -0.4 * side, handbrake: 0 });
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
            rollAfter = Math.abs(w.x * b.x + w.y * b.y + w.z * b.z);
          }
        }
        expect(rollAfter, `side ${side}`).toBeLessThan(1.25); // without the damping 1.41: the wheels alone take it down slower
        expect(car.state().upright, `side ${side}`).toBeGreaterThan(0.95);
      }
      car.dispose();
    } finally {
      physics.dispose();
    }
  });
});
