// Reviews PR #18 (finding 1), #19 (2, 3, 4) and #20 (2, 4): an F9 recording also holds what moved the player without an
// input (a teleport, R, another vehicle), how a person moved at its start, and where the wing was in every tick.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Object3D } from 'three';
import { createDebugApi, createStepRecorder, type ControlInput, type DebugApi, type DebugRecording, type EngineContext, type Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { PLAYER_VEHICLES } from '../../src/games/rainier-drive/cars';
import { muirHeights } from '../../tools/playtest/muir-heights';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const PIKE = { lat: 47.6097, lon: -122.3422 };
const land = muirHeights(cityWorld().enu);
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const me = (s: Scene) => s.active.state().pose.position;
const car = (s: Scene) => s.car!.state().pose.position;
const asFile = (r: DebugRecording): DebugRecording => JSON.parse(JSON.stringify(r));
const look = (id: string) => {
  const c = PLAYER_VEHICLES.find((x) => x.id === id)!;
  return { id, body: c.body as 'suv', visualSize: c.visualSize, color: 0x123456 };
};

const opened: { scene: Scene; physics: PhysicsWorld }[] = [];
afterEach(() => { for (const o of opened.splice(0)) { o.scene.dispose(); o.physics.dispose(); } vi.unstubAllGlobals(); });

async function city(landHeight = land, view: unknown = null): Promise<{ scene: Scene; api: DebugApi }> {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes.city({ physics, view, tilesOff: true, landHeight } as unknown as EngineContext);
  opened.push({ scene, physics });
  for (let i = 0; i < 120; i++) scene.step(NONE);
  const api = createDebugApi({
    sceneName: 'city', scene,
    keyboard: { read: () => NONE, setOverride() {}, dispose() {} },
    keyTarget: { addEventListener() {} } as unknown as Window,
    loop: { stepManually() {}, setPaused() {} },
    frameStats: { read: () => ({ fps: 0, frameMsP95: 0 }) },
    recorder: { recording: () => { throw new Error('unused'); } },
    canvas: null as unknown as HTMLCanvasElement,
  });
  return { scene, api };
}
/** Plays `rec` in a new scene and checks that the player and the car end where they ended in `scene`. */
async function same(rec: DebugRecording, scene: Scene, within = 0.05): Promise<Scene> {
  const again = await city();
  again.api.replay(asFile(rec));
  expect(again.scene.active.kind).toBe(scene.active.kind);
  expect(dist(me(again.scene), me(scene)), 'the player').toBeLessThan(within);
  expect(dist(car(again.scene), car(scene)), 'the car').toBeLessThan(within);
  return again.scene;
}
const playing = (scene: Scene, r: { step(i: ControlInput): void }) => (n: number, i: Partial<ControlInput> = {}) => { for (let k = 0; k < n; k++) r.step({ ...NONE, ...i }); };

describe('F9 replay of what is not in the inputs (reviews of P10 to P12)', () => {
  it('a teleport while driving, one on foot, and R on foot', async () => {
    const { scene, api } = await city();
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(60, { throttle: 1 });
    api.teleport(47.6205, -122.3493);
    go(60, { throttle: 1 });
    go(240, { handbrake: 1 });
    expect(scene.getInOut!()).toBeNull();
    go(60, { throttle: 1, look: 1 });
    api.teleport(PIKE); // on foot: into the car, and there
    go(90, { throttle: 1 });
    await same(r.recording('city', 0), scene);
    go(240, { handbrake: 1 });
    expect(scene.getInOut!()).toBeNull();
    go(60, { throttle: 1, run: 1, look: 2 });
    scene.reset!();
    go(60, { throttle: 1, look: 0 });
    const rec = r.recording('city', 0);
    expect(rec.jumps!.length).toBe(3);
    await same(rec, scene);
  }, 120_000);

  it('another vehicle in the middle: each part with its own physics', async () => {
    const { scene } = await city();
    scene.setVehicleAppearance!(look('toyota-camry'));
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(180, { throttle: 1 });
    scene.setVehicleAppearance!(look(PLAYER_VEHICLES.find((c) => c.body === 'motorcycle')!.id));
    go(60, { throttle: 1 });
    const rec = r.recording('city', 0);
    expect(rec.vehicle!.body).toBe('sedan');
    const again = await same(rec, scene);
    expect(again.vehicleAppearance!()!.body).toBe('motorcycle');
  }, 120_000);

  it('a recording that begins in a running turn', async () => {
    const { scene } = await city();
    expect(scene.getInOut!()).toBeNull();
    const h = scene.car!.state().heading, warm = createStepRecorder(scene), r = createStepRecorder(scene);
    playing(scene, warm)(60, { throttle: 1, run: 1, look: h + Math.PI });
    playing(scene, warm)(4, { throttle: 1, run: 1, look: h + Math.PI / 2 });
    playing(scene, r)(30, { throttle: 1, run: 1, look: h + Math.PI / 2 });
    await same(r.recording('city', 0), scene, 0.002);
  }, 60_000);

  it('F9 before anything moved, on foot: the person and the car each in their place', async () => {
    const { scene } = await city();
    scene.startOnFoot!();
    const rec = createStepRecorder(scene).recording('city', 0);
    expect(rec.inputs).toEqual([]);
    expect(rec.onFoot!.car).toBeDefined();
    await same(rec, scene);
  }, 60_000);

  it('a teleport in the middle of a flight', async () => {
    const { scene, api } = await city();
    scene.toLaunch!('campMuir');
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(5);
    expect(scene.getInOut!()).toBeNull();
    go(60);
    api.teleport(PIKE);
    go(60, { throttle: 1 });
    await same(r.recording('city', 0), scene);
  }, 60_000);

  it('a flight over land that has become 60 m higher since', async () => {
    const { scene } = await city();
    scene.toLaunch!('campMuir');
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(5);
    expect(scene.getInOut!()).toBeNull();
    go(240, { steer: 0.4 });
    const rec = asFile(r.recording('city', 0));
    const other = await city((x, z) => { const h = land(x, z); return h === null ? null : h + 60; });
    other.api.replay(rec);
    expect(other.scene.active.kind).toBe('paraglider');
    expect(dist(me(other.scene), me(scene))).toBeLessThan(0.1);
  }, 60_000);

  // Review PR #23, round 4, finding 2: the game is paused, so no step follows what the player did last.
  it('what was done after the last step: another vehicle, a teleport, R', async () => {
    const { scene, api } = await city();
    scene.setVehicleAppearance!(look('toyota-camry'));
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(60, { throttle: 1 });
    const bike = look(PLAYER_VEHICLES.find((c) => c.body === 'motorcycle')!.id);
    scene.setVehicleAppearance!(bike);
    const rec = r.recording('city', 0);
    expect(rec.vehicle!.body).toBe('sedan');
    expect((await same(rec, scene)).vehicleAppearance!()).toEqual(bike);
    api.teleport(PIKE);
    await same(r.recording('city', 0), scene);
    go(60, { throttle: 1 });
    scene.reset!();
    expect(r.recording('city', 0).jumps!.length).toBe(2);
    await same(r.recording('city', 0), scene);
  }, 120_000);

  it('what was done after the last step: out of the car, to a launch place, into the air, back on a road', async () => {
    const { scene, api } = await city();
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(10);
    expect(scene.getInOut!()).toBeNull();
    expect((await same(r.recording('city', 0), scene)).active.kind).toBe('character');
    scene.toLaunch!('campMuir');
    expect((await same(r.recording('city', 0), scene)).flight!()!.waiting).toBe(true);
    go(5);
    expect(scene.getInOut!()).toBeNull();
    expect((await same(r.recording('city', 0), scene)).flight!()!.waiting).toBe(false);
    go(30);
    api.teleport(PIKE);
    expect((await same(r.recording('city', 0), scene)).active.kind).toBe('car');
  }, 120_000);

  // Review PR #23, round 6, finding 2: nothing draws the player when no step follows.
  it('draws the person where a replay ends, also without a step after the last change', async () => {
    const { scene } = await city();
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(60, { throttle: 1 });
    go(240, { handbrake: 1 });
    expect(scene.getInOut!()).toBeNull();
    const still = createStepRecorder(scene).recording('city', 0);
    expect(still.inputs).toEqual([]);
    for (const rec of [r.recording('city', 0), still]) {
      const drawn: Object3D[] = [];
      const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
      vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
      const view = new Proxy({ attach: (o: Object3D) => { drawn.push(o); } } as Record<string, unknown>, { get: (t, k: string) => t[k] ?? (() => new Proxy({}, { get: () => () => undefined })) });
      const again = await city(land, view);
      again.api.replay(asFile(rec));
      const person = drawn.find((o) => o.getObjectByName('left leg')), at = me(again.scene), o = again.scene.chunkStats!().origin;
      expect(person, 'the person is drawn').toBeDefined();
      expect(person!.visible).toBe(true);
      expect(dist(person!.position, { x: at.x - o.x, y: at.y, z: at.z - o.z })).toBeLessThan(0.01);
    }
  }, 120_000);

  // Review PR #23, round 5, finding 1: before and after it the player is in the air from the same launch place.
  it('back to the launch place and into the air again, after the last step and between two', async () => {
    const { scene } = await city();
    scene.toLaunch!('campMuir');
    const r = createStepRecorder(scene, 100_000), go = playing(scene, r);
    go(5);
    expect(scene.getInOut!()).toBeNull();
    go(240, { steer: 0.4 });
    const far = me(scene);
    expect(r.recording('city', 0).flight!.changes.length, 'a flight alone changes nothing').toBe(1);
    scene.reset!();
    expect(scene.getInOut!()).toBeNull();
    expect(dist(me(scene), far)).toBeGreaterThan(10);
    expect((await same(r.recording('city', 0), scene)).flight!()!.waiting).toBe(false);
    go(60, { steer: -0.4 });
    const rec = r.recording('city', 0);
    expect(rec.flight!.changes.map((c) => c.tick)).toEqual([5, 245]);
    await same(rec, scene);
  }, 120_000);

  it('refuses broken jumps before anything moves; a recording without them stays valid', async () => {
    const { scene, api } = await city();
    const spawn = scene.active.state().pose, base = { seed: 0, scene: 'city', spawn, inputs: [NONE] }, before = JSON.stringify(scene.active.state());
    for (const jumps of [1, [{ tick: -1 }], [{ tick: 0, car: { pose: null, speed: 0 } }], [{ tick: 0, car: { pose: spawn, speed: NaN } }], [{ tick: 0, vehicle: { id: 1 } }]]) {
      expect(() => api.replay({ ...base, jumps } as unknown as DebugRecording), JSON.stringify(jumps)).toThrow(/jumps/);
    }
    for (const track of [1, [[1, 2]]]) expect(() => api.replay({ ...base, flight: { start: null, changes: [], track } } as unknown as DebugRecording)).toThrow(/flight/);
    expect(JSON.stringify(scene.active.state())).toBe(before);
    api.replay(base);
  }, 60_000);
});
