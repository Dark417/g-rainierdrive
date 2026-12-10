import { describe, expect, it } from 'vitest';
import {
  INVARIANTS, monkey, replayBot, runHeadless,
  type Invariant, type RunContext,
} from '../../src/engine/testkit';
import type { VehicleState } from '../../src/engine/vehicle';
import { game } from '../../src/games/rainier-drive';
import { createArenaConstraint } from '../../src/games/rainier-drive/physics-scene';

const good: VehicleState = {
  pose: { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  velocity: { x: 0, y: 0, z: -10 },
  speed: 10, heading: 0, onGround: true, upright: 1,
};
const constraint = createArenaConstraint();
const ctx = (patch: Partial<VehicleState>): RunContext => ({ tick: 5, state: { ...good, ...patch }, constraint, topSpeed: 30 });
const inv = (id: string): Invariant => INVARIANTS.find((i) => i.id === id)!;

describe('invariants', () => {
  it('all pass on a normal state', () => {
    for (const i of INVARIANTS) expect(i.check(ctx({})), i.id).toBeNull();
  });

  it('finite fails on NaN pose and infinite velocity', () => {
    const nan = { ...good.pose, position: { x: NaN, y: 1, z: 0 } };
    expect(inv('finite').check(ctx({ pose: nan }))).toMatch(/NaN/);
    expect(inv('finite').check(ctx({ velocity: { x: 0, y: Infinity, z: 0 } }))).not.toBeNull();
  });

  it('no-tunnel fails outside the arena and below the floor', () => {
    const at = (x: number, y: number, z: number) => ({ ...good.pose, position: { x, y, z } });
    expect(inv('no-tunnel').check(ctx({ pose: at(300, 1, 0) }))).toMatch(/outside/);
    expect(inv('no-tunnel').check(ctx({ pose: at(0, 1, -251) }))).not.toBeNull();
    expect(inv('no-tunnel').check(ctx({ pose: at(0, -5, 0) }))).not.toBeNull();
  });

  it('upright fails for an upside-down car', () => {
    expect(inv('upright').check(ctx({ upright: -1 }))).not.toBeNull();
    expect(inv('upright').check(ctx({ upright: 0.3 }))).not.toBeNull();
  });

  it('speed-cap fails over 1.2x top speed, passes at the cap', () => {
    expect(inv('speed-cap').check(ctx({ velocity: { x: 0, y: 0, z: -36 } }))).toBeNull();
    expect(inv('speed-cap').check(ctx({ velocity: { x: 0, y: 0, z: -37 } }))).not.toBeNull();
  });
});

describe('runHeadless', () => {
  it('monkey drives 5,000 ticks with no violation', async () => {
    const r = await runHeadless({ game, scene: 'physics', bot: monkey(1), ticks: 5_000, seed: 1, invariants: INVARIANTS });
    expect(r.violations).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.ticks).toBe(5_000);
    expect(r.distanceM).toBeGreaterThan(50);
  }, 60_000);

  it('replaying a recording gives exactly the same distance', async () => {
    const a = await runHeadless({ game, scene: 'physics', bot: monkey(7), ticks: 2_000, seed: 7, invariants: INVARIANTS });
    const b = await runHeadless({ game, scene: 'physics', bot: replayBot(a.recording), ticks: 2_000, seed: 7, invariants: INVARIANTS });
    expect(b.distanceM).toBe(a.distanceM);
    expect(b.recording.inputs).toEqual(a.recording.inputs);
  }, 60_000);

  it('an always-failing invariant gives ok=false with tick, state and recording', async () => {
    const always: Invariant = { id: 'always-fails', check: () => 'boom' };
    const r = await runHeadless({ game, scene: 'physics', bot: monkey(1), ticks: 50, seed: 1, invariants: [always] });
    expect(r.ok).toBe(false);
    expect(r.violations[0]).toMatchObject({ id: 'always-fails', tick: 0, detail: 'boom' });
    expect(Number.isFinite(r.violations[0].state.pose.position.x)).toBe(true);
    expect(r.ticks).toBe(1);
    expect(r.recording.inputs).toHaveLength(1);
  });

  it('no-tunnel reports a car placed outside the walls', async () => {
    const scene = await game.scenes.physics; // factory only; spawn outside via a wrapper game
    const outside = {
      ...game,
      scenes: {
        physics: async (c: Parameters<typeof scene>[0]) => {
          const s = await scene(c);
          s.active.spawn({ position: { x: 400, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } });
          return s;
        },
      },
    };
    const r = await runHeadless({ game: outside, scene: 'physics', bot: monkey(1), ticks: 10, seed: 1, invariants: INVARIANTS });
    expect(r.ok).toBe(false);
    expect(r.violations.map((v) => v.id)).toContain('no-tunnel');
  });

  it('takes the speed-cap top speed from the car under test unless RunOptions.topSpeed is given', async () => {
    const run = (topSpeed?: number) => runHeadless({ game, scene: 'physics', bot: monkey(1), ticks: 5, seed: 1, invariants: [], topSpeed });
    expect((await run()).topSpeed).toBe(30);
    expect((await run(12)).topSpeed).toBe(12);
  });

  it('rejects an unknown scene', async () => {
    await expect(runHeadless({ game, scene: 'nope', bot: monkey(1), ticks: 1, seed: 1, invariants: [] })).rejects.toThrow(/unknown scene/);
  });
});
