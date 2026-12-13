// Regression tests for P1 play-test findings F1 and F2 (reports/playtest/261210-1801/Report.md), task P1-14.
// Real data (data/loop-roads.json) through the game's corridor scene.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRng, type ControlInput } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Pose, type Vec3 } from '../../src/engine/sim';
import { followRoute } from '../../src/engine/testkit';
import { createCar } from '../../src/engine/vehicle';
import type { RoadGraph } from '../../src/engine/world';
import { carPhysics, game, roadWorld } from '../../src/games/rainier-drive';
import type { Scene } from '../../src/engine/core';
import { placeOnRoute } from '../../src/engine/core/debug';

const GAS: ControlInput = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };
const yaw = (h: number): Pose['rotation'] => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });

let physics: PhysicsWorld;
let scene: Scene;
beforeAll(async () => {
  physics = await createPhysicsWorld();
  scene = await game.scenes.corridor({ physics, view: null });
}, 120_000);
afterAll(() => { scene?.dispose(); physics?.dispose(); });

/**
 * Route a -> b as points, per node pair the shortest edge drivable that way (oneway edges only forward). With
 * `maxTurn` (radians), null when the route turns more than that at one node.
 */
function openRoute(graph: RoadGraph, a: number, b: number, maxTurn = Math.PI): Vec3[] | null {
  const path = graph.route(a, b);
  if (path.length < 2) return null;
  const best = new Map<string, { len: number; pts: Vec3[] }>();
  const put = (k: string, len: number, pts: Vec3[]): void => {
    const old = best.get(k);
    if (!old || len < old.len) best.set(k, { len, pts });
  };
  for (const e of graph.edges) {
    put(`${e.from},${e.to}`, e.length, e.points);
    if (!e.oneway) put(`${e.to},${e.from}`, e.length, e.points.slice().reverse());
  }
  const pts: Vec3[] = [];
  let prev: Vec3[] | null = null;
  for (let i = 1; i < path.length; i++) {
    const e = best.get(`${path[i - 1]},${path[i]}`);
    if (!e) return null;
    if (prev) {
      const p0 = prev[prev.length - 2], p1 = prev[prev.length - 1], q1 = e.pts[1];
      const turn = Math.atan2(q1.x - p1.x, -(q1.z - p1.z)) - Math.atan2(p1.x - p0.x, -(p1.z - p0.z));
      if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > maxTurn) return null;
    }
    prev = e.pts;
    for (const p of e.pts) {
      const q = pts[pts.length - 1];
      if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 1e-6) pts.push({ x: p.x, y: 0, z: p.z });
    }
  }
  return pts;
}

/**
 * followRoute from route[0], speed 0. Stuck = throttle > 0.5 and speed < 0.5 m/s for 5 s in a row. Time budget: an
 * average of 4 m/s over the route, at least 200 s (long routes still driving at the budget are not jams).
 */
function drive(route: Vec3[]): { finished: boolean; stuckAt: Vec3 | null; ticks: number } {
  let length = 0;
  for (let i = 1; i < route.length; i++) length += Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
  const maxTicks = Math.max(12_000, Math.ceil((length / 4) * 60));
  const car = scene.active;
  const a = route[0], b = route[1];
  car.spawn({ position: { x: a.x, y: 1, z: a.z }, rotation: yaw(Math.atan2(b.x - a.x, -(b.z - a.z))) }, 0);
  const bot = followRoute(route, { cruise: 14, start: a });
  let s = car.state();
  let slow = 0;
  for (let t = 0; t < maxTicks; t++) {
    if (bot.progress() >= 0.999) return { finished: true, stuckAt: null, ticks: t };
    const input = bot(s, t);
    scene.step(input);
    s = car.state();
    slow = input.throttle > 0.5 && Math.abs(s.speed) < 0.5 ? slow + 1 : 0;
    if (slow >= 300) return { finished: false, stuckAt: s.pose.position, ticks: t };
  }
  return { finished: false, stuckAt: null, ticks: maxTicks };
}

