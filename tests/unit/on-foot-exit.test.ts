// P11-F2-T2: where the person stands after getting out of the car, the rules of the E key, and the camera on foot.
import { afterEach, describe, expect, it } from 'vitest';
import { createRng, type ControlInput, type Scene } from '../../src/engine/core';
import { applyOrbit, chasePosition, createChaseState, stepChase } from '../../src/engine/render/chase-math';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { DEFAULT_CAR_PHYSICS, DEFAULT_CHARACTER, type VehicleState } from '../../src/engine/vehicle';
import type { RoadEdge } from '../../src/engine/world';
import { cityWorld, footCameraConfig, game } from '../../src/games/rainier-drive';
import { exitSpot, PERSON_HEIGHT } from '../../src/games/rainier-drive/on-foot';

const IDLE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const half = DEFAULT_CAR_PHYSICS.halfExtents, R = DEFAULT_CHARACTER.radius;
const carAt = (p: Vec3, heading: number): VehicleState => ({
  pose: { position: p, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } },
  velocity: { x: 0, y: 0, z: 0 }, speed: 0, heading, onGround: true, upright: 1,
});
/** How far `p` is from the car's box on the map, m. */
const clear = (p: Vec3, car: VehicleState): number => {
  const c = car.pose.position, dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(car.heading), k = Math.cos(car.heading);
  return Math.max(Math.abs(dx * k + dz * s) - half.x, Math.abs(dx * s - dz * k) - half.z);
};

let physics: PhysicsWorld | null = null;
let scene: Scene | null = null;
afterEach(() => { scene?.dispose(); physics?.dispose(); scene = physics = null; });

