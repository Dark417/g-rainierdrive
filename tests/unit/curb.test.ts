// P10-F6-T5: the curb is a real low step (user, 2026-12-15): the car climbs it onto the sidewalk and comes down again,
// drivers on the road do not feel it, and it is level with the road where another street joins or crosses.
import { afterEach, describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createCar, type Vehicle } from '../../src/engine/vehicle';
import { buildCorridor, buildRoadGraph } from '../../src/engine/world';
import type { Corridor, LoopHeightsJson, LoopRoadsJson, RoadGraph } from '../../src/engine/world';
import { cityWorld } from '../../src/games/rainier-drive';
import { carPhysics } from '../../src/games/rainier-drive/car-physics';
import { CURB_M, SIDEWALK, SIDEWALK_M } from '../../src/games/rainier-drive/sidewalk';
import { regionSquare } from './region-square';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);
/** Flat streets at 10 m, 7 m wide; nodes in metres (x east, z south). */
function graphOf(nodes: Record<number, [number, number]>, ways: number[][]): RoadGraph {
  const data = {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes: Object.fromEntries(Object.entries(nodes).map(([k, [x, z]]) => { const q = enu.toLatLon({ x, y: 0, z }); return [k, [q.lat, q.lon]]; })),
    ways: ways.map((n, i) => ({ id: i + 1, nodes: n, name: '', ref: '', highway: 'residential', lanes: 2, oneway: false, bridge: false, tunnel: false, covered: false, layer: 0 })),
  } as unknown as LoopRoadsJson;
  const hs = { meta: { step: 20, source: 'test', fetchedAt: '' }, ways: Object.fromEntries(ways.map((_, i) => [i + 1, [100, 100]])) } as unknown as LoopHeightsJson;
  return buildRoadGraph(data, enu, { heights: hs });
}
/** A street along z (x = 0) cut into two ways at z = 100, with a cross street at z = 0. */
const town = (): RoadGraph => graphOf({ 1: [0, 400], 2: [0, 100], 3: [0, 0], 4: [0, -400], 5: [-200, 0], 6: [200, 0] }, [[1, 2], [2, 3, 4], [5, 3, 6]]);
const strip = (width = SIDEWALK_M): { width: number; curb: number } => ({ width, curb: CURB_M });
const build = (g: RoadGraph, width?: number): Corridor => buildCorridor(g, { spawnY: 0.6, layered: true, softStrip: strip(width) });

let physics: PhysicsWorld | null = null;
afterEach(() => { physics?.dispose(); physics = null; });
async function carOn(c: Corridor): Promise<{ car: Vehicle; run(ticks: number, input?: object, each?: () => void): void }> {
  physics = await createPhysicsWorld();
  c.addColliders(physics);
  physics.step();
  const car = createCar(physics, carPhysics);
  return {
    car,
    run(ticks, input = {}, each) {
      for (let i = 0; i < ticks; i++) {
        car.applyInput({ throttle: 0, brake: 0, steer: 0, handbrake: 0, ...input });
        physics!.step();
        car.postStep();
        each?.();
      }
    },
  };
}
const yaw = (h: number) => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });
const EDGE = 3.5;

