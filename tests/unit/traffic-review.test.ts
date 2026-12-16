// Fix #12 (P4 traffic review): regression tests on small synthetic graphs (no real road data).
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/engine/core';
import { createPedestrianTraffic, createVehicleTraffic } from '../../src/engine/traffic';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';

type P = [number, number];

function edge(id: number, from: number, to: number, pts: P[], over: Partial<RoadEdge> = {}): RoadEdge {
  const points = pts.map(([x, z]) => ({ x, y: 0, z }));
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return {
    id, from, to, points, length, name: `e${id}`, ref: '', highway: 'residential', lanes: 1, oneway: true, width: 5.5,
    bridge: false, tunnel: false, covered: false, layer: 0, ...over,
  };
}

/** The traffic module reads only `graph.edges`. */
const graphOf = (edges: RoadEdge[]): RoadGraph => ({ edges }) as unknown as RoadGraph;

describe('traffic review B: short edges stay connected', () => {
  it('drives NPCs through a 2.3 m edge instead of removing them at its start', () => {
    const graph = graphOf([
      edge(0, 0, 1, [[0, 0], [150, 0]]),
      edge(1, 1, 2, [[150, 0], [152.28, 0]]),
      edge(2, 2, 3, [[152.28, 0], [300, 0]]),
    ]);
    const traffic = createVehicleTraffic(graph, { seed: 3 });
    const player = { x: 150, y: 0, z: 60 };
    const seen = new Map<number, Set<number>>();
    for (let tick = 0; tick < 3600; tick++) {
      traffic.step(SIM_DT, player, 0);
      for (const c of traffic.vehicles()) {
        let s = seen.get(c.id);
        if (!s) seen.set(c.id, (s = new Set()));
        s.add(c.edgeId);
      }
    }
    const through = [...seen.values()].filter((s) => s.has(0) && s.has(2));
    expect(through.length).toBeGreaterThan(0);
  });
});

describe('traffic review A: following distance across an edge joint', () => {
  it('keeps same-lane cars on consecutive edges apart and does not remove the follower when its leader crosses', () => {
    // One lane split into a fast edge and a slow edge: followers catch their leader right at the joint.
    const graph = graphOf([
      edge(0, 0, 1, [[0, 0], [300, 0]], { highway: 'motorway' }),
      edge(1, 1, 2, [[300, 0], [600, 0]]),
    ]);
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const traffic = createVehicleTraffic(graph, { seed, maxVehicles: 12 });
      const player = { x: 300, y: 0, z: 60 };
      let minGap = Infinity;
      let prev = new Map<number, number>();
      for (let tick = 0; tick < 3600; tick++) {
        traffic.step(SIM_DT, player, 0);
        const cars = traffic.vehicles();
        const now = new Map<number, number>();
        for (const c of cars) now.set(c.id, c.position.x);
        // A car may only leave at the dead end (x = 600); the despawn radius (380 m) is never reached here.
        for (const [id, x] of prev) {
          if (!now.has(id)) expect(x, `seed ${seed}: car ${id} vanished mid-road at x=${x.toFixed(1)}`).toBeGreaterThan(590);
        }
        prev = now;
        for (let i = 0; i < cars.length; i++) {
          for (let j = i + 1; j < cars.length; j++) minGap = Math.min(minGap, Math.abs(cars[i].position.x - cars[j].position.x));
        }
      }
      expect(minGap, `seed ${seed}`).toBeGreaterThanOrEqual(4.8);
    }
  });
});

