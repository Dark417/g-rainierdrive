import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { buildRoadGraph } from '../../src/engine/world';
import type { LoopHeightsJson, LoopRoadsJson } from '../../src/engine/world';
import realHeights from '../../data/loop-heights.json';
import realRoads from '../../data/loop-roads.json';
import { findCrossings } from '../../src/engine/world/profile';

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

  it('edgesNear returns every edge with a segment in the box, once, in edge order', () => {
    for (const [x0, z0, x1, z1] of [[-500, -500, 500, 500], [3, -2, 5, 2], [90, 5, 95, 8], [9000, 9000, 9100, 9100]]) {
      const got = g.edgesNear(x0, z0, x1, z1).map((e) => e.id);
      const touching = g.edges.filter((e) => e.points.some((b, k) => {
        const a = e.points[Math.max(0, k - 1)];
        return Math.min(a.x, b.x) <= x1 && Math.max(a.x, b.x) >= x0 && Math.min(a.z, b.z) <= z1 && Math.max(a.z, b.z) >= z0;
      })).map((e) => e.id);
      expect(got).toEqual([...new Set(got)].sort((a, b) => a - b));
      for (const id of touching) expect(got).toContain(id);
    }
    expect(g.edgesNear(9000, 9000, 9100, 9100)).toEqual([]);
  });

  it('nearestNode returns the closest graph node id', () => {
    expect(g.nearestNode({ x: 4, y: 0, z: -3 })).toBe(3);
    expect(g.nearestNode({ x: 90, y: 0, z: 10 })).toBe(2);
    expect(g.nearestNode({ x: 0, y: 0, z: 5000 })).toBe(5);
  });
});

describe('real data with heights', () => {
  const roads = realRoads as unknown as LoopRoadsJson;
  const build = () => buildRoadGraph(roads, createEnu({ lat: roads.meta.origin[0], lon: roads.meta.origin[1] }), {
    heights: realHeights as unknown as LoopHeightsJson,
  });
  const g = build();

  it('builds from data/loop-roads.json + data/loop-heights.json; every y is finite', () => {
    expect(g.edges.length).toBeGreaterThan(0);
    for (const e of g.edges) for (const p of e.points) expect(Number.isFinite(p.y)).toBe(true);
  });

  it('keeps every segment at or under 12.5% grade', () => {
    let worst = 0;
    for (const e of g.edges) {
      for (let k = 1; k < e.points.length; k++) {
        const a = e.points[k - 1], b = e.points[k];
        const h = Math.hypot(b.x - a.x, b.z - a.z);
        if (h > 0) worst = Math.max(worst, Math.abs(b.y - a.y) / h);
      }
    }
    expect(worst).toBeLessThanOrEqual(0.125);
  });

  it('keeps >= 5.5 m between roads on different layers that cross without a shared node', () => {
    const crossings = findCrossings(g.edges);
    expect(crossings.length).toBeGreaterThan(400);
    const at = (e: number, k: number, s: number): number => {
      const P = g.edges[e].points;
      return P[k].y + s * (P[k + 1].y - P[k].y);
    };
    const min = Math.min(...crossings.map((c) => at(c.upper, c.uk, c.us) - at(c.lower, c.lk, c.ls)));
    expect(min).toBeGreaterThanOrEqual(5.5);
  });

  it('gives every edge at a node the node height', () => {
    for (const e of g.edges) {
      expect(e.points[0].y).toBe(g.nodes.get(e.from)!.pos.y);
      expect(e.points[e.points.length - 1].y).toBe(g.nodes.get(e.to)!.pos.y);
    }
  });

  it('is bit-identical on a second build', () => {
    const ys = (x: typeof g) => new Float64Array(x.edges.flatMap((e) => e.points.map((p) => p.y))).buffer;
    expect(ys(build())).toEqual(ys(g));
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

// Review PR #23, round 3, finding 1: a click on the big map may lie any distance from every road.
describe('nearest road far from all roads', () => {
  // nine short roads, 30 km apart
  const at = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => [i * 30_000, j * 30_000]));
  const g = buildRoadGraph(make(
    Object.fromEntries(at.flatMap(([x, z], k) => [[2 * k + 1, ll(x, z)], [2 * k + 2, ll(x + 150, z + 40)]])),
    at.map((_, k) => ({ id: k + 1, nodes: [2 * k + 1, 2 * k + 2] })),
  ), enu);
  const toEdge = (p: { x: number; z: number }, e: (typeof g.edges)[number]): number => {
    const [a, b] = e.points, dx = b.x - a.x, dz = b.z - a.z;
    const s = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p.x - a.x - s * dx, p.z - a.z - s * dz);
  };

  it('is the nearest one, from everywhere', () => {
    for (let k = 0; k < 120; k++) {
      const reach = [40_000, 200_000][k % 2], p = { x: 30_000 + reach * Math.sin(k * 7.1), y: 0, z: 30_000 + reach * Math.sin(k * 3.3) };
      const best = Math.min(...g.edges.map((e) => toEdge(p, e)));
      expect(g.nearestEdge(p, { planar: true }).dist).toBeCloseTo(best, 3);
      const node = g.nodes.get(g.nearestNode(p))!.pos;
      expect(Math.hypot(node.x - p.x, node.z - p.z)).toBeCloseTo(Math.min(...[...g.nodes.values()].map((n) => Math.hypot(n.pos.x - p.x, n.pos.z - p.z))), 3);
    }
  });

  it('is found at once from 10,000 km away', () => {
    const t = performance.now();
    const hit = g.nearestEdge({ x: 1e7, y: 0, z: 1e7 }, { planar: true });
    expect(performance.now() - t).toBeLessThan(1000); // it took seconds: more than 100 million empty cells
    expect(hit.dist).toBeCloseTo(Math.min(...g.edges.map((e) => toEdge({ x: 1e7, z: 1e7 }, e))), 3);
  }, 60_000);
});
