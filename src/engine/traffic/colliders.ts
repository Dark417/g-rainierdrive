// Tasks P4-2: Design Doc D7 kinematic collider pool for the nearest NPC vehicles around the player (F8.5).
import type { KinematicBoxHandle, PhysicsWorld, Vec3 } from '../sim';
import type { NpcVehicle } from './vehicles';

/** What `sync` remembers between ticks: cars without a box, and each car's last position relative to the player. JSON-safe. */
export interface TrafficColliderSnapshot {
  ghosts: number[];
  lastRel: { id: number; x: number; z: number }[];
}

export interface TrafficColliderPool {
  /** Updates the pool to match the nearest NPCs within range; unused boxes are parked far below ground. */
  sync(vehicles: readonly NpcVehicle[], playerPos: Vec3): void;
  activeCount(): number;
  /** Deep copy of the jump history (F9 replay, review PR12 round 6 finding 4). */
  snapshot(): TrafficColliderSnapshot;
  /** Replaces the jump history; null forgets it, so the next `sync` sees no jump. Boxes move at the next `sync`. */
  restore(s: TrafficColliderSnapshot | null): void;
  dispose(): void;
}

const PARKED: Vec3 = { x: 0, y: -1000, z: 0 };
// Tall zero-friction box (bottom y-0.5, top y+2.2) matches corridor wall contact behavior so sloped hits never wedge or flip the car.
const NPC_HALF: Vec3 = { x: 0.88, y: 1.35, z: 2.2 };
/** A motorcycle's: narrower and shorter, the same height. */
const BIKE_HALF: Vec3 = { x: 0.4, y: NPC_HALF.y, z: 1.05 };
const NPC_CENTER_Y_OFFSET = 0.85;
const ACTIVE_RADIUS_SQ = 90 * 90;
/** The player's middle inside the NPC's box: no contact leads there, only a spawn. A box would throw the player out, so there is none. */
const inside = (v: NpcVehicle, dx: number, dz: number): boolean => {
  const half = v.body === 'motorcycle' ? BIKE_HALF : NPC_HALF, s = Math.sin(v.heading), c = Math.cos(v.heading);
  return Math.abs(dx * c + dz * s) < half.x && Math.abs(dx * s - dz * c) < half.z;
};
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
  const narrow: boolean[] = []; // the slot's box has a motorcycle's size
  for (let i = 0; i < maxColliders; i++) {
    pool.push(physics.addKinematicBox(PARKED, NPC_HALF, { friction: 0 }));
    slotOwner.push(null);
    narrow.push(false);
  }
  /** Puts slot `i` where the NPC is, in the NPC's size: the same id can have another body after a restored snapshot. */
  const place = (i: number, npc: NpcVehicle): void => {
    const bike = npc.body === 'motorcycle';
    if (bike !== narrow[i]) pool[i].setHalfExtents((narrow[i] = bike) ? BIKE_HALF : NPC_HALF);
    pool[i].setPose({ x: npc.position.x, y: npc.position.y + NPC_CENTER_Y_OFFSET, z: npc.position.z }, npc.heading);
  };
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
        if (d2 <= ACTIVE_RADIUS_SQ && !inside(v, dx, dz)) near.push({ v, d2 });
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
          place(i, wanted.get(id)!);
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
          place(i, npc);
        } else {
          pool[i].setPose(PARKED, 0);
        }
      }
      active = chosen.length;
    },
    activeCount: () => active,
    snapshot: () => ({ ghosts: [...ghosts], lastRel: [...lastRel].map(([id, r]) => ({ id, x: r.x, z: r.z })) }),
    restore(s) {
      ghosts.clear();
      for (const id of s?.ghosts ?? []) ghosts.add(id);
      lastRel = new Map((s?.lastRel ?? []).map((r) => [r.id, { x: r.x, z: r.z }]));
    },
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
