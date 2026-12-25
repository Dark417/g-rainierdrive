// P10-F6-T1: a drivable strip beside soft road edges (cards C10 to C13): the road itself does not change, bridges,
// motorways and ramps keep their wall, and no strip leads onto them.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { createCar } from '../../src/engine/vehicle';
import { buildCorridor, buildRoadGraph, isHardEdge } from '../../src/engine/world';
import type { Corridor, LoopHeightsJson, LoopRoadsJson, RoadEdge, RoadGraph } from '../../src/engine/world';
import { carPhysics } from '../../src/games/rainier-drive/car-physics';
import roads from '../../data/loop-roads.json';
import heights from '../../data/loop-heights.json';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);
const STRIP = 3;

type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; nodes: number[] };
/** Flat roads at 10 m; nodes in metres (x east, z south). A 2-lane street is 7 m wide, a one-lane ramp 5.5 m. */
function graphOf(nodes: Record<number, [number, number]>, ways: W[]): RoadGraph {
  const data = {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes: Object.fromEntries(Object.entries(nodes).map(([k, [x, z]]) => { const q = enu.toLatLon({ x, y: 0, z }); return [k, [q.lat, q.lon]]; })),
    ways: ways.map((w) => ({ name: '', ref: '', highway: 'residential', lanes: 2, oneway: false, bridge: false, tunnel: false, covered: false, layer: 0, ...w })),
  } as unknown as LoopRoadsJson;
  const hs = { meta: { step: 20, source: 'test', fetchedAt: '' }, ways: Object.fromEntries(ways.map((w) => [w.id, [100, 100]])) } as unknown as LoopHeightsJson;
  return buildRoadGraph(data, enu, { heights: hs });
}
const soft = (g: RoadGraph, regionSize?: number): Corridor => buildCorridor(g, { spawnY: 0.6, layered: true, softStrip: { width: STRIP }, regionSize });

const planDist = (e: RoadEdge, x: number, z: number): number => {
  let best = Infinity;
  for (let k = 1; k < e.points.length; k++) {
    const a = e.points[k - 1], b = e.points[k], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a.x - s * dx, z - a.z - s * dz));
  }
  return best;
};
/** Farthest a point can go from (x, z) sideways (along x) inside the corridor. */
const reach = (c: Corridor, x: number, z: number, sgn: number): number => {
  let d = 0;
  while (d < 60 && c.contains({ x: x + sgn * d, y: 10.5, z })) d += 0.05;
  return d;
};

/** A street (1-2-3), a motorway beside it with 4 m between the road edges, a ramp from the street at 2, a bridge at the street's end. */
const town = (): RoadGraph => graphOf(
  { 1: [0, 300], 2: [0, 0], 3: [0, -300], 4: [14.5, 300], 5: [14.5, -300], 6: [-150, -60], 7: [0, -500], 8: [-300, 100], 9: [0, 100] },
  [
    { id: 1, nodes: [1, 9, 2, 3] },
    { id: 2, nodes: [4, 5], highway: 'motorway', lanes: 4, oneway: true },
    { id: 3, nodes: [2, 6], highway: 'motorway_link', lanes: 1, oneway: true },
    { id: 4, nodes: [3, 7], bridge: true },
    { id: 5, nodes: [8, 9] },
  ],
);

