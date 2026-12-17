// Task P1-7 game half on the synthetic fixture tests/fixtures/mini-roads.json (not OSM): the four `corridor scene`
// cases of tests/acceptance/P1/drive.acceptance.test.ts, plus one whole lap of the fixture loop driven by followRoute
// through runHeadless with INVARIANTS. The real-data run is owed until data/loop-roads.json exists (P1-2).
import { afterEach, describe, expect, it } from 'vitest';
import { createRng, type ControlInput, type EngineContext, type Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Pose, type Vec3 } from '../../src/engine/sim';
import { INVARIANTS, followRoute, runHeadless, type Bot } from '../../src/engine/testkit';
import type { LoopRoadsJson } from '../../src/engine/world';
import { ORIGIN, buildLoopRoute, createCorridorScene, createRoadWorld, game } from '../../src/games/rainier-drive';
import { PLAYER_VEHICLES } from '../../src/games/rainier-drive/cars';
import mini from '../fixtures/mini-roads.json';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const world = createRoadWorld(mini as unknown as LoopRoadsJson);
const { graph, corridor, enu } = world;
const L = (x: number, z: number) => enu.toLatLon({ x, y: 0, z });
const TELEPORTS = { spaceNeedle: ORIGIN, seatac: L(0, 2800), i5: L(390, 1500) };
const VIA = [ORIGIN, L(380, 1500), L(0, 2810), L(-400, 1500), L(-300, 250)];
const factory = createCorridorScene(world, TELEPORTS);

let physics: PhysicsWorld | null = null;
let current: Scene | null = null;
afterEach(() => { current?.dispose(); current = null; physics?.dispose(); physics = null; });

async function corridorScene(): Promise<Scene> {
  physics = await createPhysicsWorld();
  current = await factory({ physics, view: null });
  return current;
}

/** Rotation about +y for a heading (0 = north = -z, clockwise positive). */
function yaw(heading: number) {
  return { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) };
}

function segDist(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

describe('corridor scene on the synthetic fixture (P1-7)', () => {
  it('starts on the road next to the origin, nose along the road; safe poses are on the road', async () => {
    const scene = await corridorScene();
    for (let i = 0; i < 120; i++) scene.step(NONE);
    const s = scene.active.state();
    expect(Math.hypot(s.pose.position.x, s.pose.position.z)).toBeLessThan(400);
    expect(corridor.contains(s.pose.position, 1)).toBe(true);
    expect(s.upright).toBeGreaterThan(0.95);
    const pts = graph.nearestEdge(s.pose.position).edge.points;
    let best = Infinity;
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot((pts[i].x + pts[i - 1].x) / 2 - s.pose.position.x, (pts[i].z + pts[i - 1].z) / 2 - s.pose.position.z);
      if (d < best) { best = d; along = Math.atan2(pts[i].x - pts[i - 1].x, -(pts[i].z - pts[i - 1].z)); }
    }
    const diff = Math.abs(Math.atan2(Math.sin(s.heading - along), Math.cos(s.heading - along)));
    expect(Math.min(diff, Math.PI - diff)).toBeLessThan(0.35);
    expect(scene.constraint).toBe(corridor);
    expect(Object.keys(scene.safePoses ?? {}).sort()).toEqual(['i5', 'seatac', 'spaceNeedle']);
    for (const pose of Object.values(scene.safePoses ?? {})) expect(corridor.contains(pose.position, 1)).toBe(true);
  });

  it('spawn(pose, 15) starts the car moving forward at that speed', async () => {
    const scene = await corridorScene();
    const car = scene.active;
    car.spawn(car.state().pose, 15);
    scene.step(NONE);
    expect(car.state().speed).toBeGreaterThan(13);
    expect(car.state().speed).toBeLessThan(16);
  });

  it('reset puts a flipped car back on the road, upright and still', async () => {
    const scene = await corridorScene();
    const car = scene.active;
    const p = car.state().pose.position;
    car.spawn({ position: { x: p.x, y: 3, z: p.z }, rotation: { x: 0, y: 0, z: 1, w: 0 } }, 0); // upside down
    for (let i = 0; i < 120; i++) scene.step(NONE);
    expect(car.state().upright).toBeLessThan(0);
    scene.reset!();
    for (let i = 0; i < 120; i++) scene.step(NONE);
    const s = car.state();
    expect(s.upright).toBeGreaterThan(0.95);
    expect(Math.abs(s.speed)).toBeLessThan(0.5);
    expect(corridor.contains(s.pose.position, 1)).toBe(true);
  });

  it('30 wall hits at 25 m/s: the car never leaves the corridor, shallow hits keep sliding', async () => {
    const scene = await corridorScene();
    const car = scene.active;
    const rng = createRng(20261210);
    const walls = corridor.walls;
    const count = walls.length / 4;
    let done = 0;
    let shallow = 0;
    let shallowSliding = 0;
    let guard = 0;
    while (done < 30) {
      expect(++guard, 'could not find 30 usable wall segments').toBeLessThan(200_000);
      const k = Math.floor(rng() * count) * 4;
      const x1 = walls[k], z1 = walls[k + 1], x2 = walls[k + 2], z2 = walls[k + 3];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 6) continue;
      const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      let nx = -tz, nz = tx;
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) continue;
      const angle = (30 + rng() * 60) * (Math.PI / 180);
      const sign = rng() < 0.5 ? 1 : -1;
      const dx = sign * tx * Math.cos(angle) - nx * Math.sin(angle);
      const dz = sign * tz * Math.cos(angle) - nz * Math.sin(angle);
      car.spawn({ position: { x: mx + nx * 7, y: 1, z: mz + nz * 7 }, rotation: yaw(Math.atan2(dx, -dz)) }, 25);
      for (let i = 0; i < 180; i++) {
        scene.step({ ...NONE, throttle: 1 });
        const s = car.state();
        expect(corridor.contains(s.pose.position), `hit ${done} (wall ${k / 4}, ${(angle * 57.3).toFixed(0)} deg) left at step ${i}`).toBe(true);
      }
      if (angle < (40 * Math.PI) / 180) {
        shallow++;
        if (Math.abs(car.state().speed) > 5) shallowSliding++;
      }
      done++;
    }
    expect(shallow).toBeGreaterThan(0);
    expect(shallowSliding / shallow).toBeGreaterThanOrEqual(0.8);
  }, 120_000);
});

