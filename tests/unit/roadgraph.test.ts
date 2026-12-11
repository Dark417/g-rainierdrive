import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { buildRoadGraph } from '../../src/engine/world';
import type { LoopHeightsJson, LoopRoadsJson } from '../../src/engine/world';
import realHeights from '../../data/loop-heights.json';
import realRoads from '../../data/loop-roads.json';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);

/** Synthetic node at local metres (x east, z south). */
function ll(x: number, z: number): [number, number] {
  const q = enu.toLatLon({ x, y: 0, z });
  return [q.lat, q.lon];
}

type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; nodes: number[] };
function make(nodes: Record<number, [number, number]>, ways: W[]): LoopRoadsJson {
  return {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes: Object.fromEntries(Object.entries(nodes).map(([k, v]) => [k, v])),
    ways: ways.map((w) => ({
      name: '', ref: '', highway: 'residential', lanes: null, oneway: false,
      bridge: false, tunnel: false, covered: false, ...w,
    })),
  };
}

// A cross: way 1 runs west-east through node 3, way 2 runs north-south through node 3.
const cross = make(
  { 1: ll(-100, 0), 2: ll(100, 0), 3: ll(0, 0), 4: ll(0, -100), 5: ll(0, 100) },
  [
    { id: 10, name: 'EW', nodes: [1, 3, 2] },
    { id: 11, name: 'NS', nodes: [4, 3, 5] },
  ],
);

describe('buildRoadGraph', () => {
  it('splits two crossing ways into 4 edges', () => {
    const g = buildRoadGraph(cross, enu);
    expect(g.edges).toHaveLength(4);
    expect(g.nodes.size).toBe(5);
    for (const e of g.edges) {
      expect(e.points).toHaveLength(2);
      expect(e.length).toBeCloseTo(100, 0);
      expect(e.points.every((p) => p.y === 0)).toBe(true);
    }
  });

  it('keeps interior shape points that are not shared', () => {
    const d = make({ 1: ll(0, 0), 2: ll(50, 0), 3: ll(50, 50) }, [{ id: 1, nodes: [1, 2, 3] }]);
    const g = buildRoadGraph(d, enu);
    expect(g.edges).toHaveLength(1);
    expect(g.edges[0].points).toHaveLength(3);
    expect(g.edges[0].length).toBeCloseTo(100, 0);
  });

  it('routes both ways on two-way roads and returns [] when unreachable', () => {
    const g = buildRoadGraph(cross, enu);
    expect(g.route(1, 5)).toEqual([1, 3, 5]);
    expect(g.route(5, 1)).toEqual([5, 3, 1]);
    expect(g.route(1, 1)).toEqual([1]);
    expect(g.route(1, 999)).toEqual([]);
    const split = make({ 1: ll(0, 0), 2: ll(10, 0), 3: ll(500, 0), 4: ll(510, 0) }, [
      { id: 1, nodes: [1, 2] },
      { id: 2, nodes: [3, 4] },
    ]);
    expect(buildRoadGraph(split, enu).route(1, 4)).toEqual([]);
  });

  it('prefers the shorter route by length', () => {
    // 1 -> 2 direct (long, 300 m detour via shape point) vs 1 -> 3 -> 2 (200 m).
    const d = make({ 1: ll(0, 0), 2: ll(100, 0), 3: ll(50, 20), 9: ll(50, 400) }, [
      { id: 1, nodes: [1, 9, 2] },
      { id: 2, nodes: [1, 3] },
      { id: 3, nodes: [3, 2] },
    ]);
    expect(buildRoadGraph(d, enu).route(1, 2)).toEqual([1, 3, 2]);
  });

  it('does not route backwards along a oneway edge', () => {
    const d = make({ 1: ll(0, 0), 2: ll(100, 0) }, [{ id: 1, oneway: true, nodes: [1, 2] }]);
    const g = buildRoadGraph(d, enu);
    expect(g.route(1, 2)).toEqual([1, 2]);
    expect(g.route(2, 1)).toEqual([]);
  });

  it('fills default lanes and width = lanes * 3.5 (1 lane: 5.5)', () => {
    const row = (highway: string, oneway: boolean, lanes: number | null): { lanes: number; width: number } => {
      const d = make({ 1: ll(0, 0), 2: ll(10, 0) }, [{ id: 1, highway, oneway, lanes, nodes: [1, 2] }]);
      const e = buildRoadGraph(d, enu).edges[0];
      return { lanes: e.lanes, width: e.width };
    };
    expect(row('motorway', true, null)).toEqual({ lanes: 3, width: 10.5 });
    expect(row('trunk', false, null).lanes).toBe(4);
    expect(row('primary', false, null).lanes).toBe(4);
    expect(row('trunk', true, null)).toEqual({ lanes: 2, width: 7 });
    expect(row('primary', true, null).lanes).toBe(2);
    expect(row('secondary', false, null).lanes).toBe(2);
    expect(row('tertiary', false, null).lanes).toBe(2);
    expect(row('residential', false, null).lanes).toBe(2);
    expect(row('unclassified', false, null).lanes).toBe(2);
    expect(row('living_street', false, null).lanes).toBe(2);
    expect(row('motorway_link', true, null)).toEqual({ lanes: 1, width: 5.5 });
    expect(row('primary_link', true, null).lanes).toBe(1);
    expect(row('primary', false, 6)).toEqual({ lanes: 6, width: 21 });
  });
});

