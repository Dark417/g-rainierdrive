// Fix #20: the corridor scene loads in under 5 s (P1 acceptance). The road surface is drawn in parts, because triangulating
// one polygon with 1,200 holes took 0.7 s; the parts must cover exactly the road, on the real Seattle loop.
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core';
import type { Vec3 } from '../../src/engine/sim';
import { roadWorld } from '../../src/games/rainier-drive';

const EDGE = 0.1; // m; rings are simplified, so a point this close to an edge may fall on either side

function inRing(ring: Vec3[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x)) odd = !odd;
  }
  return odd;
}
const inPolygon = (poly: Vec3[][], x: number, z: number): boolean => inRing(poly[0], x, z) && !poly.slice(1).some((h) => inRing(h, x, z));

describe('the flat corridor, drawn in parts', () => {
  const { corridor, graph } = roadWorld();
  const parts = corridor.drawPolygons!();

  it('cuts the one polygon of the whole city into parts with few holes', () => {
    expect(Math.max(...corridor.polygons.map((p) => p.length - 1))).toBeGreaterThan(1000);
    // the bridges from the outline to the holes cost (holes x points): 52 million for the whole polygon
    const work = (list: Vec3[][][]) => list.reduce((sum, p) => sum + (p.length - 1) * p.reduce((n, r) => n + r.length, 0), 0);
    expect(work(parts)).toBeLessThan(work(corridor.polygons) / 5);
  });

  it('covers the road and nothing else; contains() agrees with the polygons', () => {
    const rng = createRng(20);
    const boxes = parts.map((p) => ({ p, x0: Math.min(...p[0].map((v) => v.x)), x1: Math.max(...p[0].map((v) => v.x)), z0: Math.min(...p[0].map((v) => v.z)), z1: Math.max(...p[0].map((v) => v.z)) }));
    let on = 0, off = 0;
    for (let i = 0; i < 3000; i++) {
      const e = graph.edges[Math.floor(rng() * graph.edges.length)];
      const at = e.points[Math.floor(rng() * e.points.length)];
      const p = { x: at.x + (rng() - 0.5) * 60, y: 0, z: at.z + (rng() - 0.5) * 60 };
      const inside = corridor.contains(p, 0);
      if (i < 600) expect(corridor.polygons.some((poly) => inPolygon(poly, p.x, p.z)), `contains at ${p.x}, ${p.z}`).toBe(inside);
      if (inside !== corridor.contains(p, inside ? EDGE : -EDGE)) continue;
      const drawn = boxes.some((b) => p.x >= b.x0 && p.x <= b.x1 && p.z >= b.z0 && p.z <= b.z1 && inPolygon(b.p, p.x, p.z));
      expect(drawn, `road drawn at ${p.x}, ${p.z}`).toBe(inside);
      if (inside) on++; else off++;
    }
    expect(on).toBeGreaterThan(500);
    expect(off).toBeGreaterThan(500);
  });
});
