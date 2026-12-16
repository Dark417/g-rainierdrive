// P11-F2-T1: the person in the city scene. possess() swaps person and car; the car left behind stays where it is: fixed,
// solid, drawn, also after the road under it unloaded; NPC traffic stops for it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRng, SIM_DT, type ControlInput, type Scene } from '../../src/engine/core';
import type { CharacterMesh, SceneView } from '../../src/engine/render';
import { createPhysicsWorld, type PhysicsWorld, type Pose, type Vec3 } from '../../src/engine/sim';
import { INVARIANTS_P2 } from '../../src/engine/testkit';
import { createTrafficSystem, createVehicleTraffic, type NpcVehicle, type TrafficSnapshot } from '../../src/engine/traffic';
import { DEFAULT_CAR_PHYSICS, DEFAULT_CHARACTER, type Vehicle } from '../../src/engine/vehicle';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';
import { cityWorld, game } from '../../src/games/rainier-drive';

const IDLE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const CENTRE = DEFAULT_CHARACTER.height / 2 + 0.02;
const yaw = (h: number) => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const to = (a: Vec3, b: Vec3) => Math.atan2(b.x - a.x, -(b.z - a.z)); // heading from a to b

let physics: PhysicsWorld | null = null;
let scene: Scene;
afterEach(() => { if (physics) { scene.dispose(); physics.dispose(); } physics = null; vi.unstubAllGlobals(); });

interface Drawn { seeThrough?: boolean; car: Pose | null; origin: Vec3; person: { visible: boolean; position: Vec3 } | null }

async function city(drawn?: Drawn): Promise<{ car: Vehicle; person: Vehicle; go(ticks: number, input?: Partial<ControlInput>, each?: () => void): void; out(right?: number, back?: number): void }> {
  physics = await createPhysicsWorld();
  const nothing = { setPose() {}, remove() {}, setAppearance() {} };
  // the road signs paint their text on a canvas; here nobody looks at them
  const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  if (drawn) vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
  const view = drawn && {
    addCar: () => ({ ...nothing, setPose: (p: Pose) => { drawn.car = p; }, setSilhouette: (on: boolean) => { drawn.seeThrough = on; } }),
    addRemovableMesh: () => nothing, addRemovableLines3d: () => nothing,
    addBox: () => nothing, addMesh() {}, addPolygons() {}, addLines() {}, addLines3d() {}, setFog() {},
    setOrigin: (o: Vec3) => { drawn.origin = o; },
    attach(o: unknown) { if ((o as CharacterMesh['root']).getObjectByName?.('left leg')) drawn.person = o as CharacterMesh['root']; },
  } satisfies SceneView;
  scene = await game.scenes.city({ physics, view: view ?? null, tilesOff: true });
  const car = scene.car!, person = scene.person!;
  const go = (ticks: number, input: Partial<ControlInput> = {}, each?: () => void): void => {
    for (let i = 0; i < ticks; i++) { scene.step({ ...IDLE, ...input }); each?.(); }
  };
  return {
    car, person, go,
    /** Gets out: the person stands `right` m beside the car's middle and `back` m behind it, looking the same way. */
    out(right = -1.6, back = 0) {
      const s = car.state(), p = s.pose.position;
      const at = { x: p.x + Math.cos(s.heading) * right - Math.sin(s.heading) * back, y: p.y, z: p.z + Math.sin(s.heading) * right + Math.cos(s.heading) * back };
      person.spawn({ position: { ...at, y: cityWorld().corridor.surfaceHeight(at)! + CENTRE }, rotation: yaw(s.heading) });
      scene.possess(person);
    },
  };
}

/** Checks every invariant each tick for whoever is active. */
function watcher(): () => void {
  const run = {};
  let tick = 0;
  return () => {
    for (const inv of INVARIANTS_P2) expect(inv.check({ tick, state: scene.active.state(), constraint: scene.constraint, topSpeed: scene.active.topSpeed, run }), `${inv.id} at ${tick}`).toBeNull();
    tick++;
  };
}

