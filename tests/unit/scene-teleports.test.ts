// PR #12 review (P6/P7/P9): a scene offers only the destinations its own road network reaches.
import { describe, expect, it } from 'vitest';
import { createPhysicsWorld } from '../../src/engine/sim';
import { TELEPORTS, game, sceneHasTeleport, teleportToTarget } from '../../src/games/rainier-drive';

describe('teleports per scene', () => {
  it('the corridor scene (Seattle loop only) has the five loop destinations and refuses the others', async () => {
    const physics = await createPhysicsWorld();
    const t0 = performance.now();
    const scene = await game.scenes.corridor({ physics, view: null });
    const ms = performance.now() - t0;
    try {
      expect(Object.keys(scene.safePoses ?? {}).sort()).toEqual(['i5', 'pikePlace', 'seatac', 'spaceNeedle', 'stadiums']);
      expect(sceneHasTeleport(scene, 'spokane')).toBe(false);
      expect(sceneHasTeleport(scene, 'paradise')).toBe(false);
      const before = { ...scene.active.state().pose.position };
      expect(teleportToTarget(scene, 'spokane', TELEPORTS)).toBe(false);
      expect(scene.active.state().pose.position).toEqual(before);
      expect(teleportToTarget(scene, 'seatac', TELEPORTS)).toBe(true);
      expect(ms, 'corridor scene setup').toBeLessThan(10_000);
    } finally {
      scene.dispose();
      physics.dispose();
    }
  }, 30_000); // the test's own budget is the 10 s setup check above; vitest's 5 s default cut it off under parallel load
});
