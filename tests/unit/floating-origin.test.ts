import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createFloatingOrigin } from '../../src/engine/world';
import { game } from '../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

describe('floating origin (P6-3, D6)', () => {
  it('shifts deterministically past 5 km threshold and preserves world <-> local round-trip', () => {
    const fo = createFloatingOrigin(5_000);
    expect(fo.maybeShift({ x: 3_000, y: 10, z: 3_000 }).shifted).toBe(false);
    expect(fo.shifts()).toBe(0);

    const sh = fo.maybeShift({ x: 4_000, y: 100, z: 4_000 });
    expect(sh.shifted).toBe(true);
    expect(fo.shifts()).toBe(1);
    expect(fo.origin()).toEqual({ x: 4_000, y: 0, z: 4_000 });

    const local = fo.toLocal({ x: 4_123.5, y: 150, z: 3_900.25 });
    expect(local).toEqual({ x: 123.5, y: 150, z: -99.75 });
    expect(fo.toWorld(local)).toEqual({ x: 4_123.5, y: 150, z: 3_900.25 });
  });

  it('city scene shifts origin and loads/unloads chunks cleanly when spawning at SeaTac and Paradise', async () => {
    world = await createPhysicsWorld();
    const scene = await game.scenes.city({ physics: world, view: null });
    for (let i = 0; i < 30; i++) scene.step(NONE);
    const s0 = scene.chunkStats!();
    expect(s0.loaded).toBeGreaterThan(0);
    expect(s0.loaded).toBeLessThan(35);
    expect(s0.originShifts).toBe(0);

    // Jump to Paradise (~104 km away)
    scene.active.spawn(scene.safePoses!.paradise, 0);
    scene.refresh?.();
    for (let i = 0; i < 60; i++) scene.step(NONE);
    const s1 = scene.chunkStats!();
    expect(s1.originShifts).toBeGreaterThanOrEqual(1);
    expect(s1.loaded).toBeGreaterThan(0);
    expect(s1.loaded).toBeLessThan(35);

    const st = scene.active.state();
    expect(st.pose.position.y).toBeGreaterThan(1_400);
    expect(st.onGround).toBe(true);
    expect(st.upright).toBeGreaterThan(0.95);
    expect(Math.hypot(st.pose.position.x - s1.origin.x, st.pose.position.z - s1.origin.z)).toBeLessThan(5_000);
  }, 60_000);
});
