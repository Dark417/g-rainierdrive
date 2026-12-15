// Task P1-8 on synthetic corridors: followRoute drives the real carPhysics (no game scene) and must finish each route
// inside the corridor, never stuck, at a sane average speed, close to the route.
import { afterEach, describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { followRoute } from '../../src/engine/testkit';
import { createCar } from '../../src/engine/vehicle';
import { buildCorridor, buildRoadGraph, type LoopRoadsJson } from '../../src/engine/world';
import { carPhysics } from '../../src/games/rainier-drive/car-physics';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);
type P = [number, number]; // local metres, x east, z south
type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; pts: P[] };

/** Ways given as point lists; equal points share one node, so ways meet where their points coincide. */
function make(ways: W[]): LoopRoadsJson {
  const ids = new Map<string, number>();
  const nodes: Record<number, [number, number]> = {};
  const node = ([x, z]: P) => {
    const key = `${x.toFixed(3)},${z.toFixed(3)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size + 1;
      ids.set(key, id);
      const q = enu.toLatLon({ x, y: 0, z });
      nodes[id] = [q.lat, q.lon];
    }
    return id;
  };
  return {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes,
    ways: ways.map(({ pts, ...w }) => ({
      name: '', ref: '', highway: 'residential', lanes: null, oneway: false,
      bridge: false, tunnel: false, covered: false, ...w, nodes: pts.map(node),
    })),
  };
}

/** a to b with points at most 50 m apart (a included, b not). */
function line(a: P, b: P): P[] {
  const k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 50);
  return Array.from({ length: k }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k] as P);
}
/** Arc around c, radius r, from math angle a0 to a1 (degrees, x = cos, z = sin) in 5 degree steps (end not included). */
function arc(c: P, r: number, a0: number, a1: number): P[] {
  const k = Math.ceil(Math.abs(a1 - a0) / 5);
  return Array.from({ length: k }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / k) * Math.PI) / 180;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as P;
  });
}
/** The route with 60 m of straight road added at both ends, so the car never meets an end cap. */
function extended(route: P[]): P[] {
  const out = (a: P, b: P): P => {
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    return [a[0] + ((a[0] - b[0]) * 60) / d, a[1] + ((a[1] - b[1]) * 60) / d];
  };
  return [out(route[0], route[1]), ...route, out(route[route.length - 1], route[route.length - 2])];
}

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

interface Result { seconds: number; avgSpeed: number; maxDev: number; length: number }

async function drive(name: string, ways: W[], routeP: P[]): Promise<Result> {
  const graph = buildRoadGraph(make(ways), enu);
  const corridor = buildCorridor(graph);
  const w = await createPhysicsWorld();
  world = w;
  corridor.addColliders(w);
  w.step(); // colliders become visible to the wheel rays only after a step
  const car = createCar(w, carPhysics);
  const route: Vec3[] = routeP.map(([x, z]) => ({ x, y: 0, z }));
  let length = 0;
  for (let i = 1; i < route.length; i++) length += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
  const heading = Math.atan2(route[1].x - route[0].x, -(route[1].z - route[0].z));
  car.spawn({ position: { x: route[0].x, y: 1, z: route[0].z }, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } });
  const bot = followRoute(route);
  const ticks = Math.ceil((length / 8) * 60);
  let distance = 0;
  let maxDev = 0;
  let maxDevNarrow = 0; // on roads narrower than 4 m (one-lane ramps)
  let slow = 0;
  let finished = -1;
  let prev = car.state();
  for (let tick = 0; tick < ticks; tick++) {
    car.applyInput(bot(prev, tick));
    w.step();
    car.postStep();
    const s = car.state();
    const p = s.pose.position;
    distance += Math.hypot(p.x - prev.pose.position.x, p.z - prev.pose.position.z);
    prev = s;
    expect(corridor.contains(p), `${name}: left the corridor at tick ${tick} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`).toBe(true);
    expect(s.upright, `${name}: tipped at tick ${tick}`).toBeGreaterThan(0.9);
    if (finished < 0 && bot.progress() >= 0.999) finished = tick + 1;
    if (finished >= 0) {
      if (Math.abs(s.speed) < 0.5) break;
      continue;
    }
    let dev = Infinity;
    for (let i = 1; i < route.length; i++) dev = Math.min(dev, segDist(p, route[i - 1], route[i]));
    maxDev = Math.max(maxDev, dev);
    const roadWidth = graph.nearestEdge(p).edge.width;
    if (roadWidth < 4) maxDevNarrow = Math.max(maxDevNarrow, dev);
    const allowed = roadWidth / 2 - carPhysics.halfExtents.x;
    expect(dev, `${name}: ${dev.toFixed(2)} m off the route at tick ${tick}, the road allows ${allowed.toFixed(2)}`).toBeLessThan(allowed);
    slow = tick >= 180 && Math.abs(s.speed) < 0.5 ? slow + 1 : 0;
    expect(slow, `${name}: stuck below 0.5 m/s for 5 s at tick ${tick}`).toBeLessThan(300);
  }
  expect(finished, `${name}: did not finish, progress ${bot.progress().toFixed(3)}`).toBeGreaterThan(0);
  expect(bot.progress()).toBeGreaterThanOrEqual(0.999);
  const seconds = finished / 60;
  const r = { seconds, avgSpeed: distance / seconds, maxDev, length };
  console.log(`${name}: ${length.toFixed(0)} m in ${seconds.toFixed(1)} s, average ${r.avgSpeed.toFixed(1)} m/s, max deviation ${maxDev.toFixed(2)} m (${maxDevNarrow.toFixed(2)} m on one-lane roads)`);
  expect(r.avgSpeed).toBeGreaterThan(8);
  expect(distance).toBeGreaterThan(length * 0.95);
  expect(distance).toBeLessThan(length * 1.2);
  return r;
}

function segDist(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

describe('followRoute on synthetic corridors (P1-8)', () => {
  it('a 2 km straight', async () => {
    const route = [...line([0, 0], [0, -2000]), [0, -2000] as P];
    await drive('straight', [{ id: 1, pts: [...line([0, 60], [0, -2060]), [0, -2060]] }], route);
  }, 60_000);

  it('a 90 degree turn at the junction of two 7 m streets', async () => {
    const route = [...line([0, 250], [0, 0]), ...line([0, 0], [250, 0]), [250, 0] as P];
    await drive('90 degree turn', [
      { id: 1, pts: [...line([0, 300], [0, -300]), [0, -300]] },
      { id: 2, pts: [...line([-300, 0], [300, 0]), [300, 0]] },
    ], route);
  }, 60_000);

  it('an S bend on a 7 m street', async () => {
    // north 150 m, right 90 degrees around (40, -150), left 90 degrees around (40, -230), north 150 m
    const route = [...line([0, 0], [0, -150]), ...arc([40, -150], 40, 180, 270), ...arc([40, -230], 40, 90, 0),
      ...line([80, -230], [80, -380]), [80, -380] as P];
    await drive('S bend', [{ id: 1, pts: extended(route) }], route);
  }, 60_000);

  it('a closed 4 km loop: 7 m city streets with a 90 degree corner, a 3.5 m 270 degree ramp (radius 50 m), straights', async () => {
    const north = line([0, -600], [0, -1200]); // 7 m street, sharp right turn at the junction (0, -1200)
    const east = line([0, -1200], [700, -1200]); // 7 m street, crossed at (650, -1200)
    const ramp = arc([700, -1250], 50, 90, -180); // one-lane loop ramp, 270 degrees to the left
    const south = line([650, -1250], [650, -40]); // 14 m primary, through the crossing
    const bottom = [...arc([610, -40], 40, 0, 90), ...line([610, 0], [40, 0]), ...arc([40, -40], 40, 90, 180)];
    const back = line([0, -40], [0, -600]);
    const route = [...north, ...east, ...ramp, ...south, ...bottom, ...back, [0, -600] as P];
    await drive('loop', [
      { id: 1, pts: [...line([0, -40], [0, -1200]), ...line([0, -1200], [0, -1300]), [0, -1300]] },
      { id: 2, pts: [[-100, -1200], ...east, [700, -1200]] },
      { id: 3, pts: [...ramp, [650, -1250]], highway: 'motorway_link', oneway: true },
      { id: 4, pts: [...south, ...bottom, [0, -40]], highway: 'primary' },
    ], route);
  }, 120_000);
});

describe('followRoute { start } (P1-12: the autopilot starts wherever the car is)', () => {
  const state = (x: number, z: number, heading: number, speed = 0) => ({
    pose: { position: { x, y: 1, z }, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } },
    velocity: { x: 0, y: 0, z: 0 }, speed, heading, onGround: true, upright: 1,
  });

  it('a closed route is rotated to begin at the segment nearest the car', () => {
    // 400 m square, clockwise on the map: north, east, south, west; the car is halfway down the south-going side
    const sq: P[] = [...line([0, 0], [0, -400]), ...line([0, -400], [400, -400]), ...line([400, -400], [400, 0]), ...line([400, 0], [0, 0]), [0, 0]];
    const route: Vec3[] = sq.map(([x, z]) => ({ x, y: 0, z }));
    const car = state(400, -200, Math.PI); // heading south
    const from = followRoute(route, { start: car.pose.position });
    const u = from(car, 0);
    expect(Math.abs(u.steer)).toBeLessThan(0.05);
    expect(u.throttle).toBeGreaterThan(0);
    expect(from.progress()).toBeLessThan(0.05); // the route now begins at the nearest segment, at most 50 m behind the car
  });

  it.each([false, true])('on a road the route takes both ways, starts on the pass that runs the way the car faces (Fix #12, P9 lap restart); routeLength read first: %s', (lengthFirst) => {
    // out and back on one two-way road: 0 -> 1000 m north, then the same points back south; the car is on the way back
    const out = line([0, 0], [0, -1000]);
    const route: Vec3[] = [...out, [0, -1000] as P, ...[...out].reverse().slice(0, -1), [0, 0] as P].map(([x, z]) => ({ x, y: 0, z }));
    const southbound = state(0, -500, Math.PI, 15);
    const back = followRoute(route, { start: southbound.pose.position });
    if (lengthFirst) expect(back.routeLength).toBeGreaterThan(1900);
    let s = southbound;
    for (let tick = 0; tick < 240; tick++) {
      const u = back(s, tick);
      expect(Math.abs(u.steer), `steer at tick ${tick}`).toBeLessThan(0.05);
      s = state(0, s.pose.position.z + 30 / 60, Math.PI, 15); // the car rolls on south at 30 m/s
    }
    expect(back.progress()).toBeGreaterThan(0.05); // 120 m of a 2 km route: advancing, not stuck at the start
    const northbound = state(0, -500, 0, 15);
    expect(Math.abs(followRoute(route, { start: northbound.pose.position })(northbound, 0).steer)).toBeLessThan(0.05);
  });

  it('drives on from the middle of a 2 km straight, northward and inside the corridor', async () => {
    const graph = buildRoadGraph(make([{ id: 1, pts: [...line([0, 60], [0, -2060]), [0, -2060]] }]), enu);
    const corridor = buildCorridor(graph);
    const w = await createPhysicsWorld();
    world = w;
    corridor.addColliders(w);
    w.step();
    const car = createCar(w, carPhysics);
    car.spawn({ position: { x: 0, y: 1, z: -1000 }, rotation: { x: 0, y: 0, z: 0, w: 1 } });
    const bot = followRoute([...line([0, 0], [0, -2000]), [0, -2000] as P].map(([x, z]) => ({ x, y: 0, z })), { start: { x: 0, y: 0, z: -1000 } });
    for (let tick = 0; tick < 20 * 60; tick++) {
      car.applyInput(bot(car.state(), tick));
      w.step();
      car.postStep();
      expect(corridor.contains(car.state().pose.position), `left the corridor at tick ${tick}`).toBe(true);
    }
    expect(car.state().pose.position.z).toBeLessThan(-1150);
    expect(bot.progress()).toBeGreaterThan(0.1);
  }, 60_000);
});
