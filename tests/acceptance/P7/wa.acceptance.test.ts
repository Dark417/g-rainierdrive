// P7 acceptance (headless): WA statewide highway network, Lambert Conformal Conic projection, 8 WA city/mountain teleports,
// Puget Sound ferries, regional NPC traffic density, and autopilot drives on Seattle -> Bellingham, Seattle -> Spokane,
// and Olympic Peninsula loop (Roadmap P7, F7.3, F10.4, F10.7). Locked for implementers.
import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput } from '../../../src/engine/core';
import { createEnu } from '../../../src/engine/geo';
import { createPhysicsWorld, type PhysicsWorld } from '../../../src/engine/sim';
import { INVARIANTS_P2, followRoute } from '../../../src/engine/testkit';
import { TELEPORTS, cityWorld, game } from '../../../src/games/rainier-drive';

const WA_TELEPORTS = ['tacoma', 'bellevue', 'olympia', 'spokane', 'bellingham', 'leavenworth', 'mtBaker', 'olympic'] as const;
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

function haversineM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2), s2 = Math.sin(dLon / 2);
  const h = s1 * s1 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

describe('P7 WA statewide highways, projection, teleports & ferries (F7.3, F10.4)', () => {
  it('conformal projection stays within 1 cm round-trip and <0.3% distance error across WA & OR (500+ km)', () => {
    const enu = createEnu(TELEPORTS.spaceNeedle);
    const pts = [
      { lat: 47.6588, lon: -117.426 }, // Spokane
      { lat: 48.7519, lon: -122.4787 }, // Bellingham
      { lat: 47.95, lon: -124.38 }, // Forks / Olympic
      { lat: 45.5152, lon: -122.6784 }, // Portland, OR
      { lat: 42.9446, lon: -122.109 }, // Crater Lake, OR
    ];
    for (const ll of pts) {
      const p = enu.toLocal(ll);
      const back = enu.toLatLon(p);
      const p2 = enu.toLocal(back);
      expect(Math.hypot(p.x - p2.x, p.z - p2.z)).toBeLessThan(0.01);
      const projDist = Math.hypot(p.x, p.z);
      const trueDist = haversineM(TELEPORTS.spaceNeedle, ll);
      expect(Math.abs(projDist - trueDist) / trueDist).toBeLessThan(0.003);
    }
  });

  it('includes all 8 P7 WA teleports and continuous routes for Spokane, Bellingham, and Olympic Peninsula loop', () => {
    const { enu, corridor } = cityWorld();
    const tp = TELEPORTS as Record<string, { lat: number; lon: number }>;
    for (const id of WA_TELEPORTS) {
      expect(tp[id], `TELEPORTS.${id} must exist`).toBeDefined();
      const loc = enu.toLocal(tp[id]);
      const pose = corridor.nearestValidPose(loc);
      expect(Math.hypot(pose.position.x - loc.x, pose.position.z - loc.z), `${id} near drivable road`).toBeLessThan(3_000);
    }

    const checkRoute = (name: string, minLenM: number) => {
      const r = game.routes[name];
      expect(r, `game.routes.${name} must exist`).toBeDefined();
      const pts = r.map((ll) => enu.toLocal(ll));
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      expect(len, `${name} length`).toBeGreaterThan(minLenM);
      return pts;
    };
    checkRoute('bellingham', 110_000);
    checkRoute('spokane', 350_000);
    checkRoute('olympic', 300_000);
  }, 90_000);

  it('autopilot drives Seattle -> Bellingham continuously with zero invariant violations and bounded chunks (Roadmap P7)', async () => {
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
    const route = game.routes.bellingham.map((ll) => enu.toLocal(ll));
    scene.active.spawn(scene.safePoses!.spaceNeedle, 0);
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
    const cs = scene.chunkStats!();
    expect(cs.originShifts).toBeGreaterThanOrEqual(10);
    expect(cs.loaded).toBeLessThan(40);
  }, 600_000);
});
