// Fix #12 (review "回放时恢复 NPC 交通状态"): an F9 recording carries the traffic at its start and `__rd.replay` restores it,
// so a replay in a fresh city scene ends where the recorded drive did. Real data (cityWorld), headless.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebugApi, createStepRecorder, type ControlInput, type DebugRecording, type Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { game } from '../../src/games/rainier-drive';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const WARMUP = 1200; // ticks of traffic before the recording starts, so its traffic differs from a fresh scene's (at 600 the drive met no NPC car once NPCs kept to the painted lanes, Fix #26)
const TICKS = 2400;
/** Fixed input script: throttle with a slow weave, a brake now and then. */
const script = (t: number): ControlInput => ({
  throttle: t % 600 < 520 ? 0.7 : 0,
  brake: t % 600 >= 520 ? 0.6 : 0,
  steer: 0.25 * Math.sin(t / 90), // this drive meets NPC cars; at 0.5 the car goes over the sidewalk (P10-F6) and meets none
  handbrake: 0,
});

const opened: { scene: Scene; physics: PhysicsWorld }[] = [];
afterEach(() => {
  for (const o of opened.splice(0)) { o.scene.dispose(); o.physics.dispose(); }
});

async function freshCity(): Promise<Scene> {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes.city({ physics, view: null } as never);
  opened.push({ scene, physics });
  return scene;
}

