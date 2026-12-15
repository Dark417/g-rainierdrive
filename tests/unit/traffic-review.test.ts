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

describe('traffic review C: the drawn NPC eases through a junction, its collision pose stays on the lane line', () => {
  it('drawn pose moves under 1 m per tick through a 90 degree turn; position stays on the lane centre line', () => {
    // Two-way 7 m street (lane offset 1.68 m), a right-angle corner, then a one-way 5.5 m street (offset 0).
    const graph = graphOf([
      edge(0, 0, 1, [[0, 0], [150, 0]], { oneway: false, lanes: 2, width: 7 }),
      edge(1, 1, 2, [[150, 0], [150, 150]], { oneway: false, lanes: 2, width: 7 }),
      edge(2, 2, 3, [[150, 150], [300, 150]]),
    ]);
    const laneOffset = [1.68, 1.68, 0];
    /** Distance of a point from an edge's centre line (each edge here is one straight segment). */
    const fromCentre = (e: RoadEdge, p: { x: number; z: number }): number => {
      const [a, b] = e.points;
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
    };
    const traffic = createVehicleTraffic(graph, { seed: 11 });
    const player = { x: 150, y: 0, z: -60 };
    type Seen = { x: number; z: number; heading: number; lx: number; lz: number; edgeId: number };
    let prev = new Map<number, Seen>();
    let maxDrawStep = 0;
    let maxDrawTurn = 0;
    let maxLaneJump = 0;
    let maxOffLane = 0;
    let crossings = 0;
    for (let tick = 0; tick < 3600; tick++) {
      traffic.step(SIM_DT, player, 0);
      const now = new Map<number, Seen>();
      for (const c of traffic.vehicles()) {
        const d = c.drawPose!;
        now.set(c.id, { x: d.position.x, z: d.position.z, heading: d.heading, lx: c.position.x, lz: c.position.z, edgeId: c.edgeId });
        maxOffLane = Math.max(maxOffLane, Math.abs(fromCentre(graph.edges[c.edgeId], c.position) - laneOffset[c.edgeId]));
        const p = prev.get(c.id);
        if (!p) continue;
        if (p.edgeId !== c.edgeId) {
          crossings++;
          maxLaneJump = Math.max(maxLaneJump, Math.hypot(c.position.x - p.lx, c.position.z - p.lz));
        }
        maxDrawStep = Math.max(maxDrawStep, Math.hypot(d.position.x - p.x, d.position.z - p.z));
        let dh = Math.abs(d.heading - p.heading) % (Math.PI * 2);
        if (dh > Math.PI) dh = Math.PI * 2 - dh;
        maxDrawTurn = Math.max(maxDrawTurn, dh);
      }
      prev = now;
    }
    expect(crossings).toBeGreaterThan(3);
    // Collision pose: unchanged behaviour, on the lane line, so it still jumps at the corner.
    expect(maxOffLane).toBeLessThan(1e-3);
    expect(maxLaneJump).toBeGreaterThan(1);
    // Drawn pose: fastest cruise here is 8.5 m/s * 1.1 = 0.16 m per tick.
    expect(maxDrawStep).toBeLessThan(1);
    expect(maxDrawTurn).toBeLessThan(0.35);
  });
});

describe('traffic review C: oncoming NPCs in the player\'s path', () => {
  it('an oncoming NPC whose lane overlaps the player\'s line turns off instead of stopping in front of it (Fix #12, P6 drive)', () => {
    // Two-way 7 m road (lane offset 1.68 m); the player sits on its centre line facing +x, so the oncoming lane
    // overlaps the player's car. Such an NPC used to yield to a dead stop about 6 m ahead: a wall the car hits head-on.
    const graph = graphOf([edge(0, 0, 1, [[0, 0], [800, 0]], { oneway: false, lanes: 2, width: 7 })]);
    const traffic = createVehicleTraffic(graph, { seed: 21 });
    const player = { x: 400, y: 0, z: 0 };
    let nearest = Infinity;
    let oncomingSeen = 0;
    for (let tick = 0; tick < 7200; tick++) {
      traffic.step(SIM_DT, player, Math.PI / 2);
      for (const c of traffic.vehicles()) {
        const ahead = c.position.x - player.x;
        if (ahead <= 0 || Math.sin(c.heading) > -0.7) continue; // only oncoming cars (heading -x) ahead of the player
        oncomingSeen++;
        nearest = Math.min(nearest, ahead);
      }
    }
    expect(oncomingSeen).toBeGreaterThan(0);
    expect(nearest).toBeGreaterThan(20);
  });
});
