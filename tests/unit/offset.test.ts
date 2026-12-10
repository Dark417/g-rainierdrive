import { describe, expect, it } from 'vitest';
import { offsetPolyline, ribbon } from '../../src/engine/world';
import type { Vec3 } from '../../src/engine/sim';

const v = (x: number, z: number): Vec3 => ({ x, y: 0, z });

function distToSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

function distToPolyline(p: Vec3, line: Vec3[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) best = Math.min(best, distToSegment(p, line[i], line[i + 1]));
  return best;
}

describe('offsetPolyline', () => {
  it('d > 0 is the left of travel: heading east (+x) the offset goes north (-z)', () => {
    const out = offsetPolyline([v(0, 0), v(10, 0)], 2);
    expect(out.every((p) => p.z === -2 && p.y === 0)).toBe(true);
    const north = offsetPolyline([v(0, 0), v(0, -10)], 2); // heading north: left is west
    expect(north.every((p) => p.x === -2)).toBe(true);
  });

  it('drops consecutive points closer than 0.05 m', () => {
    expect(offsetPolyline([v(0, 0), v(0.01, 0), v(10, 0)], 1)).toHaveLength(2);
  });

  it('straight line: every offset point is |d| from the source line', () => {
    const line = [v(0, 0), v(3, 4), v(6, 8), v(9, 12)];
    for (const d of [1.5, -2.25]) {
      const out = offsetPolyline(line, d);
      expect(out).toHaveLength(4);
      for (const p of out) expect(Math.abs(distToPolyline(p, line) - Math.abs(d))).toBeLessThan(1e-6);
    }
  });

  it('90 degree corner: miter point on the diagonal, |d| from both segments', () => {
    const line = [v(0, 0), v(10, 0), v(10, -10)]; // east, then a left turn to the north
    for (const d of [2, -2]) {
      const out = offsetPolyline(line, d);
      expect(out).toHaveLength(3);
      const m = out[1];
      expect(Math.abs(m.x - 10)).toBeCloseTo(Math.abs(m.z), 9); // on the diagonal through the corner
      expect(m.x - 10).toBeCloseTo(-d, 9);
      expect(m.z).toBeCloseTo(-d, 9);
      // distance to the lines carrying each segment
      expect(Math.abs(m.z - 0)).toBeCloseTo(Math.abs(d), 9);
      expect(Math.abs(m.x - 10)).toBeCloseTo(Math.abs(d), 9);
    }
  });

  it('170 degree hairpin: bevel, every point within 2|d| of the source line', () => {
    const a = (170 * Math.PI) / 180;
    const line = [v(0, 0), v(50, 0), v(50 + 50 * Math.cos(a), -50 * Math.sin(a))];
    for (const d of [3, -3]) {
      const out = offsetPolyline(line, d);
      expect(out).toHaveLength(4); // bevel: two points at the corner
      for (const p of out) expect(distToPolyline(p, line)).toBeLessThanOrEqual(2 * Math.abs(d) + 1e-9);
    }
  });

  it('zigzag: output point count <= input count x 2', () => {
    const line = Array.from({ length: 21 }, (_, i) => v(i, (i % 2) * 10));
    for (const d of [1, -1]) expect(offsetPolyline(line, d).length).toBeLessThanOrEqual(line.length * 2);
  });
});

describe('ribbon', () => {
  it('is left offset + reversed right offset, first point not repeated', () => {
    const r = ribbon([v(0, 0), v(10, 0)], 3);
    expect(r).toEqual([v(0, -3), v(10, -3), v(10, 3), v(0, 3)]);
  });
});
