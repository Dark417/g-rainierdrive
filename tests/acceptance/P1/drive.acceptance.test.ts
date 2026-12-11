// P1 acceptance: driving on the corridor, headless (Roadmap P1 "done": the autopilot finishes a lap without leaving the road;
// 100 wall hits, none gets through. Requirements F1.2, F2.6, F5.1, F5.3, F5.4). Locked for implementers.
import { afterEach, describe, expect, it } from 'vitest';
import { createRng, type ControlInput } from '../../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../../src/engine/sim';
import { INVARIANTS, followRoute, runHeadless } from '../../../src/engine/testkit';
import { game, roadWorld } from '../../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

async function corridorScene() {
  world = await createPhysicsWorld();
  return game.scenes.corridor({ physics: world, view: null });
}

/** Rotation about +y for a heading (0 = north = -z, clockwise positive). */
function yaw(heading: number) {
  return { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) };
}

describe('corridor scene', () => {
  it('starts on the road next to the Space Needle, nose along the road (F1.2)', async () => {
    const scene = await corridorScene();
    const { graph, corridor } = roadWorld();
    for (let i = 0; i < 120; i++) scene.step(NONE);
    const s = scene.active.state();
    expect(Math.hypot(s.pose.position.x, s.pose.position.z)).toBeLessThan(400);
    expect(corridor.contains(s.pose.position, 1)).toBe(true);
    expect(s.upright).toBeGreaterThan(0.95);
    const hit = graph.nearestEdge(s.pose.position);
    const pts = hit.edge.points;
    let best = Infinity;
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i].x + pts[i - 1].x) / 2 - s.pose.position.x;
      const mz = (pts[i].z + pts[i - 1].z) / 2 - s.pose.position.z;
      const d = Math.hypot(mx, mz);
      if (d < best) { best = d; along = Math.atan2(pts[i].x - pts[i - 1].x, -(pts[i].z - pts[i - 1].z)); }
    }
    const diff = Math.abs(Math.atan2(Math.sin(s.heading - along), Math.cos(s.heading - along)));
    expect(Math.min(diff, Math.PI - diff)).toBeLessThan(0.35);
    expect(scene.constraint).not.toBeNull();
  });

  it('100 wall hits at 25 m/s: the car never leaves the corridor, and shallow hits keep sliding (F5.3, F5.4)', async () => {
    const scene = await corridorScene();
    const { corridor } = roadWorld();
    const car = scene.active;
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
      // direction of travel: toward the wall (-n) at `angle` from the wall direction
      const dx = sign * tx * Math.cos(angle) - nx * Math.sin(angle);
      const dz = sign * tz * Math.cos(angle) - nz * Math.sin(angle);
      const heading = Math.atan2(dx, -dz);
      car.spawn({ position: { x: mx + nx * 7, y: 1, z: mz + nz * 7 }, rotation: yaw(heading) }, 25);
      let speedAfterHit = 0;
      for (let i = 0; i < 180; i++) {
        scene.step({ ...NONE, throttle: 1 });
        const s = car.state();
        if (i === 59) speedAfterHit = Math.abs(s.speed);
        expect(Number.isFinite(s.pose.position.x + s.pose.position.z + s.speed)).toBe(true);
        expect(corridor.contains(s.pose.position), `hit ${done} (wall ${k / 4}, angle ${(angle * 57.3).toFixed(0)} deg) left the corridor at step ${i}`).toBe(true);
      }
      // Planner, 2026-12-10 (P1-14): a shallow hit counts only where the wall runs on: 15 m and 30 m further along the
      // slide, 1.5 m in from the wall, is still road. Otherwise the car meets a junction corner head on within the second.
      const runsOn = [15, 30].every((d) => corridor.contains({ x: mx + sign * tx * d + nx * 1.5, y: 0, z: mz + sign * tz * d + nz * 1.5 }));
      if (runsOn && angle < (40 * Math.PI) / 180) {
        shallow++;
        // Planner, 2026-12-10 (P1-14): judged 1 s after the spawn (the wall is 7 m away), not after 3 s and 75 m,
        // when many cars have reached the next junction corner head on; that measured the street layout, not the slide.
        if (speedAfterHit > 5) shallowSliding++;
      }
      done++;
    }
    expect(shallow).toBeGreaterThan(3);
    expect(shallowSliding / shallow).toBeGreaterThanOrEqual(0.8);
  }, 300_000);

  it('spawn(pose, speed) starts the car moving forward at that speed', async () => {
    const scene = await corridorScene();
    const car = scene.active;
    const start = car.state().pose;
    car.spawn(start, 15);
    scene.step(NONE);
    expect(car.state().speed).toBeGreaterThan(13);
    expect(car.state().speed).toBeLessThan(16);
  });

  it('reset puts a flipped, off-road car back on the road, upright and still (F2.6)', async () => {
    const scene = await corridorScene();
    const { corridor } = roadWorld();
    const car = scene.active;
    const p = car.state().pose.position;
    car.spawn({ position: { x: p.x, y: 3, z: p.z }, rotation: { x: 0, y: 0, z: 1, w: 0 } }, 0); // upside down
    for (let i = 0; i < 120; i++) scene.step(NONE);
    expect(typeof scene.reset).toBe('function');
    scene.reset!();
    for (let i = 0; i < 120; i++) scene.step(NONE);
    const s = car.state();
    expect(s.upright).toBeGreaterThan(0.95);
    expect(Math.abs(s.speed)).toBeLessThan(0.5);
    expect(corridor.contains(s.pose.position, 1)).toBe(true);
  });
});

describe('the autopilot drives the whole loop (Roadmap P1)', () => {
  it('followRoute finishes one lap of game.routes.loop inside the corridor with no invariant violation', async () => {
    const { enu } = roadWorld();
    const route = game.routes.loop.map((p) => enu.toLocal(p));
    let length = 0;
    for (let i = 1; i < route.length; i++) length += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
    const bot = followRoute(route);
    // generous budget: the whole lap at an average of 8 m/s
    const ticks = Math.ceil((length / 8) * 60);
    const r = await runHeadless({ game, scene: 'corridor', bot, ticks, seed: 1, invariants: INVARIANTS });
    expect(r.violations).toEqual([]);
    expect(r.ok).toBe(true);
    expect(bot.progress()).toBeGreaterThanOrEqual(0.999);
    expect(r.distanceM).toBeGreaterThan(length * 0.95);
    expect(r.distanceM).toBeLessThan(length * 1.2);
  }, 900_000);
});