describe('traffic review D: sidewalks never enter a freeway ramp', () => {
  // A 7 m street along x; a ramp closes in on its south sidewalk and runs 5 m from the street centre line.
  const ramp = edge(1, 2, 3, [[80, 40], [120, 5], [200, 5]], { highway: 'motorway_link' });
  const distToRamp = (x: number, z: number): number => {
    let best = Infinity;
    for (let i = 1; i < ramp.points.length; i++) {
      const a = ramp.points[i - 1], b = ramp.points[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return best;
  };
  const run = (rampY: number): { minDist: number; southPeds: number } => {
    const street = edge(0, 0, 1, [[0, 0], [200, 0]], { oneway: false, lanes: 2, width: 7 });
    const graph = graphOf([street, { ...ramp, points: ramp.points.map((p) => ({ ...p, y: rampY })) }]);
    const peds = createPedestrianTraffic(graph, { seed: 9 });
    let minDist = Infinity;
    const south = new Set<number>();
    for (let tick = 0; tick < 7200; tick++) {
      peds.step(SIM_DT, { x: 100, y: 0, z: -30 });
      for (const p of peds.pedestrians()) {
        minDist = Math.min(minDist, distToRamp(p.position.x, p.position.z));
        if (p.position.z > 0) south.add(p.id);
      }
    }
    return { minDist, southPeds: south.size };
  };

  it('keeps pedestrians off a same-level ramp but still uses the rest of that sidewalk', () => {
    const r = run(0);
    expect(r.southPeds).toBeGreaterThan(0);
    expect(r.minDist).toBeGreaterThanOrEqual(ramp.width / 2);
  });

  it('ignores a ramp on another level (overpass)', () => {
    expect(run(8).minDist).toBeLessThan(ramp.width / 2);
  });
});

describe('traffic review C: oncoming NPCs in the player\'s path (review PR12 round 6 finding 3)', () => {
  /** Drives the player straight along +x through `graph` from x = 100 to 700; the centre gap to each NPC it passes. */
  const passes = (graph: RoadGraph, playerZ: number, speed = 15): { passed: number[]; vanished: number[] } => {
    const traffic = createVehicleTraffic(graph, { seed: 21 });
    const passed: number[] = [];
    const vanished: number[] = [];
    for (let run = 0; run < 12; run++) {
      const player = { x: 100, y: 0, z: playerZ };
      let before = new Map<number, { dx: number; dz: number }>();
      for (let tick = 0; tick * speed * SIM_DT < 600; tick++) {
        player.x += speed * SIM_DT;
        traffic.step(SIM_DT, player, Math.PI / 2);
        const now = new Map<number, { dx: number; dz: number }>();
        for (const c of traffic.vehicles()) {
          if (Math.sin(c.heading) > -0.7) continue; // only oncoming cars (heading -x)
          now.set(c.id, { dx: c.position.x - player.x, dz: c.position.z - player.z });
        }
        for (const [id, b] of before) {
          const n = now.get(id);
          if (!n && Math.abs(b.dx) < 40 && !traffic.vehicles().some((c) => c.id === id)) vanished.push(b.dx);
          if (n && b.dx > 0 && n.dx <= 0) passed.push(Math.abs(n.dz));
        }
        before = now;
      }
    }
    return { passed, vanished };
  };

  it.each([[7, 2], [5.5, 1]])('on a %s m two-way road an oncoming NPC pulls over and is passed, never removed in front of the player', (width, lanes) => {
    // The player on the centre line overlaps the oncoming lane. Such an NPC used to yield to a dead stop (a wall the car
    // hits head-on), then to vanish with its box at 30 m (F8.5 says a car blocks).
    const graph = graphOf([edge(0, 0, 1, [[0, 0], [800, 0]], { oneway: false, lanes, width })]);
    const { passed, vanished } = passes(graph, 0);
    expect(passed.length).toBeGreaterThan(5);
    expect(Math.min(...passed)).toBeGreaterThan(2); // 1.78 m = both half widths
    expect(vanished).toEqual([]);
  });

  it.each([['only goes on', false], ['has side streets', true]])('at 28 m/s there is room too where the road %s at a joint every 50 m (review PR15 round 4 finding 2)', (_, forks) => {
    const road = { oneway: false, lanes: 1, width: 5.5, highway: 'secondary' };
    const edges = Array.from({ length: 16 }, (_, k) => edge(k, k, k + 1, [[k * 50, 0], [k * 50 + 50, 0]], road));
    if (forks) for (let k = 1; k < 16; k++) edges.push(edge(edges.length, k, 100 + k, [[k * 50, 0], [k * 50, 120]], road));
    const { passed, vanished } = passes(graphOf(edges), 0, 28);
    expect(passed.length).toBeGreaterThan(5);
    expect(Math.min(...passed)).toBeGreaterThan(2); // 1.78 m = both half widths
    expect(vanished).toEqual([]);
  });

  it('an NPC that cannot pass (the player drives in its lane) stays in front of the player as an obstacle', () => {
    const graph = graphOf([edge(0, 0, 1, [[0, 0], [800, 0]], { oneway: false, lanes: 2, width: 7 })]);
    const traffic = createVehicleTraffic(graph, { seed: 21 });
    let stopped = 0;
    for (let run = 0; run < 12; run++) {
      const player = { x: 100, y: 0, z: -2.2 }; // NPCs heading -x keep to z = -1.68
      for (let tick = 0; tick < 2400; tick++) {
        const hit = traffic.vehicles().find((c) => Math.sin(c.heading) < -0.7 && c.position.x > player.x && c.position.x - player.x < 5);
        if (hit) { stopped++; expect(Math.abs(hit.position.z - player.z)).toBeLessThan(1.78); break; }
        player.x += 15 * SIM_DT;
        traffic.step(SIM_DT, player, Math.PI / 2);
      }
    }
    expect(stopped).toBeGreaterThan(3);
  });

  it('looking for the player ahead changes nothing: no route choice, no random number (review P10 round 1 finding 1)', () => {
    // 30 m streets with a fork at every node, so an NPC 60 m from the player always has an unplanned choice before it.
    const edges: RoadEdge[] = [];
    const N = 8;
    const node = (i: number, j: number) => i * N + j;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (i + 1 < N) edges.push(edge(edges.length, node(i, j), node(i + 1, j), [[i * 30, j * 30], [i * 30 + 30, j * 30]], { oneway: false, lanes: 2, width: 7 }));
      if (j + 1 < N) edges.push(edge(edges.length, node(i, j), node(i, j + 1), [[i * 30, j * 30], [i * 30, j * 30 + 30]], { oneway: false, lanes: 2, width: 7 }));
    }
    const graph = graphOf(edges);
    // The same cars, one step on, with the player in the middle of a block (15 m from any street) or 150 m away (nobody looks).
    const step = (from: ReturnType<typeof warm>, x: number) => {
      const t = createVehicleTraffic(graph, { seed: 5, maxVehicles: from.cars.length }); // no spawning
      t.restore!(from);
      t.step(SIM_DT, { x, y: 0, z: 105 }, 0);
      const { rng, cars } = t.snapshot!();
      return { rng, plans: cars.map((c) => ({ id: c.id, plan: c.plan })) };
    };
    const warm = (ticks: number) => {
      const t = createVehicleTraffic(graph, { seed: 5, maxVehicles: 10 });
      for (let i = 0; i < ticks; i++) t.step(SIM_DT, { x: 360, y: 0, z: 105 }, 0);
      return t.snapshot!();
    };
    let cars = 0;
    for (const ticks of [60, 200, 400, 600]) {
      const from = warm(ticks);
      cars += from.cars.length;
      expect(step(from, 105)).toEqual(step(from, 360));
    }
    expect(cars).toBeGreaterThan(10);
  });

  it('a car on another road, whose heading line passes the player at 40 degrees, is not treated as oncoming', () => {
    // The road ends at the origin; the player stands 15 m past its end, on the car's heading line but 10 m off the road.
    // The old rule judged by that heading line alone and removed the car up to 30 m away.
    const a = (40 * Math.PI) / 180;
    const graph = graphOf([edge(0, 0, 1, [[400 * Math.cos(a), -400 * Math.sin(a)], [0, 0]], { oneway: false, lanes: 2, width: 7 })]);
    const traffic = createVehicleTraffic(graph, { seed: 21 });
    const player = { x: -15 * Math.cos(a), y: 0, z: 15 * Math.sin(a) };
    const gap = (c: { position: { x: number; z: number } }) => Math.hypot(c.position.x - player.x, c.position.z - player.z);
    let before = new Map<number, number>();
    let near = 0;
    for (let tick = 0; tick < 3600; tick++) {
      traffic.step(SIM_DT, player, Math.PI / 2);
      const now = new Map(traffic.vehicles().map((c) => [c.id, gap(c)]));
      for (const [id, d] of before) {
        if (d < 25 && d > 17) { near++; expect(now.has(id), `car ${id} vanished ${d.toFixed(1)} m from the player`).toBe(true); }
      }
      for (const c of traffic.vehicles()) expect((c as { aside?: number }).aside ?? 0).toBe(0);
      before = now;
    }
    expect(near).toBeGreaterThan(0);
  });
});
