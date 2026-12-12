import { afterEach, describe, expect, it } from 'vitest';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createRoadChunkManager, partitionCorridorChunks } from '../../src/engine/world';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

describe('engine/world/chunks (P6-2)', () => {
  it('partitions cityWorld into 2 km chunks, loads on demand, unloads when far away, and rebases cleanly', async () => {
    const { enu, corridor } = cityWorld();
    const index = partitionCorridorChunks(corridor);
    expect(index.total).toBeGreaterThan(50);

    world = await createPhysicsWorld();
    let renderLoads = 0;
    let renderDisposes = 0;
    const mgr = createRoadChunkManager(index, world, {
      render: {
        onLoad() {
          renderLoads++;
          return () => { renderDisposes++; };
        },
      },
    });

    const needle = enu.toLocal(TELEPORTS.spaceNeedle);
    mgr.update(needle);
    const s1 = mgr.stats();
    expect(s1.loaded).toBeGreaterThan(0);
    expect(s1.loaded).toBeLessThan(35);
    expect(renderLoads).toBe(s1.loaded);
    expect(renderDisposes).toBe(0);

    // Jump 100 km south-east to Paradise: Space Needle chunks must unload, Paradise chunks load
    const paradise = corridor.nearestValidPose(enu.toLocal(TELEPORTS.paradise)).position;
    mgr.update(paradise);
    const s2 = mgr.stats();
    expect(s2.loaded).toBeGreaterThan(0);
    expect(s2.loaded).toBeLessThan(35);
    expect(renderDisposes).toBe(s1.loaded);

    // Rebase to Paradise road origin: loaded count unchanged, old render hooks disposed and re-mounted
    const loadsBefore = renderLoads;
    const disposesBefore = renderDisposes;
    mgr.rebase({ x: paradise.x, y: 0, z: paradise.z });
    expect(mgr.stats().loaded).toBe(s2.loaded);
    expect(renderDisposes).toBe(disposesBefore + s2.loaded);
    expect(renderLoads).toBe(loadsBefore + s2.loaded);

    // Verify raycast hits the rebased road surface near local (0, *, 0)
    world.step();
    const hit = world.raycastDown({ x: 0, y: 2000, z: 0 }, 2500);
    expect(hit).not.toBeNull();
    expect(hit!.point.y).toBeGreaterThan(1_400);

    mgr.dispose();
    expect(mgr.stats().loaded).toBe(0);
  }, 60_000);
});
