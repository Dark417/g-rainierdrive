// P13-F3-T1: parked cars in the parking strips of streets of 14 m or more that are not primary (card S3 = A): the same
// street has the same cars in every run, none off its own strip or on the autopilot's line, and the nearest are solid:
// the player's car at 25 m/s stops at them without flipping or going through (S4 = A).
import { describe, expect, it } from 'vitest';
import { crossSection, isParkingStreet, junctionTrims } from '../../src/engine/scenery';
import { createPhysicsWorld } from '../../src/engine/sim';
import { PARKED_ID0, TAKEN, carCorners, createParkedCarFinder, createTrafficColliders, type NpcVehicle } from '../../src/engine/traffic';
import { createCar } from '../../src/engine/vehicle';
import type { Vec3 } from '../../src/engine/sim';
import { TELEPORTS, TRAFFIC_MODELS, carPhysics, cityWorld, game } from '../../src/games/rainier-drive';

const { graph, enu } = cityWorld();
const needle = enu.toLocal(TELEPORTS.spaceNeedle);
const SLICE = 500;
const finder = () => createParkedCarFinder(graph, { models: TRAFFIC_MODELS });
const edgeOf = new Map(graph.edges.map((e) => [e.id, e]));

/** Plan distance from (x, z) to a polyline. */
const toLine = (pts: readonly { x: number; z: number }[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
  }
  return best;
};

describe('parked cars (P13-F3-T1)', () => {
  it('the same street has the same cars in every run, whatever was asked before', () => {
    const a = finder().near(needle, SLICE);
    const f = finder();
    f.near({ x: needle.x + 800, z: needle.z + 400 }, 300);
    f.near(enu.toLocal(TELEPORTS.pikePlace), 400);
    expect(a.length).toBeGreaterThan(50);
    expect(f.near(needle, SLICE)).toEqual(a);
    expect(new Set(a.map((v) => v.id)).size).toBe(a.length);
    for (const v of a) expect(v.id).toBeGreaterThanOrEqual(PARKED_ID0);
  });

  it('stand in the parking strips of parking streets only, wholly inside, off every other road; about 60 % of the places', () => {
    const cars = finder().near(needle, SLICE);
    const places = new Map<number, number>(); // edge -> cars
    for (const v of cars) {
      const e = edgeOf.get(v.edgeId)!;
      expect(isParkingStreet(e)).toBe(true);
      const cs = crossSection(e);
      for (const c of carCorners(v.position.x, v.position.z, v.heading, v.visualSize[0] / 2, v.visualSize[2] / 2)) {
        const d = toLine(e.points, c.x, c.z);
        expect(d).toBeGreaterThanOrEqual(cs.drive / 2 - 1e-6);
        expect(d).toBeLessThanOrEqual(e.width / 2 + 1e-6);
        for (const o of graph.edgesNear(c.x - 30, c.z - 30, c.x + 30, c.z + 30)) {
          if (o === e || o.layer !== e.layer || o.bridge || o.tunnel) continue;
          expect(toLine(o.points, c.x, c.z)).toBeGreaterThanOrEqual(o.width / 2);
        }
      }
      expect(v.body).not.toBe('motorcycle');
      places.set(v.edgeId, (places.get(v.edgeId) ?? 0) + 1);
    }
    // no two overlap: places are 6.5 m apart on a side
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i].position, b = cars[j].position;
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(4.6);
    }
    // the share taken, over the streets of the slice that have a car: within 25 points below and 15 above TAKEN
    const trims = junctionTrims(graph);
    let taken = 0, all = 0;
    for (const [, n] of places) taken += n;
    for (const id of places.keys()) {
      const e = edgeOf.get(id)!;
      all += 2 * Math.floor((e.length - (trims.get(e.from) ?? 0) - (trims.get(e.to) ?? 0) - 20) / 6.5);
    }
    expect(taken / all).toBeGreaterThan(TAKEN - 0.25);
    expect(taken / all).toBeLessThan(TAKEN + 0.15);
  });

  it('none stands on the autopilot line of the P2 lap or of the drive from the Space Needle (John Street)', () => {
    const f = finder();
    for (const name of ['loop', 'bellingham'] as const) {
      const route = game.routes![name].map((ll) => enu.toLocal(ll));
      // the part of the route in the slice and 2 km round it
      const pts = route.filter((p) => Math.hypot(p.x - needle.x, p.z - needle.z) < 2500);
      if (pts.length < 2) continue;
      let checked = 0;
      for (const v of f.near(needle, 2500)) {
        for (const c of carCorners(v.position.x, v.position.z, v.heading, v.visualSize[0] / 2, v.visualSize[2] / 2)) {
          expect(toLine(pts, c.x, c.z)).toBeGreaterThan(2.5);
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(0);
    }
  });

  it('stop the player at 25 m/s: 100 hits, none flips, none goes through', async () => {
    const physics = await createPhysicsWorld();
    try {
      physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 300, y: 0.5, z: 300 });
      const car = createCar(physics, carPhysics);
      const pool = createTrafficColliders(physics, 12);
      const row: NpcVehicle[] = [-6.5, 0, 6.5].map((z, i) => ({
        id: PARKED_ID0 + i, edgeId: 0, dir: 1, lane: -1, position: { x: 0, y: 0, z }, heading: 0, speed: 0,
        color: 0x777777, modelId: 'generic', body: 'sedan', visualSize: [1.85, 1.45, 4.5],
      }));
      const inBox = (p: Vec3, v: NpcVehicle): boolean => {
        const s = Math.sin(v.heading), c = Math.cos(v.heading), dx = p.x - v.position.x, dz = p.z - v.position.z;
        return Math.abs(dx * c + dz * s) < 0.88 && Math.abs(dx * s - dz * c) < 2.2;
      };
      let flips = 0, through = 0, hits = 0, minUp = 1;
      for (let k = 0; k < 100; k++) {
        // into the back of the row (head on, angled), and into its side
        const side = k % 4 === 3;
        const heading = side ? (k % 8 < 4 ? -Math.PI / 2 : Math.PI / 2) + ((k * 7) % 41 - 20) * Math.PI / 180 : ((k * 13) % 81 - 40) * Math.PI / 180;
        // aimed at a car (the 2 m gaps between them let a car through, as on a street)
        const target = side ? { x: 0, z: 6.5 * ((k % 3) - 1) + ((k * 5) % 7 - 3) * 0.5 } : { x: ((k * 3) % 15 - 7) * 0.1, z: 9.7 };
        const fx = Math.sin(heading), fz = -Math.cos(heading);
        const start = { x: target.x - fx * 20, y: 0.6, z: target.z - fz * 20 };
        car.spawn({ position: start, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } }, 25);
        pool.restore(null);
        let hit = false;
        for (let t = 0; t < 150; t++) {
          const s = car.state();
          pool.sync(row, s.pose.position);
          car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
          physics.step();
          car.postStep();
          const after = car.state();
          minUp = Math.min(minUp, after.upright);
          if (s.speed - after.speed > 4) hit = true; // a sudden stop: it met the row
          if (row.some((v) => inBox(after.pose.position, v))) { through++; break; }
          if (after.upright < 0.5) { flips++; break; }
        }
        if (hit) hits++;
      }
      expect({ flips, through }).toEqual({ flips: 0, through: 0 });
      expect(hits).toBe(100); // every run met the row
      expect(minUp).toBeGreaterThan(0.5);
      pool.dispose();
      car.dispose();
    } finally {
      physics.dispose();
    }
  }, 120_000);
});
