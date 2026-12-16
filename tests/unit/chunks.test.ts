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

  it('deferFrom: the first updates load only what is near, then the window streams in as before', async () => {
    const square = (cx: number) => ({ key: `${cx},0`, cx, cz: 0, positions: new Float32Array(), indices: new Uint32Array(), boxes: [], lines: new Float32Array() });
    const index = { chunkSize: 100, chunks: new Map([0, 1, 2].map((cx) => [`${cx},0`, square(cx)])), total: 3 };
    world = await createPhysicsWorld();
    const mgr = createRoadChunkManager(index, world, { immediateM: 10, deferEvery: 3, deferFrom: 6 });
    const loaded = Array.from({ length: 13 }, () => { mgr.update({ x: 50, y: 0, z: 50 }); return mgr.stats().loaded; });
    // call 1 loads the car's square; the 6 calls after it are the settling; the 3rd and 6th after those load one each
    expect(loaded).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3]);
    mgr.dispose();
    const near = createRoadChunkManager(index, world, { immediateM: 10, deferEvery: 3, deferFrom: 6 });
    near.update({ x: 50, y: 0, z: 50 });
    near.update({ x: 95, y: 0, z: 50 }); // within 10 m of the next square while still settling: it loads at once
    expect(near.stats().loaded).toBe(2);
    near.dispose();
  });

  it('a lazily built chunk index keeps ReadonlyMap behaviour: has, size and iteration agree (review PR12 round 2)', () => {
    let builds = 0;
    const fake = {
      regionSize: 2_000,
      regionKeys: () => [[0, 0], [1, 0], [5, 5]] as [number, number][],
      region: (cx: number, cz: number) => {
        builds++;
        if (cx === 5) return null; // listed, but empty when built
        return { positions: new Float32Array([cx, 0, cz]), indices: new Uint32Array(), boxes: [], walls: new Float32Array(), wallY: new Float32Array() };
      },
    } as unknown as Parameters<typeof partitionCorridorChunks>[0];
    const { chunks } = partitionCorridorChunks(fake);
    expect(chunks.has('0,0')).toBe(true);
    expect(chunks.size).toBe(3);
    expect(builds).toBe(0);
    expect(chunks.get('1,0')?.cx).toBe(1);
    expect([...chunks.keys()].sort()).toEqual(['0,0', '1,0']);
    expect(chunks.size).toBe(2);
    expect(chunks.has('5,5')).toBe(false);
    expect([...chunks].length).toBe(2);
    expect([...chunks.values()].map((c) => c.key).sort()).toEqual(['0,0', '1,0']);
    let n = 0;
    chunks.forEach(() => { n++; });
    expect(n).toBe(2);
    expect(builds).toBe(3); // each region built once
  });
});
