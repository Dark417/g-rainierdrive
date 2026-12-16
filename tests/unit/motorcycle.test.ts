// P10-F11-T1: the player's motorcycle: quicker and lighter than a car, leans into turns, never falls over, same walls.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebugApi, createRng, createStepRecorder, type ControlInput, type DebugRecording, type Scene } from '../../src/engine/core';
import { createCarMesh } from '../../src/engine/render';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { INVARIANTS_P2, followRoute, runHeadless } from '../../src/engine/testkit';
import { createCar } from '../../src/engine/vehicle';
import { CAR_CATALOG, MOTORCYCLES, PLAYER_VEHICLES, carPhysics, cityWorld, findCar, game, hexToColorInt, motorcyclePhysics, resolveCarSelection, roadWorld } from '../../src/games/rainier-drive';
import { CAR_RIDE_HEIGHT, leanPose } from '../../src/games/rainier-drive/car-visual';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const DEG = 180 / Math.PI;
const yaw = (h: number) => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });
let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

const look = (id: string) => { const c = findCar(id)!; return { id, body: c.body as never, visualSize: c.visualSize, color: hexToColorInt(c.colors[0]) }; };
const BIKE = MOTORCYCLES[0].id;
async function sceneWith(name: 'physics' | 'corridor' | 'city', id: string): Promise<Scene> {
  world = await createPhysicsWorld();
  const scene = await game.scenes[name]({ physics: world, view: null });
  scene.setVehicleAppearance!(look(id));
  for (let i = 0; i < 120; i++) scene.step(NONE);
  return scene;
}