describe('curb', () => {
  it('surfaceHeight: the road, a leaning face, then the sidewalk 8 cm up; level near the cross street, no gap where a way is cut', () => {
    const c = build(town());
    const h = (x: number, z: number): number => c.surfaceHeight({ x, y: 10.5, z })! - 10;
    for (const z of [300, 100, 60, 20]) {
      for (const sgn of [1, -1]) {
        expect(h(sgn * (EDGE - 0.1), z)).toBeCloseTo(0, 3);
        expect(h(sgn * (EDGE + 0.5), z)).toBeCloseTo(CURB_M, 3);
        expect(h(sgn * (EDGE + 2.5), z)).toBeCloseTo(CURB_M, 3);
      }
    }
    for (const z of [9, 6, 4, -4, -9]) expect(h(EDGE + 1, z), `z ${z}`).toBeCloseTo(0, 3);
    expect(c.curbRise!({ x: 5, y: 10.5, z: 300 })).toBeCloseTo(CURB_M, 3);
    expect(c.curbRise!({ x: 0, y: 10.5, z: 300 })).toBe(0);
  });

  it('at a bend the road reaches to its corner: no curb and no sidewalk on it (review PR15 round 4 finding 1)', () => {
    // west to the bend at (0, 0), then south; mirrored and turned the other way round too
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1]]) for (const way of [[1, 2, 3], [3, 2, 1]]) {
      const c = build(graphOf({ 1: [-200 * sx, 0], 2: [0, 0], 3: [0, 200 * sz] }, [way]));
      const at = (out: number) => ({ x: sx * out, y: 10.5, z: -sz * out }); // out from the corner on both axes
      for (const out of [2, 3, 3.4]) {
        expect(c.onRoad!(at(out)), `${out}`).toBe(true);
        expect(c.surfaceHeight(at(out))! - 10, `${out}`).toBeCloseTo(0, 3);
      }
      for (const out of [3.8, 4.2]) {
        expect(c.onRoad!(at(out)), `${out}`).toBe(false);
        expect(c.surfaceHeight(at(out))! - 10, `${out}`).toBeCloseTo(CURB_M, 3);
      }
      // inside the bend the sidewalk begins at the road's edge as before
      expect(c.onRoad!({ x: -sx * 4.5, y: 10.5, z: sz * 4.5 })).toBe(false);
      expect(c.onRoad!({ x: -sx * 3.7, y: 10.5, z: sz * 60 })).toBe(false);
    }
  });

  it('8 and 20 m/s at 30 to 90 degrees: the car gets onto the sidewalk, upright, and stands a curb higher', async () => {
    const c = build(town(), 4);
    const { car, run } = await carOn(c);
    car.spawn({ position: { x: 0, y: 10.7, z: 250 }, rotation: yaw(0) });
    run(120, { brake: 0.2 });
    const onRoad = car.state().pose.position.y;
    for (const speed of [8, 20]) {
      for (const deg of [30, 45, 60, 90]) {
        const a = (deg * Math.PI) / 180, run0 = 2.5;
        car.spawn({ position: { x: EDGE - run0 * Math.sin(a), y: onRoad, z: 250 }, rotation: yaw(a) }, speed);
        let up = 1, x = 0, fast = 0, high = 0;
        run(Math.ceil((60 * 6) / speed), {}, () => {
          const s = car.state();
          up = Math.min(up, s.upright); x = Math.max(x, s.pose.position.x); high = Math.max(high, s.pose.position.y - onRoad);
          if (s.pose.position.x < EDGE + 0.5) fast = s.speed;
        });
        const at = `${speed} m/s, ${deg} degrees: x ${x.toFixed(2)}, upright ${up.toFixed(3)}, speed at the curb ${fast.toFixed(1)}, highest ${high.toFixed(2)}`;
        console.log(at);
        expect(x, at).toBeGreaterThan(EDGE + 0.9);
        expect(up, at).toBeGreaterThan(0.93);
        expect(high, at).toBeLessThan(0.6);
        expect(fast, at).toBeGreaterThan(speed * 0.8);
      }
    }
    // all four wheels up: the ride height is the same, a curb higher; then down again
    car.spawn({ position: { x: EDGE + 2, y: onRoad + CURB_M, z: 250 }, rotation: yaw(0) });
    run(120, { brake: 0.2 });
    expect(car.state().pose.position.y - onRoad).toBeCloseTo(CURB_M, 2);
    car.spawn({ position: { ...car.state().pose.position }, rotation: yaw(-Math.PI / 6) }, 8);
    run(70, {}, () => expect(car.state().upright).toBeGreaterThan(0.97));
    expect(car.state().pose.position.x).toBeLessThan(1);
    while (car.state().speed > 1) run(1, { brake: 1 }); // (a brake held at a standstill drives backwards)
    run(90);
    expect(Math.abs(car.state().pose.position.x)).toBeLessThan(EDGE - 2);
    expect(Math.abs(car.state().pose.position.y - onRoad)).toBeLessThan(0.02);
  }, 60_000);

  it('from a standstill against the curb the car climbs it', async () => {
    const { car, run } = await carOn(build(town(), 4));
    car.spawn({ position: { x: EDGE - 2, y: 10.7, z: 250 }, rotation: yaw(Math.PI / 4) });
    run(60, { brake: 0.2 });
    run(150, { throttle: 1 });
    expect(car.state().pose.position.x).toBeGreaterThan(EDGE + 1);
  }, 60_000);

  it('300 hits at 25 m/s on the walls behind downtown sidewalks: the curb does not trip the car', async () => {
    const { corridor } = cityWorld();
    const r = regionSquare(corridor), W = r.walls;
    physics = await createPhysicsWorld();
    physics.addStaticTrimesh(r.positions, r.indices);
    physics.addStaticBoxes(r.boxes, { friction: 0 });
    physics.step();
    const car = createCar(physics, carPhysics), rng = createRng(11);
    let hits = 0, flips = 0;
    while (hits < 300) {
      const q = Math.floor((rng() * W.length) / 4), k = q * 4;
      const [x1, z1, x2, z2] = [W[k], W[k + 1], W[k + 2], W[k + 3]], y = (r.wallY[q * 2] + r.wallY[q * 2 + 1]) / 2;
      const len = Math.hypot(x2 - x1, z2 - z1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      if (len < 6 || Math.min(mx, mz) < 80 || Math.max(mx, mz) > 1920) continue;
      const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
      let nx = -tz, nz = tx;
      const room = (): boolean => corridor.contains({ x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 }, 2);
      if (!room()) { nx = -nx; nz = -nz; }
      if (!room()) continue;
      const from = { x: mx + nx * 7, y: y + 0.8, z: mz + nz * 7 }, h = corridor.surfaceHeight(from);
      if (h === null || Math.abs(h - y) > 1) continue;
      const a = ((30 + rng() * 60) * Math.PI) / 180, s = rng() < 0.5 ? 1 : -1;
      car.spawn({ position: { ...from, y: h + 1 }, rotation: yaw(Math.atan2(s * tx * Math.cos(a) - nx * Math.sin(a), -(s * tz * Math.cos(a) - nz * Math.sin(a)))) }, 25);
      let low = 1;
      for (let i = 0; i < 180; i++) { car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 }); physics.step(); car.postStep(); low = Math.min(low, car.state().upright); }
      hits++;
      if (low < 0.3) flips++;
    }
    console.log(`${flips} of ${hits} hits flipped the car`);
    expect(flips).toBeLessThan(5); // 0.12 m: about 10
  }, 120_000);

  it('downtown: the road mesh is the same to the bit, and no curb stands on a road', () => {
    const { graph, corridor } = cityWorld();
    const plain = buildCorridor(graph, { spawnY: 0.6, layered: true });
    const m = regionSquare(corridor), base = regionSquare(plain);
    expect(m.roadIndices).toBe(base.indices.length);
    for (let k = 0; k < base.indices.length; k++) {
      for (let a = 0; a < 3; a++) if (m.positions[m.indices[k] * 3 + a] !== base.positions[base.indices[k] * 3 + a]) expect.fail(`road vertex ${k} moved`);
    }
    // every strip triangle, at its corners, middle and edge middles, against the road under it
    const P = m.positions, I = m.indices;
    let over = 0, worst = 0, step = 0, checked = 0, raised = 0;
    const bad: string[] = [];
    for (let t = m.roadIndices!; t < I.length; t += 3) {
      const v = [0, 1, 2].map((k) => [P[I[t + k] * 3], P[I[t + k] * 3 + 1], P[I[t + k] * 3 + 2]]);
      for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
        const [x, y, z] = [0, 1, 2].map((a) => w[0] * v[0][a] + w[1] * v[1][a] + w[2] * v[2][a]);
        checked++;
        if (corridor.curbRise!({ x, y, z }) > CURB_M * 0.9) raised++;
        if (!corridor.onRoad!({ x, y, z })) continue;
        const h = plain.surfaceHeight({ x, y: y + 0.3, z });
        if (h !== null && y - h > 0.05 && y - h < 1) {
          over++; worst = Math.max(worst, y - h);
          if (v.some((q) => corridor.curbRise!({ x: q[0], y: q[1], z: q[2] }) > 0.005)) step++;
          bad.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${(y - h).toFixed(2)}`);
        }
      }
    }
    console.log(`${checked} points of the strip, ${raised} on a raised sidewalk, ${over} over 5 cm above a road: ${bad.slice(0, 8).join('; ')}`);
    expect(raised).toBeGreaterThan(50_000);
    expect(step).toBe(0);
    // what is left has nothing to do with the curb: flat strip cells on steep crossings, where the road bends inside a 4 m cell
    expect(over).toBeLessThan(200);
    expect(worst).toBeLessThan(0.13);
    expect(SIDEWALK.curb).toBe(CURB_M);
  }, 120_000);
});
