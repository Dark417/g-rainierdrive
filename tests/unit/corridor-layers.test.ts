// Tasks P2-3: layered corridor (synthetic data). Union per layer, openings where layers meet at a node, surface mesh.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { buildCorridor, buildRoadGraph } from '../../src/engine/world';
import type { Corridor, LoopHeightsJson, LoopRoadsJson, RoadEdge, RoadGraph } from '../../src/engine/world';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const enu = createEnu(ORIGIN);

type W = Partial<LoopRoadsJson['ways'][number]> & { id: number; nodes: number[] };
/** Nodes in local metres (x east, z south). Residential, 2 lanes = 7 m wide. `h`: height samples per way in metres. */
function graphOf(nodes: Record<number, [number, number]>, ways: W[], h: Record<number, number[]>): RoadGraph {
  const data: LoopRoadsJson = {
    meta: { source: 'test', fetchedAt: '', origin: [ORIGIN.lat, ORIGIN.lon], gridBbox: [0, 0, 0, 0] },
    nodes: Object.fromEntries(Object.entries(nodes).map(([k, [x, z]]) => {
      const q = enu.toLatLon({ x, y: 0, z });
      return [k, [q.lat, q.lon] as [number, number]];
    })),
    ways: ways.map((w) => ({
      name: '', ref: '', highway: 'residential', lanes: null, oneway: false,
      bridge: false, tunnel: false, covered: false, layer: 0, ...w,
    })),
  };
  const heights: LoopHeightsJson = {
    meta: { step: 20, source: 'test', fetchedAt: '' },
    ways: Object.fromEntries(Object.entries(h).map(([id, m]) => [id, m.map((v) => Math.round(v * 10))])),
  };
  return buildRoadGraph(data, enu, { heights });
}

/** Height of edge e's centre line at the point nearest (x, z). */
function yOn(e: RoadEdge, x: number, z: number): number {
  let best = Infinity, y = NaN;
  for (let k = 1; k < e.points.length; k++) {
    const a = e.points[k - 1], b = e.points[k];
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    const d = Math.hypot(x - a.x - s * dx, z - a.z - s * dz);
    if (d < best) { best = d; y = a.y + s * (b.y - a.y); }
  }
  return y;
}

/** Does segment p-q cross wall segment k (proper or touching)? */
function crossesWall(c: Corridor, k: number, px: number, pz: number, qx: number, qz: number): boolean {
  const w = c.walls;
  const ax = w[k * 4], az = w[k * 4 + 1], bx = w[k * 4 + 2], bz = w[k * 4 + 3];
  const rx = qx - px, rz = qz - pz, sx = bx - ax, sz = bz - az;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-12) return false;
  const u = ((ax - px) * sz - (az - pz) * sx) / den;
  const v = ((ax - px) * rz - (az - pz) * rx) / den;
  return u >= 0 && u <= 1 && v >= 0 && v <= 1;
}

/** Heights of every surface triangle that holds (x, z) in plan. */
function meshAt(c: Corridor): (x: number, z: number) => number[] {
  const { positions: P, indices: I } = c.surface();
  return (x, z) => {
    const out: number[] = [];
    for (let k = 0; k < I.length; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, d = I[k + 2] * 3;
      const den = (P[b + 2] - P[d + 2]) * (P[a] - P[d]) + (P[d] - P[b]) * (P[a + 2] - P[d + 2]);
      const w0 = ((P[b + 2] - P[d + 2]) * (x - P[d]) + (P[d] - P[b]) * (z - P[d + 2])) / den;
      const w1 = ((P[d + 2] - P[a + 2]) * (x - P[d]) + (P[a] - P[d]) * (z - P[d + 2])) / den;
      const w2 = 1 - w0 - w1;
      if (w0 >= -1e-9 && w1 >= -1e-9 && w2 >= -1e-9) out.push(w0 * P[a + 1] + w1 * P[b + 1] + w2 * P[d + 1]);
    }
    return out;
  };
}

/** Overpass: an east-west layer 1 bridge over a north-south layer 0 road, no shared node, flat ground at 0 m. */
const overpass = (): RoadGraph => graphOf(
  { 1: [-200, 0], 2: [200, 0], 3: [0, -200], 4: [0, 200] },
  [{ id: 1, nodes: [1, 2], bridge: true, layer: 1 }, { id: 2, nodes: [3, 4] }],
  { 1: [0, 0], 2: [0, 0] },
);

