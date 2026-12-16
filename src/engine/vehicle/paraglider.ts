// P12-F2: a paraglider. No forces and no physics engine: speed, sink and turn come from a few constants, and the wind
// blowing against a slope lifts it. World coordinates (f64), so the floating origin does not concern it.
import { SIM_DT, type ControlInput } from '../core';
import type { Pose, Vec3 } from '../sim';
import type { Vehicle } from './car';

/** Horizontal speed and sink in level flight, both m/s. */
export interface GlidePoint { speed: number; sink: number }

export interface ParagliderSpec {
  slow: GlidePoint; // full brake
  trim: GlidePoint; // hands off
  fast: GlidePoint; // full throttle
  maxBank: number; // radians, at full steer
  bankRate: number; // radians per second the wing can roll
  accel: number; // m/s^2, from one speed to another
}

/** Trim from the P12 plan (glide 9); slow and fast are typical for a recreational wing, order of magnitude. */
export const DEFAULT_PARAGLIDER: ParagliderSpec = {
  slow: { speed: 8, sink: 1.1 },
  trim: { speed: 10.5, sink: 1.17 },
  fast: { speed: 13, sink: 1.9 },
  maxBank: Math.PI / 6,
  bankRate: 0.8,
  accel: 2,
};

/** What the wing flies in. `groundAt`: height of the land in world coordinates, null where it is not known. */
export interface Air {
  groundAt(x: number, z: number): number | null;
  /** Fixed wind: `from` in radians clockwise from north (the side it comes from), `speed` in m/s. Absent = still air. */
  wind?: { from: number; speed: number };
}

/** Closer to the ground than this (m, middle of the pilot) the flight ends with a landing. */
export const LANDING_HEIGHT = 2;
/** Height (m) above the ground at which slope lift has faded to nothing. */
export const LIFT_CEILING = 200;
const SLOPE_SPAN = 30; // m to each side, for the steepness of the slope
const GRAVITY = 9.81;

/**
 * Speed (m/s, upwards) of air pushed up a slope: the wind times the steepness it meets, at most the wind itself, fading
 * with height. Never negative: the sinking air behind a ridge is left out.
 */
export function slopeLift(air: Air, p: Vec3): number {
  if (!air.wind) return 0;
  const ground = air.groundAt(p.x, p.z);
  if (ground === null) return 0;
  const fade = 1 - Math.max(0, p.y - ground) / LIFT_CEILING;
  if (fade <= 0) return 0;
  const tx = -Math.sin(air.wind.from), tz = Math.cos(air.wind.from); // where the wind blows to
  const ahead = air.groundAt(p.x + tx * SLOPE_SPAN, p.z + tz * SLOPE_SPAN);
  const behind = air.groundAt(p.x - tx * SLOPE_SPAN, p.z - tz * SLOPE_SPAN);
  if (ahead === null || behind === null) return 0;
  return air.wind.speed * Math.max(0, Math.min(1, (ahead - behind) / (2 * SLOPE_SPAN))) * fade;
}

export interface GlideState {
  position: Vec3;
  heading: number; // radians clockwise from north
  bank: number; // radians, positive = to the right
  speed: number; // horizontal, m/s
  climb: number; // m/s, positive = up
  landed: boolean;
}

/** One step of `dt` seconds; also used by the bots to look ahead. A landed wing stays where it is. */
export function glide(s: GlideState, input: ControlInput, spec: ParagliderSpec, air: Air, dt: number): GlideState {
  if (s.landed) return s;
  const pull = clamp(input.throttle, 0) - clamp(input.brake, 0);
  const to = pull >= 0 ? spec.fast : spec.slow;
  const target = spec.trim.speed + (to.speed - spec.trim.speed) * Math.abs(pull);
  const speed = toward(s.speed, target, spec.accel * dt);
  const bank = toward(s.bank, clamp(input.steer, -1) * spec.maxBank, spec.bankRate * dt);
  const heading = wrap(s.heading + ((GRAVITY * Math.tan(bank)) / Math.max(speed, spec.slow.speed)) * dt);
  // A leaning wing carries less: the sink grows with the load, 1 / cos^1.5.
  const climb = slopeLift(air, s.position) - sinkAt(spec, speed) / Math.cos(bank) ** 1.5;
  const position = {
    x: s.position.x + Math.sin(heading) * speed * dt,
    y: s.position.y + climb * dt,
    z: s.position.z - Math.cos(heading) * speed * dt,
  };
  const ground = air.groundAt(position.x, position.z);
  if (ground !== null && position.y <= ground + LANDING_HEIGHT) {
    return { position: { ...position, y: ground + LANDING_HEIGHT }, heading, bank: 0, speed: 0, climb: 0, landed: true };
  }
  return { position, heading, bank, speed, climb, landed: false };
}

/** Sink (m/s) in level flight at `speed`: straight lines between the three points of the spec. */
function sinkAt({ slow, trim, fast }: ParagliderSpec, speed: number): number {
  const [a, b] = speed < trim.speed ? [slow, trim] : [trim, fast];
  const t = Math.max(0, Math.min(1, (speed - a.speed) / (b.speed - a.speed)));
  return a.sink + (b.sink - a.sink) * t;
}

/** `state().lean` is the bank, for the picture; `onGround` = landed. After a landing only `spawn` makes it fly again. */
export function createParaglider(air: Air, spec: ParagliderSpec = DEFAULT_PARAGLIDER): Vehicle & { glideState(): GlideState; setGlideState(to: GlideState): void } {
  let s: GlideState = { position: { x: 0, y: 0, z: 0 }, heading: 0, bank: 0, speed: 0, climb: 0, landed: true };
  return {
    kind: 'paraglider',
    topSpeed: spec.fast.speed,
    /** `forwardSpeed` absent = at trim speed. */
    spawn(pose: Pose, forwardSpeed = spec.trim.speed) {
      const q = pose.rotation;
      const heading = Math.atan2(-2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
      const speed = Number.isFinite(forwardSpeed) ? Math.max(0, Math.min(spec.fast.speed, forwardSpeed)) : spec.trim.speed;
      s = { position: { ...pose.position }, heading, bank: 0, speed, climb: 0, landed: false };
    },
    applyInput(input) {
      s = glide(s, input, spec, air, SIM_DT);
    },
    postStep() {},
    state: () => ({
      pose: { position: { ...s.position }, rotation: { x: 0, y: Math.sin(-s.heading / 2), z: 0, w: Math.cos(-s.heading / 2) } },
      velocity: { x: Math.sin(s.heading) * s.speed, y: s.climb, z: -Math.cos(s.heading) * s.speed },
      speed: s.speed,
      heading: s.heading,
      onGround: s.landed,
      upright: 1,
      lean: s.bank,
    }),
    glideState: () => s,
    setGlideState(to) {
      s = structuredClone(to);
    },
    dispose() {},
  };
}

function clamp(x: number, low: number): number {
  return Number.isFinite(x) ? Math.max(low, Math.min(1, x)) : 0;
}
function toward(from: number, to: number, step: number): number {
  return from + Math.max(-step, Math.min(step, to - from));
}
function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
