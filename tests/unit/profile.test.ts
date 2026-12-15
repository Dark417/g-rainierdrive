// P2-2: road graph with heights on synthetic data (bridge over a road, tunnel under a road, noisy slope).
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import { buildRoadGraph } from '../../src/engine/world';
import type { LoopHeightsJson, LoopRoadsJson, RoadEdge } from '../../src/engine/world';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);
const ll = (x: number, z: number): [number, number] => { const q = enu.toLatLon({ x, y: 0, z }); return [q.lat, q.lon]; };

type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; nodes: number[] };
function make(nodes: Record<number, [number, number]>, ways: W[]): LoopRoadsJson {
  return {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes,
    ways: ways.map((w) => ({
      name: '', ref: '', highway: 'residential', lanes: null, oneway: false,
      bridge: false, tunnel: false, covered: false, layer: 0, ...w,
    })),
  };
}

/** Heights like tools/fetch-heights.ts: every 20 m plus the end, decimetres; `f(x, z, d)` gives metres. */
function heightsOf(data: LoopRoadsJson, f: (x: number, z: number, d: number) => number): LoopHeightsJson {
  const ways: Record<string, number[]> = {};
  for (const w of data.ways) {
    const pts = w.nodes.map((n) => enu.toLocal({ lat: data.nodes[n][0], lon: data.nodes[n][1] }));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const len = cum[cum.length - 1];
    const ds: number[] = [];
    for (let s = 0; s < len; s += 20) ds.push(s);
    ds.push(len);
    ways[w.id] = ds.map((d) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const t = cum[i] > cum[i - 1] ? (d - cum[i - 1]) / (cum[i] - cum[i - 1]) : 0;
      return Math.round(f(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t, d) * 10);
    });
  }
  return { meta: { step: 20, source: 'test', fetchedAt: '' }, ways };
}

/** Surface y of the edge at plan point (x, z) (closest segment). */
function yAt(e: RoadEdge, x: number, z: number): number {
  let best = Infinity, y = NaN;
  for (let k = 1; k < e.points.length; k++) {
    const a = e.points[k - 1], b = e.points[k];
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const s = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0;
    const d = Math.hypot(x - a.x - s * dx, z - a.z - s * dz);
    if (d < best) { best = d; y = a.y + s * (b.y - a.y); }
  }
  return y;
}

function maxGrade(e: RoadEdge): number {
  let g = 0;
  for (let k = 1; k < e.points.length; k++) {
    const a = e.points[k - 1], b = e.points[k];
    const h = Math.hypot(b.x - a.x, b.z - a.z);
    if (h > 0) g = Math.max(g, Math.abs(b.y - a.y) / h);
  }
  return g;
}

// A 200 m layer-1 bridge (nodes 11-12) runs west-east over a north-south layer-0 road (21-22); flat ground at 10 m.
const bridgeData = make(
  { 10: ll(-300, 0), 11: ll(-100, 0), 12: ll(100, 0), 13: ll(300, 0), 21: ll(0, -200), 22: ll(0, 200) },
  [
    { id: 1, nodes: [10, 11] },
    { id: 2, nodes: [11, 12], bridge: true, layer: 1 },
    { id: 3, nodes: [12, 13] },
    { id: 4, nodes: [21, 22] },
  ],
);
const flat = heightsOf(bridgeData, () => 10);

