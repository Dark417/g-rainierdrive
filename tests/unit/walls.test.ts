// Tasks P1-7 on a synthetic corridor: colliders, spawn(pose, speed), and the acceptance test's "100 wall hits at 25 m/s"
// loop (tests/acceptance/P1/drive.acceptance.test.ts), driving the real carPhysics directly without a game scene.
import RAPIER from '@dimforge/rapier3d-compat';
import { afterEach, describe, expect, it } from 'vitest';
import { createRng, type ControlInput } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createCar, type Vehicle } from '../../src/engine/vehicle';
import { buildCorridor, buildRoadGraph, type Corridor, type LoopRoadsJson } from '../../src/engine/world';
import { carPhysics } from '../../src/games/rainier-drive/car-physics';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);
const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; nodes: number[] };
/** Nodes in local metres (x east, z south). */
function make(nodes: Record<number, [number, number]>, ways: W[]): LoopRoadsJson {
  return {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes: Object.fromEntries(Object.entries(nodes).map(([k, [x, z]]) => {
      const q = enu.toLatLon({ x, y: 0, z });
      return [k, [q.lat, q.lon] as [number, number]];
    })),
    ways: ways.map((w) => ({
      name: '', ref: '', highway: 'residential', lanes: null, oneway: false,
      bridge: false, tunnel: false, covered: false, ...w,
    })),
  };
}

/**
 * No dead ends (a car sliding into an end cap stops, whatever the walls do): a 14 m primary ring, 800 x 600 m with
 * 150 m radius corners; a 7 m street crossing it north-south; a dual carriageway (two 7 m oneway trunk roads, 15 m apart)
 * crossing it east-west, and the street in the middle.
 */
function synthetic(): Corridor {
  const nodes: Record<number, [number, number]> = {
    1: [0, -300], 2: [0, 0], 3: [0, 15], 4: [0, 300],
    10: [-400, 0], 11: [400, 0], 12: [400, 15], 13: [-400, 15],
  };
  const ring: number[] = [];
  const corners: [number, number, number][] = [[250, -150, -Math.PI / 2], [250, 150, 0], [-250, 150, Math.PI / 2], [-250, -150, Math.PI]];
  let id = 100;
  for (const [cx, cz, a0] of corners) {
    for (let i = 0; i <= 12; i++) {
      const a = a0 + (i / 12) * (Math.PI / 2);
      nodes[id] = [cx + 150 * Math.cos(a), cz + 150 * Math.sin(a)];
      ring.push(id++);
    }
    // the straight sides of the ring pass through the junction nodes
    if (cx > 0 && cz < 0) ring.push(11, 12);
    if (cx > 0 && cz > 0) ring.push(4);
    if (cx < 0 && cz > 0) ring.push(13, 10);
  }
  // ring order: top corner (east), right side, bottom-right, bottom side, bottom-left, left side, top-left, back to the start
  const half = ring.indexOf(4);
  const graph = buildRoadGraph(make(nodes, [
    { id: 1, nodes: [1, ...ring.slice(0, half + 1)], highway: 'primary' },
    { id: 2, nodes: [...ring.slice(half), 1], highway: 'primary' },
    { id: 3, nodes: [1, 2, 3, 4] },
    { id: 4, nodes: [10, 2, 11], highway: 'trunk', oneway: true },
    { id: 5, nodes: [12, 3, 13], highway: 'trunk', oneway: true },
  ]), enu);
  return buildCorridor(graph);
}

/** Rotation about +y for a heading (0 = north = -z, clockwise positive). */
function yaw(heading: number) {
  return { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) };
}

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

async function setup(): Promise<{ corridor: Corridor; car: Vehicle; step: (input: ControlInput) => void }> {
  const corridor = synthetic();
  const w = await createPhysicsWorld();
  world = w;
  corridor.addColliders(w);
  w.step(); // colliders become visible to the wheel rays only after a step
  const car = createCar(w, carPhysics);
  car.spawn(corridor.nearestValidPose({ x: -100, y: 0, z: 0 }));
  const step = (input: ControlInput) => { car.applyInput(input); w.step(); car.postStep(); };
  return { corridor, car, step };
}

