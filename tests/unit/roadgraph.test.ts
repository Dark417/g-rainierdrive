import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { buildRoadGraph, type LoopRoadsJson } from '../../src/engine/world';
import roads from '../../data/loop-roads.json';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);
const D = 0.001; // about 111 m north-south

// Two crossing ways through node 5: west-east (1,5,2) and south-north (3,5,4).
function synthetic(oneway: boolean): LoopRoadsJson {
  const way = (id: number, nodes: number[], ow: boolean) => ({
    id, name: `w${id}`, ref: '', highway: 'residential', lanes: null, oneway: ow,
    bridge: false, tunnel: false, covered: false, nodes,
  });
  return {
    nodes: {
      '1': [47.6205, -122.3493 - D], '2': [47.6205, -122.3493 + D],
      '3': [47.6205 - D, -122.3493], '4': [47.6205 + D, -122.3493], '5': [47.6205, -122.3493],
    },
    ways: [way(10, [1, 5, 2], oneway), way(11, [3, 5, 4], false)],
  };
}

describe('buildRoadGraph (synthetic)', () => {
  it('cuts two crossing ways into four edges with default lanes and width', () => {
    const g = buildRoadGraph(synthetic(false), enu);
    expect(g.edges).toHaveLength(4);
    expect(g.edges[0].lanes).toBe(2);
    expect(g.edges[0].width).toBe(7);
    expect(g.nodes.size).toBe(5);
  });

  it('routes through the crossing and returns [] when unreachable', () => {
    const g = buildRoadGraph(synthetic(false), enu);
    expect(g.route(1, 4)).toEqual([1, 5, 4]);
    expect(g.route(1, 99)).toEqual([]);
  });

  it('a one-way edge is not reachable backwards', () => {
    const g = buildRoadGraph(synthetic(true), enu);
    expect(g.route(1, 2)).toEqual([1, 5, 2]);
    expect(g.route(2, 1)).toEqual([]);
  });

  it('nearestEdge and nearestNode', () => {
    const g = buildRoadGraph(synthetic(false), enu);
    const p = enu.toLocal({ lat: 47.6205, lon: -122.3493 + D / 2 });
    const hit = g.nearestEdge(p);
    expect(hit.dist).toBeLessThan(0.5);
    expect(hit.edge.name).toBe('w10');
    expect(hit.t).toBeGreaterThan(0);
    expect(hit.t).toBeLessThan(1);
    expect(g.nearestNode(enu.toLocal({ lat: 47.6205 + D * 0.9, lon: -122.3493 }))).toBe(4);
  });
});

describe('buildRoadGraph: unnamed links inherit a label', () => {
  // Motorway 1-2 (ref I 5), unnamed links 2-3 and 3-4, residential 4-5 (name Elm St), unnamed residential 5-6.
  const way = (id: number, nodes: number[], highway: string, ref = '', name = '') => ({
    id, name, ref, highway, lanes: null, oneway: false, bridge: false, tunnel: false, covered: false, nodes,
  });
  const data: LoopRoadsJson = {
    nodes: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [String(n), [47.6205, -122.3493 + n * D] as [number, number]])),
    ways: [
      way(1, [1, 2], 'motorway', 'I 5'),
      way(2, [2, 3], 'motorway_link'),
      way(3, [3, 4], 'motorway_link'),
      way(4, [4, 5], 'residential', '', 'Elm St'),
      way(5, [5, 6], 'residential'),
    ],
  };

  it('the whole link chain takes the motorway ref, not the side street name; non-links stay unnamed', () => {
    const g = buildRoadGraph(data, enu);
    const byHighway = (h: string) => g.edges.filter((e) => e.highway === h);
    for (const e of byHighway('motorway_link')) expect([e.ref, e.name]).toEqual(['I 5', '']);
    const res = byHighway('residential');
    expect(res.map((e) => `${e.ref}|${e.name}`).sort()).toEqual(['|', '|Elm St']);
  });

  it('on the real data the edge nearest 47.55,-122.3205 has a label', () => {
    const g = buildRoadGraph(roads as unknown as LoopRoadsJson, enu);
    const e = g.nearestEdge(enu.toLocal({ lat: 47.55, lon: -122.3205 })).edge;
    expect(`${e.ref} ${e.name}`.trim().length).toBeGreaterThan(0);
  });
});

describe('buildRoadGraph (real data)', () => {
  const t0 = performance.now();
  const g = buildRoadGraph(roads as unknown as LoopRoadsJson, enu);
  let ms = 0;
  const buildMs = performance.now() - t0;
  const needle = g.nearestNode(enu.toLocal(ORIGIN));
  const seatac = g.nearestNode(enu.toLocal({ lat: 47.443, lon: -122.2961 }));

  it('builds in under 500 ms', () => {
    expect(buildMs).toBeLessThan(500);
  });

  it('Space Needle <-> SeaTac routes both ways', () => {
    const len = (r: number[]) => r.slice(1).reduce((s, n, i) => s + Math.hypot(g.nodes.get(n)!.pos.x - g.nodes.get(r[i])!.pos.x, g.nodes.get(n)!.pos.z - g.nodes.get(r[i])!.pos.z), 0);
    const out = g.route(needle, seatac);
    const back = g.route(seatac, needle);
    expect(out.length).toBeGreaterThan(10);
    expect(back.length).toBeGreaterThan(10);
  });

  it('1000 nearestEdge calls take under 100 ms', () => {
    const all = [...g.nodes.values()];
    const pts = Array.from({ length: 1000 }, (_, i) => all[(i * 7) % all.length].pos).map((q) => ({ x: q.x + 30, y: 0, z: q.z - 30 }));
    expect(pts).toHaveLength(1000);
    const t = performance.now();
    for (const p of pts) g.nearestEdge(p);
    ms = performance.now() - t;
    expect(ms).toBeLessThan(100);
  });
});
