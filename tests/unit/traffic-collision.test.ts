// Tasks P4-2: unit tests for kinematic NPC collision blocking (Design Doc D7, F8.5).
import { describe, expect, it } from 'vitest';
import { createPhysicsWorld } from '../../src/engine/sim';
import { createTrafficColliders, type NpcVehicle } from '../../src/engine/traffic';
import { createCar } from '../../src/engine/vehicle';
import { carPhysics } from '../../src/games/rainier-drive';

describe('traffic kinematic collider pool (P4-2, D7, F8.5)', () => {
  it('blocks the player car on impact with a nearby NPC and releases when the NPC clears', async () => {
    const physics = await createPhysicsWorld();
    try {
      physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 100, y: 0.5, z: 100 });
      const car = createCar(physics, carPhysics);
      const pool = createTrafficColliders(physics, 4);

      const npc: NpcVehicle = {
        id: 1, edgeId: 0, dir: 1, lane: 0,
        position: { x: 0, y: 0, z: -15 }, heading: 0, speed: 0, color: 0xcc3333, modelId: 'generic', body: 'sedan' as const, visualSize: [1.85, 1.45, 4.5] as [number, number, number],
      };
      car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 0);
      pool.sync([npc], { x: 0, y: 1, z: 0 });
      expect(pool.activeCount()).toBe(1);
      physics.step();

      let minZ = 0;
      for (let i = 0; i < 150; i++) {
        pool.sync([npc], car.state().pose.position);
        car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
        physics.step();
        car.postStep();
        minZ = Math.min(minZ, car.state().pose.position.z);
      }
      expect(minZ).toBeGreaterThan(-19);
      expect(minZ).toBeLessThan(-9);

      // Move NPC out of range -> pool parks collider and car can drive through freely
      pool.sync([], car.state().pose.position);
      expect(pool.activeCount()).toBe(0);
      for (let i = 0; i < 120; i++) {
        car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
        physics.step();
        car.postStep();
      }
      expect(car.state().pose.position.z).toBeLessThan(-25);

      pool.dispose();
      car.dispose();
    } finally {
      physics.dispose();
    }
  });

  it('never imparts railgun velocity when a collider slot moves next to a moving car', async () => {
    const physics = await createPhysicsWorld();
    try {
      physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 100, y: 0.5, z: 100 });
      const car = createCar(physics, carPhysics);
      const pool = createTrafficColliders(physics, 1);

      const farNpc: NpcVehicle = {
        id: 1, edgeId: 0, dir: 1, lane: 0,
        position: { x: 0, y: 0, z: -80 }, heading: 0, speed: 0, color: 0x3366cc, modelId: 'generic', body: 'sedan' as const, visualSize: [1.85, 1.45, 4.5] as [number, number, number],
      };
      const nearNpc: NpcVehicle = {
        id: 2, edgeId: 0, dir: 1, lane: 0,
        position: { x: 0, y: 0, z: -6 }, heading: 0, speed: 0, color: 0xcc3333, modelId: 'generic', body: 'sedan' as const, visualSize: [1.85, 1.45, 4.5] as [number, number, number],
      };
      car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 15);
      pool.sync([farNpc], car.state().pose.position);
      physics.step();

      // Reassign the single pool slot from -80 m to -6 m right in front of the player car
      let maxSpeed = 0;
      for (let i = 0; i < 60; i++) {
        pool.sync([nearNpc], car.state().pose.position);
        car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
        physics.step();
        car.postStep();
        const v = car.state().velocity;
        maxSpeed = Math.max(maxSpeed, Math.hypot(v.x, v.y, v.z));
      }
      expect(maxSpeed).toBeLessThan(36);

      pool.dispose();
      car.dispose();
    } finally {
      physics.dispose();
    }
  });

  it('gives no box to an NPC that jumped next to the player until it is 5 m away (Fix #12, P9 endurance)', async () => {
    const physics = await createPhysicsWorld();
    try {
      const pool = createTrafficColliders(physics, 2);
      const player = { x: 0, y: 1, z: 0 };
      const npc = (x: number, z: number): NpcVehicle => ({
        id: 1, edgeId: 0, dir: 1, lane: 0,
        position: { x, y: 0, z }, heading: 0, speed: 0, color: 0xcc3333, modelId: 'generic', body: 'sedan' as const, visualSize: [1.85, 1.45, 4.5] as [number, number, number],
      });
      pool.sync([npc(6, -1)], player); // beside the player, one lane over
      expect(pool.activeCount()).toBe(1);
      pool.sync([npc(0.5, -2.5)], player); // lane pose jumped 5.6 m sideways onto the player's car
      expect(pool.activeCount()).toBe(0);
      pool.sync([npc(0.5, -3.5)], player); // still overlapping: still no box
      expect(pool.activeCount()).toBe(0);
      pool.sync([npc(0.5, -6)], player); // clear of the car: the box is back
      expect(pool.activeCount()).toBe(1);
      pool.sync([npc(0.5, -6.5)], player);
      expect(pool.activeCount()).toBe(1);
      pool.dispose();
    } finally {
      physics.dispose();
    }
  });

  it('a pool restored from a snapshot keeps the car without a box and sees the same next jump (review PR12 round 6, F9 replay)', async () => {
    const physics = await createPhysicsWorld();
    try {
      const player = { x: 0, y: 1, z: 0 };
      const npc = (id: number, x: number, z: number): NpcVehicle => ({
        id, edgeId: 0, dir: 1, lane: 0,
        position: { x, y: 0, z }, heading: 0, speed: 0, color: 0xcc3333, modelId: 'generic', body: 'sedan' as const, visualSize: [1.85, 1.45, 4.5] as [number, number, number],
      });
      const a = createTrafficColliders(physics, 4);
      a.sync([npc(1, 6, -1), npc(2, -6, 1)], player);
      a.sync([npc(1, 0.5, -2.5), npc(2, -6, 1)], player); // car 1 jumped onto the player: no box
      expect(a.activeCount()).toBe(1);
      const snap = JSON.parse(JSON.stringify(a.snapshot()));

      const b = createTrafficColliders(physics, 4);
      b.sync([npc(1, 40, 0)], player); // other traffic before the replay: its history must not count
      b.restore(snap);
      b.sync([npc(1, 0.5, -2.6), npc(2, -0.5, 2.5)], player); // car 2 jumps in the first replayed tick
      a.sync([npc(1, 0.5, -2.6), npc(2, -0.5, 2.5)], player);
      expect(a.activeCount()).toBe(0);
      expect(b.activeCount()).toBe(0);
      expect(b.snapshot()).toEqual(a.snapshot());

      b.restore(null); // no history (a snapshot without it): no jump, both get a box
      b.sync([npc(1, 0.5, -2.6), npc(2, -0.5, 2.5)], player);
      expect(b.activeCount()).toBe(2);
      a.dispose();
      b.dispose();
    } finally {
      physics.dispose();
    }
  });
});
