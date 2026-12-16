// P11-F2-T3: an F9 recording says who is active and where the car stands, so that a walk, a get-in and a get-out replay to
// the same end; recordings from before P11 load as they did.
import { afterEach, describe, expect, it } from 'vitest';
import { createDebugApi, createStepRecorder, type ControlInput, type DebugApi, type DebugRecording, type Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { game } from '../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const at = (v?: { state(): { pose: { position: Vec3 } } }) => v!.state().pose.position;

const opened: { scene: Scene; physics: PhysicsWorld }[] = [];
afterEach(() => {
  for (const o of opened.splice(0)) { o.scene.dispose(); o.physics.dispose(); }
});

async function city(): Promise<{ scene: Scene; api: DebugApi }> {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes.city({ physics, view: null });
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

describe('F9 replay on foot (P11-F2-T3)', () => {
  it('walk, get in, drive, stop, get out, walk on: the same end for the person and the car, from any part of it', async () => {
    const { scene } = await city();
    const all = createStepRecorder(scene, 100_000);
    const go = (n: number, i: Partial<ControlInput>) => { for (let k = 0; k < n; k++) all.step({ ...NONE, ...i }); };
    const h = scene.car!.state().heading;
    expect(scene.getInOut!()).toBeNull();
    go(1, {}); // the recording starts on foot
    go(100, { throttle: 1, look: h + Math.PI });
    go(100, { throttle: 1, look: h, run: 1 });
    go(20, {});
    const c = at(scene.car);
    for (let k = 0; k < 900 && dist(at(scene.person), c) > 2.5; k++) go(1, { throttle: 1, look: Math.atan2(c.x - at(scene.person).x, -(c.z - at(scene.person).z)) });
    expect(scene.getInOut!()).toBeNull();
    go(150, { throttle: 1 });
    go(300, { handbrake: 1, brake: 0 });
    expect(scene.getInOut!()).toBeNull();
    go(150, { throttle: 1, steer: 0.3, look: h });
    const rec = asFile(all.recording('city', 0));
    expect(rec.onFoot!.car).toBeDefined();
    expect(rec.onFoot!.changes.map((x) => x.pose === null)).toEqual([true, false]);

    const again = await city();
    again.api.replay(rec);
    expect(again.scene.active).toBe(again.scene.person);
    const off = [dist(at(scene.person), at(again.scene.person)), dist(at(scene.car), at(again.scene.car))];
    console.log(`replay off by ${off.map((d) => d.toFixed(4)).join(' m (person), ')} m (car)`);
    expect(Math.max(...off)).toBeLessThan(0.05);

    // the same scene, which is on foot now, replays it again
    again.api.replay(rec);
    expect(dist(at(scene.person), at(again.scene.person))).toBeLessThan(0.05);

    // a recording that starts in the car and ends on foot
    const cut = rec.onFoot!.changes[1].tick - 5;
    const tail = createStepRecorder(again.scene, rec.inputs.length - cut);
    again.api.replay({ ...rec, inputs: [] });
    rec.inputs.forEach((input, tick) => {
      const change = rec.onFoot!.changes.find((x) => x.tick === tick);
      if (change) {
        if (change.pose) again.scene.person!.spawn(change.pose);
        again.scene.possess(change.pose ? again.scene.person! : again.scene.car!);
      }
      tail.step(input);
    });
    const short = asFile(tail.recording('city', 0));
    expect(short.onFoot!.car).toBeUndefined();
    expect(short.onFoot!.changes).toHaveLength(1);
    const third = await city();
    third.api.replay(short);
    expect(dist(at(again.scene.person), at(third.scene.person))).toBeLessThan(0.05);
  }, 240_000);

  it('a drive has no such field, and a recording without it puts a player on foot back into the car', async () => {
    const { scene, api } = await city();
    const r = createStepRecorder(scene);
    for (let i = 0; i < 120; i++) r.step({ ...NONE, throttle: 1 });
    const rec = asFile(r.recording('city', 0)), end = at(scene.car);
    expect('onFoot' in rec).toBe(false);
    api.replay(rec);
    expect(dist(at(scene.car), end)).toBeLessThan(0.01);
    for (let i = 0; i < 240; i++) scene.step({ ...NONE, handbrake: 1 });
    expect(scene.getInOut!()).toBeNull();
    api.replay(rec);
    expect(scene.active).toBe(scene.car);
    expect(dist(at(scene.car), end)).toBeLessThan(0.01);
  }, 120_000);

  it('a broken one throws before anything moves', async () => {
    const { scene, api } = await city();
    const spawn = scene.active.state().pose, before = JSON.stringify(scene.active.state());
    const bad = [{ changes: 1 }, { changes: [{ tick: -1, pose: null }] }, { changes: [{ tick: 0.5, pose: null }] }, { changes: [{ tick: 0 }] }, { changes: [], car: { position: { x: NaN, y: 0, z: 0 }, rotation: spawn.rotation } }, null];
    for (const onFoot of bad) expect(() => api.replay({ seed: 0, scene: 'city', spawn, inputs: [NONE], onFoot: onFoot as never }), JSON.stringify(onFoot)).toThrow(/onFoot/);
    expect(JSON.stringify(scene.active.state())).toBe(before);
    expect(scene.active).toBe(scene.car);
  }, 60_000);
});