describe('P1 play-test regressions', () => {
  // F1 (S2): followRoute wedged at the mouth of a 1-lane link (3.5 m corridor), Bell Street link, edge 4494.
  it('F1: followRoute 4773758829 -> 244284889 reaches the end without a jam', () => {
    const route = openRoute(roadWorld().graph, 4773758829, 244284889)!;
    expect(route).not.toBeNull();
    const r = drive(route);
    expect(r.stuckAt, `stuck at ${JSON.stringify(r.stuckAt)}`).toBeNull();
    expect(r.finished).toBe(true);
  }, 60_000);

  // Only routes with no turn over 120 degrees at one node (planner, P1-14): a sharper turn (a U-turn between the two
  // halves of a dual carriageway, a hairpin between two links) is not a route a driver takes going forward; the car
  // turns on about a 5 m radius and needs about 11 m to U-turn, and followRoute never reverses. graph.route() has no
  // turn restrictions, so such routes are drawn and skipped here until there are 60.
  const MAX_TURN = (120 * Math.PI) / 180;
  it('F1: at most 2 of 60 random downtown routes (seed 5, no turn over 120 degrees) get stuck or do not finish', () => {
    const { graph } = roadWorld();
    const nodes = [...graph.nodes.values()].filter((n) => Math.hypot(n.pos.x, n.pos.z) < 1500);
    const rng = createRng(5);
    const bad: string[] = [];
    let done = 0;
    for (let guard = 0; done < 60 && guard < 1000; guard++) {
      const a = nodes[Math.floor(rng() * nodes.length)], b = nodes[Math.floor(rng() * nodes.length)];
      if (Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 300) continue;
      const route = openRoute(graph, a.id, b.id, MAX_TURN);
      if (!route) continue;
      done++;
      const r = drive(route);
      if (!r.finished) bad.push(`${a.id}->${b.id} ${r.stuckAt ? `stuck at (${r.stuckAt.x.toFixed(0)}, ${r.stuckAt.z.toFixed(0)})` : 'timeout'}`);
    }
    console.log(`F1: ${bad.length} of 60 routes failed`, bad);
    expect(done).toBe(60);
    expect(bad.length, bad.join('; ')).toBeLessThanOrEqual(2);
  }, 600_000);

  // F2 (S2): a full-throttle straight hit at 28 m/s climbed the wall and rolled over. The report's spawn (-340.4, 312.5)
  // no longer reaches a wall once 1-lane roads are 5.5 m (F1), so this one runs 45 m head on (90 degrees) into a wall
  // east of it: spawn (483.3, -1123.9), heading 1.5767 rad (east); it hits at about tick 89.
  it('F2: straight head-on full-throttle hit at 28 m/s stays upright', () => {
    const car = scene.active;
    car.spawn({ position: { x: 483.3, y: 1, z: -1123.9 }, rotation: yaw(1.5767) }, 28);
    let minUp = 1, minSpeed = Infinity;
    for (let i = 0; i < 180; i++) {
      scene.step(GAS);
      minUp = Math.min(minUp, car.state().upright);
      minSpeed = Math.min(minSpeed, car.state().speed);
    }
    expect(minSpeed, 'the car must hit the wall').toBeLessThan(10);
    expect(minUp).toBeGreaterThan(0.3);
  }, 60_000);

  /** `n` full-throttle hits at 30 m/s on random walls (7 m from the wall's midpoint); flips (upright < 0.3) listed. */
  function wallHits(seed: number, n: number, angleDeg: (rng: () => number) => number): string[] {
    const { corridor } = roadWorld();
    const car = scene.active;
    const w = corridor.walls, count = w.length / 4;
    const rng = createRng(seed);
    const flips: string[] = [];
    for (let done = 0, guard = 0; done < n; guard++) {
      if (guard > 200_000) throw new Error('could not find usable wall segments');
      const k = Math.floor(rng() * count) * 4;
      const len = Math.hypot(w[k + 2] - w[k], w[k + 3] - w[k + 1]);
      if (len < 6) continue;
      const tx = (w[k + 2] - w[k]) / len, tz = (w[k + 3] - w[k + 1]) / len;
      const mx = (w[k] + w[k + 2]) / 2, mz = (w[k + 1] + w[k + 3]) / 2;
      let nx = -tz, nz = tx;
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) { nx = -nx; nz = -nz; }
      if (!corridor.contains({ x: mx + nx * 7, y: 0, z: mz + nz * 7 }, 2)) continue;
      const angle = angleDeg(rng) * (Math.PI / 180);
      const sign = rng() < 0.5 ? 1 : -1;
      const heading = Math.atan2(sign * tx * Math.cos(angle) - nx * Math.sin(angle), -(sign * tz * Math.cos(angle) - nz * Math.sin(angle)));
      car.spawn({ position: { x: mx + nx * 7, y: 1, z: mz + nz * 7 }, rotation: yaw(heading) }, 30);
      for (let i = 0; i < 180; i++) {
        scene.step(GAS);
        if (car.state().upright < 0.3) { flips.push(`wall ${k / 4} ${(angle * 57.3).toFixed(0)} deg tick ${i}`); break; }
      }
      done++;
    }
    return flips;
  }

  it('F2: 300 wall hits at 30 m/s (seed 2, 30 to 90 degrees) flip the car 0 times', () => {
    const flips = wallHits(2, 300, (rng) => 30 + rng() * 60);
    expect(flips, flips.join('; ')).toEqual([]);
  }, 600_000);

  // F5.3 follow-up: a shallow hit must keep sliding. A wall built like the corridor's (a compound of collinear 4 m
  // boxes, friction 0): a sharp chassis corner caught the end face of the next box at a seam and stopped dead.
  for (const deg of [30, 35, 40]) {
    it(`F2/F5.3: a ${deg} degree hit at 25 m/s on a seamed straight wall keeps 60% of its along-wall speed after 1 s`, async () => {
      const world = await createPhysicsWorld();
      try {
        world.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 1000, y: 0.5, z: 1000 });
        // inner face along z = -7, running east (+x) from x = -50 to x = 190
        world.addStaticBoxes(Array.from({ length: 60 }, (_, j) => ({ center: { x: -48 + j * 4, y: 1, z: -7.5 }, halfExtents: { x: 2, y: 1, z: 0.5 } })), { friction: 0 });
        const car = createCar(world, carPhysics);
        const a = (deg * Math.PI) / 180;
        car.spawn({ position: { x: 0, y: 1, z: 0 }, rotation: yaw(Math.PI / 2 - a) }, 25);
        for (let i = 0; i < 60; i++) {
          car.applyInput(GAS);
          world.step();
          car.postStep();
        }
        expect(car.state().velocity.x).toBeGreaterThan(0.6 * 25 * Math.cos(a));
      } finally {
        world.dispose();
      }
    });
  }
});

