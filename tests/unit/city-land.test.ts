// Reviews PR #20 (findings 3, 5) and PR #16 (6): what the city does with the terrain that is drawn: the floor of a flight, and the trees.
import { afterEach, expect, it, vi } from 'vitest';
import { Group, type InstancedMesh, type Object3D } from 'three';
import type { ControlInput, EngineContext, Scene } from '../../src/engine/core';
import type { OpenDataSceneryOptions } from '../../src/engine/scenery';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { game } from '../../src/games/rainier-drive';

const land = vi.hoisted(() => ({ fine: null as number | null, coarse: null as number | null, rise: (_x: number, _z: number): number => 0, opts: null as unknown }));
vi.mock('../../src/engine/scenery', async (original) => ({
  ...(await original<typeof import('../../src/engine/scenery')>()),
  createOpenDataScenery: (_enu: unknown, opts: unknown) => {
    land.opts = opts;
    return {
      object3d: new Group(), manifestPromise: Promise.resolve({ areas: { near: [-90, -180, 90, 180] } }),
      update() {}, setDetail() {}, ready: () => true, addLayer() {}, setPlainGround() {}, dispose() {}, stats: () => ({ ready: true, tiles: 5, buildings: 0, landmarks: 0 }),
      heightAt: (x: number, z: number) => (land.fine === null ? null : land.fine + land.rise(x, z)),
      coarseHeightAt: (x: number, z: number) => (land.coarse === null ? null : land.coarse + land.rise(x, z)),
    };
  },
}));

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let physics: PhysicsWorld | null = null, scene: Scene;
afterEach(() => { if (physics) { scene.dispose(); physics.dispose(); } physics = null; vi.unstubAllGlobals(); });

async function city(): Promise<Object3D[]> {
  land.fine = land.coarse = null;
  land.rise = () => 0;
  const drawn: Object3D[] = [];
  const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
  const view = new Proxy({ attach: (o: Object3D) => { drawn.push(o); } } as Record<string, unknown>, { get: (t, k: string) => t[k] ?? (() => new Proxy({}, { get: () => () => undefined })) });
  physics = await createPhysicsWorld();
  scene = await game.scenes.city({ physics, view, tilesOff: false } as unknown as EngineContext);
  await Promise.resolve();
  return drawn;
}
const trees = (drawn: Object3D[]) => drawn.filter((o) => o.name === 'trees' && o.visible)[0];
const count = (o: Object3D) => (o.children as InstancedMesh[]).reduce((n, m) => n + m.count, 0);
const changed = () => (land.opts as OpenDataSceneryOptions).onLandChanged!();

it('a wing lands on the coarse terrain one sees, not in it', async () => {
  await city();
  scene.toLaunch!('tigerMountain');
  expect(scene.getInOut!()).toBeNull();
  for (let i = 0; i < 10; i++) scene.step(NONE);
  const y = scene.active.state().pose.position.y;
  land.coarse = y - 6; // the wing came over a slope that only the coarse terrain has
  expect(scene.flight!()!.height).toBeCloseTo(6, 1);
  for (let i = 0; i < 3000 && !scene.active.state().onGround; i++) {
    scene.step(NONE);
    expect(scene.active.state().pose.position.y).toBeGreaterThan(land.coarse);
  }
  expect(scene.active.state().onGround).toBe(true);
}, 60_000);

// Review PR #23 finding 1: the coarse terrain counts as land while the fine one loads, and it can lie over the launch place.
it('a take-off before the fine terrain is there starts on the coarse terrain one sees, not under it', async () => {
  await city();
  scene.toLaunch!('tigerMountain');
  scene.step(NONE);
  land.coarse = scene.active.state().pose.position.y + 40;
  scene.step(NONE);
  expect(scene.active.state().pose.position.y).toBeGreaterThan(land.coarse);
  expect(scene.getInOut!()).toBeNull();
  for (let i = 0; i < 60; i++) scene.step(NONE);
  expect(scene.active.state().onGround).toBe(false);
}, 60_000);

// Review PR #23, round 4, finding 1.
it('a wing lands on the higher one of the fine and the coarse terrain while both are drawn', async () => {
  await city();
  land.fine = 300;
  land.coarse = 340;
  scene.toLaunch!('tigerMountain');
  scene.step(NONE);
  expect(scene.active.state().pose.position.y, 'the pilot at the launch place').toBeGreaterThan(340);
  expect(scene.getInOut!()).toBeNull();
  for (let i = 0; i < 10; i++) scene.step(NONE);
  expect(scene.flight!()!.height).toBeLessThan(20);
  for (let i = 0; i < 3000 && !scene.active.state().onGround; i++) {
    scene.step(NONE);
    expect(scene.active.state().pose.position.y).toBeGreaterThan(340);
  }
  expect(scene.active.state().onGround).toBe(true);
}, 60_000);

// Review PR #23, round 6, finding 1: on a steep slope one step passes both heights.
it('a wing that meets a steep slope stands on the higher one of the two terrains', async () => {
  await city();
  scene.toLaunch!('tigerMountain');
  expect(scene.getInOut!()).toBeNull();
  for (let i = 0; i < 10; i++) scene.step(NONE);
  const { pose: { position: p }, heading } = scene.active.state();
  // 20 m ahead a slope of 60 degrees begins; the coarse terrain lies 5 cm over the fine one
  land.rise = (x, z) => Math.max(0, (x - p.x) * Math.sin(heading) - (z - p.z) * Math.cos(heading) - 20) * Math.tan(Math.PI / 3);
  land.fine = p.y - 12;
  land.coarse = land.fine + 0.05;
  for (let i = 0; i < 600 && !scene.active.state().onGround; i++) scene.step(NONE);
  expect(scene.active.state().onGround).toBe(true);
  const at = scene.active.state().pose.position;
  expect(land.rise(at.x, at.z)).toBeGreaterThan(1);
  expect(scene.flight!()!.height).toBeCloseTo(2, 3);
}, 60_000);

// Review PR #23, round 5, finding 2: the preset height of a launch place is for when no terrain is known.
it('the pilot stands on the coarse terrain also where it is lower than the launch place', async () => {
  await city();
  scene.toLaunch!('tigerMountain');
  scene.step(NONE);
  land.coarse = scene.active.state().pose.position.y - 40;
  scene.step(NONE);
  expect(scene.flight!()!.height).toBeLessThan(2);
  expect(scene.active.state().pose.position.y).toBeGreaterThan(land.coarse);
  expect(scene.getInOut!()).toBeNull();
  expect(scene.flight!()!.height, 'a take-off begins 10 m up').toBeCloseTo(10, 1);
}, 60_000);

it('the forest at a launch place grows when the terrain there arrives, and the trees beside a road stand on new terrain, both while paused', async () => {
  const drawn = await city();
  scene.active.spawn(scene.safePoses!.paradise, 0);
  scene.refresh!();
  const low = trees(drawn), y = () => low.position.y + (low.children[0] as InstancedMesh).instanceMatrix.array[13];
  expect(count(low)).toBeGreaterThan(0);
  land.fine = 300;
  changed(); // the same number of tiles, another height
  expect(y()).toBeCloseTo(300, 0);

  land.fine = null;
  scene.toLaunch!('tigerMountain');
  for (let i = 0; i < 12; i++) scene.step(NONE);
  const forest = trees(drawn);
  expect(forest).not.toBe(low);
  expect(count(forest)).toBe(0);
  land.fine = 600;
  changed();
  expect(count(forest)).toBeGreaterThan(1000);
}, 60_000);
