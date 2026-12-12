// Tasks P2-4: the `city` scene headless. Real data (cityWorld, built once and shared): start next to the Space Needle on
// the road surface. Synthetic worlds: an 8% hill driven flat out, and an overpass driven under and over.
import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput, Scene } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import { createPhysicsWorld, type PhysicsWorld, type Pose } from '../../src/engine/sim';
import type { LoopHeightsJson, LoopRoadsJson } from '../../src/engine/world';
import { BRIDGE_SIDE_DEPTH, ORIGIN, TELEPORTS, buildBridgeSides, cityWorld, createCityScene, createCityWorld, game, type RoadWorld } from '../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const FULL: ControlInput = { ...NONE, throttle: 1 };
const enu = createEnu(ORIGIN);

let physics: PhysicsWorld | null = null;
let current: Scene | null = null;
afterEach(() => { current?.dispose(); current = null; physics?.dispose(); physics = null; });

async function sceneOf(make: (ctx: { physics: PhysicsWorld; view: null }) => Promise<Scene>): Promise<Scene> {
  physics = await createPhysicsWorld();
  current = await make({ physics, view: null });
  return current;
}

/** Rotation about +y for a heading (0 = north = -z, clockwise positive). */
function pose(x: number, y: number, z: number, heading: number): Pose {
  return { position: { x, y, z }, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } };
}

type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; nodes: number[] };
/** A city world of nodes in local metres (x east, z south); residential, 7 m wide. `h`: per way, samples spread evenly, metres. */
function worldOf(nodes: Record<number, [number, number]>, ways: W[], h: Record<number, number[]>): RoadWorld {
  const data: LoopRoadsJson = {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes: Object.fromEntries(Object.entries(nodes).map(([k, [x, z]]) => {
      const q = enu.toLatLon({ x, y: 0, z });
      return [k, [q.lat, q.lon] as [number, number]];
    })),
    ways: ways.map((w) => ({
      name: '', ref: '', highway: 'residential', lanes: null, oneway: false,
      bridge: false, tunnel: false, covered: false, layer: 0, ...w,
    })),
  };
  const heights: LoopHeightsJson = {
    meta: { step: 20, source: 'test', fetchedAt: '' },
    ways: Object.fromEntries(Object.entries(h).map(([id, m]) => [id, m.map((v) => Math.round(v * 10))])),
  };
  return createCityWorld(data, heights);
}

describe('city scene on real data (P2-4)', () => {
  it('starts on the road next to the Space Needle, upright, on the surface', async () => {
    const t = performance.now();
    const scene = await sceneOf(game.scenes.city);
    console.log(`city scene built in ${(performance.now() - t).toFixed(0)} ms`);
    const { corridor } = cityWorld();
    for (let i = 0; i < 120; i++) scene.step(NONE);
    const s = scene.active.state();
    const p = s.pose.position;
    expect(Math.hypot(p.x, p.z)).toBeLessThan(400);
    expect(corridor.contains(p)).toBe(true);
    expect(s.upright).toBeGreaterThan(0.95);
    const h = corridor.surfaceHeight(p);
    expect(h).not.toBeNull();
    expect(p.y - h!).toBeGreaterThan(0.3);
    expect(p.y - h!).toBeLessThan(1.5);
    // every safe pose sits on the road surface of its place
    for (const name of Object.keys(TELEPORTS)) {
      const q = scene.safePoses![name].position;
      expect(corridor.contains(q), name).toBe(true);
      expect(Math.abs(q.y - 1 - corridor.surfaceHeight(q)!), name).toBeLessThan(0.05);
    }
  }, 120_000);

  it('falling 5 m under the road puts the car back on it', async () => {
    const scene = await sceneOf(game.scenes.city);
    const { corridor } = cityWorld();
    const start = scene.active.state().pose.position;
    scene.active.spawn(pose(start.x, start.y - 8, start.z, 0));
    scene.step(NONE);
    const p = scene.active.state().pose.position;
    expect(Math.abs(p.y - 1 - corridor.surfaceHeight(p)!)).toBeLessThan(0.2);
  }, 120_000);
});

