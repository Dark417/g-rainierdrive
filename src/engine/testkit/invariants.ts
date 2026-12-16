// Invariants checked after every step (Design Doc 9.3). check returns a violation description, or null when fine.
import type { ControlInput, WorldConstraint } from '../core';
import type { Vec3 } from '../sim';
import type { VehicleState } from '../vehicle';
import type { Bot } from './bots';

export interface RunContext {
  tick: number;
  state: VehicleState;
  constraint: WorldConstraint | null;
  /** Top speed in m/s of the car under test. */
  topSpeed: number;
  /** Controls applied on this tick (used by `not-stuck`). */
  input?: ControlInput;
  /** Active bot (used by `progress` when it exposes `progress()` and `routeLength`). */
  bot?: Bot & { progress?(): number; routeLength?: number };
  /** Per-run token isolating stateful invariants across concurrent or repeated runs. */
  run?: object;
}

export interface Invariant {
  id: string;
  check(ctx: RunContext): string | null;
}

interface SurfaceConstraint extends WorldConstraint {
  surfaceHeight?(p: Vec3): number | null;
  onRoad?(p: Vec3): boolean;
}

const UPRIGHT_MIN = 0.3;
const SPEED_CAP_FACTOR = 1.2;
const CORRIDOR_TOL = 0.5; // m allowed outside the corridor boundary
const ON_SURFACE_MIN = 0; // m, car centre above road surface
const ON_SURFACE_MAX = 2.5;
const OFF_ROAD_TICKS = 60; // consecutive ticks beside the road before violating: cutting one corner is allowed
const ON_SURFACE_TICKS = 30; // consecutive ticks off-surface before violating
const STUCK_THROTTLE = 0.5;
const STUCK_SPEED = 0.5; // m/s
const STUCK_TICKS = 300; // 5 s at 60 Hz
const PROGRESS_WINDOW = 3600; // 60 s at 60 Hz
const PROGRESS_MIN_M = 200; // m per 60 s
const PROGRESS_DONE = 0.9995; // route finished; followRoute stops here

/** Per-run state store for a stateful invariant; resets automatically on a new run or non-consecutive tick. */
function perRun<T extends { lastTick: number }>(init: () => T): (ctx: RunContext) => T {
  const byRun = new WeakMap<object, T>();
  const fallback = {};
  return (ctx) => {
    const key = ctx.run ?? fallback;
    let st = byRun.get(key);
    if (!st || ctx.tick === 0 || ctx.tick !== st.lastTick + 1) {
      st = init();
      byRun.set(key, st);
    }
    st.lastTick = ctx.tick;
    return st;
  };
}

const finite: Invariant = {
  id: 'finite',
  check({ state: s }) {
    const nums = [
      s.pose.position.x, s.pose.position.y, s.pose.position.z,
      s.pose.rotation.x, s.pose.rotation.y, s.pose.rotation.z, s.pose.rotation.w,
      s.velocity.x, s.velocity.y, s.velocity.z, s.speed,
    ];
    return nums.every(Number.isFinite) ? null : 'pose or velocity is NaN or infinite';
  },
};

/**
 * Inside the world constraint. On a layered corridor (one with `wallBoxes`, the P2 city) it allows the same
 * CORRIDOR_TOL as `in-corridor` (user, Jarvis 261213-1853-rd-pr12-design); flat P0/P1 worlds stay exact.
 */
const noTunnel: Invariant = {
  id: 'no-tunnel',
  check({ state: s, constraint }) {
    if (!constraint) return null;
    const p = s.pose.position;
    const layered = typeof (constraint as { wallBoxes?: unknown }).wallBoxes === 'function';
    return constraint.contains(p, layered ? -CORRIDOR_TOL : 0)
      ? null
      : `position (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) is outside the world constraint`;
  },
};

const upright: Invariant = {
  id: 'upright',
  check: ({ state: s }) => (s.upright > UPRIGHT_MIN ? null : `upright ${s.upright.toFixed(2)} is not above ${UPRIGHT_MIN}`),
};

const speedCap: Invariant = {
  id: 'speed-cap',
  check({ state: s, topSpeed }) {
    const v = Math.hypot(s.velocity.x, s.velocity.y, s.velocity.z);
    const cap = topSpeed * SPEED_CAP_FACTOR;
    return v <= cap ? null : `speed ${v.toFixed(1)} m/s is over ${cap.toFixed(1)} m/s`;
  },
};