/** A layer 0 road east-west through node 2, and a ramp from node 2 north to layer 1, rising 6 m over 150 m. */
const ramp = (): RoadGraph => graphOf(
  { 1: [-200, 0], 2: [0, 0], 3: [200, 0], 4: [0, -150] },
  [{ id: 1, nodes: [1, 2, 3] }, { id: 2, nodes: [2, 4], layer: 1 }],
  { 1: [0, 0], 2: Array.from({ length: 9 }, (_, i) => (6 * i) / 8) },
);

describe('buildCorridor layered', () => {
  it('overpass: each level holds its own road, the lower level does not reach under the bridge, lower walls run on', () => {
    const g = overpass();
    const bridge = g.edges.find((e) => e.layer === 1)!;
    const yU = yOn(bridge, 0, 0);
    expect(yU).toBeGreaterThanOrEqual(5.5);
    const c = buildCorridor(g, { layered: true });
    expect([...new Set(c.polygonLayer)].sort()).toEqual([0, 1]);
    expect(c.polygonLayer).toHaveLength(c.polygons.length);
    expect(c.wallY).toHaveLength(c.walls.length / 2);

    expect(c.contains({ x: 0, y: yU + 0.8, z: 0 })).toBe(true);
    expect(c.contains({ x: 0, y: 0.8, z: 0 })).toBe(true);
    // on the bridge's ribbon, 1 m past the side of the road below, at the road's height
    expect(c.contains({ x: 4.5, y: 0.8, z: 0 })).toBe(false);
    expect(c.contains({ x: 4.5, y: yOn(bridge, 4.5, 0) + 0.8, z: 0 })).toBe(true);
    expect(c.contains({ x: 0, y: 0.8, z: 50 }, 1)).toBe(true);
    expect(c.contains({ x: 0, y: 12, z: 50 })).toBe(false);

    expect(c.surfaceHeight({ x: 0, y: 0.8, z: 0 })).toBeCloseTo(0, 5);
    expect(c.surfaceHeight({ x: 0, y: yU + 0.8, z: 0 })).toBeCloseTo(yU, 5);
    expect(c.surfaceHeight({ x: 30, y: 0, z: 30 })).toBeNull();

    // walls along both sides of the lower road pass right under the bridge, at the road's height
    for (const side of [-3.5, 3.5]) {
      let found = false;
      for (let k = 0; k < c.walls.length / 4; k++) {
        const w = c.walls;
        if (Math.abs(w[k * 4] - side) > 0.05 || Math.abs(w[k * 4 + 2] - side) > 0.05) continue;
        if (Math.min(w[k * 4 + 1], w[k * 4 + 3]) > -10 || Math.max(w[k * 4 + 1], w[k * 4 + 3]) < 10) continue;
        if (Math.abs(c.wallY[k * 2]) < 0.01 && Math.abs(c.wallY[k * 2 + 1]) < 0.01) found = true;
      }
      expect(found, `wall at x = ${side}`).toBe(true);
    }

    // poses: from above the bridge onto the bridge, from beside the road onto the road
    const up = c.nearestValidPose({ x: 0, y: yU + 1, z: 2 });
    expect(up.position.y).toBeCloseTo(yU + 1, 1);
    const down = c.nearestValidPose({ x: 0.5, y: 1, z: 40 });
    expect(down.position.y).toBeCloseTo(1, 5);
  });

  it('ramp from layer 0 to layer 1 at a shared node: the centre line is inside and no wall lies across the way', () => {
    const g = ramp();
    const r = g.edges.find((e) => e.layer === 1)!;
    expect(r.points[r.points.length - 1].y).toBeGreaterThan(3);
    const c = buildCorridor(g, { layered: true });
    // from the road (south of the node) up the ramp, every 2 m
    for (let z = 2; z >= -148; z -= 2) {
      const y = z > 0 ? 0 : yOn(r, 0, z);
      expect(c.contains({ x: 0, y: y + 0.5, z }), `z ${z}`).toBe(true);
    }
    // lines along the ramp, across the level change, from the road onto the ramp
    for (const x of [-2.5, -1.25, 0, 1.25, 2.5]) {
      for (let k = 0; k < c.walls.length / 4; k++) {
        expect(crossesWall(c, k, x, 2, x, -12), `line x ${x} crosses wall ${k}`).toBe(false);
      }
    }
    // the road keeps its north wall away from the ramp
    let north = false;
    for (let k = 0; k < c.walls.length / 4; k++) if (crossesWall(c, k, 50, 0, 50, -10)) north = true;
    expect(north).toBe(true);
  });

  it('surface(): triangles face up and lie under every centre line point', () => {
    for (const g of [overpass(), ramp()]) {
      const { positions: P, indices: I } = buildCorridor(g, { layered: true }).surface();
      expect(I.length % 3).toBe(0);
      expect(I.length).toBeGreaterThan(0);
      for (let k = 0; k < I.length; k += 3) {
        const a = I[k] * 3, b = I[k + 1] * 3, d = I[k + 2] * 3;
        const ny = (P[b + 2] - P[a + 2]) * (P[d] - P[a]) - (P[b] - P[a]) * (P[d + 2] - P[a + 2]);
        expect(ny, `triangle ${k / 3}`).toBeGreaterThan(0);
      }
      /** Height of a triangle holding (x, z) in plan that is closest to y, or NaN. */
      const below = (x: number, y: number, z: number): number => {
        let best = NaN;
        for (let k = 0; k < I.length; k += 3) {
          const a = I[k] * 3, b = I[k + 1] * 3, d = I[k + 2] * 3;
          const x0 = P[a], z0 = P[a + 2], x1 = P[b], z1 = P[b + 2], x2 = P[d], z2 = P[d + 2];
          const den = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2);
          const l0 = ((z1 - z2) * (x - x2) + (x2 - x1) * (z - z2)) / den;
          const l1 = ((z2 - z0) * (x - x2) + (x0 - x2) * (z - z2)) / den;
          const l2 = 1 - l0 - l1;
          if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
          const h = l0 * P[a + 1] + l1 * P[b + 1] + l2 * P[d + 1];
          if (Number.isNaN(best) || Math.abs(h - y) < Math.abs(best - y)) best = h;
        }
        return best;
      };
      for (const e of g.edges) {
        for (let k = 1; k < e.points.length; k++) {
          const a = e.points[k - 1], b = e.points[k];
          for (let s = 0; s <= 1; s += 0.25) {
            const x = a.x + s * (b.x - a.x), y = a.y + s * (b.y - a.y), z = a.z + s * (b.z - a.z);
            // within 0.3 m of the profile: near a junction the surface blends the profiles of the roads that meet, and at a
            // sharp grade break (this bridge's hump) each segment's grade runs on a little past the break
            expect(Math.abs(y - below(x, y, z)), `edge ${e.id} point ${k} s ${s} at (${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)}) mesh ${below(x, y, z).toFixed(3)} layer ${e.layer}`).toBeLessThanOrEqual(0.3);
          }
        }
      }
    }
  });

  it('4-way junction on a 10 % slope: ribbons and the junction fan meet within 0.08 m; the mesh follows surfaceHeight', () => {
    // east-west climbs 10 % (heights -20 .. +20 m), north-south runs level along the slope
    const g = graphOf(
      { 1: [-200, 0], 2: [0, 0], 3: [200, 0], 4: [0, -200], 5: [0, 200] },
      [{ id: 1, nodes: [1, 2, 3] }, { id: 2, nodes: [4, 2, 5] }],
      { 1: Array.from({ length: 21 }, (_, i) => -20 + 2 * i), 2: [0, 0] },
    );
    const ew = g.edges.find((e) => e.points.some((p) => p.x > 100))!;
    expect(Math.abs(yOn(ew, 50, 0) - 5)).toBeLessThan(0.3);
    const c = buildCorridor(g, { layered: true });
    const at = meshAt(c);
    let worst = 0, off = 0;
    for (let r = 0.25; r <= 20; r += 0.5) {
      for (let a = 0; a < 360; a += 5) {
        const x = r * Math.cos((a * Math.PI) / 180), z = r * Math.sin((a * Math.PI) / 180);
        const hs = at(x, z);
        if (hs.length === 0) continue;
        worst = Math.max(worst, Math.max(...hs) - Math.min(...hs));
        const sh = c.surfaceHeight({ x, y: hs[0] + 0.5, z });
        if (c.contains({ x, y: hs[0] + 0.5, z })) for (const h of hs) off = Math.max(off, Math.abs(h - sh!));
      }
    }
    // pieces meet within the seam limit (0.08 m); the mesh stays within 0.15 m of surfaceHeight (the real-data limit:
    // vertices and lines follow it within 0.05 m, a triangle's inside can miss the junction blend's curvature a little more)
    console.log(`4-way junction: largest step ${worst.toFixed(3)} m, mesh vs surfaceHeight ${off.toFixed(3)} m`);
    expect(worst).toBeLessThan(0.08);
    expect(off).toBeLessThan(0.15);
    // the arms keep their own grades past the junction
    expect(Math.abs(c.surfaceHeight({ x: 60, y: 7, z: 0 })! - yOn(ew, 60, 0))).toBeLessThan(0.05);
    expect(Math.abs(c.surfaceHeight({ x: 0, y: 1, z: 60 })!)).toBeLessThan(0.05);
  });

  it('two layers side by side at the same height are one road; 3 m apart they keep their walls', () => {
    const make = (dy: number): Corridor => buildCorridor(graphOf(
      { 1: [-100, 0], 2: [100, 0], 3: [-100, 4], 4: [100, 4] },
      [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [3, 4], layer: 1 }],
      { 1: [0, 0], 2: [dy, dy] },
    ), { layered: true });
    const crossed = (c: Corridor, x: number): boolean => {
      for (let k = 0; k < c.walls.length / 4; k++) if (crossesWall(c, k, x, -2, x, 6)) return true;
      return false;
    };
    const flat = make(0);
    for (const x of [-50, 0, 50]) {
      expect(crossed(flat, x), `x ${x}`).toBe(false);
      for (let z = -2; z <= 6; z += 0.5) expect(flat.contains({ x, y: 0.8, z }), `x ${x} z ${z}`).toBe(true);
    }
    const apart = make(3);
    for (const x of [-50, 0, 50]) expect(crossed(apart, x), `x ${x}`).toBe(true);
  });

  it('is replayable: two builds give identical output', () => {
    const a = buildCorridor(ramp(), { layered: true });
    const b = buildCorridor(ramp(), { layered: true });
    expect(b.walls).toEqual(a.walls);
    expect(b.wallY).toEqual(a.wallY);
    expect(b.polygonLayer).toEqual(a.polygonLayer);
    expect(b.surface().positions).toEqual(a.surface().positions);
    expect(b.surface().indices).toEqual(a.surface().indices);
  });

  it('without layered, a graph with heights gives the same polygons and walls as before (all layers in one union)', () => {
    const g = overpass();
    const c = buildCorridor(g);
    expect(c.polygonLayer.every((l) => l === 0)).toBe(true);
    // the flat corridor ignores p.y and joins the two roads under the bridge
    expect(c.contains({ x: 4.5, y: 0.8, z: 0 })).toBe(true);
    expect(c.nearestValidPose({ x: 0, y: 30, z: 2 }).position.y).toBe(1);
    // negative margin expands outward by |margin|
    expect(c.contains({ x: 3.8, y: 0, z: 50 })).toBe(false);
    expect(c.contains({ x: 3.8, y: 0, z: 50 }, -0.5)).toBe(true);
    expect(c.contains({ x: 4.2, y: 0, z: 50 }, -0.5)).toBe(false);
  });

  it('negative margin expands layered contains outward, and surfaceHeight prefers the surface underneath p.y', () => {
    const g = overpass();
    const c = buildCorridor(g, { layered: true });
    // 0.3 m outside the lower road edge (half-width 3.5 m) -> inside with -0.5 margin, outside with 0 or beyond 0.5
    expect(c.contains({ x: 3.8, y: 0.8, z: 50 })).toBe(false);
    expect(c.contains({ x: 3.8, y: 0.8, z: 50 }, -0.5)).toBe(true);
    expect(c.contains({ x: 4.2, y: 0.8, z: 50 }, -0.5)).toBe(false);
    // Two overlapping roads 1.3 m apart vertically: a car at y = 0.87 (on the lower deck at 0) is closer to 1.3
    // than to 0, yet surfaceHeight must pick 0 (the surface underneath the car).
    const stacked = buildCorridor(graphOf(
      { 1: [-100, 0], 2: [100, 0], 3: [-100, 2], 4: [100, 2] },
      [{ id: 1, nodes: [1, 2], layer: 0 }, { id: 2, nodes: [3, 4], layer: 0 }],
      { 1: [0, 0], 2: [1.3, 1.3] },
    ), { layered: true });
    expect(stacked.surfaceHeight({ x: 0, y: 0.87, z: 1 })).toBeCloseTo(0, 2);
    expect(stacked.surfaceHeight({ x: 0, y: 2.15, z: 1 })).toBeCloseTo(1.3, 2);
  });
  it('a node whose edges all leave backwards is a dead end too: the pose there faces away from it (Olympia start, review P2)', () => {
    // two roads meet at node 1 and both run south: nothing leaves node 1 northwards
    const g = graphOf({ 1: [0, 0], 2: [-20, 200], 3: [20, 200] }, [{ id: 10, nodes: [2, 1] }, { id: 11, nodes: [1, 3] }], {
      10: new Array(11).fill(0), 11: new Array(11).fill(0),
    });
    const c = buildCorridor(g, { layered: true });
    for (const z of [0.5, 2, 5]) {
      for (const x of [-0.5, 0.5]) {
        const r = c.nearestValidPose({ x, y: 0, z }).rotation;
        const h = -2 * Math.atan2(r.y, r.w);
        expect(-Math.cos(h), `pose at (${x}, ${z}) faces south, away from the end`).toBeGreaterThan(0.5);
      }
    }
  });
  it('a region gets the triangles of a sharp-turn miter filed in the next region, without building that one (review PR12 round 4 finding 1)', () => {
    // 21 m wide road (6 lanes) turning 120 degrees at x = -16, 16 m west of the region seam x = 0: the outer miter
    // reaches 2 x half-width = 21.6 m east, to x = 5.6, but the bounding box of the centre line + half-width + 4 m stops at -1.5.
    // A short road at x = 300 to 600 makes region (0, 0) exist.
    const g = graphOf(
      { 1: [-16, 0], 2: [-16 - 200 * Math.cos(Math.PI / 6), -100], 3: [-16 - 200 * Math.cos(Math.PI / 6), 100], 4: [300, 0], 5: [600, 0] },
      [{ id: 10, nodes: [2, 1, 3], lanes: 6 }, { id: 11, nodes: [4, 5] }],
      { 10: new Array(21).fill(0), 11: new Array(16).fill(0) },
    );
    expect(g.edges.find((e) => e.width === 21)).toBeTruthy();
    const c = buildCorridor(g, { layered: true });
    const reg = c.region!(0, 0)!;
    expect(reg).toBeTruthy();
    const inTri = (P: Float32Array, I: Uint32Array, x: number, z: number): boolean => {
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, d] = [I[t], I[t + 1], I[t + 2]].map((v) => [P[v * 3], P[v * 3 + 2]]);
        const s1 = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
        const s2 = (d[0] - b[0]) * (z - b[1]) - (d[1] - b[1]) * (x - b[0]);
        const s3 = (a[0] - d[0]) * (z - d[1]) - (a[1] - d[1]) * (x - d[0]);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
      }
      return false;
    };
    // 2 m east of the seam, on the miter: the road surface is there, so region (0, 0) must hold a triangle over it
    expect(inTri(reg.positions, reg.indices, 2, 0) || inTri(reg.overlap!.positions, reg.overlap!.indices, 2, 0)).toBe(true);
  });
});

