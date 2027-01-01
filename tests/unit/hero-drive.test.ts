// P10-F10-T5: the bot drives the whole hero route, Space Needle to Paradise, without leaving the road or the ground.
import { afterEach, describe, expect, it } from 'vitest';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { INVARIANTS_P2, followRoute } from '../../src/engine/testkit';
import { cityWorld, game } from '../../src/games/rainier-drive';

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

describe('hero drive (P10-F10-T5)', () => {
  it('168 km, every metre, 0 violations', async () => {
    world = await createPhysicsWorld();
    const scene = await game.scenes.city({ physics: world, view: null, trafficOff: true }); // card B (2026-12-29): the route is the road, not the traffic
    const { enu } = cityWorld();
    const bot = followRoute(game.routes.hero.map((p) => enu.toLocal(p)));
    scene.active.spawn(scene.safePoses!.spaceNeedle, 0);
    scene.refresh!();
    const run = {};
    let tick = 0, bad: string | null = null;
    for (; tick < 900_000 && bot.progress() < 1 && !bad; tick++) {
      const input = bot(scene.active.state(), tick);
      scene.step(input);
      const state = scene.active.state();
      for (const inv of INVARIANTS_P2) {
        const detail = inv.check({ tick, state, constraint: scene.constraint!, topSpeed: scene.active.topSpeed, input, bot, run });
        if (detail !== null) bad = `${inv.id} at tick ${tick}, ${JSON.stringify(enu.toLatLon(state.pose.position))}: ${detail}`;
      }
    }
    const end = scene.active.state().pose.position;
    console.log(`hero drive: ${(tick / 3600).toFixed(0)} min of driving, progress ${(bot.progress() * 100).toFixed(1)} %, ends at ${end.y.toFixed(0)} m`);
    expect(bad).toBeNull();
    expect(bot.progress()).toBe(1);
    expect(end.y).toBeGreaterThan(1_400);
  }, 900_000);
});
