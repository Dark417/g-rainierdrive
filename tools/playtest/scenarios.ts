// Scripted playtest scenarios. Each drives a fixed control script and asserts what the car did, so a car that
// ignores throttle, brake, steering or handbrake (or a scene without its test wall) fails (P0-14).
import { createRng, flightTrack, type ControlInput, type GameDefinition, type Scene } from '../../src/engine/core';
import { createPhysicsWorld } from '../../src/engine/sim';
import { ABOVE_GROUND, INVARIANTS, INVARIANTS_P2, ON_ROAD, followRoute, monkey, runHeadless, soarBot, type Bot, type Recording, type RunResult, type Violation } from '../../src/engine/testkit';
import type { Vec3 } from '../../src/engine/sim';
import { DEFAULT_PARAGLIDER, type VehicleState } from '../../src/engine/vehicle';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';
import { LAUNCHES, cityWorld, roadWorld } from '../../src/games/rainier-drive';
import { muirHeights } from './muir-heights';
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

/** The game's scene, with the car moved to the named teleport's safe pose. */
function startedAt(game: GameDefinition, sceneName: string, place: string): GameDefinition {
  return {
    ...game,
    scenes: {
      ...game.scenes,
      [sceneName]: async (ctx) => {
        const scene = await game.scenes[sceneName](ctx);
        scene.active.spawn(scene.safePoses![place]);
        return scene;
      },
    },
  };
}

const violation = (id: string, tick: number, detail: string, state: VehicleState): Violation => ({ id, tick, detail, state });

