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
// Tall zero-friction box (bottom y-0.5, top y+2.2) matches corridor wall contact behavior so sloped hits never wedge or flip the car.
const NPC_HALF: Vec3 = { x: 0.88, y: 1.35, z: 2.2 };
const NPC_CENTER_Y_OFFSET = 0.85;
const ACTIVE_RADIUS_SQ = 90 * 90;
const DEEP_OVERLAP_SQ = 1.4 * 1.4;
/**
 * An NPC whose position relative to the player moves more than JUMP_M between two syncs has jumped: past a junction
 * the lane pose moves sideways by the change in lane offset (5.9 m from a wide road onto a one-lane one). A box that
 * jumps to within GHOST_CLEAR_M of the player can land inside the player's car, which then stopped dead and sank
 * through the road (P9 endurance, PR #12). Such an NPC gets no box until it is GHOST_CLEAR_M away. Normal driving moves
 * the relative position under 1.5 m per tick (both cars at 45 m/s).
 */
const JUMP_M = 2.5;
const GHOST_CLEAR_M = 5;

/** Allocates a fixed pool of `maxColliders` kinematic boxes so colliding with nearby NPCs blocks the player (D7). */
export function createTrafficColliders(physics: PhysicsWorld, maxColliders = 12): TrafficColliderPool {
  const pool: KinematicBoxHandle[] = [];
  const slotOwner: (number | null)[] = [];
  for (let i = 0; i < maxColliders; i++) {
    pool.push(physics.addKinematicBox(PARKED, NPC_HALF, { friction: 0 }));
    slotOwner.push(null);
  }
  let active = 0;
  let lastRel = new Map<number, { x: number; z: number }>();
  const ghosts = new Set<number>();

  return {
    sync(vehicles, playerPos) {
      const near: { v: NpcVehicle; d2: number }[] = [];
      const rel = new Map<number, { x: number; z: number }>();
      for (const v of vehicles) {
        const dx = v.position.x - playerPos.x;
        const dz = v.position.z - playerPos.z;
        const d2 = dx * dx + dz * dz;
        rel.set(v.id, { x: dx, z: dz });
        const before = lastRel.get(v.id);
        if (before && Math.hypot(dx - before.x, dz - before.z) > JUMP_M && d2 < GHOST_CLEAR_M * GHOST_CLEAR_M) ghosts.add(v.id);
        else if (ghosts.has(v.id) && d2 >= GHOST_CLEAR_M * GHOST_CLEAR_M) ghosts.delete(v.id);
        if (ghosts.has(v.id)) continue;
        if (d2 <= ACTIVE_RADIUS_SQ && d2 >= DEEP_OVERLAP_SQ) near.push({ v, d2 });
      }
      for (const id of ghosts) if (!rel.has(id)) ghosts.delete(id);
      lastRel = rel;
      near.sort((a, b) => a.d2 - b.d2);
      const chosen = near.slice(0, pool.length);
      const wanted = new Map<number, NpcVehicle>();
      for (const item of chosen) wanted.set(item.v.id, item.v);

      // Keep existing slots for NPCs that remain in the nearest set; free slots whose NPCs left.
      const assigned = new Set<number>();
      for (let i = 0; i < pool.length; i++) {
        const id = slotOwner[i];
        if (id !== null && wanted.has(id)) {
          const npc = wanted.get(id)!;
          pool[i].setPose({ x: npc.position.x, y: npc.position.y + NPC_CENTER_Y_OFFSET, z: npc.position.z }, npc.heading);
          assigned.add(id);
        } else {
          slotOwner[i] = null;
        }
      }

      // Assign newly entered NPCs to free slots; park remaining unused slots.
      const unassigned = chosen.filter((item) => !assigned.has(item.v.id));
      let u = 0;
      for (let i = 0; i < pool.length; i++) {
        if (slotOwner[i] !== null) continue;
        if (u < unassigned.length) {
          const npc = unassigned[u++].v;
          slotOwner[i] = npc.id;
          pool[i].setPose({ x: npc.position.x, y: npc.position.y + NPC_CENTER_Y_OFFSET, z: npc.position.z }, npc.heading);
        } else {
          pool[i].setPose(PARKED, 0);
        }
      }
      active = chosen.length;
    },
    activeCount: () => active,
    dispose() {
      for (const b of pool) b.remove();
      pool.length = 0;
      slotOwner.length = 0;
      lastRel.clear();
      ghosts.clear();
      active = 0;
    },
  };
}