describe('buildRoadGraph with heights', () => {
  it('puts a point at least every 20 m', () => {
    const g = buildRoadGraph(bridgeData, enu, { heights: flat });
    for (const e of g.edges) {
      for (let k = 1; k < e.points.length; k++) {
        expect(Math.hypot(e.points[k].x - e.points[k - 1].x, e.points[k].z - e.points[k - 1].z)).toBeLessThanOrEqual(20 + 1e-9);
      }
    }
  });

  it('lifts a bridge 5.5 m over the road it crosses; ends at ground; grade <= 6.5%', () => {
    const g = buildRoadGraph(bridgeData, enu, { heights: flat });
    const bridge = g.edges.find((e) => e.bridge)!;
    const road = g.edges.find((e) => e.from === 21)!;
    expect(yAt(bridge, 0, 0) - yAt(road, 0, 0)).toBeGreaterThanOrEqual(5.5);
    expect(g.nodes.get(11)!.pos.y).toBeCloseTo(10, 6);
    expect(g.nodes.get(12)!.pos.y).toBeCloseTo(10, 6);
    expect(bridge.points[0].y).toBeCloseTo(10, 6);
    expect(bridge.points[bridge.points.length - 1].y).toBeCloseTo(10, 6);
    expect(maxGrade(bridge)).toBeLessThanOrEqual(0.065);
    for (const p of road.points) expect(p.y).toBeCloseTo(10, 6);
  });

  it('tells the bridge from the road below with nearestEdge', () => {
    const g = buildRoadGraph(bridgeData, enu, { heights: flat });
    const bridge = g.edges.find((e) => e.bridge)!;
    expect(g.nearestEdge({ x: 0, y: yAt(bridge, 0, 0), z: 0 }).edge.bridge).toBe(true);
    expect(g.nearestEdge({ x: 0, y: 10, z: 0 }).edge.from).toBe(21);
  });

  it('sinks a tunnel 5.5 m under the road it crosses', () => {
    const d = make(
      { 10: ll(0, -300), 11: ll(0, -100), 12: ll(0, 100), 13: ll(0, 300), 21: ll(-200, 0), 22: ll(200, 0) },
      [
        { id: 1, nodes: [10, 11] },
        { id: 2, nodes: [11, 12], tunnel: true, layer: -1 },
        { id: 3, nodes: [12, 13] },
        { id: 4, nodes: [21, 22] },
      ],
    );
    const g = buildRoadGraph(d, enu, { heights: heightsOf(d, () => 10) });
    const tunnel = g.edges.find((e) => e.tunnel)!;
    const road = g.edges.find((e) => e.from === 21)!;
    expect(yAt(road, 0, 0)).toBeCloseTo(10, 6);
    expect(yAt(road, 0, 0) - yAt(tunnel, 0, 0)).toBeGreaterThanOrEqual(5.5);
    expect(g.nodes.get(11)!.pos.y).toBeCloseTo(10, 6);
  });

  it('interpolates a bridge chain linearly between its end nodes', () => {
    // ground rises 0 -> 30 m over 600 m, a dip in the middle under the bridge (water)
    const d = make(
      { 1: ll(0, 0), 2: ll(200, 0), 3: ll(300, 0), 4: ll(400, 0), 5: ll(600, 0) },
      [
        { id: 1, nodes: [1, 2] },
        { id: 2, nodes: [2, 3], bridge: true, layer: 1 },
        { id: 3, nodes: [3, 4], bridge: true, layer: 1 },
        { id: 4, nodes: [4, 5] },
      ],
    );
    const g = buildRoadGraph(d, enu, { heights: heightsOf(d, (x) => x / 20 - (x > 220 && x < 380 ? 15 : 0)) });
    const y2 = g.nodes.get(2)!.pos.y;
    const y4 = g.nodes.get(4)!.pos.y;
    expect(y2).toBeCloseTo(10, 1);
    expect(y4).toBeCloseTo(20, 1);
    expect(g.nodes.get(3)!.pos.y).toBeCloseTo((y2 + y4) / 2, 6);
    for (const e of g.edges.filter((x) => x.bridge)) {
      for (const p of e.points) expect(p.y).toBeCloseTo(y2 + ((y4 - y2) * (p.x - 200)) / 200, 3);
    }
  });

  it('smooths a noisy slope to <= 12% grade and keeps the end heights', () => {
    const rng = createRng(7);
    const noise: number[] = Array.from({ length: 100 }, () => (rng() * 2 - 1));
    const d = make({ 1: ll(0, 0), 2: ll(170, 30), 3: ll(330, -10), 4: ll(500, 40) }, [{ id: 1, nodes: [1, 2, 3, 4] }]);
    const h = heightsOf(d, (_x, _z, dist) => 20 + 0.08 * dist + noise[Math.round(dist / 20)]);
    const g = buildRoadGraph(d, enu, { heights: h });
    expect(g.edges).toHaveLength(1);
    const e = g.edges[0];
    const s = h.ways['1'];
    expect(e.points[0].y).toBe(s[0] / 10);
    expect(e.points[e.points.length - 1].y).toBe(s[s.length - 1] / 10);
    expect(maxGrade(e)).toBeLessThanOrEqual(0.12 + 1e-9);
  });

  it('gives bit-identical output for the same input', () => {
    const run = () => buildRoadGraph(bridgeData, enu, { heights: flat }).edges.map((e) => e.points.map((p) => [p.x, p.y, p.z]));
    const a = run();
    const b = run();
    expect(new Float64Array(a.flat(2)).buffer).toEqual(new Float64Array(b.flat(2)).buffer);
  });

  it('without heights equals the flat P1 graph', () => {
    const p1 = buildRoadGraph(bridgeData, enu);
    const none = buildRoadGraph(bridgeData, enu, {});
    expect({ nodes: none.nodes, edges: none.edges }).toEqual({ nodes: p1.nodes, edges: p1.edges });
    for (const e of p1.edges) {
      expect(e.points).toHaveLength(2);
      expect(e.points.every((p) => p.y === 0)).toBe(true);
    }
    expect(p1.edges.map((e) => e.layer)).toEqual([0, 1, 0, 0]);
  });
});