describe('nearest queries', () => {
  const g = buildRoadGraph(cross, enu);

  it('nearestEdge returns the right edge, t and dist', () => {
    // 30 m along the east arm (from node 3 towards node 2), 7 m south of the road.
    const hit = g.nearestEdge({ x: 30, y: 0, z: 7 });
    expect(hit.edge.from === 3 || hit.edge.to === 3).toBe(true);
    expect(hit.edge.points.some((p) => Math.abs(p.x - 100) < 0.5)).toBe(true);
    expect(hit.dist).toBeCloseTo(7, 1);
    const along = hit.edge.from === 3 ? hit.t : 1 - hit.t;
    expect(along).toBeCloseTo(0.3, 2);
  });

  it('nearestEdge clamps beyond the end of the road', () => {
    const hit = g.nearestEdge({ x: 100, y: 0, z: -500 });
    expect(hit.edge.points.some((p) => Math.abs(p.z + 100) < 0.5)).toBe(true);
    expect(hit.dist).toBeLessThan(500);
  });

  it('nearestNode returns the closest graph node id', () => {
    expect(g.nearestNode({ x: 4, y: 0, z: -3 })).toBe(3);
    expect(g.nearestNode({ x: 90, y: 0, z: 10 })).toBe(2);
    expect(g.nearestNode({ x: 0, y: 0, z: 5000 })).toBe(5);
  });
});

describe('real data with heights', () => {
  it('builds from data/loop-roads.json + data/loop-heights.json; every y is finite', () => {
    const roads = realRoads as unknown as LoopRoadsJson;
    const g = buildRoadGraph(roads, createEnu({ lat: roads.meta.origin[0], lon: roads.meta.origin[1] }), {
      heights: realHeights as unknown as LoopHeightsJson,
    });
    expect(g.edges.length).toBeGreaterThan(0);
    for (const e of g.edges) for (const p of e.points) expect(Number.isFinite(p.y)).toBe(true);
  });
});

describe('performance on a generated grid', () => {
  // 36 x 36 intersections 150 m apart: 2 * 36 * 35 = 2520 edges.
  const N = 36;
  const STEP = 150;
  const nodes: Record<number, [number, number]> = {};
  const ways: W[] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) nodes[i * N + j + 1] = ll(i * STEP, j * STEP);
  for (let i = 0; i < N; i++) {
    ways.push({ id: i + 1, nodes: Array.from({ length: N }, (_, j) => i * N + j + 1) });
    ways.push({ id: 1000 + i, nodes: Array.from({ length: N }, (_, j) => j * N + i + 1) });
  }
  const data = make(nodes, ways);

  it('builds in under 500 ms and answers 1000 nearestEdge calls in under 100 ms', () => {
    const t0 = performance.now();
    const g = buildRoadGraph(data, enu);
    const build = performance.now() - t0;
    expect(g.edges.length).toBe(2 * N * (N - 1));
    expect(build).toBeLessThan(500);

    const t1 = performance.now();
    let acc = 0;
    for (let k = 0; k < 1000; k++) {
      acc += g.nearestEdge({ x: (k * 37) % (N * STEP), y: 0, z: (k * 91) % (N * STEP) }).dist;
    }
    expect(performance.now() - t1).toBeLessThan(100);
    expect(acc).toBeGreaterThanOrEqual(0);
    // the far corner node is reachable from the origin
    expect(g.route(1, N * N).length).toBe(2 * (N - 1) + 1);
  });
});
