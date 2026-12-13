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
