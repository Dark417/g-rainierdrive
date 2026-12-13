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