// P10 (playtest city-underpasses, N Maple St in Spokane and an I-405 ramp in Portland): the roads were compared only at
// their closest spot; where that was level, a spot farther on with 6 m between them made a bank that rolled the car.
describe('roads of one layer that start level and drift apart in height', () => {
  it('get surfaces of their own, so neither road banks toward the other', () => {
    const g = graphOf(
      { 1: [0, -200], 2: [0, 200], 3: [8.5, 180], 4: [10, 0], 5: [10, -150] },
      [{ id: 1, nodes: [1, 2] }, { id: 2, nodes: [3, 4, 5] }],
      { 1: Array.from({ length: 21 }, () => 0), 2: Array.from({ length: 18 }, (_, i) => Math.min(6, i * 0.7)) },
    );
    const c = buildCorridor(g, { layered: true });
    const low = g.edges.findIndex((e) => e.points[0].x < 1 && e.points[0].z < -100);
    expect(Math.abs(yOn(g.edges[low === 0 ? 1 : 0], 10, 0) - yOn(g.edges[low], 0, 0))).toBeGreaterThan(4); // the test's own premise
    for (const z of [-60, -30, 0, 20]) {
      const across = [-3.3, -1.5, 0, 1.5, 3.3].map((x) => c.surfaceHeight({ x, y: 0, z }, c.edgeGroup[low])!);
      expect(Math.max(...across) - Math.min(...across), `cross-section at z ${z}: ${across.map((v) => v.toFixed(2))}`).toBeLessThan(0.1);
    }
    expect(new Set(c.edgeGroup).size).toBe(2);
  });
});