/** A hand-driven run: `body` steps the scene and returns its first violation (or null). */
async function driven(
  game: GameDefinition,
  body: (scene: Scene, step: (i: ControlInput) => void) => Violation | null,
  sceneName = CORRIDOR,
  landHeight?: (x: number, z: number) => number | null,
): Promise<RunResult> {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes[sceneName]({ physics, view: null, landHeight });
  try {
    let spawn = scene.active.state().pose;
    let speed = 0;
    let inputs: ControlInput[] = [];
    let flight: Recording['flight'];
    let track: (number[] | null)[] = [];
    // The replay must start where the failing run did: a spawn() or reset() inside `body` restarts the recording there.
    const car = scene.active;
    const carSpawn = car.spawn.bind(car);
    car.spawn = (pose, forwardSpeed = 0) => {
      carSpawn(pose, forwardSpeed);
      spawn = pose;
      speed = forwardSpeed;
      inputs = [];
      flight = undefined;
    };
    if (scene.reset) {
      const sceneReset = scene.reset.bind(scene);
      scene.reset = () => {
        sceneReset();
        spawn = car.state().pose;
        speed = 0;
        inputs = [];
        flight = undefined;
      };
    }
    if (scene.getInOut) {
      const inOut = scene.getInOut.bind(scene);
      scene.getInOut = () => {
        const why = inOut(), start = why === null ? scene.flightState?.() : null;
        if (start) { // a take-off: the recording begins in the air
          flight = { start, changes: [], track: (track = []) };
          spawn = scene.active.state().pose;
          speed = 0;
          inputs = [];
        }
        return why;
      };
    }
    let ticks = 0;
    let distanceM = 0;
    const step = (i: ControlInput) => {
      const before = scene.active.state().pose.position;
      inputs.push(i);
      scene.step(i);
      if (flight) track.push(flightTrack(scene.flightState!()));
      const after = scene.active.state().pose.position;
      distanceM += Math.hypot(after.x - before.x, after.z - before.z);
      ticks++;
    };
    const v = body(scene, step);
    return { ok: v === null, ticks, topSpeed: scene.active.topSpeed, distanceM, violations: v ? [v] : [], recording: { seed: 0, scene: sceneName, spawn, speed, inputs, ...(flight ? { flight } : {}) } };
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
      const r = await runHeadless({ game: startedAt(game, CORRIDOR, place), scene: CORRIDOR, bot, ticks, seed: 0, invariants: INVARIANTS });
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

// ---- P2-6: the city scenes (layered roads with real heights, INVARIANTS_P2, plus every qualifying underpass).

export const CITY = 'city';
const CITY_MONKEY_INVARIANTS = INVARIANTS_P2.filter((i) => i.id !== 'not-stuck');

interface Crossing {
  upper: RoadEdge;
  lower: RoadEdge;
  lowerSeg: number;
  x: number;
  z: number;
  lowerY: number;
}

/** Every plan crossing between two edges of different layers that share no graph node. */
function findCrossings(graph: RoadGraph): Crossing[] {
  const CELL = 100;
  type Seg = { e: RoadEdge; i: number };
  const cells = new Map<string, Seg[]>();
  for (const e of graph.edges) {
    for (let i = 0; i + 1 < e.points.length; i++) {
      const a = e.points[i], b = e.points[i + 1];
      for (let cx = Math.floor(Math.min(a.x, b.x) / CELL); cx <= Math.floor(Math.max(a.x, b.x) / CELL); cx++) {
        for (let cz = Math.floor(Math.min(a.z, b.z) / CELL); cz <= Math.floor(Math.max(a.z, b.z) / CELL); cz++) {
          const k = `${cx},${cz}`;
          const list = cells.get(k);
          if (list) list.push({ e, i }); else cells.set(k, [{ e, i }]);
        }
      }
    }
  }
  const out: Crossing[] = [];
  const seen = new Set<string>();
  for (const list of cells.values()) {
    for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
      const s = list[p], t = list[q];
      if (s.e.id === t.e.id || s.e.layer === t.e.layer) continue;
      if (s.e.from === t.e.from || s.e.from === t.e.to || s.e.to === t.e.from || s.e.to === t.e.to) continue;
      const key = s.e.id < t.e.id ? `${s.e.id}:${s.i}:${t.e.id}:${t.i}` : `${t.e.id}:${t.i}:${s.e.id}:${s.i}`;
      if (seen.has(key)) continue;
      const a = s.e.points[s.i], b = s.e.points[s.i + 1], c = t.e.points[t.i], d = t.e.points[t.i + 1];
      const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z;
      const den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const u = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den;
      const v = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
      if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
      seen.add(key);
      const sUp = s.e.layer > t.e.layer;
      const loY = sUp ? c.y + (d.y - c.y) * v : a.y + (b.y - a.y) * u;
      out.push({
        upper: sUp ? s.e : t.e,
        lower: sUp ? t.e : s.e,
        lowerSeg: sUp ? t.i : s.i,
        x: a.x + rx * u,
        z: a.z + rz * u,
        lowerY: loY,
      });
    }
  }
  out.sort((m, n) => m.upper.id - n.upper.id || m.lower.id - n.lower.id || m.lowerSeg - n.lowerSeg);
  return out;
}

function cityLoopScenario(place: (typeof LOOP_STARTS)[number]): CorridorScenario {
  return {
    name: `city-loop-${place}`,
    seed: 0,
    async run(game, { ticks = TICKS } = {}) {
      const { enu } = cityWorld();
      const route = game.routes.loop.map((p) => enu.toLocal(p));
      const follow = followRoute(route, { start: enu.toLocal(game.teleports[place]) });
      let last: VehicleState | null = null;
      const bot = Object.assign(
        (s: VehicleState, t: number) => { last = s; return follow(s, t); },
        { progress: follow.progress, routeLength: follow.routeLength },
      );
      const r = await runHeadless({ game: startedAt(game, CITY, place), scene: CITY, bot, ticks, seed: 0, invariants: [...INVARIANTS_P2, ON_ROAD] });
      const min = MIN_LOOP_M * (ticks / TICKS);
      if (r.ok && r.ticks === ticks && r.distanceM < min) {
        const detail = `followed the city loop only ${r.distanceM.toFixed(0)} m in ${ticks} ticks, expected over ${min.toFixed(0)} m`;
        return { ...r, ok: false, violations: [violation('stuck', ticks - 1, detail, last!)] };
      }
      return r;
    },
  };
}

const cityMonkeyScenario = (seed: number): CorridorScenario => ({
  name: 'city-monkey',
  seed,
  async run(game, { ticks = TICKS } = {}) {
    const inner = monkey(seed);
    let last: VehicleState | null = null;
    const bot: Bot = (s, t) => { last = s; return inner(s, t); };
    // Random monkey blindly holds throttle into walls; drop `not-stuck` and keep the distance floor + all other P2 invariants.
    const r = await runHeadless({ game, scene: CITY, bot, ticks, seed, invariants: CITY_MONKEY_INVARIANTS });
    const min = MIN_MONKEY_M * (ticks / TICKS);
    if (r.ok && r.ticks === ticks && r.distanceM < min) {
      const detail = `explored city only ${r.distanceM.toFixed(0)} m in ${ticks} ticks, expected over ${min.toFixed(0)} m`;
      return { ...r, ok: false, violations: [violation('stuck', ticks - 1, detail, last!)] };
    }
    return r;
  },
});

/** 100 wall hits at 25 m/s in the layered city scene: car stays in its corridor/level and upright. */
const cityWallHits: CorridorScenario = {
  name: 'city-wall-hits',
  seed: 20261211,
  run: (game, { ticks = HITS * HIT_TICKS } = {}) => driven(game, (scene, step) => {
    const { corridor } = cityWorld();
    const car = scene.active;
    const rng = createRng(20261211);
    const walls = corridor.walls;
    const wallY = corridor.wallY;
    const count = walls.length / 4;
    const hits = Math.min(HITS, Math.floor(ticks / HIT_TICKS));
    for (let done = 0, guard = 0; done < hits; guard++) {
      if (guard > 200_000) throw new Error('could not find usable city wall segments');
      const n = Math.floor(rng() * count);
      const k = n * 4;
      const x1 = walls[k], z1 = walls[k + 1], x2 = walls[k + 2], z2 = walls[k + 3];
      const y = (wallY[n * 2] + wallY[n * 2 + 1]) / 2;
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 6) continue;
      const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      let nx = -tz, nz = tx;
      if (!corridor.contains({ x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 }, 2)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 }, 2)) continue;
      const h = corridor.surfaceHeight({ x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 });
      if (h === null || Math.abs(h - y) > 1) continue;
      const angle = (30 + rng() * 60) * (Math.PI / 180);
      const sign = rng() < 0.5 ? 1 : -1;
      const heading = Math.atan2(sign * tx * Math.cos(angle) - nx * Math.sin(angle), -(sign * tz * Math.cos(angle) - nz * Math.sin(angle)));
      car.spawn({ position: { x: mx + nx * 7, y: h + 1, z: mz + nz * 7 }, rotation: yaw(heading) }, 25);
      for (let i = 0; i < HIT_TICKS; i++) {
        step(ctl(1, 0, 0));
        const s = car.state();
        const p = s.pose.position;
        if (!scene.constraint!.contains(p)) {
          return violation('in-corridor', done * HIT_TICKS + i, `hit ${done} (wall ${n}, ${(angle * 57.3).toFixed(0)} deg) left city corridor at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`, s);
        }
        if (s.upright < 0.3) {
          return violation('upright', done * HIT_TICKS + i, `hit ${done} (wall ${n}, ${(angle * 57.3).toFixed(0)} deg) flipped in city (upright ${s.upright.toFixed(2)})`, s);
        }
      }
      done++;
    }
    return null;
  }, CITY),
};

