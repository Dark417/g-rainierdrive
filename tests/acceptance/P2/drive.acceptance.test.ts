// P2 acceptance: driving the city scene headless (Roadmap P2: the road follows the terrain; Requirements F2.5, F5.5;
// Design Doc 9.3 invariants in-corridor, on-surface, not-stuck, progress). No network, no data/cache. Locked for implementers.
import { afterEach, describe, expect, it } from 'vitest';
import { createRng, type ControlInput } from '../../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../../src/engine/sim';
import { INVARIANTS_P2, followRoute, runHeadless } from '../../../src/engine/testkit';
import { cityWorld, game } from '../../../src/games/rainier-drive';
import { findCrossings } from './crossings';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

async function cityScene() {
  world = await createPhysicsWorld();
  return game.scenes.city({ physics: world, view: null });
}

/** Rotation about +y for a heading (0 = north = -z, clockwise positive). */
function yaw(heading: number) {
  return { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) };
}

describe('city scene', () => {
  it('has the four new invariants on top of the P0 ones', () => {
    const ids = INVARIANTS_P2.map((i) => i.id);
    for (const id of ['finite', 'no-tunnel', 'upright', 'speed-cap', 'in-corridor', 'on-surface', 'not-stuck', 'progress']) expect(ids).toContain(id);
  });

  it('starts on the road next to the Space Needle, on the surface at its real height (F1.2, F2.5)', async () => {
    const scene = await cityScene();
    const { corridor } = cityWorld();
    for (let i = 0; i < 120; i++) scene.step(NONE);
    const s = scene.active.state();
    const p = s.pose.position;
    expect(Math.hypot(p.x, p.z)).toBeLessThan(400);
    expect(p.y).toBeGreaterThan(25); expect(p.y).toBeLessThan(62);
    expect(corridor.contains(p, 1)).toBe(true);
    expect(s.upright).toBeGreaterThan(0.95);
    expect(s.onGround).toBe(true);
    const h = corridor.surfaceHeight(p);
    expect(h).not.toBeNull();
    expect(p.y - h!).toBeGreaterThan(0.2); expect(p.y - h!).toBeLessThan(1.6);
  });

  it('100 wall hits at 25 m/s: the car never leaves the corridor or its level (F5.3, F5.4)', async () => {
    const scene = await cityScene();
    const { corridor } = cityWorld();
    const car = scene.active;
    const rng = createRng(20261211);
    const walls = corridor.walls;
    const wallY = corridor.wallY;
    const count = walls.length / 4;
    let done = 0;
    let guard = 0;
    while (done < 100) {
      expect(++guard, 'could not find 100 usable wall segments').toBeLessThan(200_000);
      const n = Math.floor(rng() * count);
      const k = n * 4;
      const x1 = walls[k], z1 = walls[k + 1], x2 = walls[k + 2], z2 = walls[k + 3];
      const y = (wallY[n * 2] + wallY[n * 2 + 1]) / 2;
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 6) continue;
      const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      let nx = -tz, nz = tx;
      if (!corridor.contains({ x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 }, 2)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 }, 2)) continue;
      const h = corridor.surfaceHeight({ x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 });
      if (h === null || Math.abs(h - y) > 1) continue;
      const angle = (30 + rng() * 60) * (Math.PI / 180);
      const sign = rng() < 0.5 ? 1 : -1;
      const dx = sign * tx * Math.cos(angle) - nx * Math.sin(angle);
      const dz = sign * tz * Math.cos(angle) - nz * Math.sin(angle);
      car.spawn({ position: { x: mx + nx * 7, y: h + 1, z: mz + nz * 7 }, rotation: yaw(Math.atan2(dx, -dz)) }, 25);
      for (let i = 0; i < 180; i++) {
        scene.step({ ...NONE, throttle: 1 });
        const p = car.state().pose.position;
        expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        expect(corridor.contains(p), `hit ${done} (wall ${n}, angle ${(angle * 57.3).toFixed(0)} deg) left the corridor at step ${i}: (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`).toBe(true);
      }
      done++;
    }
  }, 600_000);

  it('a car on the lower road drives under 40 bridges without touching them or changing level (F5.5)', async () => {
    const scene = await cityScene();
    const { graph, corridor } = cityWorld();
    const car = scene.active;
    let done = 0;
    for (const c of findCrossings(graph)) {
      if (done >= 40) break;
      // walk back 60 m along the lower edge from the crossing, in its direction of travel
      const pts = c.lower.points;
      let i = c.lowerSeg;
      let at = { x: c.x, y: c.lowerY, z: c.z };
      let left = 60;
      while (i >= 0) {
        const a = pts[i];
        const d = Math.hypot(at.x - a.x, at.z - a.z);
        if (d >= left) { const t = left / d; at = { x: at.x + (a.x - at.x) * t, y: at.y + (a.y - at.y) * t, z: at.z + (a.z - at.z) * t }; left = 0; break; }
        left -= d; at = a; i--;
      }
      if (left > 0) continue; // the edge starts less than 60 m before the crossing
      // and it must run at least 60 m past the crossing
      let after = Math.hypot(pts[c.lowerSeg + 1].x - c.x, pts[c.lowerSeg + 1].z - c.z);
      for (let j = c.lowerSeg + 1; j + 1 < pts.length; j++) after += Math.hypot(pts[j + 1].x - pts[j].x, pts[j + 1].z - pts[j].z);
      if (after < 60) continue;
      const route = [at, ...pts.slice(i + 1)];
      const heading = Math.atan2(route[1].x - route[0].x, -(route[1].z - route[0].z));
      car.spawn({ position: { x: at.x, y: at.y + 1, z: at.z }, rotation: yaw(heading) }, 12);
      const bot = followRoute(route, { cruise: 12 });
      let passed = false;
      for (let tick = 0; tick < 900; tick++) {
        const s = car.state();
        scene.step(bot(s, tick));
        const p = car.state().pose.position;
        const h = corridor.surfaceHeight(p);
        expect(corridor.contains(p), `under ${c.upper.id} on ${c.lower.id}: left the corridor at tick ${tick}`).toBe(true);
        expect(h, `under ${c.upper.id} on ${c.lower.id}: no surface`).not.toBeNull();
        expect(p.y - h!, `under ${c.upper.id} on ${c.lower.id}: off the surface`).toBeLessThan(2);
        if (Math.hypot(p.x - c.x, p.z - c.z) < 4) {
          passed = true;
          expect(Math.abs(p.y - 0.8 - c.lowerY), `under ${c.upper.id} on ${c.lower.id}: wrong level at the crossing`).toBeLessThan(1.5);
        }
      }
      expect(passed, `the car never reached the crossing of ${c.upper.id} over ${c.lower.id}`).toBe(true);
      done++;
    }
    expect(done).toBe(40);
  }, 600_000);

  it('reset puts a flipped car back on the road at the right height (F2.6)', async () => {
    const scene = await cityScene();
    const { corridor } = cityWorld();
    const car = scene.active;
    for (let i = 0; i < 60; i++) scene.step(NONE);
    const p = car.state().pose.position;
    car.spawn({ position: { x: p.x, y: p.y + 2, z: p.z }, rotation: { x: 0, y: 0, z: 1, w: 0 } }, 0);
    for (let i = 0; i < 120; i++) scene.step(NONE);
    scene.reset!();
    for (let i = 0; i < 120; i++) scene.step(NONE);
    const s = car.state();
    expect(s.upright).toBeGreaterThan(0.95);
    expect(Math.abs(s.speed)).toBeLessThan(0.5);
    expect(corridor.contains(s.pose.position, 1)).toBe(true);
  });
});

describe('the autopilot drives the whole loop with heights (Roadmap P2)', () => {
  it('followRoute finishes one lap of game.routes.loop in the city scene with no invariant violation', async () => {
    const { enu } = cityWorld();
    const route = game.routes.loop.map((p) => enu.toLocal(p));
    let length = 0;
    for (let i = 1; i < route.length; i++) length += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
    const bot = followRoute(route);
    const ticks = Math.ceil((length / 8) * 60);
    const r = await runHeadless({ game, scene: 'city', bot, ticks, seed: 1, invariants: INVARIANTS_P2 });
    expect(r.violations).toEqual([]);
    expect(r.ok).toBe(true);
    expect(bot.progress()).toBeGreaterThanOrEqual(0.999);
    expect(r.distanceM).toBeGreaterThan(length * 0.95);
    expect(r.distanceM).toBeLessThan(length * 1.2);
  }, 900_000);
});
