import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import { buildCorridor, buildRoadGraph } from '../../src/engine/world';
import type { Corridor, LoopRoadsJson } from '../../src/engine/world';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);

type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; nodes: number[] };
/** Nodes given in local metres (x east, z south). Residential, 2 lanes = 7 m wide unless a way says otherwise. */
function make(nodes: Record<number, [number, number]>, ways: W[]): LoopRoadsJson {
  return {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes: Object.fromEntries(Object.entries(nodes).map(([k, [x, z]]) => {
      const q = enu.toLatLon({ x, y: 0, z });
      return [k, [q.lat, q.lon] as [number, number]];
    })),
    ways: ways.map((w) => ({
      name: '', ref: '', highway: 'residential', lanes: null, oneway: false,
      bridge: false, tunnel: false, covered: false, ...w,
    })),
  };
}

const corridorOf = (d: LoopRoadsJson): Corridor => buildCorridor(buildRoadGraph(d, enu));
const at = (x: number, z: number) => ({ x, y: 0, z });

function wallCount(c: Corridor): number {
  return c.walls.length / 4;
}

/** True if any wall segment passes strictly inside the axis-aligned box |x - cx| < h, |z - cz| < h. */
function wallInside(c: Corridor, cx: number, cz: number, h: number): boolean {
  const w = c.walls;
  for (let k = 0; k < w.length; k += 4) {
    for (let i = 0; i <= 50; i++) {
      const x = w[k] + ((w[k + 2] - w[k]) * i) / 50;
      const z = w[k + 1] + ((w[k + 3] - w[k + 1]) * i) / 50;
      if (Math.abs(x - cx) < h && Math.abs(z - cz) < h) return true;
    }
  }
  return false;
}