describe('followRoute drives the whole fixture loop through the corridor scene (P1-8 on the fixture)', () => {
  it('finishes one lap inside the corridor with no invariant violation', async () => {
    const route = buildLoopRoute(world, VIA).map((p) => enu.toLocal(p));
    let length = 0;
    for (let i = 1; i < route.length; i++) length += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
    const inner = followRoute(route);
    let finished = -1;
    let maxDev = 0;
    const bot: Bot = (s, tick) => {
      const pr = inner.progress();
      if (finished < 0 && pr >= 0.999) finished = tick;
      if (finished < 0 && pr > 0.01) {
        let dev = Infinity;
        for (let i = 1; i < route.length; i++) dev = Math.min(dev, segDist(s.pose.position, route[i - 1], route[i]));
        maxDev = Math.max(maxDev, dev);
      }
      return inner(s, tick);
    };
    const ticks = Math.ceil((length / 8) * 60);
    const r = await runHeadless({ game: { ...game, scenes: { corridor: factory } }, scene: 'corridor', bot, ticks, seed: 1, invariants: INVARIANTS });
    const seconds = finished / 60;
    console.log(`fixture lap: ${length.toFixed(0)} m in ${seconds.toFixed(1)} s, average ${(length / seconds).toFixed(1)} m/s, `
      + `max deviation ${maxDev.toFixed(2)} m, distance ${r.distanceM.toFixed(0)} m, violations ${JSON.stringify(r.violations.map((v) => `${v.id}@${v.tick}: ${v.detail}`))}`);
    expect(r.violations).toEqual([]);
    expect(r.ok).toBe(true);
    expect(inner.progress()).toBeGreaterThanOrEqual(0.999);
    expect(finished).toBeGreaterThan(0);
    expect(r.distanceM).toBeGreaterThan(length * 0.95);
    expect(r.distanceM).toBeLessThan(length * 1.2);
  }, 300_000);
});

describe('P1-15 F5: refresh', () => {
  it('refresh() updates the road name for the car at its new place without a step', async () => {
    const s = await corridorScene();
    const before = s.roadName!();
    s.active.spawn(corridor.nearestValidPose({ x: 390, y: 0, z: 1500 }));
    expect(s.roadName!()).toBe(before); // still the old label: the scene only looks every 6 steps
    s.refresh!();
    expect(s.roadName!()).not.toBe(before);
  });
});

describe('review PR #23, round 7', () => {
  it('refresh() in a curve draws the motorcycle leaning, as the last step drew it', async () => {
    let drawn: Pose | null = null;
    const car = { setPose: (p: Pose) => { drawn = p; }, setAppearance() {}, remove() {} };
    const view = { addCar: () => car, addBox() {}, addPolygons() {}, addLines() {}, setFog() {} };
    physics = await createPhysicsWorld();
    current = await factory({ physics, view } as unknown as EngineContext);
    const bike = PLAYER_VEHICLES.find((c) => c.body === 'motorcycle')!;
    current.setVehicleAppearance!({ id: bike.id, body: 'motorcycle', visualSize: bike.visualSize, color: 0x123456 });
    current.active.spawn(current.active.state().pose, 15);
    for (let i = 0; i < 20; i++) current.step({ ...NONE, steer: 1 });
    expect(Math.abs(current.active.state().lean!)).toBeGreaterThan(0.1);
    const atTheStep = drawn;
    drawn = null; // so a refresh() that draws nothing is red
    current.refresh!();
    expect(drawn).toEqual(atTheStep);
  });
});