describe('motorcycle (P10-F11-T1)', () => {
  it('is in the list to pick from beside the 9 cars, with a shape of its own', () => {
    expect(PLAYER_VEHICLES).toEqual([...CAR_CATALOG, ...MOTORCYCLES]);
    expect(resolveCarSelection(BIKE).car.body).toBe('motorcycle');
    const [w, h, l] = MOTORCYCLES[0].visualSize;
    const m = createCarMesh({ body: 'motorcycle', visualSize: MOTORCYCLES[0].visualSize, color: 0x112233, physicsHalfHeight: 0.75 });
    const parts = m.root.children[0].children as unknown as { position: { x: number; y: number; z: number }; geometry: { parameters: { width?: number; height: number; depth?: number; radiusTop?: number } } }[];
    expect(parts.filter((p) => p.geometry.parameters.radiusTop).map((p) => [p.position.x, Math.sign(p.position.z)])).toEqual([[0, -1], [0, 1]]);
    for (const { position: p, geometry: { parameters: g } } of parts) {
      if (g.radiusTop) continue;
      expect(Math.abs(p.x) + g.width! / 2).toBeLessThanOrEqual(w / 2 + 1e-9);
      expect(Math.abs(p.z) + g.depth! / 2).toBeLessThanOrEqual(l / 2 + 1e-9);
      expect(p.y + g.height / 2 + 0.75).toBeLessThanOrEqual(h + 0.05);
    }
    m.setAppearance({ body: 'sedan', visualSize: [1.8, 1.45, 4.8], color: 1 });
    m.dispose();
  });

  it('weighs under a quarter of a car and is at 100 km/h well before it', async () => {
    expect(motorcyclePhysics.massKg).toBeLessThan(carPhysics.massKg / 4);
    const to100 = async (id: string): Promise<number> => {
      const scene = await sceneWith('physics', id);
      let t = 0;
      // the arena is 200 m long: in stretches, put back at its near end with the speed reached
      while (scene.active.state().speed < 100 / 3.6 && t < 60 * 30) {
        const s = scene.active.state();
        if (s.pose.position.z < -60) scene.active.spawn({ position: { ...s.pose.position, x: 0, z: 80 }, rotation: yaw(0) }, s.speed);
        scene.step({ ...NONE, throttle: 1 });
        t++;
      }
      world!.dispose(); world = null;
      return t / 60;
    };
    const car = await to100('toyota-camry'), bike = await to100(BIKE);
    expect(bike).toBeGreaterThan(3);
    expect(bike, `car ${car.toFixed(1)} s`).toBeLessThan(car * 0.7);
  });

  it('at 20 m/s it leans 15 to 45 degrees into a turn, to the turn\'s side, stays up, and stands straight after it', async () => {
    for (const steer of [0.3, 1, -0.3, -1]) {
      const scene = await sceneWith('physics', BIKE), v = scene.active;
      v.spawn({ position: { x: 0, y: CAR_RIDE_HEIGHT, z: 20 }, rotation: yaw(0) }, 20);
      for (let i = 0; i < 60; i++) { scene.step({ ...NONE, throttle: 0.5, steer }); expect(v.state().upright).toBeGreaterThan(0.95); }
      const lean = v.state().lean! * DEG;
      expect(Math.sign(v.state().heading)).toBe(Math.sign(steer));
      expect(lean * Math.sign(steer), `steer ${steer}`).toBeGreaterThan(15);
      expect(lean * Math.sign(steer), `steer ${steer}`).toBeLessThan(45);
      for (let i = 0; i < 90; i++) scene.step(NONE);
      expect(Math.abs(v.state().lean! * DEG)).toBeLessThan(2);
      world!.dispose(); world = null;
    }
    // drawn: the tyres stay where they are, the head moves to the side of the turn
    const pose = { position: { x: 5, y: CAR_RIDE_HEIGHT, z: 7 }, rotation: yaw(0) }; // nose to -z: right = +x
    const p = leanPose(pose, 0.5), { x, y, z, w } = p.rotation;
    const up = { x: 2 * (x * y - w * z), y: 1 - 2 * (x * x + z * z) };
    expect(up.x).toBeCloseTo(Math.sin(0.5), 6);
    expect(p.position.x - CAR_RIDE_HEIGHT * up.x).toBeCloseTo(5, 6);
    expect(p.position.y - CAR_RIDE_HEIGHT * up.y).toBeCloseTo(0, 6);
    expect(leanPose(pose, 0)).toBe(pose);
  });

  it('100 wall hits at 25 m/s: never out of the corridor, upright again afterwards, and it drives on', async () => {
    const scene = await sceneWith('corridor', BIKE), v = scene.active;
    const { corridor } = roadWorld(), walls = corridor.walls, rng = createRng(11);
    for (let done = 0; done < 100;) {
      const k = Math.floor(rng() * (walls.length / 4)) * 4;
      const [x1, z1, x2, z2] = walls.subarray(k, k + 4), len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 6) continue;
      const tx = (x2 - x1) / len, tz = (z2 - z1) / len, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      let nx = -tz, nz = tx;
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) continue;
      const angle = (30 + rng() * 60) / DEG, sign = rng() < 0.5 ? 1 : -1;
      const dx = sign * tx * Math.cos(angle) - nx * Math.sin(angle), dz = sign * tz * Math.cos(angle) - nz * Math.sin(angle);
      v.spawn({ position: { x: mx + nx * 7, y: 1, z: mz + nz * 7 }, rotation: yaw(Math.atan2(dx, -dz)) }, 25);
      for (let i = 0; i < 180; i++) {
        scene.step({ ...NONE, throttle: 1 });
        expect(corridor.contains(v.state().pose.position), `hit ${done}, step ${i}`).toBe(true);
      }
      expect(v.state().upright, `hit ${done}`).toBeGreaterThan(0.9);
      done++;
    }
    scene.reset!();
    for (let i = 0; i < 180; i++) scene.step({ ...NONE, throttle: 1 });
    expect(v.state().upright).toBeGreaterThan(0.95);
  }, 120_000);

  it('picked while driving: same place and speed; back to a car beside a wall: still in the corridor and upright', async () => {
    const scene = await sceneWith('corridor', 'toyota-camry'), v = scene.active, { corridor } = roadWorld();
    for (let i = 0; i < 120; i++) scene.step({ ...NONE, throttle: 1 });
    const before = v.state();
    scene.setVehicleAppearance!(look(BIKE));
    expect(v.state().speed).toBeCloseTo(before.speed, 1);
    expect(v.state().pose.position.x).toBeCloseTo(before.pose.position.x, 3);
    expect(v.state().lean).toBe(0);
    const w = corridor.walls;
    for (let n = 0, k = 0; n < 20; k += 4 * 37) {
      const [x1, z1, x2, z2] = w.subarray(k, k + 4), len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 8) continue;
      let nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      if (!corridor.contains({ x: mx + nx * 3, y: 0, z: mz + nz * 3 }, 1)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 3, y: 0, z: mz + nz * 3 }, 1)) continue;
      scene.setVehicleAppearance!(look(BIKE));
      v.spawn({ position: { x: mx + nx * 0.45, y: CAR_RIDE_HEIGHT, z: mz + nz * 0.45 }, rotation: yaw(Math.atan2(x2 - x1, -(z2 - z1))) }, 0); // 5 cm off the wall
      for (let i = 0; i < 30; i++) scene.step(NONE);
      scene.setVehicleAppearance!(look('toyota-tundra'));
      for (let i = 0; i < 120; i++) scene.step(NONE);
      expect(corridor.contains(v.state().pose.position), `wall ${k / 4}`).toBe(true);
      expect(v.state().upright, `wall ${k / 4}`).toBeGreaterThan(0.95);
      n++;
    }
  }, 60_000);

  it('a car drives bit for bit as it would without motorcycles', async () => {
    const run = async (swap: boolean): Promise<number[]> => {
      const scene = await sceneWith('physics', 'toyota-camry');
      if (swap) scene.setVehicleAppearance!(look('tesla-cybertruck')); // another car: nothing is made anew
      const out: number[] = [];
      const rng = createRng(4);
      for (let i = 0; i < 600; i++) {
        scene.step({ throttle: rng(), brake: 0, steer: rng() * 2 - 1, handbrake: 0 });
        const { position: p, rotation: q } = scene.active.state().pose;
        out.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w);
      }
      world!.dispose(); world = null;
      return out;
    };
    expect(await run(true)).toEqual(await run(false));
    const a = await createPhysicsWorld();
    expect(createCar(a, carPhysics).state()).not.toHaveProperty('lean');
    a.dispose();
  });

  // Review PR #18 finding 5: the test above compares two cars of the same code. These places (x, y, z, rotation, once a second)
  // were recorded with the code of a1507db, before there were motorcycles.
  const BEFORE = [
    [0.03865,0.87643,-0.73591,0.00218,-0.01157,0.00049,0.99993],
    [0.30057,0.87642,-3.22093,0.00227,-0.05118,0.00078,0.99869],
    [0.64923,0.87642,-7.50867,0.00148,-0.05273,0.00078,0.99861],
    [1.55401,0.87642,-13.28874,0.00145,-0.06425,-0.00103,0.99793],
    [1.98534,0.87642,-20.56803,0.00191,-0.02747,0.00051,0.99962],
    [2.99494,0.87642,-29.18521,0.00134,-0.08129,0.00134,0.99669],
    [5.7243,0.87641,-38.71714,0.00181,-0.12374,-0.00083,0.99231],
    [8.09443,0.87641,-49.7286,0.00177,-0.09322,-0.00154,0.99564],
    [12.56586,0.8764,-61.34002,0.00067,-0.27408,0.00397,0.9617],
    [20.45608,0.87641,-72.80132,0.0007,-0.3435,0.00315,0.93915],
  ];
  it('a car still drives as it did before there were motorcycles', async () => {
    world = await createPhysicsWorld();
    const scene = await game.scenes.physics({ physics: world, view: null }), rng = createRng(4);
    for (let i = 1; i <= 600; i++) {
      scene.step({ throttle: rng(), brake: 0, steer: rng() * 2 - 1, handbrake: 0 });
      if (i % 60 !== 0) continue;
      const { position: p, rotation: q } = scene.active.state().pose;
      [p.x, p.y, p.z, q.x, q.y, q.z, q.w].forEach((v, k) => expect(Math.abs(v - BEFORE[i / 60 - 1][k]), `second ${i / 60}, value ${k}`).toBeLessThan(1e-4));
    }
  });

  it('a recorded ride (F9) is played on the motorcycle again, also where a car was picked', async () => {
    const scene = await sceneWith('corridor', BIKE);
    scene.active.spawn(scene.safePoses!.spaceNeedle, 0);
    const recorder = createStepRecorder(scene, 300);
    for (let i = 0; i < 300; i++) recorder.step({ ...NONE, throttle: 1, steer: 0.1 * Math.sin(i / 40) });
    const end = scene.active.state().pose.position;
    const rec: DebugRecording = JSON.parse(JSON.stringify(recorder.recording('corridor', 0)));
    world!.dispose();
    const other = await sceneWith('corridor', 'toyota-camry');
    const api = createDebugApi({
      sceneName: 'corridor', scene: other, keyboard: { setOverride: vi.fn() } as never, keyTarget: { addEventListener: () => {} } as never,
      loop: { stepManually: vi.fn(), setPaused: vi.fn() }, frameStats: { read: () => ({ fps: 0, frameMsP95: 0 }) },
      recorder: { recording: () => { throw new Error('unused'); } }, canvas: null as never,
    });
    expect(() => api.replay({ ...rec, vehicle: { ...rec.vehicle!, body: 'tank' as never } })).toThrow(/vehicle/);
    api.replay(rec);
    expect(other.vehicleAppearance!()!.body).toBe('motorcycle');
    const p = other.active.state().pose.position;
    expect(Math.hypot(p.x - end.x, p.z - end.z)).toBeLessThan(0.01);
  }, 60_000);

  it('the autopilot rides the whole loop of the city on it with no violation', async () => {
    const { enu } = cityWorld();
    const route = game.routes.loop.map((p) => enu.toLocal(p));
    let length = 0;
    for (let i = 1; i < route.length; i++) length += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
    const city: typeof game.scenes.city = async (ctx) => { const s = await game.scenes.city(ctx); s.setVehicleAppearance!(look(BIKE)); return s; };
    const bot = followRoute(route);
    const r = await runHeadless({ game: { ...game, scenes: { city } }, scene: 'city', bot, ticks: Math.ceil((length / 8) * 60), seed: 1, invariants: INVARIANTS_P2 });
    expect(r.violations).toEqual([]);
    expect(bot.progress()).toBeGreaterThanOrEqual(0.999);
  }, 900_000);
});
