// Raycast car on Rapier's DynamicRayCastVehicleController (Design Doc 4.3, Tasks.md P0-4).
import RAPIER from '@dimforge/rapier3d-compat';
import { SIM_DT, type ControlInput } from '../core';
import type { PhysicsWorld, Pose, Vec3 } from '../sim';

export interface VehicleState {
  pose: Pose;
  velocity: Vec3;
  speed: number; // m/s along the nose, positive = forward
  heading: number; // radians, 0 = north (-z), clockwise positive
  onGround: boolean;
  upright: number; // dot(car up, world up), 1 = upright
  /** Motorcycles and the paraglider: how far it leans into its turn, radians, positive = to the right. For the picture: the body itself stays upright. */
  lean?: number;
}

export interface Vehicle {
  readonly kind: 'car' | 'character' | 'paraglider' | 'aircraft';
  /** Forward top speed in m/s of this vehicle's spec; the speed-cap invariant reads it. */
  readonly topSpeed: number;
  /** `forwardSpeed`: initial speed in m/s along the nose (negative = backwards). */
  spawn(pose: Pose, forwardSpeed?: number): void;
  /** Once per physics step, before world.step(). */
  applyInput(input: ControlInput): void;
  /** After world.step(). */
  postStep(): void;
  state(): VehicleState;
  dispose(): void;
  /** Cars: stands fixed at `pose`, a solid obstacle that nothing moves and that needs no ground under it; null lets it go, at rest (P11). */
  hold?(pose: Pose | null): void;
  /** A person: what `spawn` does not set. A recording that begins in the middle of a run needs it (F9). */
  motion?(): CharacterMotion;
  setMotion?(to: CharacterMotion): void;
}

/** The wanted speed on the map (m/s), the fall speed (positive = down) and whether the feet are on the ground. */
export interface CharacterMotion { vx: number; vz: number; fall: number; onGround: boolean }

/** The one physics spec every car shares (Design Doc 6). Forces in newtons, totals for the whole car. */
export interface CarPhysicsSpec {
  massKg: number;
  halfExtents: Vec3; // body box; x = half width, y = half height, z = half length (collider = its lower half, rounded)
  wheelRadius: number;
  suspensionRest: number;
  suspensionStiffness: number; // per kg of chassis mass (Rapier convention)
  suspensionDamping: number; // per kg of chassis mass, used for compression and relaxation
  engineForce: number; // N at the wheels, all four driven
  brakeForce: number; // N, all four wheels
  handbrakeForce: number; // N, rear wheels only
  maxSteer: number; // radians at low speed
  steerAtTopSpeed: number; // fraction of maxSteer left at topSpeed, 0..1
  steerRate: number; // radians per second the front wheels can turn (lock to lock = 2 * maxSteer / steerRate)
  topSpeed: number; // m/s
  drag: number; // N per (m/s)^2
  rollingResistance: number; // N, opposes rolling when no pedal is pressed
  /**
   * A motorcycle (P10-F11): four wheel rays close together in place of the car's, at these distances (m) from its middle,
   * and a body that is held upright, for nothing else would on so narrow a track. `maxLean` in radians.
   */
  bike?: { wheelX: number; wheelZ: number; maxLean: number };
}

/** Tuned default, the single source for the game's `carPhysics` (P0-5 re-exports it). Values measured in tests/unit/car.test.ts. */
export const DEFAULT_CAR_PHYSICS: CarPhysicsSpec = {
  massKg: 1500,
  halfExtents: { x: 0.9, y: 0.75, z: 2.3 },
  wheelRadius: 0.35,
  suspensionRest: 0.3,
  suspensionStiffness: 30,
  suspensionDamping: 4,
  engineForce: 5000,
  brakeForce: 11000,
  handbrakeForce: 6000,
  maxSteer: 0.55,
  steerAtTopSpeed: 0.05,
  steerRate: 3,
  topSpeed: 30,
  drag: 0.4,
  rollingResistance: 700,
};

/**
 * Edge radius of the chassis collider, m. Measured on the real corridor, wall hits at 30 m/s: 0.29 to 0.37 gave 0 flips
 * (3000 or 6000 hits each), 0.2 gave 656 and 0.25 gave 246 in 6000, 0.27 one in 3000; keep it at 0.3 or above and under
 * halfExtents.y / 2.
 */
