// Tasks P4-2: Design Doc D7 kinematic collider pool for the nearest NPC vehicles around the player (F8.5).
import type { KinematicBoxHandle, PhysicsWorld, Vec3 } from '../sim';
import type { NpcVehicle } from './vehicles';

export interface TrafficColliderPool {
  /** Updates the pool to match the nearest NPCs within range; unused boxes are parked far below ground. */
  sync(vehicles: readonly NpcVehicle[], playerPos: Vec3): void;
  activeCount(): number;
  dispose(): void;
}

const PARKED: Vec3 = { x: 0, y: -1000, z: 0 };
const NPC_HALF: Vec3 = { x: 0.9, y: 0.72, z: 2.25 };
const NPC_CENTER_Y_OFFSET = 0.75;
const ACTIVE_RADIUS_SQ = 90 * 90;

/** Allocates a fixed pool of `maxColliders` kinematic boxes so colliding with nearby NPCs blocks the player (D7). */
export function createTrafficColliders(physics: PhysicsWorld, maxColliders = 12): TrafficColliderPool {
  const pool: KinematicBoxHandle[] = [];
  for (let i = 0; i < maxColliders; i++) {
    pool.push(physics.addKinematicBox(PARKED, NPC_HALF, { friction: 0.05 }));
  }
  let active = 0;

  return {
    sync(vehicles, playerPos) {
      const near: { v: NpcVehicle; d2: number }[] = [];
      for (const v of vehicles) {
        const dx = v.position.x - playerPos.x;
        const dz = v.position.z - playerPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 <= ACTIVE_RADIUS_SQ) near.push({ v, d2 });
      }
      near.sort((a, b) => a.d2 - b.d2);
      const count = Math.min(pool.length, near.length);
      active = count;
      for (let i = 0; i < count; i++) {
        const npc = near[i].v;
        pool[i].setPose({ x: npc.position.x, y: npc.position.y + NPC_CENTER_Y_OFFSET, z: npc.position.z }, npc.heading);
      }
      for (let i = count; i < pool.length; i++) {
        pool[i].setPose(PARKED, 0);
      }
    },
    activeCount: () => active,
    dispose() {
      for (const b of pool) b.remove();
      pool.length = 0;
      active = 0;
    },
  };
}
