// Tasks P2-5: unit tests for the four new P2 invariants (in-corridor, on-surface, not-stuck, progress).
import { describe, expect, it } from 'vitest';
import type { ControlInput, WorldConstraint } from '../../src/engine/core';
import type { Vec3 } from '../../src/engine/sim';
import { INVARIANTS, INVARIANTS_P2, type Invariant, type RunContext } from '../../src/engine/testkit';
import type { VehicleState } from '../../src/engine/vehicle';

const IDLE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const GAS: ControlInput = { throttle: 0.8, brake: 0, steer: 0, handbrake: 0 };

const baseState: VehicleState = {
  pose: { position: { x: 0, y: 10.8, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  velocity: { x: 0, y: 0, z: -10 },
  speed: 10,
  heading: 0,
  onGround: true,
  upright: 1,
};

/** Box corridor [-10, 10] in x and z with surface height 10 m inside (plus margin support). */
const surfaceConstraint: WorldConstraint & { surfaceHeight(p: Vec3): number | null } = {
  contains(p, margin = 0) {
    const lim = 10 - margin;
    return Math.abs(p.x) <= lim && Math.abs(p.z) <= lim;
  },
  nearestValidPose: () => baseState.pose,
  addColliders: () => {},
  surfaceHeight: (p) => (Math.abs(p.x) <= 10 && Math.abs(p.z) <= 10 ? 10 : null),
};

const inv = (id: string): Invariant => INVARIANTS_P2.find((i) => i.id === id)!;

function makeCtx(patch: Partial<RunContext> = {}, statePatch: Partial<VehicleState> = {}): RunContext {
  return {
    tick: 0,
    state: { ...baseState, ...statePatch },
    constraint: surfaceConstraint,
    topSpeed: 30,
    input: GAS,
    run: {},
    ...patch,
  };
}

describe('INVARIANTS_P2 (P2-5)', () => {
  it('keeps INVARIANTS at the 4 P0 rules and adds 4 new rules to INVARIANTS_P2', () => {
    expect(INVARIANTS.map((i) => i.id)).toEqual(['finite', 'no-tunnel', 'upright', 'speed-cap']);
    expect(INVARIANTS_P2.map((i) => i.id)).toEqual([
      'finite', 'no-tunnel', 'upright', 'speed-cap',
      'in-corridor', 'on-surface', 'not-stuck', 'progress',
    ]);
  });

  it('in-corridor: allows up to 0.5 m outside the corridor and reports beyond 0.5 m', () => {
    const rule = inv('in-corridor');
    const at = (x: number) => makeCtx({}, { pose: { ...baseState.pose, position: { x, y: 10.8, z: 0 } } });
    expect(rule.check(at(0))).toBeNull();
    expect(rule.check(at(10.4))).toBeNull();
    expect(rule.check(at(10.6))).toMatch(/outside/);
  });

  it('on-surface: ignores a brief 29-tick hop and reports 30 consecutive ticks off-surface', () => {
    const rule = inv('on-surface');
    const run1 = {};
    const atY = (tick: number, y: number, run: object) =>
      makeCtx({ tick, run }, { pose: { ...baseState.pose, position: { x: 0, y, z: 0 } } });

    // 29 ticks airborne (y = 13 -> 3 m above surface), then lands -> never violates
    for (let t = 0; t < 29; t++) expect(rule.check(atY(t, 13, run1))).toBeNull();
    expect(rule.check(atY(29, 10.8, run1))).toBeNull();
    for (let t = 30; t < 59; t++) expect(rule.check(atY(t, 9.5, run1))).toBeNull(); // below surface for 29 ticks

    // 30 consecutive ticks above 2.5 m -> violates on the 30th tick
    const run2 = {};
    for (let t = 0; t < 29; t++) expect(rule.check(atY(t, 13, run2))).toBeNull();
    expect(rule.check(atY(29, 13, run2))).toMatch(/ride height/);

    // 30 consecutive ticks with null surface -> violates on the 30th tick
    const run3 = {};
    for (let t = 0; t < 29; t++) {
      expect(rule.check(makeCtx({ tick: t, run: run3 }, { pose: { ...baseState.pose, position: { x: 20, y: 10.8, z: 0 } } }))).toBeNull();
    }
    expect(rule.check(makeCtx({ tick: 29, run: run3 }, { pose: { ...baseState.pose, position: { x: 20, y: 10.8, z: 0 } } }))).toMatch(/no road surface/);
  });

  it('not-stuck: passes when moving or coasting, reports 5 s stuck under > 0.5 throttle', () => {
    const rule = inv('not-stuck');

    // Moving or idle throttle for 600 ticks -> fine
    const run1 = {};
    for (let t = 0; t < 400; t++) expect(rule.check(makeCtx({ tick: t, run: run1, input: IDLE }, { speed: 0 }))).toBeNull();
    const run2 = {};
    for (let t = 0; t < 400; t++) expect(rule.check(makeCtx({ tick: t, run: run2, input: GAS }, { speed: 1.0 }))).toBeNull();

    // Stuck under throttle > 0.5 for 299 ticks -> fine; 300th tick (5 s) -> violates
    const run3 = {};
    for (let t = 0; t < 299; t++) expect(rule.check(makeCtx({ tick: t, run: run3, input: GAS }, { speed: 0.2 }))).toBeNull();
    expect(rule.check(makeCtx({ tick: 299, run: run3, input: GAS }, { speed: 0.2 }))).toMatch(/stuck/);
  });

  it('progress: passes when advancing >= 200 m per 60 s (or finished), reports slower progress', () => {
    const rule = inv('progress');
    const makeBot = (routeLength: number, getProgress: () => number) =>
      Object.assign(() => GAS, { progress: getProgress, routeLength });

    // Advancing 240 m in 60 s on a 10 km route -> passes
    let p = 0;
    const fast = makeBot(10_000, () => p);
    const run1 = {};
    for (let t = 0; t <= 4000; t++) {
      p = (t * (4 / 60)) / 10_000;
      expect(rule.check(makeCtx({ tick: t, run: run1, bot: fast }))).toBeNull();
    }

    // Advancing only 120 m in 60 s -> violates at tick 3600
    let pSlow = 0;
    const slow = makeBot(10_000, () => pSlow);
    const run2 = {};
    for (let t = 0; t < 3600; t++) {
      pSlow = (t * (2 / 60)) / 10_000;
      expect(rule.check(makeCtx({ tick: t, run: run2, bot: slow }))).toBeNull();
    }
    pSlow = (3600 * (2 / 60)) / 10_000;
    expect(rule.check(makeCtx({ tick: 3600, run: run2, bot: slow }))).toMatch(/advanced only/);

    // Finished route (progress >= 0.9995) sitting idle past 60 s -> does not violate
    const done = makeBot(1000, () => 1);
    const run3 = {};
    for (let t = 0; t <= 4000; t++) {
      expect(rule.check(makeCtx({ tick: t, run: run3, bot: done }))).toBeNull();
    }
  });
});
describe('no-tunnel tolerance (review card "no-tunnel in INVARIANTS_P2", user chose C)', () => {
  const out = (x: number): Partial<VehicleState> => ({ pose: { position: { x, y: 10.8, z: 0 }, rotation: baseState.pose.rotation } });
  it('a flat world stays exact: 0.3 m outside is a violation', () => {
    expect(inv('no-tunnel').check(makeCtx({}, out(10.3)))).not.toBeNull();
    expect(inv('no-tunnel').check(makeCtx({}, out(9.9)))).toBeNull();
  });
  it('a layered corridor (one with wallBoxes) allows the same 0.5 m as in-corridor', () => {
    const layered = { ...surfaceConstraint, wallBoxes: () => [] };
    for (const id of ['no-tunnel', 'in-corridor']) {
      expect(inv(id).check(makeCtx({ constraint: layered }, out(10.3))), id).toBeNull();
      expect(inv(id).check(makeCtx({ constraint: layered }, out(10.7))), id).not.toBeNull();
    }
  });
});