/** Flipped car in city is restored upright, still, inside the corridor and on the road surface. */
const cityReset: CorridorScenario = {
  name: 'city-reset',
  seed: 0,
  run: (game) => driven(game, (scene, step) => {
    const { corridor } = cityWorld();
    const car = scene.active;
    const p = car.state().pose.position;
    car.spawn({ position: { x: p.x, y: p.y + 2, z: p.z }, rotation: { x: 0, y: 0, z: 1, w: 0 } }, 0);
    for (let i = 0; i < 120; i++) step(NONE);
    scene.reset!();
    for (let i = 0; i < 120; i++) step(NONE);
    const s = car.state();
    if (s.upright < 0.95) return violation('assertion', 239, `after city reset the car is not upright (${s.upright.toFixed(2)})`, s);
    if (Math.abs(s.speed) > 0.5) return violation('assertion', 239, `after city reset the car still moves at ${s.speed.toFixed(1)} m/s`, s);
    if (!scene.constraint!.contains(s.pose.position, 1)) return violation('in-corridor', 239, 'after city reset the car is outside the corridor', s);
    const h = corridor.surfaceHeight(s.pose.position);
    if (h === null || s.pose.position.y - h < 0 || s.pose.position.y - h > 2.5) {
      return violation('on-surface', 239, `after city reset ride height is ${h === null ? 'null' : (s.pose.position.y - h).toFixed(2)} m`, s);
    }
    return null;
  }, CITY),
};