describe('buildCorridor', () => {
  it('straight road: centre line inside, 1 m past the edge outside, margin respected', () => {
    const c = corridorOf(make({ 1: [-200, 0], 2: [200, 0] }, [{ id: 1, nodes: [1, 2] }]));
    expect(c.polygons).toHaveLength(1);
    expect(c.polygons[0]).toHaveLength(1);
    expect(c.polygons[0][0].every((p) => p.y === 0)).toBe(true);
    for (let x = -190; x <= 190; x += 10) expect(c.contains(at(x, 0)), `x ${x}`).toBe(true);
    expect(c.contains(at(0, 4.5))).toBe(false);
    expect(c.contains(at(0, -4.5))).toBe(false);
    expect(c.contains(at(-205, 0))).toBe(false);
    expect(c.contains(at(0, 3))).toBe(true);
    expect(c.contains(at(0, 0), 3)).toBe(true);
    expect(c.contains(at(0, 0), 4)).toBe(false);
    expect(c.contains(at(0, 2.8), 1)).toBe(false);
    expect(c.contains(at(0, 2.4), 1)).toBe(true);
  });

  it('+ crossing: junction inside, no wall inside it, the four arms are one polygon', () => {
    const c = corridorOf(make(
      { 1: [-100, 0], 2: [100, 0], 3: [0, 0], 4: [0, -100], 5: [0, 100] },
      [{ id: 1, nodes: [1, 3, 2] }, { id: 2, nodes: [4, 3, 5] }],
    ));
    expect(c.polygons).toHaveLength(1);
    expect(c.polygons[0]).toHaveLength(1);
    for (const [x, z] of [[0, 0], [3, 3], [-3, 3], [3, -3], [-3, -3], [0, 3.3], [3.3, 0]]) {
      expect(c.contains(at(x, z)), `${x}, ${z}`).toBe(true);
    }
    expect(c.contains(at(0, 0), 3)).toBe(true);
    expect(wallInside(c, 0, 0, 3.4)).toBe(false);
    expect(c.contains(at(6, 6))).toBe(false);
  });

  it('T junction: junction inside, no wall inside it, one polygon', () => {
    const c = corridorOf(make(
      { 1: [-100, 0], 2: [100, 0], 3: [0, 0], 5: [0, 100] },
      [{ id: 1, nodes: [1, 3, 2] }, { id: 2, nodes: [3, 5] }],
    ));
    expect(c.polygons).toHaveLength(1);
    expect(c.polygons[0]).toHaveLength(1);
    for (const [x, z] of [[0, 0], [3, 3], [-3, 3], [0, 6], [0, -3]]) expect(c.contains(at(x, z)), `${x}, ${z}`).toBe(true);
    expect(c.contains(at(0, -4.5))).toBe(false);
    expect(wallInside(c, 0, 0, 3.4)).toBe(false);
  });

  it('two oneway carriageways 12 m apart: the median stays a hole with walls', () => {
    const c = corridorOf(make(
      { 1: [0, -6], 2: [500, -6], 3: [0, 6], 4: [500, 6] },
      [
        { id: 1, highway: 'motorway', lanes: 2, oneway: true, nodes: [1, 2] },
        { id: 2, highway: 'motorway', lanes: 2, oneway: true, nodes: [4, 3] },
        { id: 3, nodes: [1, 3] },
        { id: 4, nodes: [2, 4] },
      ],
    ));
    expect(c.polygons).toHaveLength(1);
    expect(c.polygons[0]).toHaveLength(2);
    expect(c.contains(at(250, 0))).toBe(false);
    expect(c.contains(at(250, -6), 1)).toBe(true);
    expect(c.contains(at(250, 6), 1)).toBe(true);
    let medianWalls = 0;
    const w = c.walls;
    for (let k = 0; k < w.length; k += 4) {
      const midX = (w[k] + w[k + 2]) / 2;
      if (midX > 100 && midX < 400 && Math.abs(Math.abs(w[k + 1]) - 2.5) < 0.1 && Math.abs(Math.abs(w[k + 3]) - 2.5) < 0.1) medianWalls++;
    }
    expect(medianWalls).toBeGreaterThanOrEqual(2);
  });

  it('hairpin: no NaN and the whole centre line is inside', () => {
    const pts: [number, number][] = [[0, 100], [0, 0]];
    for (let i = 1; i < 6; i++) pts.push([3 - 3 * Math.cos((i * Math.PI) / 6), -3 * Math.sin((i * Math.PI) / 6)]);
    pts.push([6, 0], [6, 100]);
    const nodes = Object.fromEntries(pts.map((p, i) => [i + 1, p])) as Record<number, [number, number]>;
    const c = corridorOf(make(nodes, [{ id: 1, nodes: pts.map((_, i) => i + 1) }]));
    expect(c.walls.every((v) => Number.isFinite(v))).toBe(true);
    expect(c.polygons.flat(2).every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))).toBe(true);
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      for (let s = 0; s <= 1; s += 0.05) {
        expect(c.contains(at(ax + s * (bx - ax), az + s * (bz - az))), `segment ${i} s ${s}`).toBe(true);
      }
    }
  });

  it('nearestValidPose from 400 m away lands on the road, heading along the edge', () => {
    const c = corridorOf(make({ 1: [-200, 0], 2: [200, 0] }, [{ id: 1, oneway: true, nodes: [1, 2] }]));
    const pose = c.nearestValidPose(at(50, -400));
    expect(pose.position.x).toBeCloseTo(50, 0);
    expect(Math.abs(pose.position.z)).toBeLessThan(0.05);
    expect(pose.position.y).toBe(1);
    expect(c.contains(pose.position, 1)).toBe(true);
    // yaw quaternion: angle about +y; forward of the identity is -z (north).
    const yaw = 2 * Math.atan2(pose.rotation.y, pose.rotation.w);
    expect(-Math.sin(yaw)).toBeCloseTo(1, 5); // forward x: east
    expect(-Math.cos(yaw)).toBeCloseTo(0, 5); // forward z
    expect(pose.rotation.x).toBe(0);
    expect(pose.rotation.z).toBe(0);

    const north = corridorOf(make({ 1: [0, 200], 2: [0, -200] }, [{ id: 1, oneway: true, nodes: [1, 2] }]));
    const q = north.nearestValidPose(at(300, 10)).rotation;
    expect(q.y).toBeCloseTo(0, 5);
    expect(Math.abs(q.w)).toBeCloseTo(1, 5);
    expect(buildCorridor(buildRoadGraph(make({ 1: [0, 0], 2: [100, 0] }, [{ id: 1, nodes: [1, 2] }]), enu), { spawnY: 0.6 })
      .nearestValidPose(at(10, 10)).position.y).toBe(0.6);
  });

  it('a generated network of ~2000 edges and ~60 km builds in under 1.5 s with under 40000 walls; contains is fast', () => {
    const rng = createRng(7);
    const N = 32;
    const S = 30;
    const id = (i: number, j: number) => i * N + j + 1;
    const nodes: Record<number, [number, number]> = {};
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) nodes[id(i, j)] = [j * S + (rng() - 0.5) * 8, i * S + (rng() - 0.5) * 8];
    // one bent shape point in the middle of every edge (used by one way only, so it does not split the edge)
    let next = N * N + 1;
    const way = (ids: number[]): number[] => {
      const out = [ids[0]];
      for (let k = 1; k < ids.length; k++) {
        const [ax, az] = nodes[ids[k - 1]];
        const [bx, bz] = nodes[ids[k]];
        nodes[next] = [(ax + bx) / 2 + (rng() - 0.5) * 4, (az + bz) / 2 + (rng() - 0.5) * 4];
        out.push(next++, ids[k]);
      }
      return out;
    };
    const ways: W[] = [];
    for (let i = 0; i < N; i++) {
      const lanes = i % 5 === 0 ? 4 : null;
      ways.push({ id: ways.length + 1, lanes, nodes: way([...Array(N).keys()].map((j) => id(i, j))) });
      ways.push({ id: ways.length + 1, lanes, nodes: way([...Array(N).keys()].map((j) => id(j, i))) });
    }
    const graph = buildRoadGraph(make(nodes, ways), enu);
    const total = graph.edges.reduce((s, e) => s + e.length, 0);
    expect(graph.edges.length).toBeGreaterThan(1500);
    expect(total).toBeGreaterThan(45_000);

    const t0 = performance.now();
    const c = buildCorridor(graph);
    const ms = performance.now() - t0;
    console.log(`corridor: ${graph.edges.length} edges, ${(total / 1000).toFixed(1)} km, ${ms.toFixed(0)} ms, ${wallCount(c)} walls`);
    expect(ms).toBeLessThan(1500);
    expect(wallCount(c)).toBeLessThan(40_000);
    expect(c.polygons).toHaveLength(1);

    const probes = Array.from({ length: 10_000 }, () => at(rng() * N * S, rng() * N * S));
    const t1 = performance.now();
    let hits = 0;
    for (const p of probes) if (c.contains(p, 1)) hits++;
    const qms = performance.now() - t1;
    console.log(`corridor: 10000 contains(p, 1) in ${qms.toFixed(0)} ms, ${hits} inside`);
    expect(qms).toBeLessThan(300);
    expect(hits).toBeGreaterThan(0);
    for (const e of graph.edges) expect(c.contains(e.points[0])).toBe(true);
  });
});
