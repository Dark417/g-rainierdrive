// Scripted playtest scenarios. Each drives a fixed control script and asserts what the car did, so a car that
// ignores throttle, brake, steering or handbrake (or a scene without its test wall) fails (P0-14).
import { createRng, type ControlInput, type GameDefinition, type Scene } from '../../src/engine/core';
import { createPhysicsWorld } from '../../src/engine/sim';
import { INVARIANTS, followRoute, monkey, runHeadless, type Bot, type RunResult, type Violation } from '../../src/engine/testkit';
import type { VehicleState } from '../../src/engine/vehicle';
import { roadWorld } from '../../src/games/rainier-drive';
import { TEST_WALLS } from '../../src/games/rainier-drive/physics-scene';

export const SCENE = 'physics';
export const TICKS = 20_000;

/** What a scenario's assertions see: `states[t]` is the car state before tick t's input; the first cycle only matters. */
export interface Trace { states: VehicleState[]; topSpeed: number }
export interface Failure { tick: number; detail: string }

export interface Scenario {
  name: string;
  steps: [ticks: number, controls: ControlInput][];
  /** Assertions on the first pass through `steps`; failures become violations. */
  check(t: Trace): Failure[];
}

const ctl = (throttle: number, brake: number, steer: number, handbrake = 0): ControlInput => ({ throttle, brake, steer, handbrake });

/** Repeats a list of [ticks, controls] steps forever. */
export function script(steps: Scenario['steps']): Bot {
  const total = steps.reduce((n, [t]) => n + t, 0);
  return (_s, tick) => {
    let t = tick % total;
    for (const [n, c] of steps) { if (t < n) return c; t -= n; }
    return steps[0][1];
  };
}

/** Full throttle with full right lock: turns the nose from north to south-east (heading 2.3), clear of every wall. */
const TURN_AWAY: Scenario['steps'][number] = [190, ctl(1, 0, 1)];
const TURN_END = 190;

const speedAt = (t: Trace, tick: number) => t.states[tick].speed;
/** Heading change from tick a to b in radians, clockwise (right turn) positive; handles the wrap at +-pi. */
function turned(t: Trace, a: number, b: number): number {
  let sum = 0;
  for (let i = a + 1; i <= b; i++) {
    let d = t.states[i].heading - t.states[i - 1].heading;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    sum += d;
  }
  return sum;
}
const expect = (ok: boolean, tick: number, detail: string): Failure[] => (ok ? [] : [{ tick, detail }]);

const WALL_FACE_Z = TEST_WALLS[0].center.z + TEST_WALLS[0].halfExtents.z; // south face of the wall dead ahead of the spawn

const ACCEL_END = TURN_END + 500;
const BRAKE_END = ACCEL_END + 300;
const HB_COAST_START = TURN_END + 330;
const HB_COAST_END = HB_COAST_START + 90;
const HB_HELD_END = ACCEL_END + 100;