const inCorridor: Invariant = {
  id: 'in-corridor',
  check({ state: s, constraint }) {
    if (!constraint) return null;
    const p = s.pose.position;
    // Negative margin expands the boundary outward by CORRIDOR_TOL (positive margin shrinks it).
    return constraint.contains(p, -CORRIDOR_TOL)
      ? null
      : `position (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) is more than ${CORRIDOR_TOL} m outside the corridor`;
  },
};

const onSurfaceState = perRun(() => ({ lastTick: -1, bad: 0 }));
const onSurface: Invariant = {
  id: 'on-surface',
  check(ctx) {
    const c = ctx.constraint as SurfaceConstraint | null;
    if (!c || typeof c.surfaceHeight !== 'function') return null;
    const st = onSurfaceState(ctx);
    const p = ctx.state.pose.position;
    const h = c.surfaceHeight(p);
    const dy = h === null ? NaN : p.y - h;
    if (h !== null && dy >= ON_SURFACE_MIN && dy <= ON_SURFACE_MAX) {
      st.bad = 0;
      return null;
    }
    st.bad++;
    if (st.bad < ON_SURFACE_TICKS) return null;
    return h === null
      ? `no road surface under (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) for ${st.bad} ticks`
      : `ride height ${dy.toFixed(2)} m is outside ${ON_SURFACE_MIN}..${ON_SURFACE_MAX} m for ${st.bad} ticks`;
  },
};

const onRoadState = perRun(() => ({ lastTick: -1, bad: 0 }));
/** For autopilot drives on a corridor with soft edges (P10 C13): the car's centre stays on the road, not on the sidewalk. */
export const ON_ROAD: Invariant = {
  id: 'on-road',
  check(ctx) {
    const c = ctx.constraint as SurfaceConstraint | null;
    if (!c || typeof c.onRoad !== 'function') return null;
    const st = onRoadState(ctx);
    const p = ctx.state.pose.position;
    st.bad = c.onRoad(p) ? 0 : st.bad + 1;
    return st.bad < OFF_ROAD_TICKS ? null : `beside the road at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) for ${st.bad} ticks`;
  },
};

/** For flights (P12-F2), on a constraint that knows the land: never below it. */
export const ABOVE_GROUND: Invariant = {
  id: 'above-ground',
  check({ state: s, constraint }) {
    const p = s.pose.position;
    const h = (constraint as { groundAt?(x: number, z: number): number | null } | null)?.groundAt?.(p.x, p.z) ?? null;
    return h === null || p.y >= h ? null : `${(h - p.y).toFixed(1)} m below the ground at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`;
  },
};

const notStuckState = perRun(() => ({ lastTick: -1, bad: 0 }));
const notStuck: Invariant = {
  id: 'not-stuck',
  check(ctx) {
    if (!ctx.input) return null;
    const st = notStuckState(ctx);
    if (ctx.input.throttle > STUCK_THROTTLE && Math.abs(ctx.state.speed) < STUCK_SPEED) {
      st.bad++;
    } else {
      st.bad = 0;
    }
    if (st.bad < STUCK_TICKS) return null;
    return `stuck at ${ctx.state.speed.toFixed(2)} m/s under throttle ${ctx.input.throttle.toFixed(2)} for ${(st.bad / 60).toFixed(1)} s`;
  },
};

const progressState = perRun(() => ({ lastTick: -1, count: 0, ring: new Float64Array(PROGRESS_WINDOW) }));
const progress: Invariant = {
  id: 'progress',
  check(ctx) {
    const bot = ctx.bot;
    if (!bot || typeof bot.progress !== 'function') return null;
    const totalM = bot.routeLength;
    if (typeof totalM !== 'number' || !Number.isFinite(totalM) || totalM <= 0) return null;
    const st = progressState(ctx);
    const frac = bot.progress();
    const curM = frac * totalM;
    const slot = st.count % PROGRESS_WINDOW;
    const prevM = st.ring[slot];
    st.ring[slot] = curM;
    st.count++;
    if (st.count <= PROGRESS_WINDOW) return null;
    if (frac >= PROGRESS_DONE) return null;
    const need = Math.min(PROGRESS_MIN_M, totalM);
    const gained = curM - prevM;
    return gained >= need ? null : `advanced only ${gained.toFixed(1)} m in 60 s (min ${need.toFixed(0)} m)`;
  },
};

export const INVARIANTS: Invariant[] = [finite, noTunnel, upright, speedCap];
export const INVARIANTS_P2: Invariant[] = [...INVARIANTS, inCorridor, onSurface, notStuck, progress];
