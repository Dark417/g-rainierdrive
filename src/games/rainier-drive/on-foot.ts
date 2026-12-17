// P11-F2-T2: the rules for getting in and out of the car: how near, how slow, and where the person may stand.
import type { Scene } from '../../engine/core';
import type { Pose, Vec3 } from '../../engine/sim';
import type { NpcVehicle } from '../../engine/traffic';
import { DEFAULT_CAR_PHYSICS, DEFAULT_CHARACTER, type VehicleState } from '../../engine/vehicle';
import type { Corridor } from '../../engine/world';

/** Gets in and out (`Scene.getInOut`). */
export const IN_OUT_KEY = 'KeyE';
export const GET_IN_M = 3; // m from the middle of the car
export const GET_OUT_SPEED = 2; // m/s
/** Height of the person's origin over the ground it stands on (the controller keeps 2 cm). */
export const PERSON_HEIGHT = DEFAULT_CHARACTER.height / 2 + 0.02;
const GAP = 0.3; // m between the person and the car
const STEP_UP = 0.6; // m the ground beside the car may lie above or below the car's own
const R = DEFAULT_CHARACTER.radius;

/** Whether the person could get in now. */
export function canGetIn(scene: Scene): boolean {
  if (!scene.car || scene.active !== scene.person) return false;
  const a = scene.person!.state().pose.position, b = scene.car.state().pose.position;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < GET_IN_M;
}

/** How far from the car the game starts on foot, m. */
export const START_M = { near: 12, far: 28 };

/**
 * Where the game starts on foot: the place on a sidewalk nearest to `goal` (the Space Needle) among those START_M from
 * the car, on its level and in a straight line to it without a wall, facing the car; null when there is none.
 */
export function startSpot(car: Pose, corridor: Corridor, goal: Vec3): Pose | null {
  const c = car.position;
  let best: { p: Vec3; d: number } | null = null;
  for (let r = START_M.near; r <= START_M.far; r += 2) {
    for (let k = 0; k < 72; k++) {
      const a = (k * Math.PI) / 36, p = { x: c.x + r * Math.sin(a), y: c.y, z: c.z - r * Math.cos(a) };
      const d = Math.hypot(p.x - goal.x, p.z - goal.z);
      if (best && d >= best.d) continue;
      if (!corridor.contains(p, R + 0.2) || corridor.onRoad?.(p) !== false) continue;
      const h = corridor.surfaceHeight(p)!;
      let open = Math.abs(h - c.y) < 3;
      for (let s = 1; s < r && open; s++) open = corridor.contains({ x: p.x + ((c.x - p.x) * s) / r, y: h + PERSON_HEIGHT + ((c.y - h - PERSON_HEIGHT) * s) / r, z: p.z + ((c.z - p.z) * s) / r });
      if (open) best = { p: { ...p, y: h + PERSON_HEIGHT }, d };
    }
  }
  if (!best) return null;
  const h = Math.atan2(c.x - best.p.x, -(c.z - best.p.z));
  return { position: best.p, rotation: { x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) } };
}

/** Whether `p` is inside the box `half` (plus `grow` m) of something at `at` with this heading. */
function inBox(p: Vec3, at: Vec3, heading: number, half: { x: number; z: number }, grow: number): boolean {
  const dx = p.x - at.x, dz = p.z - at.z, s = Math.sin(heading), c = Math.cos(heading);
  return Math.abs(dx * c + dz * s) < half.x + grow && Math.abs(dx * s - dz * c) < half.z + grow && Math.abs(p.y - at.y) < 2.5;
}

/** Whether a person at `p` would stand in the car parked at `car`. */
export function inParkedCar(p: Vec3, { position, rotation: q }: Pose): boolean {
  const heading = Math.atan2(-2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)), half = DEFAULT_CAR_PHYSICS.halfExtents;
  return inBox(p, position, heading, half, R + 0.1);
}

/**
 * Where the person stands after getting out: beside the driver's door (left), else on the other side, else behind the
 * car, else in front of it; null when none is free. Free: inside the corridor on the same level, with no wall between
 * it and the car, and not in an NPC vehicle.
 */
export function exitSpot(car: VehicleState, corridor: Corridor, npcs: readonly NpcVehicle[]): Pose | null {
  const { x, y, z } = car.pose.position, s = Math.sin(car.heading), c = Math.cos(car.heading);
  const ground = corridor.surfaceHeight({ x, y, z });
  if (ground === null) return null;
  const half = DEFAULT_CAR_PHYSICS.halfExtents, side = half.x + R + GAP, end = half.z + R + GAP;
  for (const [right, ahead] of [[-side, 0], [side, 0], [0, -end], [0, end]]) {
    const at = (u: number): Vec3 => ({ x: x + (c * right + s * ahead) * u, y: ground + PERSON_HEIGHT, z: z + (s * right - c * ahead) * u });
    const p = at(1);
    if (![0.25, 0.5, 0.75].every((u) => corridor.contains(at(u))) || !corridor.contains(p, R + 0.1)) continue;
    const h = corridor.surfaceHeight(p);
    if (h === null || Math.abs(h - ground) > STEP_UP) continue;
    if (npcs.some((v) => inBox(p, v.position, v.heading, { x: v.visualSize[0] / 2, z: v.visualSize[2] / 2 }, R + 0.1))) continue;
    return { position: { ...p, y: h + PERSON_HEIGHT }, rotation: { x: 0, y: Math.sin(-car.heading / 2), z: 0, w: Math.cos(-car.heading / 2) } };
  }
  return null;
}