export const SCENARIOS: Scenario[] = [
  {
    name: 'accelerate-brake',
    steps: [TURN_AWAY, [500, ctl(1, 0, 0)], [300, ctl(0, 1, 0)], [100, ctl(0, 0, 0)]],
    check(t) {
      const top = Math.max(...t.states.slice(0, ACCEL_END + 1).map((s) => s.speed));
      const slowest = Math.min(...t.states.slice(ACCEL_END, BRAKE_END + 1).map((s) => Math.abs(s.speed)));
      return [
        ...expect(top >= 0.9 * t.topSpeed, ACCEL_END, `full throttle peaked at ${top.toFixed(1)} m/s, under 90% of ${t.topSpeed} m/s`),
        ...expect(slowest < 0.5, BRAKE_END, `full brake never stopped the car (slowest ${slowest.toFixed(1)} m/s)`),
      ];
    },
  },
  {
    name: 'full-lock-circle',
    steps: [[900, ctl(1, 0, 1)], [900, ctl(1, 0, -1)], [200, ctl(0, 1, 0)]],
    check(t) {
      const right = turned(t, 0, 150);
      const left = turned(t, 900, 1050);
      return [
        ...expect(right > 0.5, 150, `steer +1 turned the heading by ${right.toFixed(2)} rad in 150 ticks, expected clockwise over 0.5`),
        ...expect(left < -0.5, 1050, `steer -1 turned the heading by ${left.toFixed(2)} rad in 150 ticks, expected anticlockwise under -0.5`),
      ];
    },
  },
  {
    name: 'wall-hit',
    steps: [[900, ctl(1, 0, 0)], [240, ctl(0, 1, 0)]], // north into the test wall, back out, repeat
    check(t) {
      const zs = t.states.slice(0, 900).map((s) => s.pose.position.z);
      const lowest = Math.min(...zs);
      const parked = Math.abs(speedAt(t, 899));
      return [
        ...expect(lowest < WALL_FACE_Z + 10, 900, `car never reached the wall (closest z ${lowest.toFixed(1)}, wall face at ${WALL_FACE_Z})`),
        ...expect(lowest > WALL_FACE_Z, 900, `car got past the wall face at z ${WALL_FACE_Z} (z ${lowest.toFixed(1)})`),
        ...expect(parked < 1, 899, `car still moving at ${parked.toFixed(1)} m/s after 900 ticks against the wall`),
      ];
    },
  },
  {
    name: 'handbrake-coast',
    steps: [TURN_AWAY, [330, ctl(1, 0, 0)], [90, ctl(0, 0, 0, 1)], [200, ctl(0, 1, 0)]],
    check(t) {
      const loss = speedAt(t, HB_COAST_START) - speedAt(t, HB_COAST_END);
      return expect(loss > 3, HB_COAST_END, `handbrake with the throttle lifted shed only ${loss.toFixed(1)} m/s in 90 ticks, expected over 3`);
    },
  },
  {
    name: 'handbrake-throttle',
    steps: [TURN_AWAY, [500, ctl(1, 0, 0)], [100, ctl(1, 0, 0, 1)], [200, ctl(0, 1, 0)]],
    check(t) {
      const loss = speedAt(t, ACCEL_END) - speedAt(t, HB_HELD_END);
      return expect(loss > 2, HB_HELD_END, `handbrake with the throttle held shed only ${loss.toFixed(1)} m/s in 100 ticks, expected over 2`);
    },
  },
];

/** Runs one scenario: invariants every tick, then its assertions. A failed assertion is a violation with id `assertion`. */
export async function runScenario(game: GameDefinition, s: Scenario, opts: { ticks?: number; seed?: number } = {}): Promise<RunResult> {
  const { ticks = TICKS, seed = 0 } = opts;
  const bot = script(s.steps);
  const states: VehicleState[] = [];
  const result = await runHeadless({
    game, scene: SCENE, seed, ticks, invariants: INVARIANTS,
    bot: (st, tick) => { states.push(st); return bot(st, tick); },
  });
  const cycle = s.steps.reduce((n, [t]) => n + t, 0);
  if (result.ticks < cycle) return result; // stopped early by an invariant, which already fails the scenario
  const failures = s.check({ states, topSpeed: result.topSpeed });
  const violations: Violation[] = failures.map((f) => ({ id: 'assertion', tick: f.tick, detail: f.detail, state: states[f.tick] ?? states[states.length - 1] }));
  return { ...result, ok: violations.length === 0 && result.ok, violations: [...result.violations, ...violations] };
}

// ---- P1-9: the corridor scenes. Each runs the real road data (or a game that stands in for it) and returns a RunResult.

export const CORRIDOR = 'corridor';
export const LOOP_STARTS = ['spaceNeedle', 'i5', 'seatac'] as const;
export const CORRIDOR_MONKEY_SEEDS = [1, 2, 3];
/** A healthy lap-follower covers well over this in 20,000 ticks; a car stuck on a wall or off the route does not. */
const MIN_LOOP_M = 2_000;
/** The least a corridor monkey must cover in `TICKS` ticks (P1 review: 322 to 492 m seen). */
const MIN_MONKEY_M = 250;

export interface CorridorScenario {
  name: string;
  seed: number;
  run(game: GameDefinition, opts?: { ticks?: number }): Promise<RunResult>;
}

const NONE = ctl(0, 0, 0);
const yaw = (heading: number) => ({ x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) });

/** The game's corridor scene, with the car moved to the named teleport's safe pose. */
function startedAt(game: GameDefinition, place: string): GameDefinition {
  return {
    ...game,
    scenes: {
      ...game.scenes,
      [CORRIDOR]: async (ctx) => {
        const scene = await game.scenes[CORRIDOR](ctx);
        scene.active.spawn(scene.safePoses![place]);
        return scene;
      },
    },
  };
}

const violation = (id: string, tick: number, detail: string, state: VehicleState): Violation => ({ id, tick, detail, state });