describe('roads packed close together at different heights (city-underpasses, PR #12)', () => {
  // I-405 ramp under NW Glisan St, Portland: two roads of one layer, 7 m apart in height, on both sides of the ramp
  it('the gap between two roads of one layer does not lift the road of another layer between them', () => {
    const g = graphOf(
      { 1: [0, 0], 2: [0, 60], 3: [5.3, 0], 4: [5.3, 60], 5: [-8, 0], 6: [-8, 60] },
      [{ id: 10, nodes: [1, 2] }, { id: 11, nodes: [3, 4], layer: 1 }, { id: 12, nodes: [5, 6], layer: 1 }],
      { 10: [17.5, 17.5, 17.5, 17.5], 11: [16.6, 16.6, 16.6, 16.6], 12: [23.3, 23.3, 23.3, 23.3] },
    );
    const c = buildCorridor(g, { layered: true });
    for (let x = -3; x <= 3; x += 0.1) {
      const y = c.surfaceHeight({ x, y: 0, z: 30 }, c.edgeGroup[0])!;
      expect(y, `x ${x.toFixed(1)}`).toBeLessThan(17.55);
      expect(y, `x ${x.toFixed(1)}`).toBeGreaterThan(16.55);
    }
  });

  // I-5 north of Seattle: a way cut in two where the grade changes from 1 to 9 % dipped 0.3 m before the cut and kicked
  // the car up after it; the same where a bridge (its own layer) starts
  it.each([0, 1])('where a road goes on into the next edge (layer %i) the surface follows the profile', (layer) => {
    const g = graphOf(
      { 1: [0, 0], 2: [0, 60], 3: [0, 120] },
      [{ id: 10, nodes: [1, 2], lanes: 4, highway: 'motorway' }, { id: 11, nodes: [2, 3], lanes: 4, highway: 'motorway', layer }],
      { 10: [10, 10, 10, 10], 11: [10, 11.8, 13.6, 15.4] },
    );
    const c = buildCorridor(g, { layered: true });
    for (let z = 40; z <= 80; z++) {
      const i = z < 60 ? 0 : 1;
      expect(Math.abs(c.surfaceHeight({ x: 0, y: 0, z }, c.edgeGroup[i])! - yOn(g.edges[i], 0, z)), `z ${z}`).toBeLessThan(0.08);
    }
  });

  // I-5 ramps at I-90: a ramp of a higher layer climbs 3 m beside another one, its edge in that one's lane
  const beside = (layer: number, gap: number): RoadGraph => graphOf(
    { 1: [0, 0], 2: [0, 200], 3: [gap, 20], 4: [gap, 180] },
    [{ id: 10, nodes: [1, 2] }, { id: 11, nodes: [3, 4], layer }],
    { 10: Array(11).fill(10), 11: Array(9).fill(11.5) },
  );
  it('the lower road moves away from a deck edge in its lane, its ends stay', () => {
    const e = beside(1, 3.8).edges[0]; // 7 m wide: the deck edge is 0.3 m from the centre line, 1.3 m is wanted
    const mid = e.points.filter((p) => p.z > 60 && p.z < 140);
    expect(mid.length).toBeGreaterThan(2);
    for (const p of mid) expect(p.x).toBeCloseTo(-1, 1);
    expect(e.points[0].x).toBeCloseTo(0, 3);
    expect(e.points[e.points.length - 1].x).toBeCloseTo(0, 3);
  });
  it('no move on the same layer, with room enough, or when more than 1.5 m is missing', () => {
    for (const g of [beside(0, 3.8), beside(1, 5), beside(1, 2.5)]) for (const p of g.edges[0].points) expect(p.x).toBeCloseTo(0, 3);
  });
});