describe('Corridor.addColliders and the car on it', () => {
  it('adds one ground slab and one box per wall segment (one compound collider, friction 0)', async () => {
    const { corridor } = await setup();
    const raw = world!.raw as RAPIER.World;
    expect(raw.colliders.len()).toBe(3); // ground, walls, the car's chassis
    const walls = raw.colliders.getAll().find((c) => c.shape.type === RAPIER.ShapeType.Compound)!;
    expect((walls.shape as RAPIER.Compound).shapes).toHaveLength(corridor.walls.length / 4);
    expect(walls.friction()).toBe(0);
  });

  it('a car resting on the corridor ground stays upright at a sane height', async () => {
    const { car, step } = await setup();
    for (let i = 0; i < 180; i++) step(NONE);
    const s = car.state();
    expect(s.pose.position.y).toBeGreaterThan(0.4);
    expect(s.pose.position.y).toBeLessThan(1.2);
    expect(s.upright).toBeGreaterThan(0.99);
    expect(s.onGround).toBe(true);
    expect(Math.abs(s.speed)).toBeLessThan(0.1);
  });

  it('spawn(pose, speed) starts the car moving forward at that speed', async () => {
    const { car, step } = await setup();
    for (let i = 0; i < 60; i++) step(NONE);
    car.spawn(car.state().pose, 15);
    step(NONE);
    expect(car.state().speed).toBeGreaterThan(13);
    expect(car.state().speed).toBeLessThan(16);
  });

  it('100 wall hits at 25 m/s: the car never leaves the corridor, and shallow hits keep sliding (F5.3, F5.4)', async () => {
    const { corridor, car, step } = await setup();
    const rng = createRng(20261210);
    const walls = corridor.walls;
    const count = walls.length / 4;
    let done = 0;
    let shallow = 0;
    let shallowSliding = 0;
    let guard = 0;
    while (done < 100) {
      expect(++guard, 'could not find 100 usable wall segments').toBeLessThan(200_000);
      const k = Math.floor(rng() * count) * 4;
      const x1 = walls[k], z1 = walls[k + 1], x2 = walls[k + 2], z2 = walls[k + 3];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 6) continue;
      const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      // inward normal: the side that is inside the corridor, with 7 m of room for the car
      let nx = -tz, nz = tx;
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) continue;
      const angle = (30 + rng() * 60) * (Math.PI / 180); // between the car's path and the wall
      const sign = rng() < 0.5 ? 1 : -1;
      const dx = sign * tx * Math.cos(angle) - nx * Math.sin(angle);
      const dz = sign * tz * Math.cos(angle) - nz * Math.sin(angle);
      const heading = Math.atan2(dx, -dz);
      car.spawn({ position: { x: mx + nx * 7, y: 1, z: mz + nz * 7 }, rotation: yaw(heading) }, 25);
      for (let i = 0; i < 180; i++) {
        step({ ...NONE, throttle: 1 });
        const s = car.state();
        expect(Number.isFinite(s.pose.position.x + s.pose.position.z + s.speed)).toBe(true);
        expect(corridor.contains(s.pose.position), `hit ${done} (wall ${k / 4}, angle ${(angle * 57.3).toFixed(0)} deg) left the corridor at step ${i}`).toBe(true);
      }
      if (angle < (40 * Math.PI) / 180) {
        shallow++;
        if (Math.abs(car.state().speed) > 5) shallowSliding++;
      }
      done++;
    }
    expect(shallow).toBeGreaterThan(3);
    expect(shallowSliding / shallow).toBeGreaterThanOrEqual(0.8);
  }, 300_000);
});
