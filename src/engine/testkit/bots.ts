// Bots: look at the vehicle state, return the controls for this tick (Design Doc 4.9).
import { createRng, type ControlInput, type FlightState } from '../core';
import type { Pose, Vec3 } from '../sim';
import type { VehicleState } from '../vehicle';

export type Bot = (s: VehicleState, tick: number) => ControlInput;

/** Every recorded tick of a run, so it can be replayed exactly. */
export interface Recording {
  seed: number;
  scene: string;
  spawn: Pose;
  /** Forward speed at `spawn`, m/s; absent = 0. Same field `__rd.replay` reads. */
  speed?: number;
  inputs: ControlInput[];
  /** The flight at the first input, for a run in the air, and the wing after every input. Same field `__rd.replay` reads. */
  flight?: { start: FlightState; changes: []; track?: (number[] | null)[] };
}

const MIN_HOLD = 20; // ticks a random control set is held
const MAX_HOLD = 180;

/** Random drive: every MIN_HOLD..MAX_HOLD ticks, new throttle, brake, steer and handbrake. All randomness from `seed`. */
export function monkey(seed: number): Bot {
  const rng = createRng(seed);
  let until = 0;
  let cur: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  return (_s, tick) => {
    if (tick >= until) {
      until = tick + MIN_HOLD + Math.floor(rng() * (MAX_HOLD - MIN_HOLD));
      const throttle = rng() < 0.8 ? 0.3 + 0.7 * rng() : 0;
      cur = {
        throttle,
        brake: throttle === 0 && rng() < 0.5 ? rng() : 0,
        steer: rng() < 0.3 ? 0 : rng() * 2 - 1,
        handbrake: rng() < 0.1 ? 1 : 0,
      };
    }
    return cur;
  };
}

/** Plays back a recording; past its end the car coasts. */
export function replayBot(rec: Recording): Bot {
  const idle: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  return (_s, tick) => rec.inputs[tick] ?? idle;
}

// followRoute tuning. The car geometry below is the game's one shared car spec (Design Doc 6); the bot only sees VehicleState.
const DS = 1; // m between resampled route points
const WINDOWS = [4, 8, 16, 32]; // m, half-widths over which the route's turning gives its curvature
const A_LAT = 4; // m/s^2 allowed in bends
const A_BRAKE = 3; // m/s^2 planned braking (the car can do about 7)
const V_MIN = 4; // m/s, slowest target in the tightest bend
const V_END = 2; // m/s target at the end of the route
const LOOK_MIN = 4; // m, look-ahead at standstill
const LOOK_TIME = 0.5; // s, look-ahead grows by speed * this
const SPEED_LEAD = 0.6; // s, the speed target is read this far ahead of the car
const SEARCH = 40; // samples searched forward for the closest route point
const WHEELBASE = 2.8;
const MAX_STEER = 0.55;
const STEER_AT_TOP = 0.05;
const TOP_SPEED = 30;

/** Segments within this much (m) of the nearest one tie for `start`; the car's heading picks among them. */
const START_TIE_M = 1;

/**
 * Pure pursuit along `route` (local metres). Slows before bends from the curvature ahead, stops at the end (its last
 * point: `progress()` then reads 1).
 * A route whose last point is within 1 m of its first is closed: curvature wraps across the seam.
 * `progress()` = fraction of the route length passed; monotonic, found by searching forward from the last point only.
 * `start`: begin at the route segment nearest this point (a closed route is rotated to begin there, an open one is cut
 * there); `progress()` then counts from it. Without it the bot begins at the first point. A route that passes the same
 * two-way road both ways has two segments equally near: the one that runs the way the car faces on the first call wins
 * (Fix #12: the P9 lap restart took the opposite pass and `progress()` stayed at 0).
 */
export function followRoute(route: Vec3[], opts: { cruise?: number; start?: Vec3 } = {}): Bot & { progress(): number; routeLength: number } {
  const cruise = opts.cruise ?? 22;
  const pts = route.filter((p, i) => i === 0 || Math.hypot(p.x - route[i - 1].x, p.z - route[i - 1].z) > 1e-6);
  const closed = pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 1;
  if (!opts.start || pts.length <= 2) return followPoints(pts, cruise, closed);
  const start = opts.start;
  const dist = pts.slice(0, -1).map((p, i) => segDist(start, p, pts[i + 1]));
  const best = Math.min(...dist);
  const ties = dist.flatMap((d, i) => (d <= best + START_TIE_M ? [i] : []));
  const from = (k: number) => followPoints(closed ? [...pts.slice(k), ...pts.slice(1, k + 1)] : pts.slice(k), cruise, closed);
  // Without a tie the first nearest segment, as before; ties wait for the car's heading.
  const firstNearest = dist.indexOf(best);
  if (ties.every((k) => Math.abs(wrap(segHeading(pts, k) - segHeading(pts, firstNearest))) < Math.PI / 2)) return from(firstNearest);
  let inner: ReturnType<typeof followPoints> | null = null;
  const pick = (heading: number): number => {
    let k = ties[0];
    for (const i of ties) if (Math.abs(wrap(segHeading(pts, i) - heading)) < Math.abs(wrap(segHeading(pts, k) - heading))) k = i;
    return k;
  };
  // Asked for before the first tick, the length is the first nearest segment's, without choosing it: only a tick locks
  // the start (review PR12 round 6 finding 6: reading the length first put the bot on the opposite pass).
  let early: number | null = null;
  const bot: Bot = (s, tick) => (inner ??= from(pick(s.heading)))(s, tick);
  return Object.defineProperties(bot, {
    progress: { value: () => (inner ? inner.progress() : 0) },
    routeLength: { get: () => inner?.routeLength ?? (early ??= from(firstNearest).routeLength) },
  }) as Bot & { progress(): number; routeLength: number };
}