const CHASSIS_ROUND = 0.35;

/**
 * Tyre grip: the most a wheel's combined forward and side force can be, per newton of its suspension force (Rapier's
 * friction slip; its default 10.5 was in use until P1-16). Pinned side-on against a wall at full lock the car cannot
 * yaw, so the steered tyres' slip never drops and their side force rose to that limit: about 70 kN (5 g) on the outer
 * front wheel pulling the car into the wall, which rolled it over the outer wheels (playtest P1 round 2 F7). Free
 * driving needs about 3 g at most in total, since the car turns with its tyres. Measured, 300 full-lock grinds from
 * junctions at 25 and 30 m/s: 10.5 flipped 29 and 35 times, 9 flipped 5 and 2, 8 and below none; 5 leaves free driving
 * nearly unchanged (full-lock circles end within 3 m and 0.03 rad of where 10.5 put them).
 */
const TYRE_GRIP = 5;

/**
 * Damping of the car's turning while no wheel touches the ground, 1/s. Seattle's streets bend by up to 25 % where they
 * cross another one: at 20 m/s the car leaves the ground there with its nose or a side still turning, and came down on
 * it (P2 lap, 5th Avenue, 2026-12-15). 0 rolled over in the drives of car-air.test.ts; with 3 nothing gets below 0.73 upright.
 */
const AIR_DAMPING = 3;

/**
 * A car on the ground that touches an NPC box while rolling fast, or did in the last ROLL_HOLD ticks, rolls (about its length)
 * freely up to ROLL_FREE rad/s; above it the extra is damped at ROLL_DAMPING 1/s. Pinched between two NPC boxes
 * (kinematic, they never give way) on Aurora Avenue at 7 m/s, the push from both sides set the car rolling at 1.7 rad/s,
 * and it went on over onto its side after the boxes had let go (P7 Bellingham drive with 1 km road squares,
 * P13-F0-T1). Only there: kerbs and the sidewalk roll a car as fast, and their bumps are part of how it slows there.
 */
const ROLL_FREE = 0.5;
const ROLL_DAMPING = 20;
const ROLL_HOLD = 60;

/** A motorcycle comes upright at this rate, 1/s, and its lean follows its turn at this one. */
const BIKE_UPRIGHT = 10;
const BIKE_LEAN = 6;
/** Damping of its nose going up and down, 1/s: half as long as a car, it was thrown over backwards by a bump on 5th Avenue at 22 m/s. */
const BIKE_PITCH = 8;

/** A wheel ray hit on a face whose normal has a smaller world-up part (steeper than 60 degrees) is not ground. */
const MIN_GROUND_NORMAL_Y = 0.5;

/** Reverse top speed (planner convention 4). */
export const REVERSE_TOP_SPEED = 8;
/** Below this forward speed, a held brake (with no throttle) drives backwards. */
const REVERSE_BELOW = 0.5;

