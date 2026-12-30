// P10-F2-T1: building collision. A known building footprint (fixture: tests run without the scenery cache) stands at
// the edge of a flat drivable lot; its box comes from `buildingBoxesByChunk` and is loaded by the road chunk manager's
// `extraBoxes`, the path the city scene uses for the footprints the scenery loads. A real car (Rapier) drives into it.
import { afterEach, describe, expect, it } from 'vitest';
import { createPhysicsWorld, type PhysicsWorld, type StaticBox } from '../../src/engine/sim';
import { createCar } from '../../src/engine/vehicle';
import {
  DEFAULT_CHUNK_SIZE,
  MAX_BUILDING_BOXES_PER_CHUNK,
  buildingBoxesByChunk,
  chunkKey,
  createRoadChunkManager,
  type BuildingFootprint,
  type RoadChunkData,
  type RoadChunkIndex,
} from '../../src/engine/world';
import { carPhysics } from '../../src/games/rainier-drive/car-physics';

/** The building's wall that faces the lot. */
const WALL_Z = -30;
/** A 20 m x 20 m building north of the lot (z < WALL_Z), 12 m high, on ground at y = 0. */
const BUILDING: BuildingFootprint = { ring: [-10, -50, 10, -50, 10, WALL_Z, -10, WALL_Z], baseY: 0, height: 12 };
/** The drivable lot: x within 100 m, from the wall south. */
const lot = (x: number, z: number): boolean => Math.abs(x) <= 100 && z >= WALL_Z && z <= 200;

const empty = (cx: number, cz: number): RoadChunkData => ({
  key: chunkKey(cx, cz), cx, cz, positions: new Float32Array(), indices: new Uint32Array(), boxes: [], lines: new Float32Array(),
});

let physics: PhysicsWorld | null = null;
afterEach(() => { physics?.dispose(); physics = null; });

async function driveInto(speed: number, withBuildings = true): Promise<{ fronts: number[]; endFront: number; endSpeed: number; endZ: number; extras: StaticBox[] }> {
  physics = await createPhysicsWorld();
  // the lot's ground: a flat slab, top at y = 0
  physics.addStaticBoxes([{ center: { x: 0, y: -1, z: 0 }, halfExtents: { x: 500, y: 1, z: 500 } }]);
  const boxes = buildingBoxesByChunk(withBuildings ? [BUILDING] : [], lot, DEFAULT_CHUNK_SIZE);
  const chunks = new Map([empty(0, 0), empty(0, -1)].map((c) => [c.key, c]));
  const index: RoadChunkIndex = { chunkSize: DEFAULT_CHUNK_SIZE, chunks, total: chunks.size };
  const manager = createRoadChunkManager(index, physics, { extraBoxes: (key) => boxes.get(key) ?? [] });
  manager.update({ x: 0, y: 0, z: 0 });
  physics.step();
  const car = createCar(physics, carPhysics);
  const half = carPhysics.halfExtents.z;
  car.spawn({ position: { x: 0, y: 0.7, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, speed); // heading north (-z)
  const fronts: number[] = [];
  for (let i = 0; i < 60 * 6; i++) {
    car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
    physics.step();
    car.postStep();
    fronts.push(car.state().pose.position.z - half);
  }
  const s = car.state();
  manager.dispose();
  return { fronts, endFront: s.pose.position.z - half, endSpeed: s.speed, endZ: s.pose.position.z, extras: [...boxes.values()].flat() };
}

describe('building collision (P10-F2-T1)', () => {
  it('gives the building one box, in the chunk of its centre, with its wall at the footprint edge', () => {
    const boxes = buildingBoxesByChunk([BUILDING], lot, DEFAULT_CHUNK_SIZE);
    expect([...boxes.keys()]).toEqual([chunkKey(0, -1)]);
    const [b] = boxes.get(chunkKey(0, -1))!;
    const reach = Math.abs(b.halfExtents.x * Math.sin(b.rotationY ?? 0)) + Math.abs(b.halfExtents.z * Math.cos(b.rotationY ?? 0));
    expect(b.center.z + reach).toBeCloseTo(WALL_Z, 3);
    // a building no drivable point reaches gets no box
    const far: BuildingFootprint = { ...BUILDING, ring: [-10, -150, 10, -150, 10, -130, -10, -130] };
    expect(buildingBoxesByChunk([far], lot, DEFAULT_CHUNK_SIZE).size).toBe(0);
  });

  it('stops a car driven into it at 15 m/s within 1 m of its wall', async () => {
    const r = await driveInto(15);
    const deepest = Math.min(...r.fronts);
    console.log(`15 m/s: front stops ${(r.endFront - WALL_Z).toFixed(2)} m from the wall, at most ${(WALL_Z - deepest).toFixed(2)} m into it, end speed ${r.endSpeed.toFixed(2)}`);
    expect(r.extras).toHaveLength(1);
    expect(Math.abs(r.endFront - WALL_Z)).toBeLessThan(1);
    expect(WALL_Z - deepest).toBeLessThan(1);
    expect(Math.abs(r.endSpeed)).toBeLessThan(1);
  }, 120_000);

  it('does not let a car through at 40 m/s', async () => {
    const r = await driveInto(40);
    const deepest = Math.min(...r.fronts);
    console.log(`40 m/s: front ends ${(r.endFront - WALL_Z).toFixed(2)} m from the wall, at most ${(WALL_Z - deepest).toFixed(2)} m into it`);
    expect(r.endZ).toBeGreaterThan(WALL_Z); // the car's centre stays on the lot's side
    expect(WALL_Z - deepest).toBeLessThan(1);
    expect(Math.abs(r.endFront - WALL_Z)).toBeLessThan(1);
    // the same drive without the building's box goes past the wall line: the box is what stops the car
    const open = await driveInto(40, false);
    expect(open.extras).toHaveLength(0);
    expect(open.endZ).toBeLessThan(WALL_Z - 50);
  }, 120_000);

  it(`keeps at most ${MAX_BUILDING_BOXES_PER_CHUNK} boxes per 2 km chunk, largest first`, () => {
    // 900 small buildings (4 m x 4 m) and one large one (200 m x 20 m), all in chunk (0, -1), all next to drivable ground
    const many: BuildingFootprint[] = [];
    for (let i = 0; i < 900; i++) {
      const x = 10 + (i % 30) * 6, z = -10 - Math.floor(i / 30) * 6;
      many.push({ ring: [x, z - 4, x + 4, z - 4, x + 4, z, x, z], baseY: 0, height: 8 });
    }
    many.push({ ring: [10, -300, 210, -300, 210, -280, 10, -280], baseY: 0, height: 8 });
    const boxes = buildingBoxesByChunk(many, () => true, DEFAULT_CHUNK_SIZE);
    expect([...boxes.keys()]).toEqual([chunkKey(0, -1)]);
    const list = boxes.get(chunkKey(0, -1))!;
    expect(list).toHaveLength(MAX_BUILDING_BOXES_PER_CHUNK);
    expect(list[0].halfExtents.x * list[0].halfExtents.z).toBeCloseTo(100 * 10, 3); // the large one is kept, first
  });
});