describe('soft edges on made-up roads', () => {
  it('says which edges are hard (card C12)', () => {
    const e = (over: object) => isHardEdge({ highway: 'residential', bridge: false, tunnel: false, covered: false, layer: 0, ...over } as RoadEdge);
    expect([{}, { highway: 'primary' }, { highway: 'trunk' }, { highway: 'primary_link' }].map(e)).toEqual([false, false, false, false]);
    expect([{ bridge: true }, { tunnel: true }, { covered: true }, { layer: 1 }, { highway: 'motorway' }, { highway: 'motorway_link' }, { highway: 'trunk_link' }].map(e)).toEqual(Array(7).fill(true));
  });

  it('moves the wall of a street out by the strip, and leaves bridges, motorways and ramps as they are', () => {
    const g = town();
    const c = soft(g), plain = buildCorridor(g, { spawnY: 0.6, layered: true });
    expect(reach(plain, 0, 200, -1)).toBeCloseTo(3.5, 0);
    expect(reach(c, 0, 200, -1)).toBeCloseTo(3.5 + STRIP, 0); // free side: the whole strip
    expect(reach(c, 0, 200, 1)).toBeCloseTo(3.5 + 4 - 1.5, 0); // the motorway side: up to 1.5 m from its edge
    for (const sgn of [1, -1]) {
      expect(reach(c, 14.5, 200, sgn)).toBeCloseTo(7, 0); // the motorway, 14 m wide
      expect(reach(c, 0, -400, sgn)).toBeCloseTo(reach(plain, 0, -400, sgn), 5); // the bridge
    }
    expect(c.contains({ x: -75, y: 10.5, z: -30 + 3.5 })).toBe(false); // beside the ramp, whose edge is 2.75 m out
    expect(c.contains({ x: -150, y: 10.5, z: 100 + 3.5 + 2.5 })).toBe(true); // beside the side street
    expect(c.contains({ x: -5.5, y: 10.5, z: 105.5 })).toBe(true); // the corner between the two streets
  });

  it('a median that gets wider has ground wherever the corridor says so (review PR15 round 2 finding 1)', () => {
    // two carriageways of one street, 7 m wide each; the gap between them grows from 5.4 to 7.3 m within one look across
    const g = graphOf(
      { 1: [0, 120], 2: [0, -120], 3: [14.3, -120], 4: [14.3, -6], 5: [12.4, 0], 6: [12.4, 120] },
      [{ id: 1, nodes: [2, 1], name: 'Wide Street', oneway: true }, { id: 2, nodes: [6, 5, 4, 3], name: 'Wide Street', oneway: true }],
    );
    const c = buildCorridor(g, { spawnY: 0.6, layered: true, softStrip: { width: 2.8, medians: true } });
    const { positions: P, indices: I } = c.surface();
    const covered = (x: number, z: number): boolean => {
      for (let t = 0; t < I.length; t += 3) {
        const side = [0, 1, 2].map((m) => { const a = I[t + m] * 3, b = I[t + ((m + 1) % 3)] * 3; return (P[b] - P[a]) * (z - P[a + 2]) - (P[b + 2] - P[a + 2]) * (x - P[a]); });
        if (side.every((v) => v >= -1e-6) || side.every((v) => v <= 1e-6)) return true;
      }
      return false;
    };
    const holes: string[] = [];
    let wide = 0;
    for (let z = -20; z <= 20; z += 0.25) {
      for (let x = 3.6; x < 11; x += 0.05) {
        const p = { x, y: 10.5, z };
        if (!c.contains(p) || c.surfaceHeight(p) === null) continue;
        wide++;
        if (!covered(x, z)) holes.push(`${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
    }
    expect(wide).toBeGreaterThan(15_000);
    expect(holes).toEqual([]);
  });

  it('a sharp bend has ground at the reported height wherever the corridor says so (review PR15 round 3 finding 2)', () => {
    for (const deg of [60, 100, 115, 125, 145, 172]) {
      for (const leg of [60, 6, 3]) { // a short leg goes on into another bend
        const a = (deg * Math.PI) / 180, end: [number, number] = [leg * Math.sin(a), -leg * Math.cos(a)];
        const line: [number, number][] = [[0, 60], [0, 0], end, ...(leg < 60 ? [[end[0] + 60, end[1]] as [number, number]] : [])];
        const g = graphOf(Object.fromEntries(line.map((q, i) => [i + 1, q])), [{ id: 1, nodes: line.map((_, i) => i + 1) }]);
        for (const softStrip of [undefined, { width: 2.8 }, { width: 2.8, curb: 0.08 }]) {
          const c = buildCorridor(g, { spawnY: 0.6, layered: true, softStrip });
          const { positions, indices } = c.surface();
          const at = triangles(positions, indices);
          const bad: string[] = [];
          let seen = 0;
          for (let x = -10; x <= 10; x += 0.25) {
            for (let z = -10; z <= 10; z += 0.25) {
              const h = c.surfaceHeight({ x, y: 10.5, z });
              if (h === null || !c.contains({ x, y: 10.5, z })) continue;
              seen++;
              const ys = at(x, z);
              // the curb's leaning face is made of straight pieces
              if (!ys.length || Math.abs(Math.max(...ys) - h) > 0.085) bad.push(`${x}, ${z}: ${ys.length ? Math.max(...ys) - h : 'hole'}`);
            }
          }
          const what = `${deg} degrees, leg ${leg} m, strip ${JSON.stringify(softStrip)}`;
          expect(seen, what).toBeGreaterThan(1000);
          expect(bad, what).toEqual([]);
        }
      }
    }
  });
});

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

describe('soft edges on the Seattle loop data', () => {
  let graph: RoadGraph, plain: Corridor, c: Corridor;
  const square = { x0: 0, z0: 0, x1: 2000, z1: 2000 }; // downtown
  const points: [number, number][] = [];
  beforeAll(() => {
    graph = buildRoadGraph(roads as unknown as LoopRoadsJson, enu, { heights: heights as unknown as LoopHeightsJson });
    plain = buildCorridor(graph, { spawnY: 0.6, layered: true, regionSize: 2_000 }); // square (0, 0) is downtown's 2 km
    c = soft(graph, 2_000);
    const rng = createRng(5);
    for (let i = 0; i < 60_000; i++) points.push([square.x0 + 10 + rng() * 1980, square.z0 + 10 + rng() * 1980]);
  }, 120_000);

  it('the road keeps its surface to the bit, and every strip point has ground under it at the reported height', () => {
    const m = c.region!(0, 0)!, base = plain.region!(0, 0)!;
    const at = triangles(m.positions, m.indices);
    let road = 0, strip = 0, worst = 0;
    for (const [x, z] of points) {
      const p = { x, y: 30, z };
      const h0 = plain.surfaceHeight(p), h = c.surfaceHeight(p);
      if (h0 !== null) { road++; expect(c.surfaceHeight({ x, y: h0 + 0.5, z })).toBe(plain.surfaceHeight({ x, y: h0 + 0.5, z })); continue; }
      if (h === null) continue;
      strip++;
      const ys = at(x, z);
      expect(ys.length, `no ground at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBeGreaterThan(0);
      worst = Math.max(worst, Math.min(...ys.map((y) => Math.abs(y - h))));
    }
    console.log(`road ${road}, strip ${strip} points, worst ground error ${worst.toFixed(3)} m; triangles ${base.indices.length / 3} -> ${m.indices.length / 3}`);
    expect(road).toBeGreaterThan(5000);
    expect(strip).toBeGreaterThan(2000);
    expect(worst).toBeLessThan(0.3);
    expect(m.indices.length).toBeLessThan(base.indices.length * 2.5);
  }, 120_000);

  it('25 m/s into 60 walls of each kind, 30 to 90 degrees: the car never leaves the corridor', async () => {
    const r = c.region!(0, 0)!;
    world = await createPhysicsWorld();
    world.addStaticTrimesh(r.positions, r.indices);
    world.addStaticBoxes(r.boxes, { friction: 0 });
    world.step();
    const car = createCar(world, carPhysics);
    const rng = createRng(1017);
    const kinds: Record<string, (e: RoadEdge) => boolean> = {
      motorway: (e) => e.highway === 'motorway' && !e.bridge, ramp: (e) => e.highway === 'motorway_link' && !e.bridge, bridge: (e) => e.bridge, street: (e) => !isHardEdge(e),
    };
    const W = r.walls, count = W.length / 4;
    for (const [kind, is] of Object.entries(kinds)) {
      let done = 0;
      for (let tries = 0; done < 60; tries++) {
        expect(tries, `60 walls of kind ${kind}, found ${done}`).toBeLessThan(400_000);
        const n = Math.floor(rng() * count), k = n * 4;
        const [x1, z1, x2, z2] = [W[k], W[k + 1], W[k + 2], W[k + 3]], y = (r.wallY[n * 2] + r.wallY[n * 2 + 1]) / 2;
        const len = Math.hypot(x2 - x1, z2 - z1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
        if (len < 3 || Math.min(mx, mz) < 80 || Math.max(mx, mz) > 1920) continue; // only this square has colliders
        const { edge } = graph.nearestEdge({ x: mx, y, z: mz });
        if (!is(edge) || Math.abs(planDist(edge, mx, mz) - edge.width / 2 - (kind === 'street' ? STRIP : 0)) > 0.3) continue;
        const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
        let nx = -tz, nz = tx;
        const room = (): boolean => c.contains({ x: mx + nx * 4, y: y + 0.8, z: mz + nz * 4 }, 1);
        if (!room()) { nx = -nx; nz = -nz; }
        if (!room()) continue;
        const from = { x: mx + nx * 4, z: mz + nz * 4 };
        const h = c.surfaceHeight({ ...from, y: y + 0.8 });
        if (h === null || Math.abs(h - y) > 1) continue;
        const angle = (30 + rng() * 60) * (Math.PI / 180), sign = rng() < 0.5 ? 1 : -1;
        const heading = Math.atan2(sign * tx * Math.cos(angle) - nx * Math.sin(angle), -(sign * tz * Math.cos(angle) - nz * Math.sin(angle)));
        car.spawn({ position: { ...from, y: h + 1 }, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } }, 25);
        for (let i = 0; i < 100; i++) {
          car.applyInput({ throttle: 1, brake: 0, steer: 0, handbrake: 0 });
          world.step();
          car.postStep();
          const p = car.state().pose.position;
          if (!c.contains(p)) expect.fail(`${kind} hit ${done} left the corridor at step ${i}: ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`);
        }
        done++;
      }
    }
  }, 120_000);

  it('no strip comes within 1.4 m of a motorway, ramp or bridge on its level', () => {
    let near = 0;
    for (const [x, z] of points) {
      if (plain.surfaceHeight({ x, y: 30, z }) !== null) continue;
      const h = c.surfaceHeight({ x, y: 30, z });
      if (h === null) continue;
      for (const e of graph.edgesNear(x, z, x, z)) {
        if (!isHardEdge(e)) continue;
        const d = planDist(e, x, z) - e.width / 2;
        if (d > 8) continue;
        const y = plain.surfaceHeight({ x, y: h, z }, plain.edgeGroup[e.id]);
        if (y === null || Math.abs(y - h) > 2) continue;
        near++;
        // beside the road, not past its end (there the strip of the street it joins goes on)
        const ends = Math.min(...[e.points[0], e.points[e.points.length - 1]].map((q) => Math.hypot(q.x - x, q.z - z)));
        if (ends > e.width / 2 + 8) expect(d, `${x.toFixed(1)}, ${z.toFixed(1)} beside edge ${e.id} (${e.name || e.highway})`).toBeGreaterThan(1.4);
      }
    }
    expect(near).toBeGreaterThan(50);
  }, 120_000);
});

/** Heights of the triangles over (x, z). */
function triangles(P: Float32Array, I: Uint32Array): (x: number, z: number) => number[] {
  const grid = new Map<string, number[]>();
  for (let k = 0; k < I.length; k += 3) {
    const xs = [0, 1, 2].map((m) => P[I[k + m] * 3]), zs = [0, 1, 2].map((m) => P[I[k + m] * 3 + 2]);
    for (let i = Math.floor(Math.min(...xs) / 10); i <= Math.floor(Math.max(...xs) / 10); i++) {
      for (let j = Math.floor(Math.min(...zs) / 10); j <= Math.floor(Math.max(...zs) / 10); j++) {
        const l = grid.get(`${i},${j}`);
        if (l) l.push(k); else grid.set(`${i},${j}`, [k]);
      }
    }
  }
  return (x, z) => {
    const out: number[] = [];
    for (const k of grid.get(`${Math.floor(x / 10)},${Math.floor(z / 10)}`) ?? []) {
      const a = I[k] * 3, b = I[k + 1] * 3, d = I[k + 2] * 3;
      const den = (P[b + 2] - P[d + 2]) * (P[a] - P[d]) + (P[d] - P[b]) * (P[a + 2] - P[d + 2]);
      const u = ((P[b + 2] - P[d + 2]) * (x - P[d]) + (P[d] - P[b]) * (z - P[d + 2])) / den;
      const v = ((P[d + 2] - P[a + 2]) * (x - P[d]) + (P[a] - P[d]) * (z - P[d + 2])) / den;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) out.push(u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[d + 1]);
    }
    return out;
  };
}
