// Review PR #19, finding 1: getting out of the car where the floating origin moves (5 km from the last one) leaves the car where it stands.
import { afterEach, expect, it } from 'vitest';
import type { ControlInput, Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { DEFAULT_ORIGIN_THRESHOLD } from '../../src/engine/world/floating-origin';
import { cityWorld, game } from '../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
let physics: PhysicsWorld | null = null, scene: Scene | null = null;
afterEach(() => { scene?.dispose(); physics?.dispose(); scene = physics = null; });

it('the car stays where it is when the person steps over the 5 km line', async () => {
  physics = await createPhysicsWorld();
  const s = (scene = await game.scenes.city({ physics, view: null }));
  const { graph } = cityWorld();
  let tried = 0;
  for (const e of graph.edges) {
    if (e.width < 8 || e.bridge || e.tunnel) continue;
    const k = e.points.findIndex((q, i) => i > 0 && (Math.hypot(q.x, q.z) > DEFAULT_ORIGIN_THRESHOLD) !== (Math.hypot(e.points[i - 1].x, e.points[i - 1].z) > DEFAULT_ORIGIN_THRESHOLD));
    if (k < 1) continue;
    // a car 0.5 m inside the line, its left door to the outside
    const a = e.points[k - 1], b = e.points[k], at = (t: number): Vec3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
    let lo = 0, hi = 1;
    const inside = (t: number) => Math.hypot(at(t).x, at(t).z) < DEFAULT_ORIGIN_THRESHOLD - 0.5;
    if (inside(0) === inside(1)) continue;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (inside(m) === inside(0)) lo = m; else hi = m; }
    const p = at(inside(0) ? lo : hi), out = Math.atan2(p.x, -p.z) + Math.PI / 2;
    s.car!.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, 0); // within 5 km the origin stays
    if (s.chunkStats!().origin.x !== 0 || s.chunkStats!().origin.z !== 0) break;
    s.car!.spawn({ position: { ...p, y: p.y + 0.9 }, rotation: { x: 0, y: Math.sin(-out / 2), z: 0, w: Math.cos(-out / 2) } }, 0);
    for (let i = 0; i < 60; i++) s.step(NONE);
    const before = s.car!.state(), shifts = s.chunkStats!().originShifts;
    if (shifts > 0) break;
    if (s.getInOut!() !== null) continue;
    tried++;
    expect(s.active).toBe(s.person);
    expect(dist(s.car!.state().pose.position, before.pose.position), e.name).toBeLessThan(0.01);
    for (let i = 0; i < 30; i++) s.step(NONE);
    expect(dist(s.car!.state().pose.position, before.pose.position), e.name).toBeLessThan(0.01);
    expect(s.getInOut!(), 'near enough to get in again').toBeNull();
    if (s.chunkStats!().originShifts > shifts) return; // this one crossed the line
  }
  expect.fail(`no place where getting out moves the origin (${tried} tried)`);
}, 120_000);
