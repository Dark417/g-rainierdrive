// P2-1: the committed road heights (data/loop-heights.json) cover every way with sane values.
import { describe, expect, it } from 'vitest';
import heights from '../../data/loop-heights.json';
import roads from '../../data/loop-roads.json';
import { createEnu } from '../../src/engine/geo';

const H = heights as unknown as { meta: { step: number }; ways: Record<string, number[]> };
const R = roads as unknown as { meta: { origin: [number, number] }; nodes: Record<string, [number, number]>; ways: { id: number; nodes: number[] }[] };
const enu = createEnu({ lat: R.meta.origin[0], lon: R.meta.origin[1] });
const local = (n: number) => enu.toLocal({ lat: R.nodes[String(n)][0], lon: R.nodes[String(n)][1] });

function length(nodes: number[]): number {
  let s = 0;
  for (let i = 1; i < nodes.length; i++) { const a = local(nodes[i - 1]), b = local(nodes[i]); s += Math.hypot(b.x - a.x, b.z - a.z); }
  return s;
}

/** Heights (m) of the ways that have a node within `r` m of (x, z), at that node's index (clamped to the samples). */
function near(lat: number, lon: number, r: number): number[] {
  const c = enu.toLocal({ lat, lon });
  const out: number[] = [];
  for (const w of R.ways) w.nodes.forEach((n, i) => {
    const p = local(n);
    if (Math.hypot(p.x - c.x, p.z - c.z) <= r) out.push(H.ways[w.id][Math.min(i, H.ways[w.id].length - 1)] / 10);
  });
  return out;
}

describe('data/loop-heights.json', () => {
  it('uses a 20 m step', () => expect(H.meta.step).toBe(20));

  it('has samples for every way, floor(length / 20) + 2 give or take one', () => {
    for (const w of R.ways) {
      const s = H.ways[w.id];
      expect(s, `way ${w.id}`).toBeDefined();
      expect(Math.abs(s.length - (Math.floor(length(w.nodes) / 20) + 2)), `way ${w.id}`).toBeLessThanOrEqual(1);
    }
  });

  it('keeps every sample an integer between -20 and 250 m', () => {
    for (const s of Object.values(H.ways)) for (const v of s) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(-200);
      expect(v).toBeLessThanOrEqual(2500);
    }
  });

  it('puts the roads by the Space Needle at 20 to 60 m', () => {
    const h = near(47.6205, -122.3493, 150);
    expect(h.length).toBeGreaterThan(5);
    for (const v of h) { expect(v).toBeGreaterThan(20); expect(v).toBeLessThan(60); }
  });

  it('puts the roads by the SeaTac terminal at 90 to 140 m', () => {
    const h = near(47.4447, -122.3022, 200);
    expect(h.length).toBeGreaterThan(5);
    for (const v of h) { expect(v).toBeGreaterThan(90); expect(v).toBeLessThan(140); }
  });
});
