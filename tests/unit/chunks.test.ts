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
  it('streams the load window: chunks near the car at once, the rest one per deferEvery updates, nearest first, without building the others', async () => {
    const { corridor } = cityWorld();
    const index = partitionCorridorChunks(corridor);
    world = await createPhysicsWorld();
    const mgr = createRoadChunkManager(index, world, { immediateM: 50, deferEvery: 3 });
    const S = index.chunkSize;
    // 10 m from the west side of chunk (0, 0), 1 km from the others
    const p = { x: 10, y: 0, z: S / 2 };
    mgr.update(p);
    expect(mgr.stats().loaded).toBe(2); // (0, 0) and (-1, 0)
    for (let i = 0; i < 2; i++) mgr.update(p);
    expect(mgr.stats().loaded).toBe(2);
    mgr.update(p); // the 3rd call loads one more
    expect(mgr.stats().loaded).toBe(3);
    // the car comes within 50 m of the east side of (0, 0): chunk (1, 0), farthest of the ring before, loads now
    const q = { x: S - 40, y: 0, z: S / 2 };
    mgr.update(q);
    expect(mgr.stats().loaded).toBe(4);
    for (let i = 0; i < 200; i++) mgr.update(q);
    const full = createRoadChunkManager(index, world, {});
    full.update(q);
    expect(mgr.stats().loaded).toBe(full.stats().loaded); // the whole 5 x 5 window in the end
    full.dispose();
    mgr.dispose();
  }, 120_000);
});
