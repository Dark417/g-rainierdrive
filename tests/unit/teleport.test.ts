// Tasks P3-2: unit tests for launch teleport spots (Space Needle, Pike Place, Stadiums, SeaTac) and teleport helper.
import { describe, expect, it } from 'vitest';
import { createPhysicsWorld } from '../../src/engine/sim';
import {
  TELEPORTS,
  TELEPORT_MENU_ITEMS,
  cityWorld,
  createCityScene,
  roadWorld,
  teleportToTarget,
  type TeleportId,
} from '../../src/games/rainier-drive';

describe('teleport spots and menu data (P3-2, F7.1, F7.2)', () => {
  it('defines the four launch teleport menu items in order with unique keys', () => {
    expect(TELEPORT_MENU_ITEMS.map((i) => i.id)).toEqual(['spaceNeedle', 'pikePlace', 'stadiums', 'seatac', 'paradise']);
    expect(new Set(TELEPORT_MENU_ITEMS.map((i) => i.key)).size).toBe(5);
  });

  it('every TELEPORTS coordinate lands cleanly inside the flat road corridor', () => {
    const { enu, corridor } = roadWorld();
    const ids: TeleportId[] = ['spaceNeedle', 'pikePlace', 'stadiums', 'seatac', 'i5'];
    for (const id of ids) {
      const pose = corridor.nearestValidPose(enu.toLocal(TELEPORTS[id]));
      expect(corridor.contains(pose.position, 0.5), `${id} outside flat corridor`).toBe(true);
    }
  }, 20_000); // the first use builds the flat loop corridor: about 3 s alone, over 5 s beside the city-world test files

  it('teleportToTarget spawns the car inside the city corridor with a road name for every launch spot', async () => {
    const physics = await createPhysicsWorld();
    try {
      const world = cityWorld();
      const scene = await createCityScene(world, TELEPORTS)({ physics, view: null });
      for (const item of TELEPORT_MENU_ITEMS) {
        expect(teleportToTarget(scene, item.id, TELEPORTS)).toBe(true);
        const s = scene.active.state();
        expect(world.corridor.contains(s.pose.position, 0.5), `${item.id} outside city corridor`).toBe(true);
        expect(scene.roadName?.().trim().length ?? 0, `${item.id} missing roadName`).toBeGreaterThan(0);
      }
      expect(teleportToTarget(scene, 'nonexistent', TELEPORTS)).toBe(false);
    } finally {
      physics.dispose();
    }
  }, 60_000);
});
