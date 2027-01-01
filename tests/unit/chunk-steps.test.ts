// P15-F1-T1: a deferred road chunk is built over several ticks. Checks: the stepped build gives the same chunk as the
// build in one go, bit for bit; the chunks are the ones from before P15 (checksums); on a drive from the Space Needle
// the most work in one tick is at least 4 times less than a whole chunk (counted work and time); a chunk the car
// reaches before it is done is finished at once.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import type { RoadChunkData, RoadChunkIndex } from '../../src/engine/world';

let physics: PhysicsWorld | null = null;
afterEach(() => { physics?.dispose(); physics = null; });

/** A world of its own (the game's is built once a file; here two builds are compared). */
async function freshWorld() {
  vi.resetModules();
  const { partitionCorridorChunks, createRoadChunkManager } = await import('../../src/engine/world');
  const { LOOP_VIA, TELEPORTS, buildLoopRoute, cityWorld } = await import('../../src/games/rainier-drive');
  const world = cityWorld();
  const index = partitionCorridorChunks(world.corridor);
  const p = world.enu.toLocal(TELEPORTS.spaceNeedle);
  const cell: [number, number] = [Math.floor(p.x / index.chunkSize), Math.floor(p.z / index.chunkSize)];
  return { world, index, cell, createRoadChunkManager, route: () => buildLoopRoute(world, LOOP_VIA).map((q) => world.enu.toLocal(q)) };
}

/** FNV-1a over the bytes of every array of a chunk (positions, indices, wall boxes, lines, overlap, median). */
function checksum(c: RoadChunkData): string {
  let h = 0x811c9dc5;
  const eat = (a: ArrayLike<number> & { buffer: ArrayBufferLike; byteOffset: number; byteLength: number }): void => {
    const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let k = 0; k < b.length; k++) h = Math.imul(h ^ b[k], 0x01000193);
  };
  eat(c.positions); eat(c.indices); eat(c.lines);
  eat(new Float64Array(c.boxes.flatMap((b) => [
    b.center.x, b.center.y, b.center.z, b.halfExtents.x, b.halfExtents.y, b.halfExtents.z,
    b.rotation?.x ?? 0, b.rotation?.y ?? 0, b.rotation?.z ?? 0, b.rotation?.w ?? 1, b.rotationY ?? 0,
  ])));
  if (c.overlap) { eat(c.overlap.positions); eat(c.overlap.indices); }
  if (c.median) { eat(c.median.positions); eat(c.median.indices); }
  return `${(h >>> 0).toString(16)} ${c.indices.length / 3} ${c.boxes.length} ${c.roadIndices ?? -1} ${c.median?.grassIndices ?? -1}`;
}

/** The chunks compared: the Space Needle's and five around it (dense grid, motorway, bridges), by offset from its cell. */
const OFFSETS: [number, number][] = [[1, 1], [0, 0], [1, -1], [0, 1], [-1, -1], [1, 2]];

/**
 * Checksum, triangles, boxes, road indices and grass indices of those chunks on claude/p13-plan 2aa834a (before
 * P15), Node 22 on Linux. The steps of P15-F1 must not change the road: a red line here is a changed road, unless
 * the machine computes `Math.hypot` or `Math.atan2` differently (then the first test, stepped against whole, still holds).
 * Taken again on 2027-01-01 when claude/p13-plan was merged in (it changed the roads since c53bd69, for one the
 * height profile at junctions of Fix #26, acffe9c): the same script gave these six lines on 2aa834a alone and on
 * the merge. Until then they were those of c53bd69, which T1 to T5 each kept.
 */
const BEFORE_P15: string[] = [
  '641fbc8 67188 5269 96396 0',
  'abf56aa5 46840 2959 26901 6',
  '92e1d0ba 31373 3318 26028 168',
  '50278f92 23201 1716 16230 318',
  'e2bd2905 27100 2009 17922 150',
  '3236714f 37569 2660 38355 1278',
];

