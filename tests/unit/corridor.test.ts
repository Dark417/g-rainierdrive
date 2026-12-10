import { describe, expect, it } from 'vitest';
import { buildCorridor, type RoadEdge, type RoadGraph } from '../../src/engine/world';
import type { Vec3 } from '../../src/engine/sim';
import { game, roadWorld } from '../../src/games/rainier-drive';

const v = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const W = 7;
const HALF = W / 2;

/** A tiny graph: each edge is [from, to, points]; nodes are taken from the edge ends. */
function graphOf(edges: [number, number, Vec3[]][]): RoadGraph {
  const nodes = new Map<number, { id: number; pos: Vec3 }>();
  const list: RoadEdge[] = edges.map(([from, to, points], id) => {
    nodes.set(from, { id: from, pos: points[0] });
    nodes.set(to, { id: to, pos: points[points.length - 1] });
    return { id, from, to, points, name: '', ref: '', highway: 'residential', lanes: 2, oneway: false, width: W, bridge: false, tunnel: false, covered: false };
  });
  return {
    nodes,
    edges: list,
    nearestEdge: () => {
      throw new Error('not used');
    },
    nearestNode: () => 0,
    route: () => [],
  };
}

function wallSegments(walls: Float32Array): { ax: number; az: number; bx: number; bz: number }[] {
  const out = [];
  for (let i = 0; i < walls.length; i += 4) out.push({ ax: walls[i], az: walls[i + 1], bx: walls[i + 2], bz: walls[i + 3] });
  return out;
}

function distToSeg(p: Vec3, s: { ax: number; az: number; bx: number; bz: number }): number {
  const dx = s.bx - s.ax;
  const dz = s.bz - s.az;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - s.ax) * dx + (p.z - s.az) * dz) / l2));
  return Math.hypot(p.x - s.ax - t * dx, p.z - s.az - t * dz);
}

// All synthetic cases sit well inside one 500 m union cell.
const C = v(250, 250);

describe('buildCorridor on synthetic junctions', () => {
  it('T junction: the centre is inside and no wall is closer than half-width - 0.1 m', () => {
    const c = buildCorridor(
      graphOf([
        [1, 0, [v(150, 250), C]],
        [0, 2, [C, v(350, 250)]],
        [0, 3, [C, v(250, 350)]],
      ]),
    );
    expect(c.contains(C)).toBe(true);
    const nearest = Math.min(...wallSegments(c.walls).map((s) => distToSeg(C, s)));
    expect(nearest).toBeGreaterThanOrEqual(HALF - 0.1);
    expect(c.contains(v(250, 340), 1)).toBe(true);
    expect(c.contains(v(250, 240))).toBe(false); // across the through road from the stem
  });

  it('crossroads: each outer corner is outside, each arm inside', () => {
    const c = buildCorridor(
      graphOf([
        [0, 1, [C, v(350, 250)]],
        [0, 2, [C, v(150, 250)]],
        [0, 3, [C, v(250, 350)]],
        [0, 4, [C, v(250, 150)]],
      ]),
    );
    const k = HALF + 1;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      expect(c.contains(v(C.x + sx * k, C.z + sz * k)), `corner ${sx},${sz}`).toBe(false);
      expect(c.contains(v(C.x + sx * 50, C.z), 1)).toBe(true);
      expect(c.contains(v(C.x, C.z + sz * 50), 1)).toBe(true);
    }
    expect(c.contains(C, HALF - 0.1)).toBe(true);
  });

  it('two overlapping parallel ribbons give one polygon with no wall in the middle', () => {
    const c = buildCorridor(
      graphOf([
        [0, 1, [v(150, 250), v(350, 250)]],
        [2, 3, [v(150, 252), v(350, 252)]],
      ]),
    );
    expect(c.polygons.length).toBe(1);
    expect(c.polygons[0].length).toBe(1);
    for (const s of wallSegments(c.walls)) {
      const mx = (s.ax + s.bx) / 2;
      const mz = (s.az + s.bz) / 2;
      if (mx > 155 && mx < 345) expect(Math.abs(mz - 251), `wall at ${mx}, ${mz}`).toBeGreaterThan(HALF + 0.5);
    }
    expect(c.contains(v(250, 251), 3)).toBe(true);
  });

  it('a bend between two edges has no notch on its outer side', () => {
    const c = buildCorridor(
      graphOf([
        [1, 0, [v(150, 250), C]],
        [0, 2, [C, v(250, 150)]],
      ]),
    );
    // Outer corner of the 90-degree turn (east then north): just past the node to the south-east.
    expect(c.contains(v(C.x + HALF * 0.6, C.z + HALF * 0.6))).toBe(true);
    // The patch is a 12-gon: its sides sit HALF * cos(15 deg) from the node.
    expect(c.contains(C, HALF * Math.cos(Math.PI / 12) - 0.1)).toBe(true);
  });

  it('self-intersecting ribbons (closed loop edge, tight kink) union without error and cover their centre lines', () => {
    const loop = [C, v(270, 200), v(300, 190), v(310, 220), v(285, 240), C];
    const kink = [v(100, 100), v(110, 100), v(100.5, 101), v(112, 103)];
    const c = buildCorridor(
      graphOf([
        [0, 0, loop],
        [0, 1, [C, v(250, 350)]],
        [2, 3, kink],
      ]),
    );
    for (const p of [...loop, ...kink.slice(1, -1)]) expect(c.contains(p), `${p.x}, ${p.z}`).toBe(true);
    expect(c.contains(v(285, 215))).toBe(false); // the island inside the loop stays outside
  });
});

describe('buildCorridor on the real data', () => {
  const { enu, graph } = roadWorld();

  it('builds in < 1500 ms with < 40000 wall segments; every loop point and centre-line vertex is inside', () => {
    const t0 = performance.now();
    const c = buildCorridor(graph);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(c.walls.length / 4).toBeLessThan(40_000);
    for (const p of game.routes.loop) expect(c.contains(enu.toLocal(p))).toBe(true);

    // Dead-end vertices sit on the end cap (the wall), so they are skipped.
    const degree = new Map<number, number>();
    for (const e of graph.edges) for (const n of [e.from, e.to]) degree.set(n, (degree.get(n) ?? 0) + 1);
    let outside = 0;
    for (const e of graph.edges) {
      e.points.forEach((p, i) => {
        const end = i === 0 ? e.from : i === e.points.length - 1 ? e.to : undefined;
        if (end !== undefined && degree.get(end) === 1) return;
        if (!c.contains(p)) outside++;
      });
    }
    expect(outside).toBe(0);
  });

  it('nearestValidPose lands on the road with 1 m to spare, facing along the edge', () => {
    const c = roadWorld().corridor;
    for (const p of [v(0, 0), v(3000, 8000), v(-2000, 500), v(5000, 20000)]) {
      const pose = c.nearestValidPose(p);
      expect(c.contains(pose.position, 1)).toBe(true);
      expect(pose.position.y).toBe(1);
      expect(Math.hypot(pose.rotation.y, pose.rotation.w)).toBeCloseTo(1, 9);
    }
  });
});