function apiOf(scene: Scene) {
  return createDebugApi({
    sceneName: 'city', scene, keyboard: { setOverride: vi.fn() } as never, keyTarget: { addEventListener: () => {} } as never,
    loop: { stepManually: vi.fn(), setPaused: vi.fn() }, frameStats: { read: () => ({ fps: 0, frameMsP95: 0 }) },
    recorder: { recording: () => { throw new Error('unused'); } }, canvas: null as never,
  });
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('F9 replay restores NPC traffic (Fix #12)', () => {
  it('a recording with traffic replays in a fresh scene to the same end; one without traffic still replays', async () => {
    // Record: traffic runs for WARMUP ticks, then the car starts at the Space Needle and drives the script.
    const a = await freshCity();
    for (let t = 0; t < WARMUP; t++) a.step(NONE);
    const recorder = createStepRecorder(a, TICKS);
    a.active.spawn(a.safePoses!.spaceNeedle, 0);
    for (let t = 0; t < TICKS; t++) recorder.step(script(t));
    const end = a.active.state().pose.position;
    const rec: DebugRecording = JSON.parse(JSON.stringify(recorder.recording('city', 0))); // as F9 writes and reads it
    expect(rec.inputs).toHaveLength(TICKS);
    expect(rec.traffic).toBeDefined();

    // Replay with the snapshot in a fresh scene: same end.
    const b = await freshCity();
    apiOf(b).replay(rec);
    const endB = b.active.state().pose.position;
    console.log(`recorded end ${end.x.toFixed(2)},${end.z.toFixed(2)}; replay with the snapshot off by ${dist(end, endB).toFixed(4)} m`);
    expect(dist(end, endB)).toBeLessThan(0.01);

    // An older recording without `traffic` still loads and replays as before (traffic keeps the scene's own state).
    const c = await freshCity();
    const old: DebugRecording = { ...rec };
    delete old.traffic;
    apiOf(c).replay(old);
    const endC = c.active.state().pose.position;
    console.log(`replay without traffic off by ${dist(end, endC).toFixed(2)} m`);
    expect(Number.isFinite(endC.x) && Number.isFinite(endC.z)).toBe(true);
    expect(dist(end, endC)).toBeGreaterThan(1); // without the snapshot the traffic differs, so the drive does (30 m here)
    expect(c.trafficStats!().vehicles).toBeGreaterThan(0);
  }, 240_000);

  it('the snapshot carries the collider history, and restoring it in a fresh scene gives it back unchanged (review PR12 round 6)', async () => {
    const a = await freshCity();
    for (let t = 0; t < 120; t++) a.step(NONE);
    type Snap = { vehicles: { cars: { id: number }[] }; colliders: { ghosts: number[]; lastRel: { id: number }[] } };
    const snap = JSON.parse(JSON.stringify(a.trafficSnapshot!())) as Snap;
    expect(snap.colliders.lastRel.map((r) => r.id).sort()).toEqual(snap.vehicles.cars.map((c) => c.id).sort());
    snap.colliders.ghosts = [snap.vehicles.cars[0].id]; // as if this car had jumped onto the player
    const b = await freshCity();
    for (let t = 0; t < 60; t++) b.step(NONE);
    expect(b.checkTraffic!(snap)).toBeNull();
    b.restoreTraffic!(snap);
    expect((b.trafficSnapshot!() as Snap).colliders).toEqual(snap.colliders);
    expect(b.checkTraffic!({ ...snap, colliders: { ghosts: [null], lastRel: [] } })).toMatch(/colliders/);
  }, 120_000);

  it('a malformed traffic snapshot is refused before the car moves (review PR12 round 2, P3)', () => {
    const spawn = vi.fn();
    const restoreTraffic = vi.fn();
    const step = vi.fn();
    const scene = { active: { spawn }, restoreTraffic, step } as unknown as Scene;
    const api = apiOf(scene);
    const base = {
      scene: 'city', seed: 0,
      spawn: { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      inputs: [NONE],
    } as unknown as DebugRecording;
    for (const traffic of [{}, { vehicles: { rng: 1, nextId: 1, spawnCooldown: 0, cars: [] } }, 'x']) {
      expect(() => api.replay({ ...base, traffic } as DebugRecording)).toThrow(/traffic/);
    }
    expect(spawn).not.toHaveBeenCalled();
    expect(restoreTraffic).not.toHaveBeenCalled();
    const ok = { vehicles: { rng: 1, nextId: 1, spawnCooldown: 0, cars: [] }, pedestrians: { rng: 1, nextId: 1, spawnCooldown: 0, peds: [] } };
    api.replay({ ...base, traffic: ok } as DebugRecording);
    api.replay(base); // no traffic: still valid
    expect(spawn).toHaveBeenCalledTimes(2);
    expect(restoreTraffic).toHaveBeenCalledTimes(1);
  });

  it('a snapshot with a valid outer shape but a broken car or pedestrian is refused before anything moves (review PR12 round 3)', async () => {
    const a = await freshCity();
    for (let t = 0; t < WARMUP; t++) a.step(NONE);
    const snap = JSON.parse(JSON.stringify(a.trafficSnapshot!())) as {
      vehicles: { cars: Record<string, unknown>[] }; pedestrians: { peds: Record<string, unknown>[] };
    };
    expect(snap.vehicles.cars.length).toBeGreaterThan(0);
    expect(snap.pedestrians.peds.length).toBeGreaterThan(0);
    const b = await freshCity();
    for (let t = 0; t < 120; t++) b.step(NONE);
    const api = apiOf(b);
    const base = {
      scene: 'city', seed: 0,
      spawn: { position: { x: 5, y: 1, z: 5 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      inputs: [NONE],
    } as unknown as DebugRecording;
    const breaks: ((s: typeof snap) => void)[] = [
      (s) => { delete s.vehicles.cars[0].visualSize; },
      (s) => { delete s.vehicles.cars[0].plan; },
      (s) => { s.vehicles.cars[0].edgeId = 1e9; },
      (s) => { s.vehicles.cars[0].body = 'truck'; },
      (s) => { delete s.pedestrians.peds[0].geomIdx; },
      (s) => { s.pedestrians.peds[0].side = 0; },
    ];
    // Recorded on other road data (edge ids moved) or before snapshots had a version: refused the same way (round 6).
    for (const network of ['6001-deadbeef', undefined]) {
      const pose = JSON.stringify(b.active.state().pose);
      const before = JSON.stringify(b.trafficSnapshot!());
      expect(() => api.replay({ ...base, traffic: { ...snap, network } } as DebugRecording)).toThrow(/another road network/);
      expect(JSON.stringify(b.active.state().pose)).toBe(pose);
      expect(JSON.stringify(b.trafficSnapshot!())).toBe(before);
    }
    for (const breakIt of breaks) {
      const broken = JSON.parse(JSON.stringify(snap)) as typeof snap;
      breakIt(broken);
      const pose = JSON.stringify(b.active.state().pose);
      const before = JSON.stringify(b.trafficSnapshot!());
      expect(() => api.replay({ ...base, traffic: broken } as DebugRecording)).toThrow(/__rd\.replay: (vehicles|pedestrians)/);
      expect(JSON.stringify(b.active.state().pose)).toBe(pose); // the player car did not move
      expect(JSON.stringify(b.trafficSnapshot!())).toBe(before); // the NPC lists were not cleared
    }
    api.replay({ ...base, traffic: snap } as DebugRecording); // the unbroken snapshot still replays
  }, 240_000);
});