/** A hand-driven run: `body` steps the scene and returns its first violation (or null). */
async function driven(game: GameDefinition, body: (scene: Scene, step: (i: ControlInput) => void) => Violation | null): Promise<RunResult> {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes[CORRIDOR]({ physics, view: null });
  try {
    const spawn = scene.active.state().pose;
    const inputs: ControlInput[] = [];
    let ticks = 0;
    let distanceM = 0;
    const step = (i: ControlInput) => {
      const before = scene.active.state().pose.position;
      inputs.push(i);
      scene.step(i);
      const after = scene.active.state().pose.position;
      distanceM += Math.hypot(after.x - before.x, after.z - before.z);
      ticks++;
    };
    const v = body(scene, step);
    return { ok: v === null, ticks, topSpeed: scene.active.topSpeed, distanceM, violations: v ? [v] : [], recording: { seed: 0, scene: CORRIDOR, spawn, inputs } };
  } finally {
    scene.dispose();
    physics.dispose();
  }
}

function loopScenario(place: (typeof LOOP_STARTS)[number]): CorridorScenario {
  return {
    name: `loop-${place}`,
    seed: 0,
    async run(game, { ticks = TICKS } = {}) {
      const { enu } = roadWorld();
      const route = game.routes.loop.map((p) => enu.toLocal(p));
      const follow = followRoute(route, { start: enu.toLocal(game.teleports[place]) });
      let last: VehicleState | null = null;
      const bot: Bot = (s, t) => { last = s; return follow(s, t); };
      const r = await runHeadless({ game: startedAt(game, place), scene: CORRIDOR, bot, ticks, seed: 0, invariants: INVARIANTS });
      const min = MIN_LOOP_M * (ticks / TICKS);
      if (r.ticks === ticks && r.distanceM < min) {
        const detail = `followed the loop only ${r.distanceM.toFixed(0)} m in ${ticks} ticks, expected over ${min.toFixed(0)} m`;
        return { ...r, ok: false, violations: [violation('stuck', ticks - 1, detail, last!)] };
      }
      return r;
    },
  };
}

const monkeyScenario = (seed: number): CorridorScenario => ({
  name: 'corridor-monkey',
  seed,
  async run(game, { ticks = TICKS } = {}) {
    const inner = monkey(seed);
    let last: VehicleState | null = null;
    const bot: Bot = (s, t) => { last = s; return inner(s, t); };
    const r = await runHeadless({ game, scene: CORRIDOR, bot, ticks, seed, invariants: INVARIANTS });
    const min = MIN_MONKEY_M * (ticks / TICKS);
    if (r.ticks === ticks && r.distanceM < min) {
      const detail = `explored only ${r.distanceM.toFixed(0)} m in ${ticks} ticks, expected over ${min.toFixed(0)} m`;
      return { ...r, ok: false, violations: [violation('stuck', ticks - 1, detail, last!)] };
    }
    return r;
  },
});

const HITS = 100;
const HIT_TICKS = 180;

/** 100 hits at 25 m/s from 7 m away at 30..90 degrees; the car must stay in the corridor (the walls hold) and upright. */
const wallHits: CorridorScenario = {
  name: 'wall-hits',
  seed: 20261210,
  run: (game, { ticks = HITS * HIT_TICKS } = {}) => driven(game, (scene, step) => {
    const { corridor } = roadWorld();
    const car = scene.active;
    const rng = createRng(20261210);
    const count = corridor.walls.length / 4;
    const hits = Math.min(HITS, Math.floor(ticks / HIT_TICKS));
    for (let done = 0, guard = 0; done < hits; guard++) {
      if (guard > 200_000) throw new Error('could not find usable wall segments');
      const w = corridor.walls, k = Math.floor(rng() * count) * 4;
      const len = Math.hypot(w[k + 2] - w[k], w[k + 3] - w[k + 1]);
      if (len < 6) continue;
      const tx = (w[k + 2] - w[k]) / len, tz = (w[k + 3] - w[k + 1]) / len;
      const mx = (w[k] + w[k + 2]) / 2, mz = (w[k + 1] + w[k + 3]) / 2;
      let nx = -tz, nz = tx; // inward normal: the side with 7 m of corridor
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) continue;
      const angle = (30 + rng() * 60) * (Math.PI / 180);
      const sign = rng() < 0.5 ? 1 : -1;
      const heading = Math.atan2(sign * tx * Math.cos(angle) - nx * Math.sin(angle), -(sign * tz * Math.cos(angle) - nz * Math.sin(angle)));
      car.spawn({ position: { x: mx + nx * 7, y: 1, z: mz + nz * 7 }, rotation: yaw(heading) }, 25);
      for (let i = 0; i < HIT_TICKS; i++) {
        step(ctl(1, 0, 0));
        const s = car.state();
        if (!scene.constraint!.contains(s.pose.position)) {
          return violation('no-tunnel', done * HIT_TICKS + i, `hit ${done} (wall ${k / 4}, ${(angle * 57.3).toFixed(0)} deg) left the corridor at (${s.pose.position.x.toFixed(1)}, ${s.pose.position.z.toFixed(1)})`, s);
        }
        if (s.upright < 0.3) {
          return violation('upright', done * HIT_TICKS + i, `hit ${done} (wall ${k / 4}, ${(angle * 57.3).toFixed(0)} deg) flipped the car (upright ${s.upright.toFixed(2)})`, s);
        }
      }
      done++;
    }
    return null;
  }),
};

