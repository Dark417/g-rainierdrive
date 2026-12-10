// P0 acceptance: the game plays itself headless (design doc 4.9, 9.3, 9.6). Locked for implementers.
import { describe, expect, it } from 'vitest';
import { INVARIANTS, monkey, replayBot, runHeadless, type Invariant } from '../../../src/engine/testkit';
import { game } from '../../../src/games/rainier-drive';

describe('P0 headless playtest', () => {
  it('ships the P0 invariants', () => {
    const ids = INVARIANTS.map((i) => i.id);
    for (const id of ['finite', 'no-tunnel', 'upright', 'speed-cap']) expect(ids).toContain(id);
  });

  // Planner, 2026-12-10 (P1-13): the default scene moves on with the phases (P1: corridor); P0 only needs the physics scene to exist.
  it('has a physics scene, and the default scene exists', () => {
    expect(typeof game.scenes[game.defaultScene]).toBe('function');
    expect(typeof game.scenes.physics).toBe('function');
  });

  it.each([1, 2, 3])('monkey seed %i drives 20,000 ticks in the physics scene with no violation', async (seed) => {
    const r = await runHeadless({ game, scene: 'physics', bot: monkey(seed), ticks: 20_000, seed, invariants: INVARIANTS });
    expect(r.violations).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.ticks).toBe(20_000);
    expect(r.distanceM).toBeGreaterThan(100);
  }, 120_000);

  it('records a run that replays to exactly the same result', async () => {
    const a = await runHeadless({ game, scene: 'physics', bot: monkey(7), ticks: 3_000, seed: 7, invariants: INVARIANTS });
    expect(a.recording.inputs.length).toBe(3_000);
    expect(a.recording.scene).toBe('physics');
    const b = await runHeadless({ game, scene: 'physics', bot: replayBot(a.recording), ticks: 3_000, seed: 7, invariants: INVARIANTS });
    expect(b.distanceM).toBe(a.distanceM);
  }, 60_000);

  it('different seeds give different drives', async () => {
    const a = await runHeadless({ game, scene: 'physics', bot: monkey(11), ticks: 1_500, seed: 11, invariants: [] });
    const b = await runHeadless({ game, scene: 'physics', bot: monkey(12), ticks: 1_500, seed: 12, invariants: [] });
    expect(a.distanceM).not.toBe(b.distanceM);
  }, 60_000);

  it('reports a violation with its tick, state and a recording', async () => {
    const always: Invariant = { id: 'always-fails', check: () => 'boom' };
    const r = await runHeadless({ game, scene: 'physics', bot: monkey(1), ticks: 50, seed: 1, invariants: [always] });
    expect(r.ok).toBe(false);
    expect(r.violations.length).toBeGreaterThan(0);
    expect(r.violations[0].id).toBe('always-fails');
    expect(r.violations[0].detail).toBe('boom');
    expect(typeof r.violations[0].tick).toBe('number');
    expect(Number.isFinite(r.violations[0].state.pose.position.x)).toBe(true);
    expect(r.recording.seed).toBe(1);
  }, 60_000);
});
