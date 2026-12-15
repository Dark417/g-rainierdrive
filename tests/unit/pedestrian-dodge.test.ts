// P10-F6-T4: pedestrians step aside for the car on the sidewalk (card C15 = A): no contact, and they walk on afterwards.
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/engine/core';
import { createPedestrianTraffic, createTrafficSystem } from '../../src/engine/traffic';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';

const WIDTH = 7, SIDEWALK = 2.8;
/** One street along x, 900 m long. */
const street = (): RoadGraph => ({
  edges: [{
    id: 0, from: 0, to: 1, points: Array.from({ length: 46 }, (_, i) => ({ x: i * 20, y: 0, z: 0 })), length: 900, name: '', ref: '', highway: 'residential',
    lanes: 2, oneway: false, width: WIDTH, bridge: false, tunnel: false, covered: false, layer: 0,
  } as RoadEdge],
}) as unknown as RoadGraph;

/** Distance from a point to the car's box (1.8 x 4.6 m). */
const toCar = (p: { x: number; z: number }, car: { x: number; z: number; h: number }): number => {
  const fx = Math.sin(car.h), fz = -Math.cos(car.h), dx = p.x - car.x, dz = p.z - car.z;
  return Math.hypot(Math.max(0, Math.abs(dx * fx + dz * fz) - 2.3), Math.max(0, Math.abs(-dx * fz + dz * fx) - 0.9));
};

/** Drives from x = -40 along the line z(x) at `speed`; the pedestrians met within 1.7 m of the car's way, and the closest any came. */
const run = (speed: number, z: (x: number) => number, tell = true) => {
  const peds = createPedestrianTraffic(street(), { seed: 4, maxPedestrians: 120, spawnRadiusM: 2000, despawnRadiusM: 3000 });
  for (let t = 0; t < 1200; t++) peds.step(SIM_DT, { x: 450, y: 0.6, z: 400 });
  let closest = Infinity;
  const stepped = new Set<number>();
  let x = -40; // before the street: nobody starts under the car
  while (x < 880) {
    const h = Math.atan2(speed * SIM_DT, -(z(x + speed * SIM_DT) - z(x)));
    x += speed * SIM_DT;
    const car = { x, z: z(x), h };
    peds.step(SIM_DT, { x, y: 0.6, z: car.z }, tell ? { heading: h, speed } : undefined);
    for (const p of peds.pedestrians()) {
      closest = Math.min(closest, toCar(p.position, car));
      if (p.aside) stepped.add(p.id);
    }
  }
  return { peds, closest, stepped: stepped.size };
};

describe('pedestrians and a car on the sidewalk', () => {
  const middle = WIDTH / 2 + SIDEWALK / 2, outer = WIDTH / 2 + SIDEWALK - 0.9;

  it.each([
    ['10 m/s along the middle of the sidewalk', 10, () => middle],
    ['21 m/s (the most it does there) along its outer side', 21, () => outer],
    ['15 m/s weaving between the road and the sidewalk', 15, (x: number) => outer - 2.5 + 2.5 * Math.sin(x / 12)],
  ] as const)('%s: more than 20 step aside, none is touched', (_name, speed, z) => {
    const r = run(speed, z);
    expect(r.stepped).toBeGreaterThan(20);
    expect(r.closest).toBeGreaterThan(0.25); // half a person
    // afterwards they are back on their line and walk on
    const before = r.peds.pedestrians().map((p) => p.position.x);
    for (let t = 0; t < 180; t++) r.peds.step(SIM_DT, { x: 450, y: 0.6, z: 400 }, { heading: 0, speed: 0 });
    r.peds.pedestrians().forEach((p, i) => {
      expect(p.aside).toBeUndefined();
      expect(Math.abs(p.position.z)).toBeCloseTo(WIDTH / 2 + 1.05, 5);
      if (before[i] !== undefined) expect(p.position.x).not.toBe(before[i]);
    });
  });

  it('they were touched before (a car they are not told about), and nobody moves for a car that keeps to its lane', () => {
    expect(run(10, () => middle, false).closest).toBe(0);
    expect(run(15, () => 1.75).stepped).toBe(0);
  });

  it('a recording taken while someone is aside goes on the same', () => {
    const make = () => createTrafficSystem(street(), { seed: 4, maxVehicles: 0, maxPedestrians: 40 });
    const a = make();
    let x = 300;
    const step = (t: ReturnType<typeof make>, at: number) => t.step(SIM_DT, { x: at, y: 0.6, z: middle }, Math.PI / 2, 10);
    while (!a.pedestrians().some((p) => (p.aside ?? 0) > 1) && x < 800) step(a, (x += 10 * SIM_DT));
    const snap = JSON.parse(JSON.stringify(a.snapshot!()));
    const b = make();
    expect(b.check!(snap)).toBeNull();
    b.restore!(snap);
    for (let t = 0; t < 120; t++) { x += 10 * SIM_DT; step(a, x); step(b, x); }
    expect(b.pedestrians()).toEqual(a.pedestrians());
    snap.pedestrians.peds[0].aside = null;
    expect(b.check!(snap)).toMatch(/aside/);
  });
});