const GRINDS = 100;
const GRIND_TICKS = 400;

/**
 * 100 starts on junction nodes (3 or more roads), random heading, 25 or 30 m/s, full lock to a random side and full
 * throttle for 400 ticks: the car grinds its side along the walls. It must stay upright and in the corridor (P1-16 F7).
 */
const junctionFullLock: CorridorScenario = {
  name: 'junction-full-lock',
  seed: 1216,
  run: (game, { ticks = GRINDS * GRIND_TICKS } = {}) => driven(game, (scene, step) => {
    const { graph } = roadWorld();
    const deg = new Map<number, number>();
    for (const e of graph.edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
    const junctions = [...graph.nodes.values()].filter((n) => (deg.get(n.id) ?? 0) >= 3);
    const car = scene.active;
    const rng = createRng(1216);
    const runs = Math.min(GRINDS, Math.floor(ticks / GRIND_TICKS));
    for (let k = 0; k < runs; k++) {
      const j = junctions[Math.floor(rng() * junctions.length)];
      const heading = rng() * 2 * Math.PI;
      const steer = rng() < 0.5 ? 1 : -1;
      const speed = k % 2 === 0 ? 25 : 30;
      car.spawn({ position: { x: j.pos.x, y: 1, z: j.pos.z }, rotation: yaw(heading) }, speed);
      for (let i = 0; i < GRIND_TICKS; i++) {
        step(ctl(1, 0, steer));
        const s = car.state();
        const where = `run ${k} (node ${j.id}, heading ${heading.toFixed(3)}, ${speed} m/s, steer ${steer})`;
        if (!scene.constraint!.contains(s.pose.position)) {
          return violation('no-tunnel', k * GRIND_TICKS + i, `${where} left the corridor at (${s.pose.position.x.toFixed(1)}, ${s.pose.position.z.toFixed(1)})`, s);
        }
        if (s.upright < 0.3) return violation('upright', k * GRIND_TICKS + i, `${where} flipped the car (upright ${s.upright.toFixed(2)})`, s);
      }
    }
    return null;
  }),
};

/** A flipped car off the road is put back by `reset()`: upright, still, inside the corridor. */
const reset: CorridorScenario = {
  name: 'reset',
  seed: 0,
  run: (game) => driven(game, (scene, step) => {
    const car = scene.active;
    const p = car.state().pose.position;
    car.spawn({ position: { x: p.x, y: 3, z: p.z }, rotation: { x: 0, y: 0, z: 1, w: 0 } }, 0);
    for (let i = 0; i < 120; i++) step(NONE);
    scene.reset!();
    for (let i = 0; i < 120; i++) step(NONE);
    const s = car.state();
    if (s.upright < 0.95) return violation('assertion', 239, `after reset the car is not upright (${s.upright.toFixed(2)})`, s);
    if (Math.abs(s.speed) > 0.5) return violation('assertion', 239, `after reset the car still moves at ${s.speed.toFixed(1)} m/s`, s);
    if (!scene.constraint!.contains(s.pose.position, 1)) return violation('no-tunnel', 239, 'after reset the car is outside the corridor', s);
    return null;
  }),
};

export const CORRIDOR_SCENARIOS: CorridorScenario[] = [
  ...LOOP_STARTS.map(loopScenario),
  ...CORRIDOR_MONKEY_SEEDS.map(monkeyScenario),
  wallHits,
  junctionFullLock,
  reset,
];
