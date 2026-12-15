// P6 acceptance (headless): SeaTac -> Mt. Rainier Paradise continuous route, chunked road loading, floating origin (D6),
// 4x time-speed loop (F10.3), and full autopilot drive with zero invariant violations (Roadmap P6, F7.3, F10.1-F10.3).
// Locked for implementers.
import { afterEach, describe, expect, it } from 'vitest';
import { createLoopCore, type ControlInput } from '../../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../../src/engine/sim';
import { INVARIANTS_P2, followRoute, runHeadless } from '../../../src/engine/testkit';
import { TELEPORTS, cityWorld, game } from '../../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

describe('P6 SeaTac -> Mt. Rainier Paradise (F7.3, F10.1-F10.3, D6)', () => {
  it('connects SeaTac to Paradise continuously with >100 km route and >1,400 m mountain elevation (F10.1, F10.2)', () => {
    const { enu, corridor } = cityWorld();
    const route = game.routes.rainier;
    expect(route, 'game.routes.rainier must exist').toBeDefined();
    expect(route.length).toBeGreaterThan(100);

    const paradise = (TELEPORTS as Record<string, { lat: number; lon: number }>).paradise;
    expect(paradise, 'TELEPORTS.paradise must exist').toBeDefined();

    const pts = route.map((ll) => enu.toLocal(ll));
    const seatacPt = enu.toLocal(TELEPORTS.seatac);
    const paradisePt = enu.toLocal(paradise);
    expect(Math.hypot(pts[0].x - seatacPt.x, pts[0].z - seatacPt.z)).toBeLessThan(500);
    expect(Math.hypot(pts[pts.length - 1].x - paradisePt.x, pts[pts.length - 1].z - paradisePt.z)).toBeLessThan(500);

    let totalLen = 0;
    let minH = Infinity;
    let maxH = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      const h = corridor.surfaceHeight(pts[i]);
      expect(h, `route point ${i} must have a road surface height`).not.toBeNull();
      if (h! < minH) minH = h!;
      if (h! > maxH) maxH = h!;
      expect(corridor.contains({ x: pts[i].x, y: h! + 0.8, z: pts[i].z }, 1), `route point ${i} inside corridor`).toBe(true);
    }
    expect(totalLen).toBeGreaterThan(100_000);
    expect(maxH).toBeGreaterThan(1_400);
    expect(maxH - minH).toBeGreaterThan(1_200);
  });

  it('4x time-speed loop advances ~4x physics steps per second while preserving fixed SIM_DT (F10.3)', () => {
    let steps1 = 0;
    const loop1 = createLoopCore({
      stepper: { step: () => { steps1++; } },
      readInput: () => NONE,
      render: () => {},
      fpsCap: () => 0,
      timeScale: () => 1,
    } as Parameters<typeof createLoopCore>[0]);
    for (let i = 0; i < 60; i++) loop1.frame(1 / 60);

    let steps4 = 0;
    const loop4 = createLoopCore({
      stepper: { step: () => { steps4++; } },
      readInput: () => NONE,
      render: () => {},
      fpsCap: () => 0,
      timeScale: () => 4,
    } as Parameters<typeof createLoopCore>[0]);
    for (let i = 0; i < 60; i++) loop4.frame(1 / 60);

    expect(steps1).toBeGreaterThanOrEqual(58);
    expect(steps4).toBeGreaterThanOrEqual(steps1 * 3.8);
    expect(steps4).toBeLessThanOrEqual(steps1 * 4.2);
  });

  it('loads and unloads 2 km road chunks on demand and shifts floating origin over long jumps (F10.1, D6)', async () => {
    world = await createPhysicsWorld();
    const scene = await game.scenes.city({ physics: world, view: null }) as unknown as {
      active: { spawn(p: unknown, speed?: number): void; state(): { pose: { position: { x: number; y: number; z: number } } } };
      safePoses?: Record<string, unknown>;
      step(i: ControlInput): void;
      refresh?(): void;
      chunkStats?(): { loaded: number; total: number; originShifts: number; origin: { x: number; y: number; z: number } };
    };
    expect(scene.chunkStats, 'scene.chunkStats() must exist').toBeTypeOf('function');
    for (let i = 0; i < 10; i++) scene.step(NONE);
    const atNeedle = scene.chunkStats!();
    expect(atNeedle.loaded).toBeGreaterThan(0);
    expect(atNeedle.loaded).toBeLessThan(40);
    expect(atNeedle.total).toBeGreaterThan(atNeedle.loaded);

    expect(scene.safePoses?.paradise, 'safePoses.paradise must exist').toBeDefined();
    scene.active.spawn(scene.safePoses!.paradise, 0);
    scene.refresh?.();
    for (let i = 0; i < 20; i++) scene.step(NONE);
    const atParadise = scene.chunkStats!();
    expect(atParadise.originShifts).toBeGreaterThanOrEqual(1);
    expect(atParadise.loaded).toBeGreaterThan(0);
    expect(atParadise.loaded).toBeLessThan(40);
    const pos = scene.active.state().pose.position;
    expect(Math.hypot(pos.x - atParadise.origin.x, pos.z - atParadise.origin.z)).toBeLessThan(5_500);
    expect(pos.y).toBeGreaterThan(1_400);
  });

  it('autopilot drives SeaTac -> Mt. Rainier Paradise continuously with zero invariant violations (Roadmap P6)', async () => {
    world = await createPhysicsWorld();
    const scene = await game.scenes.city({ physics: world, view: null }) as unknown as {
      active: {
        spawn(p: unknown, speed?: number): void;
        state(): { pose: { position: { x: number; y: number; z: number } }; speed: number; heading: number; onGround: boolean; upright: number; velocity: { x: number; y: number; z: number } };
        topSpeed: number;
      };
      constraint: unknown;
      safePoses?: Record<string, unknown>;
      step(i: ControlInput): void;
      refresh?(): void;
      chunkStats?(): { loaded: number; total: number; originShifts: number; origin: { x: number; y: number; z: number } };
    };
    const { enu } = cityWorld();
    const route = game.routes.rainier.map((ll) => enu.toLocal(ll));
    scene.active.spawn(scene.safePoses!.seatac, 0);
    scene.refresh?.();

    const bot = followRoute(route);
    const run = {};
    const violations: { id: string; tick: number; detail: string }[] = [];
    for (let tick = 0; tick < 600_000; tick++) {
      const state = scene.active.state();
      const input = bot(state as never, tick);
      scene.step(input);
      const next = scene.active.state();
      for (const inv of INVARIANTS_P2) {
        const detail = inv.check({
          tick,
          state: next as never,
          constraint: scene.constraint as never,
          topSpeed: scene.active.topSpeed,
          input,
          bot,
          run,
        });
        if (detail !== null) violations.push({ id: inv.id, tick, detail });
      }
      if (violations.length > 0 || bot.progress() >= 1) break;
    }
    expect(violations, `violations: ${JSON.stringify(violations.slice(0, 3))}`).toEqual([]);
    // the whole route, to its last point (user, Jarvis 261213-1853-rd-pr12-locked-tests: 600,000 ticks, 100 %)
    expect(bot.progress(), 'autopilot must finish SeaTac -> Paradise route').toBe(1);

    const endPos = scene.active.state().pose.position;
    expect(endPos.y).toBeGreaterThan(1_400);
    const cs = scene.chunkStats!();
    expect(cs.originShifts).toBeGreaterThanOrEqual(10);
    expect(cs.loaded).toBeLessThan(40);
  }, 600_000);
});