// Round 2 (reports/playtest/261210-1919), task P1-16.
describe('P1 play-test round 2 regressions', () => {
  /**
   * `n` runs from junction nodes (degree 3 or more): random heading, `speed` m/s, full lock (random side), full throttle
   * for 400 ticks; the car grinds its side along the wall. Flips (upright < 0.3) listed.
   */
  function fullLockGrinds(seed: number, n: number, speed: number): string[] {
    const { graph } = roadWorld();
    const deg = new Map<number, number>();
    for (const e of graph.edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
    const junctions = [...graph.nodes.values()].filter((j) => (deg.get(j.id) ?? 0) >= 3);
    const car = scene.active;
    const rng = createRng(seed);
    const flips: string[] = [];
    for (let k = 0; k < n; k++) {
      const j = junctions[Math.floor(rng() * junctions.length)];
      const heading = rng() * 2 * Math.PI;
      const steer = rng() < 0.5 ? 1 : -1;
      car.spawn({ position: { x: j.pos.x, y: 1, z: j.pos.z }, rotation: yaw(heading) }, speed);
      for (let i = 0; i < 400; i++) {
        scene.step({ throttle: 1, brake: 0, steer, handbrake: 0 });
        if (car.state().upright < 0.3) { flips.push(`node ${j.id} heading ${heading.toFixed(3)} steer ${steer} tick ${i}`); break; }
      }
    }
    return flips;
  }

  // F7 (S2, full-lock wall grinding flipped the car) was fixed by tyre grip 5 (TYRE_GRIP in car.ts). The wheel-ray guard
  // is a separate second line: a wheel ray that hits a vertical face or starts inside a collider gets that collider
  // hidden for the tick. Without it 1 grind in 1,800 still flips (this one, tick 305), and a car spawned inside a wall
  // dies (F11). Pinned below on its own world.
  it('wheel-ray guard: this full-lock grind (node 53201465, 30 m/s) does not flip the car', async () => {
    const world = await createPhysicsWorld();
    try {
      const own = await game.scenes.corridor({ physics: world, view: null });
      const car = own.active;
      car.spawn({ position: { x: 3867.2708498232405, y: 1, z: 13321.871140982767 }, rotation: yaw(2.9334631580123185) }, 30);
      let low = 1;
      for (let i = 0; i < 400; i++) {
        own.step({ throttle: 1, brake: 0, steer: 1, handbrake: 0 });
        low = Math.min(low, car.state().upright);
      }
      expect(low).toBeGreaterThan(0.3);
      own.dispose();
    } finally {
      world.dispose();
    }
  }, 120_000);

  // Review P1 item 5: R at a dead-end tip put the car facing the end wall. Heading must point away from the tip.
  for (const [x, z] of [[1747.4, 5430.6], [3087.9, 7982.9], [1403.5, 8444.2]]) {
    it(`reset at the dead-end tip (${x}, ${z}) drives away: over 2 m/s after 2 s of throttle`, () => {
      const { corridor } = roadWorld();
      const car = scene.active;
      car.spawn(corridor.nearestValidPose({ x, y: 0, z }), 0);
      for (let i = 0; i < 120; i++) scene.step(GAS);
      expect(car.state().speed).toBeGreaterThan(2);
    });
  }

  // F7 grinds: tyre grip 5 keeps the car upright while it grinds the wall at full lock.
  for (const speed of [25, 30]) {
    it(`F7: 300 full-lock wall grinds from junctions at ${speed} m/s (seed 16) flip the car 0 times`, () => {
      const flips = fullLockGrinds(16, 300, speed);
      console.log(`F7: ${flips.length} of 300 full-lock grinds at ${speed} m/s flipped`);
      expect(flips, flips.join('; ')).toEqual([]);
    }, 600_000);
  }

  // F8 (S2): autopilot started 36 m and 52 m (straight line) from the loop but on another carriageway, behind a wall: not
  // placed on the route (it was within 15 m and facing along it), so followRoute crawled into the wall for good.
  for (const [name, x, z, heading] of [
    // Start points recorded under the P1 projection, moved to the P7 Lambert projection (same lat/lon: 4.2 m and 11.6 m).
    ['r2-autopilot-21', 1658.12426893665, 14888.578188329935, 0.175106827799383],
    ['r2-autopilot-23', 3643.950373921685, 18742.99777198676, 3.0982407835361094],
  ] as const) {
    it(`F8: ${name}: the autopilot puts the car on the route and makes progress`, () => {
      const { enu, corridor } = roadWorld();
      const route = game.routes.loop.map((p) => enu.toLocal(p));
      const car = scene.active;
      car.spawn({ position: { x, y: 1, z }, rotation: yaw(heading) }, 0);
      for (let t = 0; t < 30; t++) scene.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 });
      const c0 = car.state();
      const spot = placeOnRoute(route, c0.pose.position, c0.heading, (p) => corridor.contains(p));
      expect(spot, 'a car behind a wall must be put on the route').not.toBeNull();
      car.spawn({ position: { ...spot!.position, y: c0.pose.position.y }, rotation: spot!.rotation }, 0);
      const start = car.state().pose.position;
      const bot = followRoute(route, { cruise: 22, start });
      let s = car.state();
      let dist = 0;
      for (let t = 0; t < 3000; t++) {
        scene.step(bot(s, t));
        const n = car.state();
        dist += Math.hypot(n.pose.position.x - s.pose.position.x, n.pose.position.z - s.pose.position.z);
        s = n;
      }
      expect(dist).toBeGreaterThan(400);
    }, 120_000);
  }

  // F11 (S3): a spawn whose wheel sits inside a wall box (8 m from the centre of a 17.5 m motorway edge, so 0.75 m from
  // the wall) left the car dead: y stuck at 1.000 after R and after a spawn on open road.
  // A fresh world and scene: whether the car died depended on the wheels' state left by earlier runs.
  it('F11: after a spawn overlapping a wall, R and a spawn on open road give a working car', async () => {
    const world = await createPhysicsWorld();
    const own = await game.scenes.corridor({ physics: world, view: null });
    try {
      const car = own.active;
      car.spawn({ position: { x: 4399.745816205548, y: 1, z: 11026.531616173328 }, rotation: yaw(0.83) }, 0);
      for (let t = 0; t < 120; t++) own.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 });
      own.reset!();
      for (let t = 0; t < 60; t++) own.step(GAS);
      expect(car.state().speed, 'after R').toBeGreaterThan(2);
      expect(car.state().onGround).toBe(true);
      car.spawn(roadWorld().corridor.nearestValidPose({ x: 0, y: 0, z: 0 }), 0);
      for (let t = 0; t < 60; t++) own.step(GAS);
      expect(car.state().speed, 'after a spawn on open road').toBeGreaterThan(2);
      expect(car.state().onGround).toBe(true);
    } finally {
      own.dispose();
      world.dispose();
    }
  }, 60_000);
});