/** Heading of route segment k, in the car's convention (0 = -z, clockwise from above). */
function segHeading(pts: Vec3[], k: number): number {
  return Math.atan2(pts[k + 1].x - pts[k].x, -(pts[k + 1].z - pts[k].z));
}

function followPoints(pts: Vec3[], cruise: number, closed: boolean): Bot & { progress(): number; routeLength: number } {
  // Resample every DS metres.
  const xs: number[] = [pts[0].x];
  const zs: number[] = [pts[0].z];
  let carry = 0; // metres of the current segment already covered by the last sample
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    let d = DS - carry;
    for (; d <= len; d += DS) { xs.push(a.x + ((b.x - a.x) * d) / len); zs.push(a.z + ((b.z - a.z) * d) / len); }
    carry = len - (d - DS);
  }
  const lastP = pts[pts.length - 1];
  if (carry > 1e-6 || xs.length === 1) { xs.push(lastP.x); zs.push(lastP.z); }
  const n = xs.length;
  const sAt: number[] = [0];
  for (let j = 1; j < n; j++) sAt.push(sAt[j - 1] + Math.hypot(xs[j] - xs[j - 1], zs[j] - zs[j - 1]));
  const length = sAt[n - 1];

  // Cumulative turning per segment, then curvature = max over windows of |turning| / window length.
  const m = Math.max(1, n - 1);
  const hd: number[] = [];
  for (let k = 0; k < m; k++) hd.push(n > 1 ? Math.atan2(xs[k + 1] - xs[k], -(zs[k + 1] - zs[k])) : 0);
  const turn: number[] = [0];
  for (let k = 1; k < m; k++) turn.push(turn[k - 1] + wrap(hd[k] - hd[k - 1]));
  const lap = turn[m - 1] + wrap(hd[0] - hd[m - 1]);
  const T = (k: number) => {
    if (!closed) return turn[Math.max(0, Math.min(m - 1, k))];
    const q = Math.floor(k / m);
    return turn[k - q * m] + q * lap;
  };
  const vt: number[] = new Array(n);
  for (let j = 0; j < n; j++) {
    const k = Math.min(j, m - 1);
    let kappa = 0;
    for (const w of WINDOWS) {
      const h = Math.round(w / DS);
      kappa = Math.max(kappa, Math.abs(T(k + h) - T(k - h)) / (2 * h * DS));
    }
    vt[j] = Math.min(cruise, Math.max(V_MIN, Math.sqrt(A_LAT / Math.max(kappa, 1e-9))));
  }
  vt[n - 1] = Math.min(vt[n - 1], V_END);
  for (let j = n - 2; j >= 0; j--) {
    vt[j] = Math.min(vt[j], Math.sqrt(vt[j + 1] * vt[j + 1] + 2 * A_BRAKE * (sAt[j + 1] - sAt[j])));
  }

  let idx = 0;
  let done = false;
  const bot: Bot = (s) => {
    const p = s.pose.position;
    let best = Infinity;
    for (let k = idx, end = Math.min(n - 1, idx + SEARCH); k <= end; k++) {
      const d = (xs[k] - p.x) ** 2 + (zs[k] - p.z) ** 2;
      if (d < best) { best = d; idx = k; }
    }
    // done at the last point only, so a long route is driven to its end (P6: 145 km, 0.05 % short was 70 m)
    if (idx === n - 1) done = true;
    const v = s.speed;
    if (done) return { throttle: 0, brake: v > 1 ? 1 : 0, steer: 0, handbrake: 0 };

    // Steering: pure pursuit to the route point LOOK metres ahead.
    const look = LOOK_MIN + LOOK_TIME * Math.max(0, v);
    const t = Math.min(n - 1, idx + Math.round(look / DS));
    const dx = xs[t] - p.x, dz = zs[t] - p.z;
    const alpha = wrap(Math.atan2(dx, -dz) - s.heading);
    const dist = Math.max(1, Math.hypot(dx, dz));
    const wheel = Math.atan((2 * WHEELBASE * Math.sin(alpha)) / dist);
    const steerMax = MAX_STEER * (1 - (1 - STEER_AT_TOP) * Math.min(1, Math.abs(v) / TOP_SPEED));
    const steer = Math.max(-1, Math.min(1, wheel / steerMax));

    // Speed: target from the profile a little ahead of the car; ease off on steep climbs (> 7% grade) so sharp
    // bridge crests do not launch the car. On flat roads vy ~ 0 so the target is untouched.
    const grade = v > 4 && s.onGround ? s.velocity.y / v : 0;
    const climbCap = grade > 0.07 ? Math.max(12, cruise - (grade - 0.07) * 200) : cruise;
    const target = Math.min(climbCap, vt[Math.min(n - 1, idx + Math.round((Math.max(0, v) * SPEED_LEAD) / DS))]);
    const err = target - v;
    if (err > 0) return { throttle: Math.min(1, 0.1 + 0.5 * err), brake: 0, steer, handbrake: 0 };
    if (err < -0.3 && v > 1) return { throttle: 0, brake: Math.min(1, -0.4 * err), steer, handbrake: 0 };
    return { throttle: 0, brake: 0, steer, handbrake: 0 };
  };
  return Object.assign(bot, { progress: () => (length > 0 ? Math.min(1, sAt[idx] / length) : 1), routeLength: length });
}

/** Distance in x/z from p to segment a-b. */
function segDist(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

/** Angle wrapped to -pi..pi. */
function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
