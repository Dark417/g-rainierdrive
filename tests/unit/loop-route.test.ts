import { describe, expect, it } from 'vitest';
import { LOOP_VIA, buildLoopLegs, roadWorld } from '../../src/games/rainier-drive/roads';
import { game } from '../../src/games/rainier-drive';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('official loop route', () => {
  const { enu, graph } = roadWorld();

  it('routes every leg between via points', () => {
    // buildLoopLegs throws "loop leg i -> i+1 cannot route (via ...)" naming the two via points.
    expect(buildLoopLegs()).toHaveLength(LOOP_VIA.length - 1);
  });

  it('is closed, dense and 35 to 60 km long', () => {
    const pts = game.routes.loop.map((p) => enu.toLocal(p));
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = dist(pts[i - 1], pts[i]);
      expect(d, `gap before point ${i}`).toBeLessThanOrEqual(50.01);
      length += d;
    }
    expect(dist(pts[0], pts[pts.length - 1])).toBeLessThan(50);
    expect(length).toBeGreaterThan(35_000);
    expect(length).toBeLessThan(60_000);
  });

  it('runs along I 5, SR 518, SR 509, SR 99 and Alaskan Way', () => {
    const seen = new Set<string>();
    for (const p of game.routes.loop) {
      const e = graph.nearestEdge(enu.toLocal(p)).edge;
      for (const r of e.ref.split(';')) seen.add(r.trim());
      seen.add(e.name);
    }
    for (const want of ['I 5', 'SR 518', 'SR 509', 'SR 99', 'Alaskan Way']) expect(seen.has(want), want).toBe(true);
  });

  it('has the teleports', () => {
    for (const name of ['spaceNeedle', 'seatac', 'i5']) expect(game.teleports[name]).toBeDefined();
  });
});
