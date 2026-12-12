import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createCar } from '../../src/engine/vehicle';
import { ARENA_HALF, TEST_WALLS, SPAWN_POSE, carPhysics, game } from '../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

async function build() {
  world = await createPhysicsWorld();
  const scene = await game.scenes.physics({ physics: world, view: null });
  return { world, scene };
}

describe('physics scene (headless)', () => {
  it('builds with a car at the centre', async () => {
    const { scene } = await build();
    expect(scene.active.kind).toBe('car');
    expect(scene.constraint).not.toBeNull();
    expect(scene.scenery.ready()).toBe(true);
    const p = scene.active.state().pose.position;
    expect(Math.hypot(p.x, p.z)).toBeLessThan(0.1);
    expect(TEST_WALLS).toHaveLength(3);
  });

  it('carPhysics comes from data/cars.json', () => {
    expect(carPhysics.halfExtents).toEqual({ x: 0.9, y: 0.75, z: 2.3 });
    expect(carPhysics.topSpeed).toBe(30);
  });

  it('throttle for 300 steps moves the car north', async () => {
    const { scene } = await build();
    for (let i = 0; i < 300; i++) scene.step({ ...NONE, throttle: 1 });
    const s = scene.active.state();
    expect(s.pose.position.z).toBeLessThan(-10);
    expect(s.speed).toBeGreaterThan(5);
  });

  it('possess() makes step drive the new car', async () => {
    const { world: w, scene } = await build();
    const other = createCar(w, carPhysics);
    other.spawn({ position: { x: 20, y: 1, z: 0 }, rotation: SPAWN_POSE.rotation });
    const first = scene.active;
    scene.possess(other);
    for (let i = 0; i < 200; i++) scene.step({ ...NONE, throttle: 1 });
    expect(scene.active).toBe(other);
    expect(other.state().pose.position.z).toBeLessThan(-5);
    expect(Math.abs(first.state().pose.position.z)).toBeLessThan(1);
  });

  it('constraint contains the arena and not the outside', async () => {
    const { scene } = await build();
    const c = scene.constraint!;
    expect(c.contains({ x: 0, y: 1, z: 0 })).toBe(true);
    expect(c.contains({ x: ARENA_HALF - 1, y: 1, z: -ARENA_HALF + 1 })).toBe(true);
    expect(c.contains({ x: ARENA_HALF + 3, y: 1, z: 0 })).toBe(false);
    expect(c.contains({ x: 0, y: 1, z: -ARENA_HALF - 3 })).toBe(false);
    expect(c.contains({ x: ARENA_HALF - 1, y: 1, z: 0 }, 5)).toBe(false);
  });

  it('a car driven at the perimeter wall stays inside', async () => {
    const { scene } = await build();
    for (let i = 0; i < 1800; i++) scene.step({ ...NONE, throttle: 1 });
    expect(scene.constraint!.contains(scene.active.state().pose.position)).toBe(true);
  });

  it('bindings map each key', () => {
    const b = game.bindings;
    expect(b(new Set())).toEqual(NONE);
    expect(b(new Set(['KeyW'])).throttle).toBe(1);
    expect(b(new Set(['KeyS'])).brake).toBe(1);
    expect(b(new Set(['KeyA'])).steer).toBe(-1);
    expect(b(new Set(['KeyD'])).steer).toBe(1);
    expect(b(new Set(['KeyA', 'KeyD'])).steer).toBe(0);
    expect(b(new Set(['Space'])).handbrake).toBe(1);
  });

  it('draws only when a view is given', async () => {
    world = await createPhysicsWorld();
    const boxes: unknown[] = [];
    let poses = 0;
    const view = { addBox: (s: unknown) => (boxes.push(s), { setPose: () => { poses++; }, remove: () => {} }), addCar: () => ({ setPose: () => { poses++; }, setAppearance() {}, remove() {} }), addPolygons() {}, addLines() {}, setFog() {}, addMesh() {}, addLines3d() {}, attach() {} };
    const scene = await game.scenes.physics({ physics: world, view });
    expect(boxes.length).toBe(1 + 4 + 3); // the car is drawn with addCar
    const before = poses;
    scene.step(NONE);
    expect(poses).toBe(before + 1);
  });
});
