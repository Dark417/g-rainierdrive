// P8 acceptance (headless): Oregon statewide highway network stitched to WA across Columbia River bridges,
// 7 OR teleports (Portland, Mt Hood, Columbia Gorge, Cannon Beach, Bend, Crater Lake, Eugene), US-101 coast,
// and autopilot drive crossing WA -> OR across the Columbia River with 0 invariant violations (Roadmap P8, F7.3, F10.5).
// Locked for implementers.
import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput } from '../../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../../src/engine/sim';
import { INVARIANTS_P2, followRoute } from '../../../src/engine/testkit';
import { TELEPORTS, cityWorld, game } from '../../../src/games/rainier-drive';

const OR_TELEPORTS = ['portland', 'mtHood', 'columbiaGorge', 'cannonBeach', 'bend', 'craterLake', 'eugene'] as const;
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

describe('P8 Oregon statewide highways & WA-OR connection (F7.3, F10.5)', () => {
  it('includes all 7 OR teleports with real elevations (Crater Lake > 1,700 m) and continuous WA->OR & US-101 routes', () => {
    const { enu, corridor } = cityWorld();
    const tp = TELEPORTS as Record<string, { lat: number; lon: number }>;
    for (const id of OR_TELEPORTS) {
      expect(tp[id], `TELEPORTS.${id} must exist`).toBeDefined();
      const loc = enu.toLocal(tp[id]);
      const pose = corridor.nearestValidPose(loc);
      expect(Math.hypot(pose.position.x - loc.x, pose.position.z - loc.z), `${id} near drivable road`).toBeLessThan(3_000);
    }

    const craterPose = corridor.nearestValidPose(enu.toLocal(tp.craterLake));
    expect(craterPose.position.y).toBeGreaterThan(1_700);
    const hoodPose = corridor.nearestValidPose(enu.toLocal(tp.mtHood));
    expect(hoodPose.position.y).toBeGreaterThan(1_100);

    const routeLen = (name: string) => {
      const r = game.routes[name];
      expect(r, `game.routes.${name} must exist`).toBeDefined();
      const pts = r.map((ll) => enu.toLocal(ll));
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      return len;
    };
    expect(routeLen('portland')).toBeGreaterThan(150_000); // Olympia -> Portland (or Seattle -> Portland)
    expect(routeLen('craterLake')).toBeGreaterThan(350_000); // Portland -> Crater Lake (or Seattle -> Crater Lake)
    expect(routeLen('us101Oregon')).toBeGreaterThan(450_000); // Astoria -> CA border US-101 coast
  }, 120_000);

  it('autopilot drives Olympia WA -> Portland OR across the Columbia River bridge with 0 invariant violations (Roadmap P8)', async () => {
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
    const route = game.routes.portland.map((ll) => enu.toLocal(ll));
    const startPose = scene.constraint as { nearestValidPose(p: { x: number; y: number; z: number }): unknown };
    scene.active.spawn(startPose.nearestValidPose(route[0]), 0);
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
      if (violations.length > 0 || bot.progress() >= 0.999) break;
    }
    expect(violations, `violations: ${JSON.stringify(violations.slice(0, 3))}`).toEqual([]);
    expect(bot.progress()).toBeGreaterThanOrEqual(0.999);
    const endLl = enu.toLatLon(scene.active.state().pose.position);
    expect(endLl.lat).toBeLessThan(45.65); // crossed Columbia River into Oregon!
    const cs = scene.chunkStats!();
    expect(cs.originShifts).toBeGreaterThanOrEqual(10);
    expect(cs.loaded).toBeLessThan(40);
  }, 600_000);
});