describe('the person in the city scene (P11-F2-T1)', () => {
  it('gets out, walks 20 m and back, gets in and drives 500 m: no violation, and the car stood still', async () => {
    const { car, person, go, out } = await city();
    go(120);
    expect(scene.active).toBe(car);
    const stood = car.state();
    const check = watcher();
    out();
    expect(scene.active).toBe(person);
    for (const turn of [Math.PI, 0]) go((20 / 1.5) * 60, { throttle: 1, look: stood.heading + turn }, check);
    expect(dist(person.state().pose.position, stood.pose.position)).toBeLessThan(3);
    expect(dist(car.state().pose.position, stood.pose.position)).toBeLessThan(1e-3);
    expect(car.state().heading).toBeCloseTo(stood.heading, 4);
    expect(car.state().speed).toBe(0);

    scene.possess(car);
    expect(scene.active).toBe(car);
    expect(() => person.state(), 'the person is gone from the world').toThrow();
    let driven = 0, last = car.state().pose.position;
    for (let t = 0; driven < 500 && t < 12_000; t++) {
      // along the road: steer towards the middle of it, 12 m ahead
      const s = car.state(), p = s.pose.position;
      const ahead = { x: p.x + Math.sin(s.heading) * 12, y: p.y, z: p.z - Math.cos(s.heading) * 12 };
      const aim = scene.constraint!.nearestValidPose(ahead).position;
      const off = Math.atan2(Math.sin(to(p, aim) - s.heading), Math.cos(to(p, aim) - s.heading));
      go(1, { throttle: s.speed < 10 ? 0.6 : 0, steer: Math.max(-1, Math.min(1, off * 2)) }, check);
      driven += dist(car.state().pose.position, last);
      last = car.state().pose.position;
    }
    expect(driven).toBeGreaterThanOrEqual(500);
  }, 120_000);

  it('the car left behind is solid and nothing moves it', async () => {
    const { car, person, go, out } = await city();
    go(120);
    const stood = car.state().pose.position, h = car.state().heading, half = DEFAULT_CAR_PHYSICS.halfExtents;
    for (const [right, back] of [[-2.2, 0.5], [-2.2, -1.5], [0.2, 3.6], [0, -3.6]]) {
      out(right, back);
      go(90, { throttle: 1, run: 1, look: to(person.state().pose.position, stood) }, () => {
        const p = person.state().pose.position, dx = p.x - stood.x, dz = p.z - stood.z;
        const r = Math.abs(dx * Math.cos(h) + dz * Math.sin(h)), f = Math.abs(dx * Math.sin(h) - dz * Math.cos(h));
        if (r < half.x && f < half.z) expect.fail(`inside the car: ${r.toFixed(2)} m beside, ${f.toFixed(2)} m along`);
        if (p.y - stood.y > 0.6) expect.fail('on top of the car');
      });
      expect(dist(car.state().pose.position, stood)).toBeLessThan(1e-3);
      scene.possess(car);
    }
  }, 60_000);

  it('7 km away, where its road is not loaded any more, it still stands there, and drives on when the person is back', async () => {
    const drawn: Drawn = { car: null, origin: { x: 0, y: 0, z: 0 }, person: null };
    const { car, person, go, out } = await city(drawn);
    go(120);
    const stood = car.state().pose;
    const drawnAt = () => ({ x: drawn.car!.position.x + drawn.origin.x, y: drawn.car!.position.y + drawn.origin.y, z: drawn.car!.position.z + drawn.origin.z });
    out();
    go(10);
    expect(drawn.person!.visible).toBe(true);
    expect(drawn.seeThrough, 'the car does not shine through the person').toBe(false);
    expect(dist(drawn.person!.position, person.state().pose.position)).toBeLessThan(0.02);
    const near = { ...person.state().pose };
    // in hops of 600 m over the map; the last kilometre of each way on foot would take 11 minutes
    for (const far of [7000, 0]) {
      const from = person.state().pose.position.z;
      for (let k = 1; k <= 12; k++) {
        const z = from + ((stood.position.z + far - from) * k) / 12;
        const pose = scene.constraint!.nearestValidPose({ x: stood.position.x, y: 0, z }, { planar: true });
        person.spawn(pose);
        scene.refresh!();
        go(120, { throttle: 1, look: 0 });
        expect(dist(car.state().pose.position, stood.position)).toBeLessThan(0.01);
        expect(dist(drawnAt(), stood.position)).toBeLessThan(0.01);
      }
      if (far > 0) {
        expect(scene.chunkStats!().originShifts).toBeGreaterThan(0);
        expect(dist(person.state().pose.position, stood.position)).toBeGreaterThan(6000);
      }
    }
    person.spawn(near);
    go(60);
    scene.possess(car);
    expect(drawn.person!.visible).toBe(false);
    expect(drawn.seeThrough).toBe(true);
    expect(dist(car.state().pose.position, stood.position)).toBeLessThan(0.01);
    go(120);
    expect(dist(car.state().pose.position, stood.position), 'it stands on its road again').toBeLessThan(0.1);
    expect(car.state().onGround).toBe(true);
    go(120, { throttle: 1 });
    expect(car.state().speed).toBeGreaterThan(3);
  }, 120_000);

  it('a motorcycle chosen from the menu while on foot stands there too; R moves the person onto the sidewalk, not the car', async () => {
    const { car, person, go, out } = await city();
    go(120);
    const stood = car.state().pose.position;
    out();
    scene.setVehicleAppearance!({ ...scene.vehicleAppearance!()!, body: 'motorcycle' });
    go(120);
    expect(dist(car.state().pose.position, stood)).toBeLessThan(1e-3);
    scene.reset!();
    const p = person.state().pose.position;
    expect(scene.active).toBe(person);
    expect(cityWorld().corridor.contains(p, DEFAULT_CHARACTER.radius)).toBe(true);
    expect(p.y - cityWorld().corridor.surfaceHeight(p)!).toBeCloseTo(CENTRE, 2);
    expect(cityWorld().corridor.onRoad!(p)).toBe(false);
    expect(dist(car.state().pose.position, stood)).toBeLessThan(1e-3);
  }, 60_000);

  it('10 minutes on foot among the traffic: no violation, no NPC inside the parked car', async () => {
    const { car, person, go, out } = await city();
    go(120);
    const stood = car.state().pose.position;
    out();
    // the parked car's box and the boxes of the NPCs near it, every tick (review PR19 finding 9)
    const h = car.state().heading, half = DEFAULT_CAR_PHYSICS.halfExtents;
    let near = 0;
    const apart = (v: NpcVehicle): boolean => {
      const boxes = [{ x: stood.x, z: stood.z, h, w: half.x, l: half.z }, { x: v.position.x, z: v.position.z, h: v.heading, w: v.visualSize[0] / 2, l: v.visualSize[2] / 2 }];
      const reach = (b: (typeof boxes)[0], ax: number, az: number) => Math.abs(ax * Math.cos(b.h) + az * Math.sin(b.h)) * b.w + Math.abs(ax * Math.sin(b.h) - az * Math.cos(b.h)) * b.l;
      return boxes.some((b) => [[Math.cos(b.h), Math.sin(b.h)], [Math.sin(b.h), -Math.cos(b.h)]].some(([ax, az]) => Math.abs((boxes[1].x - boxes[0].x) * ax + (boxes[1].z - boxes[0].z) * az) > reach(boxes[0], ax, az) + reach(boxes[1], ax, az)));
    };
    const invariants = watcher(), rng = createRng(11);
    const check = (): void => {
      invariants();
      for (const v of (scene.trafficSnapshot!() as TrafficSnapshot).vehicles.cars as unknown as NpcVehicle[]) {
        if (Math.hypot(v.position.x - stood.x, v.position.z - stood.z) > 8 || Math.abs(v.position.y - stood.y) > 3) continue;
        near++;
        if (!apart(v)) expect.fail(`NPC ${v.id} is in the parked car`);
      }
    };
    let look = 0, gone = 0;
    for (let s = 0; s < 600; s++) {
      if (s % 4 === 0) look = gone > 120 ? to(person.state().pose.position, stood) : rng() * Math.PI * 2;
      go(60, { throttle: 1, run: s % 8 < 4 ? 1 : 0, look }, check);
      gone = dist(person.state().pose.position, stood);
    }
    expect(dist(car.state().pose.position, stood)).toBeLessThan(0.01);
    expect(near, 'NPCs did come by').toBeGreaterThan(100);
  }, 300_000);
});