export function createCar(world: PhysicsWorld, spec: CarPhysicsSpec): Vehicle {
  const raw = world.raw as RAPIER.World;
  const h = spec.halfExtents;

  // Chassis: the collider carries no mass. The collider is the lower half of the body box and the mass sits at its
  // centre, low enough that the car cannot roll over in turns, and level with every wall contact: with the mass at the
  // box bottom a full-speed wall hit 1.5 m above it spun the car nose-up at ~10 rad/s, the box corner struck the ground
  // and launched it over (playtest P1 F2).
  const comY = -h.y / 2;
  const body = raw.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setCcdEnabled(true)
      .setCanSleep(false)
      .setAdditionalMassProperties(
        spec.massKg,
        { x: 0, y: comY, z: 0 },
        {
          x: (spec.massKg / 12) * (4 * h.y * h.y + 4 * h.z * h.z),
          y: (spec.massKg / 12) * (4 * h.x * h.x + 4 * h.z * h.z),
          z: (spec.massKg / 12) * (4 * h.x * h.x + 4 * h.y * h.y),
        },
        { x: 0, y: 0, z: 0, w: 1 },
      ),
  );
  // Rounded edges (radius CHASSIS_ROUND): a sharp box corner caught the end face of the next wall box at the seams of
  // the compound wall collider and stopped a sliding car dead (playtest P1 F2 follow-up, Requirements F5.3).
  const r = CHASSIS_ROUND;
  const chassis = raw.createCollider(RAPIER.ColliderDesc.roundCuboid(h.x - r, h.y / 2 - r, h.z - r, r).setTranslation(0, comY, 0).setDensity(0).setFriction(0.3).setRestitution(0), body);

  // Rapier sets the mass only in the next physics step; the first applyInput runs the controller before it. With a
  // wheel already on the road, a mass of 0 made its impulse NaN and Rapier disabled the body for good (Fix #26: the car
  // stood still at the start once the road heights there changed by 0.1 m).
  body.recomputeMassPropertiesFromColliders();
  const wx = spec.bike?.wheelX ?? h.x - 0.1;
  const wz = spec.bike?.wheelZ ?? h.z - 0.9;
  const wy = -h.y + 0.45;
  // Order: front-left, front-right, rear-left, rear-right. Front is -z.
  const wheels: Vec3[] = [
    { x: -wx, y: wy, z: -wz },
    { x: wx, y: wy, z: -wz },
    { x: -wx, y: wy, z: wz },
    { x: wx, y: wy, z: wz },
  ];
  /** A new controller: wheels at rest, no rotation, impulse or suspension state from earlier steps. */
  function createController(): RAPIER.DynamicRayCastVehicleController {
    const c = raw.createVehicleController(body);
    c.indexUpAxis = 1;
    c.setIndexForwardAxis = 2; // +z local; the nose is -z, so drive forces are negated below
    for (let i = 0; i < 4; i++) {
      c.addWheel(wheels[i], { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, spec.suspensionRest, spec.wheelRadius);
      c.setWheelSuspensionStiffness(i, spec.suspensionStiffness);
      c.setWheelSuspensionCompression(i, spec.suspensionDamping);
      c.setWheelSuspensionRelaxation(i, spec.suspensionDamping);
      c.setWheelMaxSuspensionTravel(i, spec.suspensionRest);
      c.setWheelMaxSuspensionForce(i, spec.massKg * 100);
      c.setWheelFrictionSlip(i, TYRE_GRIP);
    }
    return c;
  }
  let ctrl = createController();

  let lean = 0;
  let st: VehicleState = read();
  let steerAngle = 0; // current front-wheel angle, radians, Rapier sign (positive = left)

  function read(): VehicleState {
    const p = body.translation();
    const q = body.rotation();
    const v = body.linvel();
    // nose = rotate (0, 0, -1) by q; roof = rotate (0, 1, 0) by q
    const fx = -2 * (q.x * q.z + q.w * q.y);
    const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const fy = -2 * (q.y * q.z - q.w * q.x);
    const upY = 1 - 2 * (q.x * q.x + q.z * q.z);
    let onGround = false;
    for (let i = 0; i < 4; i++) if (ctrl.wheelIsInContact(i)) onGround = true;
    return {
      pose: { position: { x: p.x, y: p.y, z: p.z }, rotation: { x: q.x, y: q.y, z: q.z, w: q.w } },
      velocity: { x: v.x, y: v.y, z: v.z },
      speed: v.x * fx + v.y * fy + v.z * fz,
      heading: Math.atan2(fx, -fz),
      onGround,
      upright: upY,
      ...(spec.bike ? { lean } : {}),
    };
  }

  /** Turns a motorcycle's body upright about its own long axis and calms its nose; the heading stays free. */
  function holdUpright(): void {
    const q = body.rotation(), w = body.angvel();
    const bx = 2 * (q.x * q.z + q.w * q.y), by = 2 * (q.y * q.z - q.w * q.x), bz = 1 - 2 * (q.x * q.x + q.y * q.y); // its back (+z)
    const roll = Math.atan2(2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z)); // positive = on its left side
    const add = -BIKE_UPRIGHT * roll - (w.x * bx + w.y * by + w.z * bz);
    const rx = 1 - 2 * (q.y * q.y + q.z * q.z), ry = 2 * (q.x * q.y + q.w * q.z), rz = 2 * (q.x * q.z - q.w * q.y); // its right (+x)
    const calm = -Math.min(1, BIKE_PITCH * SIM_DT) * (w.x * rx + w.y * ry + w.z * rz);
    body.setAngvel({ x: w.x + add * bx + calm * rx, y: w.y + add * by + calm * ry, z: w.z + add * bz + calm * rz }, true);
  }

  /** Ticks left in which a fast roll is damped (ROLL_HOLD after the last touch of an NPC box). */
  let pinched = 0;
  /** Whether the chassis touches a kinematic body (an NPC box) now: a contact with at least one point. */
  function touchesNpc(): boolean {
    let touch = false;
    raw.contactPairsWith(chassis, (other) => {
      if (touch || !other.parent()?.isKinematic()) return;
      raw.contactPair(chassis, other, (m) => { if (m.numContacts() > 0) touch = true; });
    });
    return touch;
  }
  /**
   * See ROLL_FREE: damps the part of a car's roll rate above ROLL_FREE, on the ground and near an NPC box's touch. The
   * contacts are only asked for while the car rolls that fast (a query every tick made long drives 5 % slower).
   */
  function limitRoll(): void {
    const q = body.rotation(), w = body.angvel();
    const bx = 2 * (q.x * q.z + q.w * q.y), by = 2 * (q.y * q.z - q.w * q.x), bz = 1 - 2 * (q.x * q.x + q.y * q.y); // its back (+z)
    const roll = w.x * bx + w.y * by + w.z * bz;
    const excess = Math.abs(roll) - ROLL_FREE;
    if (!(excess > 0)) {
      if (pinched > 0) pinched--;
      return;
    }
    if (touchesNpc()) pinched = ROLL_HOLD;
    else if (pinched > 0) pinched--;
    if (pinched === 0 || !st.onGround) return;
    const cut = -Math.sign(roll) * excess * Math.min(1, ROLL_DAMPING * SIM_DT);
    body.setAngvel({ x: w.x + cut * bx, y: w.y + cut * by, z: w.z + cut * bz }, true);
  }

  return {
    kind: 'car',
    topSpeed: spec.topSpeed,
    spawn(pose, forwardSpeed = 0) {
      pinched = 0;
      body.setEnabled(true); // Rapier disables a body whose velocity went NaN (F11); a spawn starts it afresh
      body.setTranslation(pose.position, true);
      body.setRotation(pose.rotation, true);
      const q = pose.rotation;
      const v = finite(forwardSpeed);
      // nose = rotate (0, 0, -1) by q, as in read()
      body.setLinvel({
        x: -2 * (q.x * q.z + q.w * q.y) * v,
        y: -2 * (q.y * q.z - q.w * q.x) * v,
        z: -(1 - 2 * (q.x * q.x + q.y * q.y)) * v,
      }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      // The controller keeps each wheel's suspension, impulses and rotation from the last step, and the first step after
      // a spawn uses them: a car spawned where it had stood went another way than a fresh one, so a replay of such a drive
      // ended 1.3 m off (Fix #26, replay-traffic). A spawn starts with fresh wheels.
      raw.removeVehicleController(ctrl);
      ctrl = createController();
      steerAngle = 0;
      lean = 0;
      st = read();
    },
    applyInput(input) {
      const v = st.speed;
      const throttle = clamp01(input.throttle);
      const brake = clamp01(input.brake);
      const handbrake = clamp01(input.handbrake) > 0 ? spec.handbrakeForce : 0;
      let drive = 0; // N along the nose
      let wheelBrake = 0; // N, all wheels
      if (throttle > 0) {
        drive = spec.engineForce * throttle * taper(v, spec.topSpeed);
        if (v < -REVERSE_BELOW) wheelBrake = spec.brakeForce * brake;
      } else if (brake > 0 && v < REVERSE_BELOW) {
        drive = -spec.engineForce * brake * taper(-v, REVERSE_TOP_SPEED);
      } else {
        wheelBrake = brake > 0 ? spec.brakeForce * brake : spec.rollingResistance;
      }

      const steerMax = spec.maxSteer * lerp(1, spec.steerAtTopSpeed, Math.min(1, Math.abs(v) / spec.topSpeed));
      // Slew-limit the wheel angle: flipping lock to lock in one tick scrubs off all speed (playtest F1).
      const target = -Math.max(-1, Math.min(1, finite(input.steer))) * steerMax;
      const maxStep = spec.steerRate * SIM_DT;
      steerAngle += Math.max(-maxStep, Math.min(maxStep, target - steerAngle));
      for (let i = 0; i < 4; i++) {
        const rear = i >= 2;
        // Rapier ignores a wheel's brake while it has engine force, so a pulled handbrake cuts drive to the rear (F2).
        ctrl.setWheelEngineForce(i, rear && handbrake > 0 ? 0 : -drive / 4);
        ctrl.setWheelSteering(i, rear ? 0 : steerAngle);
        ctrl.setWheelBrake(i, ((wheelBrake / 4 + (rear ? handbrake / 2 : 0)) * SIM_DT));
      }

      // Air drag on the chassis, horizontal only.
      const vel = body.linvel();
      const k = spec.drag * Math.hypot(vel.x, vel.z);
      body.resetForces(true);
      body.addForce({ x: -k * vel.x, y: 0, z: -k * vel.z }, true);
      body.setAngularDamping(st.onGround ? 0 : AIR_DAMPING);

      // A wheel only stands on a face that points up and lies below its hub. With the chassis side pressed ~0.1 m into
      // a wall (full lock along it), a wheel's suspension ray started at or inside the wall box: it hit the vertical
      // face, or the box at distance 0, and the controller gave that wheel up to 133 kN of suspension force and tyre
      // grip on the wall in one tick. Tyre grip 5 is what fixed F7 (full-lock wall grinding flipped the car); this guard
      // is a second line: without it 1 grind in 1,800 still flips, and a spawn with a wheel inside a wall gave NaN
      // velocities, after which Rapier disabled the body for good (F11). Such a tick is undone and redone with that
      // collider hidden from the rays. The predicate may only read `handle`: calling into Rapier from it throws (the set is borrowed).
      const lin = body.linvel();
      const ang = body.angvel();
      ctrl.updateVehicle(SIM_DT);
      const hidden: number[] = [];
      for (let i = 0; i < 4; i++) {
        const ground = ctrl.wheelIsInContact(i) ? ctrl.wheelGroundObject(i) : null;
        if (!ground) continue;
        const hub = ctrl.wheelHardPoint(i)!;
        const hit = ctrl.wheelContactPoint(i)!;
        const reach = Math.hypot(hub.x - hit.x, hub.y - hit.y, hub.z - hit.z);
        if (!(ctrl.wheelContactNormal(i)!.y >= MIN_GROUND_NORMAL_Y && reach >= spec.wheelRadius)) hidden.push(ground.handle);
      }
      if (hidden.length > 0) {
        body.setLinvel(lin, true);
        body.setAngvel(ang, true);
        ctrl.updateVehicle(SIM_DT, undefined, undefined, (c) => !hidden.includes(c.handle));
      }
      if (spec.bike) holdUpright();
      else limitRoll();
    },
    postStep() {
      if (spec.bike) {
        // the lean at which gravity and the turn's side force balance; a turn to the right is negative about +y
        const { maxLean } = spec.bike, to = st.onGround ? Math.atan((-body.angvel().y * st.speed) / 9.81) : 0;
        lean += (Math.max(-maxLean, Math.min(maxLean, to)) - lean) * BIKE_LEAN * SIM_DT;
      }
      st = read();
    },
    state() {
      return st;
    },
    hold(pose) {
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.setBodyType(pose ? RAPIER.RigidBodyType.Fixed : RAPIER.RigidBodyType.Dynamic, true);
      if (pose) {
        body.setTranslation(pose.position, true);
        body.setRotation(pose.rotation, true);
      }
      steerAngle = 0;
      lean = 0;
      st = read();
    },
    dispose() {
      raw.removeVehicleController(ctrl);
      raw.removeRigidBody(body);
    },
  };
}

/** 1 up to 90% of the limit, then linearly to 0 at the limit. */
function taper(v: number, limit: number): number {
  return Math.max(0, Math.min(1, (limit - v) / (0.1 * limit)));
}
function clamp01(x: number): number {
  return Math.max(0, Math.min(1, finite(x)));
}
/** Non-finite input (NaN, Infinity) counts as 0. */
function finite(x: number): number {
  return Number.isFinite(x) ? x : 0;
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
