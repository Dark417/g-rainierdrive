// P11-F1: a person on foot. A capsule moved by Rapier's character controller: it slides along walls, steps over a curb
// and stays on the ground downhill; its fall speed is ours.
import RAPIER from '@dimforge/rapier3d-compat';
import { SIM_DT } from '../core';
import type { PhysicsWorld } from '../sim';
import type { Vehicle, VehicleState } from './car';

export interface CharacterSpec {
  radius: number;
  height: number; // m, feet to crown
  walkSpeed: number; // m/s
  runSpeed: number; // m/s
  accel: number; // m/s^2, for starting, stopping and changing direction
  turnRate: number; // radians per second
  stepHeight: number; // m it climbs without a jump: a curb
}

export const DEFAULT_CHARACTER: CharacterSpec = { radius: 0.3, height: 1.75, walkSpeed: 1.5, runSpeed: 5, accel: 20, turnRate: 10, stepHeight: 0.25 };

/** Gap (m) the controller keeps to everything, so that it never starts a move inside a wall. */
const SKIN = 0.02;
/**
 * How far the controller pushes off a surface it slides on (Rapier's default is 1e-4). On the ground the snap alone holds
 * the person down: a small downward push on top of it ate the gap, and one step in five came out with no movement.
 * Measured over 19,200 steps on a trimesh: 2 short steps with this pair.
 */
const NUDGE = 1e-3;
const GRAVITY = 9.81;
const MAX_FALL = 20; // m/s
const MAX_SLOPE = (50 * Math.PI) / 180;

/** `state().pose.position` is the middle of the body: the feet are `height / 2` (and a 2 cm gap) below it. */
export function createCharacter(world: PhysicsWorld, spec: CharacterSpec = DEFAULT_CHARACTER): Vehicle {
  const raw = world.raw as RAPIER.World;
  const body = raw.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  const collider = raw.createCollider(RAPIER.ColliderDesc.capsule(spec.height / 2 - spec.radius, spec.radius), body);
  const ctrl = raw.createCharacterController(SKIN);
  ctrl.setMaxSlopeClimbAngle(MAX_SLOPE);
  ctrl.setMinSlopeSlideAngle(MAX_SLOPE);
  ctrl.enableAutostep(spec.stepHeight, 0.1, false);
  ctrl.enableSnapToGround(spec.stepHeight);
  ctrl.setNormalNudgeFactor(NUDGE);

  let heading = 0;
  let vx = 0, vz = 0, fall = 0; // the speed it wants, and its fall speed (positive = down)
  let onGround = false;
  let st = read(0, 0);

  function read(mx: number, mz: number): VehicleState {
    const p = body.translation();
    return {
      pose: { position: { x: p.x, y: p.y, z: p.z }, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } },
      velocity: { x: mx, y: onGround ? 0 : -fall, z: mz },
      speed: mx * Math.sin(heading) - mz * Math.cos(heading),
      heading,
      onGround,
      upright: 1,
    };
  }

  return {
    kind: 'character',
    topSpeed: spec.runSpeed,
    spawn(pose, forwardSpeed = 0) {
      const q = pose.rotation;
      heading = Math.atan2(-2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
      body.setTranslation(pose.position, true);
      raw.propagateModifiedBodyPositionsToColliders(); // the controller asks where the collider is, before the next step moves it there
      const v = finite(forwardSpeed);
      vx = Math.sin(heading) * v;
      vz = -Math.cos(heading) * v;
      fall = 0;
      onGround = false;
      st = read(vx, vz);
    },
    applyInput(input) {
      // Forward and sideways, seen along `look`; both keys together are not faster than one.
      const look = Number.isFinite(input.look) ? input.look! : heading;
      let f = clamp(input.throttle) - clamp(input.brake), r = clamp(input.steer);
      const size = Math.hypot(f, r);
      if (size > 1) { f /= size; r /= size; }
      const top = finite(input.run ?? 0) > 0 ? spec.runSpeed : spec.walkSpeed;
      const wx = (Math.sin(look) * f + Math.cos(look) * r) * top, wz = (-Math.cos(look) * f + Math.sin(look) * r) * top;
      const dx = wx - vx, dz = wz - vz, d = Math.hypot(dx, dz), step = spec.accel * SIM_DT;
      const k = d > step ? step / d : 1;
      vx += dx * k;
      vz += dz * k;
      if (size > 1e-3) {
        const off = wrap(Math.atan2(wx, -wz) - heading), turn = spec.turnRate * SIM_DT;
        heading = wrap(heading + Math.max(-turn, Math.min(turn, off)));
      }
      fall = onGround ? 0 : Math.min(MAX_FALL, fall + GRAVITY * SIM_DT);
      ctrl.computeColliderMovement(collider, { x: vx * SIM_DT, y: -fall * SIM_DT, z: vz * SIM_DT });
      const m = ctrl.computedMovement(), p = body.translation();
      onGround = ctrl.computedGrounded();
      body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
      st = read(m.x / SIM_DT, m.z / SIM_DT);
    },
    postStep() {
      st = { ...st, pose: { ...st.pose, position: { ...body.translation() } } };
    },
    state: () => st,
    motion: () => ({ vx, vz, fall, onGround }),
    setMotion(to) {
      ({ vx, vz, fall, onGround } = to);
      st = read(vx, vz);
    },
    dispose() {
      raw.removeCharacterController(ctrl);
      raw.removeRigidBody(body);
    },
  };
}

function clamp(x: number): number {
  return Math.max(-1, Math.min(1, finite(x)));
}
/** Non-finite input (NaN, Infinity) counts as 0. */
function finite(x: number): number {
  return Number.isFinite(x) ? x : 0;
}
function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
