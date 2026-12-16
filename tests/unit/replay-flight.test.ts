// P12-F3-T2: an F9 recording of a flight replays to the same end: the launch place, the take-off, the landing and the drive after it.
import { afterEach, describe, expect, it } from 'vitest';
import { createDebugApi, createStepRecorder, type ControlInput, type DebugApi, type DebugRecording, type Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { muirHeights } from '../../tools/playtest/muir-heights';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const landHeight = muirHeights(cityWorld().enu);
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const at = (s: Scene) => s.active.state().pose.position;

const opened: { scene: Scene; physics: PhysicsWorld }[] = [];
afterEach(() => { for (const o of opened.splice(0)) { o.scene.dispose(); o.physics.dispose(); } });

async function city(): Promise<{ scene: Scene; api: DebugApi }> {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes.city({ physics, view: null, landHeight });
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
const asFile = (r: DebugRecording): DebugRecording => JSON.parse(JSON.stringify(r));

describe('F9 replay of a flight (P12-F3-T2)', () => {
  it('drive, launch place, take-off, flight: the same end, also when the recording starts in the air', async () => {
    const { scene } = await city();
    const all = createStepRecorder(scene, 100_000), last = createStepRecorder(scene, 300);
    const go = (n: number, i: Partial<ControlInput>, rec = all) => { for (let k = 0; k < n; k++) rec.step({ ...NONE, ...i }); };
    go(60, { throttle: 1 });
    scene.toLaunch!('campMuir');
    go(30, {});
    expect(scene.getInOut!()).toBeNull();
    go(400, { steer: 0.5 });
    const rec = asFile(all.recording('city', 0)), end = at(scene);
    expect(rec.flight!.start).toBeNull();
    expect(rec.flight!.changes.map((c) => c.to?.waiting)).toEqual([true, false]);
    const again = await city();
    again.api.replay(rec);
    expect(again.scene.active.kind).toBe('paraglider');
    expect(dist(at(again.scene), end)).toBe(0);
    expect(dist(again.scene.car!.state().pose.position, scene.car!.state().pose.position)).toBeLessThan(0.05);

    go(300, { throttle: 1, steer: -1 }, last); // begins in a turn: the lean is in the recording
    const tail = asFile(last.recording('city', 0));
    expect(tail.flight!.start!.waiting).toBe(false);
    expect(tail.flight!.start!.wing.bank).toBeGreaterThan(0.1);
    again.api.replay(tail);
    expect(dist(at(again.scene), at(scene))).toBe(0);

    // a recording without a flight ends it
    again.api.replay({ seed: 0, scene: 'city', spawn: rec.spawn, inputs: [NONE] });
    expect(again.scene.active).toBe(again.scene.car);
  }, 120_000);

  it('a landing and the drive after it', async () => {
    const { scene } = await city();
    scene.toLaunch!('campMuir');
    scene.getInOut!();
    const rec = createStepRecorder(scene, 100_000);
    rec.step(NONE);
    const wing = scene.flightState!()!;
    const { x, z } = wing.wing.position;
    scene.restoreFlight!({ ...wing, wing: { ...wing.wing, heading: wing.wing.heading + Math.PI, position: { x, y: landHeight(x, z)! + 5, z } } }); // towards the slope: about to touch down
    const landing = createStepRecorder(scene, 100_000);
    for (let i = 0; i < 400; i++) landing.step({ ...NONE, throttle: scene.active === scene.car ? 1 : 0 });
    expect(scene.active).toBe(scene.car);
    const file = asFile(landing.recording('city', 0));
    const again = await city();
    again.api.replay(file);
    expect(again.scene.active).toBe(again.scene.car);
    expect(dist(at(again.scene), at(scene))).toBeLessThan(0.05);
  }, 120_000);

  it('a broken flight is refused before anything moves', async () => {
    const { scene, api } = await city();
    scene.toLaunch!('campMuir');
    const start = JSON.parse(JSON.stringify(scene.flightState!()));
    const base = { seed: 0, scene: 'city', spawn: scene.active.state().pose, inputs: [NONE] };
    const before = scene.active.state();
    for (const flight of [null, { changes: [] }, { start: { ...start, launch: 'nowhere' }, changes: [] }, { start: { ...start, car: null }, changes: [] }, { start, changes: [{ tick: -1, to: null }] }, { start, changes: [{ tick: 1 }] }]) {
      expect(() => api.replay({ ...base, flight } as unknown as DebugRecording)).toThrow(/flight/);
    }
    expect(scene.active.state()).toEqual(before);
  }, 120_000);
});
