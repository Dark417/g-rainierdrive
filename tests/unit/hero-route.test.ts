// P10-F10-T1: the hero route Space Needle to Paradise: one connected drive, by I-5, with lanes mostly from OSM.
import { describe, expect, it } from 'vitest';
import { TELEPORTS, cityWorld, game } from '../../src/games/rainier-drive';
import local from '../../data/local-roads.json';
import loop from '../../data/loop-roads.json';
import or from '../../data/or-roads.json';
import rainier from '../../data/rainier-roads.json';
import wa from '../../data/wa-roads.json';

describe('hero route (P10-F10-T1)', () => {
  it('runs from the city over I-5 to Paradise without a gap; nine tenths of it has its lanes from OSM', () => {
    const { enu, graph } = cityWorld();
    const pts = game.routes.hero.map((p) => enu.toLocal(p));
    const near = (p: { x: number; z: number }, t: 'spaceNeedle' | 'paradise'): number => {
      const q = enu.toLocal(TELEPORTS[t]);
      return Math.hypot(p.x - q.x, p.z - q.z);
    };
    expect(near(pts[0], 'spaceNeedle')).toBeLessThan(500);
    expect(near(pts[pts.length - 1], 'paradise')).toBeLessThan(500);

    // edges whose lane count is an estimate, by the nodes they join: ways are split where another way shares a node, as in buildRoadGraph
    const ways = [loop, rainier, wa, or, local].flatMap((d) => d.ways);
    const uses = new Map<number, number>();
    for (const w of ways) for (const n of w.nodes) uses.set(n, (uses.get(n) ?? 0) + 1);
    const guessed = new Set<string>();
    let pieces = 0;
    for (const w of ways) {
      if (w.lanes !== null) continue;
      for (let i = 1, start = 0; i < w.nodes.length; i++) {
        if (i < w.nodes.length - 1 && uses.get(w.nodes[i])! < 2) continue;
        guessed.add(`${w.nodes[start]},${w.nodes[i]}`);
        start = i;
        pieces++;
      }
    }
    expect(graph.edges.filter((e) => guessed.has(`${e.from},${e.to}`)).length).toBeGreaterThanOrEqual(pieces); // every one is found again
    let total = 0, guess = 0, i5 = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      expect(d).toBeLessThan(51);
      const { edge, dist } = graph.nearestEdge({ x: (a.x + b.x) / 2, y: 0, z: (a.z + b.z) / 2 }, { planar: true });
      expect(dist).toBeLessThan(1); // on a road, not across a gap
      expect(edge.lanes).toBeGreaterThanOrEqual(1);
      expect(edge.width).toBeGreaterThanOrEqual(5.5);
      total += d;
      if (edge.ref.includes('I 5')) i5 += d;
      if (guessed.has(`${edge.from},${edge.to}`)) guess += d;
    }
    console.log(`hero route ${(total / 1000).toFixed(1)} km, ${(i5 / 1000).toFixed(1)} km of I-5, lanes estimated on ${(guess / 1000).toFixed(2)} km`);
    expect(total).toBeGreaterThan(140_000);
    expect(total).toBeLessThan(190_000);
    expect(i5).toBeGreaterThan(15_000);
    expect(guess / total).toBeLessThan(0.1);
  }, 120_000);
});