describe('traffic and a car left in its lane (P11-F2-T1)', () => {
  const points = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -600 }];
  const edge = { id: 0, from: 1, to: 2, points, length: 600, width: 8, lanes: 2, oneway: false, highway: 'residential', name: 'Test', ref: '', bridge: false, tunnel: false, covered: false, layer: 0 } as unknown as RoadEdge;
  const graph = { edges: [edge], nodes: new Map([[1, { pos: points[0], edges: [0] }], [2, { pos: points[1], edges: [0] }]]) } as unknown as RoadGraph;
  const lane = 8 * 0.24;

  it('NPCs stop behind it, dissolve after a while, and never appear in it; without it they pass', () => {
    for (const parked of [true, false]) {
      const traffic = createVehicleTraffic(graph, { seed: 4, maxVehicles: 12 });
      const at = { x: lane, y: 0.9, z: -300 };
      let stopped = 0, through = 0, closest = Infinity;
      const ids = new Map<number, number>();
      for (let t = 0; t < 120 * 60; t++) {
        traffic.step(SIM_DT, { x: 30, y: 0.9, z: -300 }, 0, parked ? { parked: [at], onFoot: true } : { onFoot: true });
        for (const v of traffic.vehicles()) {
          if (Math.abs(v.position.x - lane) > 0.5) continue;
          const before = ids.get(v.id);
          if (before !== undefined && before > at.z && v.position.z <= at.z) through++;
          ids.set(v.id, v.position.z);
          if (v.position.z > at.z) closest = Math.min(closest, v.position.z - at.z);
          if (v.speed < 0.1 && v.position.z - at.z < 10 && v.position.z > at.z) stopped++;
        }
      }
      if (parked) {
        expect(through).toBe(0);
        expect(stopped).toBeGreaterThan(60);
        expect(closest).toBeGreaterThan(4.6);
      } else expect(through).toBeGreaterThan(3);
    }
  });

  it('a person on the sidewalk does not stop them, one in the lane does; the traffic without options is as it was', () => {
    const passes = (x: number): number => {
      const traffic = createVehicleTraffic(graph, { seed: 4, maxVehicles: 12 });
      const last = new Map<number, number>();
      let n = 0;
      for (let t = 0; t < 60 * 60; t++) {
        traffic.step(SIM_DT, { x, y: 0.9, z: -300 }, 0, { onFoot: true });
        for (const v of traffic.vehicles()) {
          if (v.position.x > 0 && (last.get(v.id) ?? -1e9) > -300 && v.position.z <= -300) n++;
          last.set(v.id, v.position.z);
        }
      }
      return n;
    };
    expect(passes(4 + 1.4)).toBeGreaterThan(1);
    expect(passes(4 + 1.4), 'as many as with nobody there').toBe(passes(30));
    expect(passes(lane)).toBe(0);
    const state = (around?: { parked: Vec3[] }): string => {
      const t = createTrafficSystem(graph, { seed: 9 });
      for (let i = 0; i < 600; i++) t.step(SIM_DT, { x: 0, y: 0.9, z: -100 }, 0, 5, around);
      return JSON.stringify(t.snapshot!());
    };
    expect(state({ parked: [] })).toBe(state());
  });
});