describe('road chunks built in steps (P15-F1-T1)', () => {
  it('builds the same chunks in steps as in one go, and the chunks of before P15', async () => {
    const whole = await freshWorld();
    const a = OFFSETS.map(([dx, dz]) => whole.index.chunks.get(`${whole.cell[0] + dx},${whole.cell[1] + dz}`)!);
    const heightsA = a.map((c) => whole.world.corridor.surfaceHeight({ x: c.positions[0], y: c.positions[1] + 1, z: c.positions[2] }));
    const stepped = await freshWorld();
    let most = 0;
    const b = OFFSETS.map(([dx, dz]) => {
      const steps = stepped.index.build!(`${stepped.cell[0] + dx},${stepped.cell[1] + dz}`);
      let r = steps.next(), n = 0;
      while (!r.done) { n++; r = steps.next(); }
      most = Math.max(most, n);
      return r.value!;
    });
    const heightsB = b.map((c) => stepped.world.corridor.surfaceHeight({ x: c.positions[0], y: c.positions[1] + 1, z: c.positions[2] }));
    expect(most).toBeGreaterThan(100); // really cut into steps
    for (let k = 0; k < a.length; k++) {
      expect(a[k].indices.length).toBeGreaterThan(3000);
      expect(b[k].positions).toEqual(a[k].positions);
      expect(b[k].indices).toEqual(a[k].indices);
      expect(b[k].lines).toEqual(a[k].lines);
      expect(b[k].boxes).toEqual(a[k].boxes);
      expect(b[k].overlap).toEqual(a[k].overlap);
      expect(b[k].median).toEqual(a[k].median);
      expect(b[k].roadIndices).toBe(a[k].roadIndices);
    }
    expect(heightsB).toEqual(heightsA);
    expect(b.map(checksum)).toEqual(a.map(checksum));
    expect(a.map(checksum)).toEqual(BEFORE_P15);
  }, 300_000);

  /** 60 s along the loop from the Space Needle at 25 m/s, as the city scene loads chunks; per call: time and counted work. */
  async function drive(budget: number) {
    const { index, createRoadChunkManager, route } = await freshWorld();
    let work = 0;
    const perChunk: number[] = [];
    const counted: RoadChunkIndex = {
      ...index,
      build: (key) => (function* () {
        const steps = index.build!(key);
        let sum = 0;
        for (;;) {
          const r = steps.next();
          if (r.done) { perChunk.push(sum); return r.value; }
          work += r.value;
          sum += r.value;
          yield r.value;
        }
      })(),
    };
    physics = await createPhysicsWorld();
    const order: string[] = [];
    const mgr = createRoadChunkManager(counted, physics, {
      immediateM: 50, deferEvery: 60, deferFrom: 120, deferBudget: budget, render: { onLoad(c) { order.push(c.key); } },
    });
    const pts = route();
    let seg = 0, along = 0, maxMs = 0, maxWork = 0, busy = 0, totalMs = 0;
    for (let tick = 0; tick < 3600; tick++) {
      for (let left = 25 / 60; ;) {
        const L = Math.hypot(pts[seg + 1].x - pts[seg].x, pts[seg + 1].z - pts[seg].z);
        if (along + left <= L) { along += left; break; }
        left -= L - along; along = 0; seg++;
      }
      const p = pts[seg], q = pts[seg + 1], L = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      work = 0;
      const t = performance.now();
      mgr.update({ x: p.x + ((q.x - p.x) * along) / L, y: 0, z: p.z + ((q.z - p.z) * along) / L });
      const ms = performance.now() - t;
      if (tick > 0) { // the first call loads the chunk under the car, as before
        maxMs = Math.max(maxMs, ms);
        totalMs += ms;
        maxWork = Math.max(maxWork, work);
        if (work > 0) busy++;
      }
      physics.step();
    }
    const loaded = mgr.stats().loaded;
    physics.dispose();
    physics = null;
    return { maxMs, maxWork, busy, loaded, order, perChunk, totalMs };
  }

  it('on a drive from the Space Needle the most work in one tick is at least 4 times less than a whole chunk', async () => {
    const before = await drive(Infinity); // a deferred chunk whole in one call
    const after = await drive(6_000); // the city scene's budget
    // the same chunks, in the same order
    expect(after.loaded).toBe(before.loaded);
    expect(after.order).toEqual(before.order);
    expect(after.loaded).toBeGreaterThan(15);
    // counted work: before, a call did a whole chunk
    const wholeChunk = Math.max(...after.perChunk);
    console.log(`P15-F1-T1 drive: most in one tick ${before.maxMs.toFixed(0)} ms -> ${after.maxMs.toFixed(0)} ms; counted work ${wholeChunk} -> ${after.maxWork}; ticks that built ${after.busy}; chunks ${after.loaded}; all chunk work of the drive ${before.totalMs.toFixed(0)} ms whole, ${after.totalMs.toFixed(0)} ms in steps`);
    expect(after.maxWork * 4).toBeLessThanOrEqual(wholeChunk);
    expect(after.maxMs * 4).toBeLessThanOrEqual(before.maxMs);
  }, 300_000);

  it('finishes a chunk at once when the car comes within immediateM of it before it is done', async () => {
    const { index, cell, createRoadChunkManager } = await freshWorld();
    physics = await createPhysicsWorld();
    const S = index.chunkSize;
    const loads: string[] = [];
    const mgr = createRoadChunkManager(index, physics, { immediateM: 50, deferEvery: 60, deferBudget: 6_000, render: { onLoad(c) { loads.push(c.key); } } });
    const at = { x: (cell[0] + 0.5) * S, y: 0, z: (cell[1] + 0.5) * S };
    for (let k = 0; k < 62; k++) mgr.update(at); // the first deferred chunk was begun, and is not done in 2 calls
    const first = mgr.stats().loaded;
    expect(loads.length).toBe(first);
    // step to 40 m from each neighbour in turn (staying in this cell): whichever was being built is loaded in that call
    const east = `${cell[0] + 1},${cell[1]}`;
    mgr.update({ x: (cell[0] + 1) * S - 40, y: 0, z: at.z });
    expect(loads).toContain(east);
    expect(mgr.stats().loaded).toBe(loads.length);
    // and the rest still streams in, one chunk after the other
    for (let k = 0; k < 6000 && mgr.stats().loaded < 15; k++) mgr.update({ x: (cell[0] + 1) * S - 40, y: 0, z: at.z });
    expect(mgr.stats().loaded).toBeGreaterThanOrEqual(15);
    expect(new Set(loads).size).toBe(loads.length);
    mgr.dispose();
    expect(mgr.stats().loaded).toBe(0);
  }, 300_000);
});