describe('getting out of the car (P11-F2-T2)', () => {
  it('at 400 random places, on bridges and against walls: inside the corridor, beside the car, on its level', () => {
    const { graph, corridor } = cityWorld();
    const rng = createRng(21), near = graph.edges.filter((e) => e.length > 12 && Math.hypot(e.points[0].x, e.points[0].z) < 6000);
    const bridges = near.filter((e) => e.bridge);
    expect(bridges.length).toBeGreaterThan(10);
    let out = 0, none = 0;
    const sides = [0, 0, 0];
    for (let i = 0; i < 400; i++) {
      const pool: RoadEdge[] = i % 4 === 0 ? bridges : near, e = pool[Math.floor(rng() * pool.length)];
      const k = 1 + Math.floor(rng() * (e.points.length - 1)), a = e.points[k - 1], b = e.points[k], t = rng();
      const along = Math.atan2(b.x - a.x, -(b.z - a.z)), heading = i % 5 === 0 ? rng() * 6.3 : along + (rng() < 0.5 ? Math.PI : 0);
      const off = (i % 3 === 0 ? 1 : rng()) * Math.max(0, e.width / 2 - 1) * (rng() < 0.5 ? -1 : 1); // a third of them 1 m from the road's edge
      const p = { x: a.x + (b.x - a.x) * t + Math.cos(along) * off, y: a.y + (b.y - a.y) * t + 0.9, z: a.z + (b.z - a.z) * t + Math.sin(along) * off };
      const h = corridor.surfaceHeight(p);
      if (h === null || !corridor.contains(p, 0.9) || Math.abs(h - (p.y - 0.9)) > 1) continue;
      const car = carAt({ ...p, y: h + 0.88 }, heading), spot = exitSpot(car, corridor, []);
      if (!spot) { none++; continue; }
      out++;
      const q = spot.position, where = `${i}: ${e.name || e.highway} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
      expect(corridor.contains(q, R), where).toBe(true);
      expect(clear(q, car), where).toBeGreaterThan(R);
      expect(Math.abs(q.y - PERSON_HEIGHT - h), where).toBeLessThan(0.7);
      const right = (q.x - p.x) * Math.cos(heading) + (q.z - p.z) * Math.sin(heading);
      sides[right < -1 ? 0 : right > 1 ? 1 : 2]++;
    }
    console.log(`${out} got out (left, right, ends: ${sides.join(', ')}), ${none} had no room`);
    expect(out).toBeGreaterThan(250);
    expect(none).toBeLessThan(out / 20);
    expect(Math.min(...sides.slice(0, 2)), 'the other side is used too').toBeGreaterThan(5);
  }, 120_000);

  it('not into an NPC car at the door, and nowhere when everything is taken', () => {
    const { corridor, graph } = cityWorld();
    // a street with room on all four sides of the car
    const e = graph.edges.find((x) => x.width >= 10 && !x.bridge && x.length > 40 && Math.hypot(x.points[0].x, x.points[0].z) < 2000)!;
    const k = e.points.findIndex((q, i) => i > 0 && Math.hypot(q.x - e.points[i - 1].x, q.z - e.points[i - 1].z) > 12);
    const a = e.points[k - 1], b = e.points[k], heading = Math.atan2(b.x - a.x, -(b.z - a.z)), mid = { x: (a.x + b.x) / 2, y: 0, z: (a.z + b.z) / 2 };
    mid.y = corridor.surfaceHeight({ ...mid, y: (a.y + b.y) / 2 })!;
    const car = carAt({ ...mid, y: mid.y + 0.88 }, heading);
    const npc = (right: number, ahead: number) => ({
      id: 1, edgeId: 0, dir: 1 as const, lane: 0, heading, speed: 0, color: 0, modelId: 'x', body: 'sedan' as const, visualSize: [1.85, 1.45, 4.5] as [number, number, number],
      position: { x: mid.x + Math.cos(heading) * right + Math.sin(heading) * ahead, y: mid.y, z: mid.z + Math.sin(heading) * right - Math.cos(heading) * ahead },
    });
    /** Metres to the right of the car. */
    const right = (npcs: ReturnType<typeof npc>[]): number | null => {
      const s = exitSpot(car, corridor, npcs)?.position;
      return s ? Math.round(10 * ((s.x - mid.x) * Math.cos(heading) + (s.z - mid.z) * Math.sin(heading))) / 10 : null;
    };
    expect(right([])).toBe(-1.5);
    expect(right([npc(-2, 1)])).toBe(1.5);
    expect(Math.abs(right([npc(-2, 1), npc(2, 1)])!)).toBe(0);
    expect(right([npc(-2, 1), npc(2, 1), npc(0, -5), npc(0, 5)])).toBeNull();
  });

  it('E: only when slow, only near the car; in and out leaves no violation', async () => {
    physics = await createPhysicsWorld();
    scene = await game.scenes.city({ physics, view: null });
    const s = scene, go = (n: number, i: Partial<ControlInput> = {}) => { for (let k = 0; k < n; k++) s.step({ ...IDLE, ...i }); };
    go(120);
    go(90, { throttle: 1 });
    expect(s.active.state().speed).toBeGreaterThan(2);
    expect(s.getInOut!()).toBe('Stop the car first');
    expect(s.active).toBe(s.car);
    go(240, { handbrake: 1 });
    expect(s.getInOut!()).toBeNull();
    expect(s.active).toBe(s.person);
    const car = s.car!.state(), p = () => s.person!.state().pose.position;
    expect(clear(p(), car)).toBeGreaterThan(R);
    go(30);
    expect(s.person!.state().onGround).toBe(true);
    const away = Math.atan2(p().x - car.pose.position.x, -(p().z - car.pose.position.z));
    const gap = () => Math.hypot(p().x - car.pose.position.x, p().z - car.pose.position.z);
    for (let k = 0; k < 600 && gap() < 4; k++) go(1, { throttle: 1, run: 1, look: car.heading + Math.PI });
    expect(gap()).toBeGreaterThanOrEqual(4);
    expect(s.getInOut!()).toBe('The car is too far away');
    expect(away).not.toBeNaN();
    for (let k = 0; k < 600 && gap() > 2.9; k++) go(1, { throttle: 1, look: Math.atan2(car.pose.position.x - p().x, -(car.pose.position.z - p().z)) });
    expect(s.getInOut!()).toBeNull();
    expect(s.active).toBe(s.car);
    go(120, { throttle: 1 });
    expect(s.car!.state().speed).toBeGreaterThan(3);
  }, 60_000);
});

describe('the start on foot (P11-F3-T1)', () => {
  it('the person stands on a sidewalk, 10 to 30 m from the car, sees it and can walk to it; the car drives off', async () => {
    physics = await createPhysicsWorld();
    scene = await game.scenes.city({ physics, view: null });
    const s = scene, { corridor } = cityWorld();
    const go = (n: number, i: Partial<ControlInput> = {}) => { for (let k = 0; k < n; k++) s.step({ ...IDLE, ...i }); };
    go(120);
    const before = s.car!.state().pose.position;
    s.startOnFoot!();
    expect(s.active).toBe(s.person);
    go(10);
    const me = s.person!.state(), p = me.pose.position, c = s.car!.state().pose.position, gap = Math.hypot(p.x - c.x, p.z - c.z);
    console.log(`starts at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}, ${gap.toFixed(1)} m from the car`);
    expect(c).toEqual(before);
    expect(gap).toBeGreaterThan(10);
    expect(gap).toBeLessThan(30);
    expect(corridor.contains(p, R)).toBe(true);
    expect(corridor.onRoad!(p)).toBe(false);
    expect(me.onGround).toBe(true);
    expect(Math.cos(me.heading - Math.atan2(c.x - p.x, -(c.z - p.z)))).toBeGreaterThan(0.99);
    let ticks = 0;
    for (; ticks < 60 * 30 && s.getInOut!() !== null; ticks += 10) {
      const q = s.person!.state().pose.position;
      go(10, { throttle: 1, look: Math.atan2(c.x - q.x, -(c.z - q.z)) });
    }
    expect(s.active).toBe(s.car);
    go(180, { throttle: 1 });
    expect(Math.hypot(s.car!.state().pose.position.x - c.x, s.car!.state().pose.position.z - c.z)).toBeGreaterThan(8);
  }, 60_000);
});

describe('keys and camera on foot (P11-F2-T2)', () => {
  it('Shift runs, and a tick without it has no extra field', () => {
    expect(game.bindings(new Set(['KeyW', 'ShiftRight']))).toEqual({ throttle: 1, brake: 0, steer: 0, handbrake: 0, run: 1 });
    expect(game.bindings(new Set(['KeyW']))).toEqual({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
  });

  it('the view turns slowly after somebody who walks sideways, not when they stand or come closer; the mouse turns it for good', () => {
    const cfg = footCameraConfig, at = (heading: number, speed: number) => ({ x: 0, y: 0, z: 0, heading, speed });
    const after = (heading: number, speed: number, seconds: number, drag = 0): number => {
      const s = createChaseState();
      stepChase(s, cfg, at(0, 0), 1 / 60);
      if (drag) applyOrbit(s, drag, 0, cfg);
      for (let i = 0; i < seconds * 60; i++) stepChase(s, cfg, at(heading, speed), 1 / 60);
      return s.heading + s.yaw;
    };
    const aside = after(Math.PI / 2, 1.5, 0.5);
    expect(aside).toBeGreaterThan(0.3);
    expect(aside).toBeLessThan(0.5);
    expect(after(Math.PI / 2, 0, 5)).toBe(0);
    expect(Math.abs(after(Math.PI, 1.5, 5))).toBeLessThan(0.01);
    expect(after(1, 0, 10, 1)).toBeCloseTo(1, 9);
    const s = createChaseState();
    stepChase(s, cfg, at(0, 0), 1 / 60);
    const c = chasePosition(s, cfg);
    expect(Math.hypot(c.x, c.z)).toBeCloseTo(4.5, 5);
    expect(c.z).toBeGreaterThan(0); // behind somebody who looks north
  });
});
