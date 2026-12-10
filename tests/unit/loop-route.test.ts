// Task P1-4 on the synthetic fixture tests/fixtures/mini-roads.json (not OSM): buildLoopRoute makes a closed, dense
// loop inside the corridor through the via points, and a leg without a path fails naming its two via points.
// The real-data cases (35 to 60 km, the four highways) are owed until data/loop-roads.json exists (P1-2).
import { describe, expect, it } from 'vitest';
import type { LoopRoadsJson } from '../../src/engine/world';
import { buildLoopRoute, createRoadWorld, ORIGIN } from '../../src/games/rainier-drive';
import mini from '../fixtures/mini-roads.json';

const data = mini as unknown as LoopRoadsJson;
const world = createRoadWorld(data);
const L = (x: number, z: number) => world.enu.toLatLon({ x, y: 0, z });
/** Fixture loop, clockwise on the map: grid, I 5 south (dual carriageway), SR 518 west, ramp, SR 509 north, Alaskan Way. */
const VIA = [ORIGIN, L(380, 1500), L(0, 2810), L(-400, 1500), L(-300, 250)];

describe('buildLoopRoute on the synthetic fixture (P1-4)', () => {
  it('is closed, dense, inside the corridor, about 7 km, and uses the fixture highways', () => {
    const loop = buildLoopRoute(world, VIA);
    const pts = loop.map((p) => world.enu.toLocal(p));
    let length = 0;
    const seen = new Set<string>();
    for (let i = 0; i < pts.length; i++) {
      expect(world.corridor.contains(pts[i]), `route point ${i} inside the corridor`).toBe(true);
      if (i > 0) {
        const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
        expect(d, `gap before route point ${i}`).toBeLessThanOrEqual(50 + 1e-6);
        length += d;
      }
      const e = world.graph.nearestEdge(pts[i]).edge;
      seen.add(e.ref);
      seen.add(e.name);
    }
    expect(Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z)).toBeLessThan(0.01);
    // by hand: 400 grid + 424 connector + 1001 + 1675 + 1674 + 1284 + 540 = 6998 m
    expect(length).toBeGreaterThan(6900);
    expect(length).toBeLessThan(7100);
    for (const want of ['I 5', 'SR 518', 'SR 509', 'Alaskan Way']) expect(seen.has(want), want).toBe(true);
    // the southbound carriageway (x = 390), never the northbound one (x = 410)
    expect(pts.some((p) => Math.abs(p.x - 390) < 1 && p.z > 700 && p.z < 2300)).toBe(true);
    expect(pts.some((p) => Math.abs(p.x - 410) < 1 && p.z > 700 && p.z < 2300)).toBe(false);
  });

  it('a via point with no path throws, naming the leg', () => {
    const island: LoopRoadsJson = structuredClone(data);
    const a = world.enu.toLatLon({ x: 3000, y: 0, z: 0 });
    const b = world.enu.toLatLon({ x: 3000, y: 0, z: -200 });
    island.nodes['1'] = [a.lat, a.lon];
    island.nodes['2'] = [b.lat, b.lon];
    island.ways.push({ ...island.ways[0], id: 1, name: 'Island St', nodes: [1, 2] });
    const w = createRoadWorld(island);
    expect(() => buildLoopRoute(w, [VIA[0], VIA[1], a, VIA[3]])).toThrow(/no path from via 1 \(.*\) to via 2 \(/);
  });
});