/** Drives underneath every qualifying grade-separated crossing (60 m before -> 60 m after), staying in-corridor on the lower deck. */
const cityUnderpasses: CorridorScenario = {
  name: 'city-underpasses',
  seed: 0,
  run: (game) => driven(game, (scene, step) => {
    const { graph, corridor } = cityWorld();
    const car = scene.active;
    let totalTick = 0;
    for (const c of findCrossings(graph)) {
      const pts = c.lower.points;
      let i = c.lowerSeg;
      let at = { x: c.x, y: c.lowerY, z: c.z };
      let left = 60;
      while (i >= 0) {
        const a = pts[i];
        const d = Math.hypot(at.x - a.x, at.z - a.z);
        if (d >= left) {
          const t = left / d;
          at = { x: at.x + (a.x - at.x) * t, y: at.y + (a.y - at.y) * t, z: at.z + (a.z - at.z) * t };
          left = 0;
          break;
        }
        left -= d;
        at = a;
        i--;
      }
      if (left > 0) continue;
      let after = Math.hypot(pts[c.lowerSeg + 1].x - c.x, pts[c.lowerSeg + 1].z - c.z);
      for (let j = c.lowerSeg + 1; j + 1 < pts.length; j++) {
        after += Math.hypot(pts[j + 1].x - pts[j].x, pts[j + 1].z - pts[j].z);
      }
      if (after < 60) continue;
      // Cut the route 60 m past the crossing (120 m total drive).
      const route = [at];
      for (let k = i + 1; k <= c.lowerSeg; k++) route.push(pts[k]);
      route.push({ x: c.x, y: c.lowerY, z: c.z });
      let rem = 60;
      let prev = { x: c.x, y: c.lowerY, z: c.z };
      for (let j = c.lowerSeg + 1; j < pts.length && rem > 0; j++) {
        const b = pts[j];
        const d = Math.hypot(b.x - prev.x, b.z - prev.z);
        if (d >= rem) {
          const t = rem / d;
          route.push({ x: prev.x + (b.x - prev.x) * t, y: prev.y + (b.y - prev.y) * t, z: prev.z + (b.z - prev.z) * t });
          rem = 0;
        } else {
          route.push(b);
          rem -= d;
          prev = b;
        }
      }
      const heading = Math.atan2(route[1].x - route[0].x, -(route[1].z - route[0].z));
      car.spawn({ position: { x: at.x, y: at.y + 1, z: at.z }, rotation: yaw(heading) }, 12);
      const bot = followRoute(route, { cruise: 12 });
      let passed = false;
      let finished = false;
      let offSurface = 0;
      for (let tick = 0; tick < 900; tick++, totalTick++) {
        const s0 = car.state();
        step(bot(s0, tick));
        const s = car.state();
        const p = s.pose.position;
        if (!corridor.contains(p, -0.5)) {
          return violation('in-corridor', totalTick, `under ${c.upper.id} on ${c.lower.id}: left corridor at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`, s);
        }
        if (s.upright <= 0.3) {
          return violation('upright', totalTick, `under ${c.upper.id} on ${c.lower.id}: flipped (upright ${s.upright.toFixed(2)})`, s);
        }
        const h = corridor.surfaceHeight(p);
        offSurface = h !== null && p.y - h >= 0 && p.y - h <= 2.5 ? 0 : offSurface + 1;
        if (offSurface >= 30) {
          return violation('on-surface', totalTick, `under ${c.upper.id} on ${c.lower.id}: off surface for 30 ticks`, s);
        }
        if (Math.hypot(p.x - c.x, p.z - c.z) < 4) {
          passed = true;
          if (Math.abs(p.y - 0.8 - c.lowerY) >= 1.5) {
            return violation('on-surface', totalTick, `under ${c.upper.id} on ${c.lower.id}: wrong level (y ${p.y.toFixed(2)} vs lower ${c.lowerY.toFixed(2)})`, s);
          }
        }
        if (passed && bot.progress() >= 0.99) {
          finished = true;
          break;
        }
      }
      if (!passed) {
        return violation('progress', totalTick, `under ${c.upper.id} on ${c.lower.id}: never reached crossing`, car.state());
      }
      if (!finished) {
        return violation('progress', totalTick, `under ${c.upper.id} on ${c.lower.id}: passed the crossing but stopped at ${(bot.progress() * 100).toFixed(0)} % of the route`, car.state());
      }
    }
    return null;
  }, CITY),
};