describe('city scene on synthetic roads (P2-4)', () => {
  it('flat out over an 8% hill for 20 s: on the ground 95% of the steps, ride height within 1 m', async () => {
    // 1200 m east-west from x = -100: 100 m flat, 200 m up at 8%, 200 m down at 8%, 700 m flat; a sample every 20 m
    const samples = Array.from({ length: 61 }, (_, i) => {
      const s = i * 20;
      return s < 100 ? 0 : s < 300 ? (s - 100) * 0.08 : s < 500 ? 16 - (s - 300) * 0.08 : 0;
    });
    const world = worldOf({ 1: [-100, 0], 2: [1100, 0] }, [{ id: 1, nodes: [1, 2] }], { 1: samples });
    const scene = await sceneOf(createCityScene(world, {}));
    const { corridor } = world;
    const car = scene.active;
    car.spawn(pose(-50, corridor.surfaceHeight({ x: -50, y: 0, z: 0 })! + 1, 0, Math.PI / 2));
    for (let i = 0; i < 60; i++) scene.step(NONE);
    const ride = (): number => { const p = car.state().pose.position; return p.y - corridor.surfaceHeight(p)!; };
    const settled = ride();
    let ground = 0, worst = 0, top = -Infinity;
    const N = 20 * 60;
    for (let i = 0; i < N; i++) {
      scene.step(FULL);
      const s = car.state();
      if (s.onGround) ground++;
      worst = Math.max(worst, Math.abs(ride() - settled));
      top = Math.max(top, s.pose.position.y);
    }
    const p = car.state().pose.position;
    console.log(`hill: ${p.x.toFixed(0)} m east, top y ${top.toFixed(1)}, on ground ${ground}/${N}, ride height off by ${worst.toFixed(2)} m`);
    expect(top).toBeGreaterThan(14);
    expect(p.x).toBeGreaterThan(400); // over the hill and down to its foot at x = 400
    expect(ground / N).toBeGreaterThan(0.95);
    expect(worst).toBeLessThan(1);
  }, 60_000);

  // An east-west layer 1 bridge over a north-south layer 0 road (no shared node, flat ground at 0 m).
  const overpass = (): RoadWorld => worldOf(
    { 1: [-200, 0], 2: [200, 0], 3: [0, -200], 4: [0, 200] },
    [{ id: 1, nodes: [1, 2], bridge: true, layer: 1 }, { id: 2, nodes: [3, 4] }],
    { 1: [0, 0], 2: [0, 0] },
  );

  it('under the overpass: the car passes without touching the bridge', async () => {
    const world = overpass();
    const scene = await sceneOf(createCityScene(world, {}));
    const car = scene.active;
    car.spawn(pose(0, 1, -120, Math.PI), 15); // heading south
    for (let i = 0; i < 60; i++) scene.step(FULL);
    const y0 = car.state().pose.position.y;
    let prev = car.state().speed, minDv = Infinity, dy = 0;
    while (car.state().pose.position.z < 60) {
      scene.step(FULL);
      const s = car.state();
      minDv = Math.min(minDv, s.speed - prev);
      prev = s.speed;
      dy = Math.max(dy, Math.abs(s.pose.position.y - y0));
      expect(s.pose.position.z, 'stuck under the bridge').toBeGreaterThan(-200);
    }
    expect(minDv).toBeGreaterThan(-0.05);
    expect(dy).toBeLessThan(0.05);
  }, 60_000);

  it('over the overpass: the car crosses on the bridge and does not fall', async () => {
    const world = overpass();
    const { corridor } = world;
    const scene = await sceneOf(createCityScene(world, {}));
    const car = scene.active;
    const deck = corridor.surfaceHeight({ x: 0, y: 100, z: 0 })!;
    expect(deck).toBeGreaterThan(5.5);
    car.spawn(pose(-150, corridor.surfaceHeight({ x: -150, y: 100, z: 0 })! + 1, 0, Math.PI / 2), 15); // heading east
    let atCrossing = NaN;
    for (let i = 0; i < 20 * 60 && car.state().pose.position.x < 120; i++) {
      scene.step(FULL);
      const p = car.state().pose.position;
      if (Number.isNaN(atCrossing) && p.x > 0) atCrossing = p.y;
      expect(p.y - corridor.surfaceHeight({ ...p, y: 100 })!, `off the deck at x ${p.x.toFixed(1)}`).toBeGreaterThan(0.3);
    }
    expect(car.state().pose.position.x).toBeGreaterThan(120);
    expect(atCrossing - deck).toBeGreaterThan(0.3);
    expect(atCrossing - deck).toBeLessThan(1.5);
  }, 60_000);

  it('builds 1.2 m vertical side panels on both edges of bridge roads only (P2-12)', () => {
    const world = overpass();
    const bridgeEdges = world.graph.edges.filter((e) => e.bridge);
    const totalSegs = bridgeEdges.reduce((n, e) => n + Math.max(0, e.points.length - 1), 0);
    const sides = buildBridgeSides(world.graph);
    expect(totalSegs).toBeGreaterThan(0);
    expect(sides.positions.length / 3).toBe(totalSegs * 8);
    expect(sides.indices.length / 3).toBe(totalSegs * 4);
    for (let q = 0; q < totalSegs * 2; q++) {
      const topA = sides.positions[(q * 4) * 3 + 1];
      const botA = sides.positions[(q * 4 + 3) * 3 + 1];
      expect(topA - botA).toBeCloseTo(BRIDGE_SIDE_DEPTH, 4);
    }
  });
});
