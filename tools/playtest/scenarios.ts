// Scripted playtest scenarios. Each drives a fixed control script and asserts what the car did, so a car that
// ignores throttle, brake, steering or handbrake (or a scene without its test wall) fails (P0-14).
import type { ControlInput, GameDefinition } from '../../src/engine/core';
import { INVARIANTS, runHeadless, type Bot, type RunResult, type Violation } from '../../src/engine/testkit';
import type { VehicleState } from '../../src/engine/vehicle';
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