/** P4-5: 5-minute (18,000-tick) traffic stability run on the city loop — verifies bounded NPC counts and zero car invariant violations. */
const cityTraffic5Min: CorridorScenario = {
  name: 'city-traffic-5min',
  seed: 42,
  async run(game, { ticks = 18_000 } = {}) {
    return driven(game, (scene, step) => {
      const { enu } = cityWorld();
      const route = game.routes.loop.map((p) => enu.toLocal(p));
      const bot = followRoute(route, { start: enu.toLocal(game.teleports.spaceNeedle) });
      let sawTraffic = false;
      for (let tick = 0; tick < ticks; tick++) {
        const st = scene.active.state();
        step(bot(st, tick));
        if (tick >= 180 && tick % 60 === 0) {
          const stats = scene.trafficStats?.() ?? { vehicles: 0, pedestrians: 0 };
          if (stats.vehicles > 0) sawTraffic = true;
          if (stats.vehicles > 45 || stats.pedestrians > 60) {
            return violation('traffic-cap', tick, `traffic exceeded cap: vehicles=${stats.vehicles}, pedestrians=${stats.pedestrians}`, scene.active.state());
          }
        }
        const after = scene.active.state();
        if (!Number.isFinite(after.pose.position.x) || !Number.isFinite(after.pose.position.y) || !Number.isFinite(after.pose.position.z)) {
          return violation('nan', tick, 'non-finite car position during traffic run', after);
        }
        if (after.upright <= 0.3) {
          return violation('upright', tick, `flipped during traffic run (upright ${after.upright.toFixed(2)})`, after);
        }
      }
      if (ticks >= 180 && !sawTraffic) {
        return violation('traffic-empty', ticks - 1, 'no NPC vehicles spawned during 5-minute city traffic run', scene.active.state());
      }
      return null;
    }, CITY);
  },
};

/** P11-F4-T1: from the start on foot to the car, in, 1 km of the loop, stop, out, and a short walk away from the car. */
const walkToCar: CorridorScenario = {
  name: 'walk-to-car',
  seed: 0,
  run: (game) => driven(game, (scene, step) => {
    const { car, person } = scene;
    const at = (): Vec3 => scene.active.state().pose.position;
    const gap = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.z - b.z);
    let tick = 0;
    const go = (input: ControlInput): void => { step(input); tick++; };
    const fail = (detail: string): Violation => violation('walk-to-car', tick, detail, scene.active.state());
    scene.startOnFoot!();
    if (scene.active !== person) return fail('the game did not start on foot');
    const to = car!.state().pose.position, away = gap(at(), to);
    if (away < 10 || away > 30) return fail(`the car stands ${away.toFixed(1)} m from the start`);
    for (let i = 0; i < 60 * 40 && gap(at(), to) > 2.5; i++) go({ ...NONE, throttle: 1, look: Math.atan2(to.x - at().x, -(to.z - at().z)) });
    const why = scene.getInOut!();
    if (why) return fail(`no way into the car after the walk: ${why}`);
    const { enu } = cityWorld();
    const bot = followRoute(game.routes.loop.map((p) => enu.toLocal(p)), { start: at() });
    let driven = 0;
    for (let i = 0; i < 60 * 240 && driven < 1000; i++) {
      const before = at();
      go(bot(scene.active.state(), i));
      driven += gap(before, at());
    }
    if (driven < 1000) return fail(`drove only ${driven.toFixed(0)} m in 4 minutes`);
    for (let i = 0; i < 600 && Math.abs(scene.active.state().speed) > 0.2; i++) go({ ...NONE, handbrake: 1 });
    const stay = scene.getInOut!();
    if (stay) return fail(`no way out of the car after the drive: ${stay}`);
    const parked = car!.state().pose.position, heading = car!.state().heading;
    for (let i = 0; i < 600; i++) go({ ...NONE, throttle: 1, look: heading + Math.PI });
    if (gap(at(), parked) < 8) return fail(`walked only ${gap(at(), parked).toFixed(1)} m away from the car`);
    if (gap(car!.state().pose.position, parked) > 0.01) return fail('the parked car moved');
    return null;
  }, CITY),
};

const SOAR_TICKS = 36_000;

/** P12-F6-T1: take off at Camp Muir over the real land and stay up for 10 minutes in the lift of the slopes, never below the ground. */
const soarCampMuir: CorridorScenario = {
  name: 'soar-camp-muir',
  seed: 0,
  run: (game, { ticks = SOAR_TICKS } = {}) => {
    const groundAt = muirHeights(cityWorld().enu), { wind } = LAUNCHES.find((l) => l.id === 'campMuir')!;
    return driven(game, (scene, step) => {
      scene.toLaunch!('campMuir');
      const why = scene.getInOut!();
      if (why) return violation('soar-camp-muir', 0, `no take-off: ${why}`, scene.active.state());
      const bot = soarBot({ groundAt, wind }, DEFAULT_PARAGLIDER), run = {};
      for (let tick = 0; tick < ticks; tick++) {
        const input = bot(scene.active.state(), tick);
        step(input);
        const state = scene.active.state();
        if (scene.active.kind !== 'paraglider' || state.onGround) return violation('soar-camp-muir', tick, 'landed before the time was over', state);
        for (const inv of [...INVARIANTS, ABOVE_GROUND]) {
          const detail = inv.check({ tick, state, constraint: scene.constraint, topSpeed: scene.active.topSpeed, input, run });
          if (detail) return violation(inv.id, tick, detail, state);
        }
      }
      return null;
    }, CITY, groundAt);
  },
};

export const CITY_SCENARIOS: CorridorScenario[] = [
  ...LOOP_STARTS.map(cityLoopScenario),
  ...CORRIDOR_MONKEY_SEEDS.map(cityMonkeyScenario),
  cityWallHits,
  cityReset,
  walkToCar,
  soarCampMuir,
  cityUnderpasses,
  cityTraffic5Min,
];
