import { describe, expect, it } from 'vitest';
import { buildMultipolygons } from '../../tools/lib/multipolygon';

const P = (lat: number, lon: number) => ({ lat, lon });

describe('buildMultipolygons', () => {
  it('joins an outer split across two ways (one reversed)', () => {
    const r = buildMultipolygons([
      { role: 'outer', geometry: [P(0, 0), P(0, 10), P(10, 10)] },
      { role: 'outer', geometry: [P(0, 0), P(10, 0), P(10, 10)] },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].outer).toHaveLength(5);
    expect(r[0].outer[0]).toEqual(r[0].outer[4]);
    expect(r[0].holes).toEqual([]);
  });

  it('keeps every outer and assigns an inner made of two ways to the containing one', () => {
    const sq = (a: number, b: number) => [P(a, a), P(a, b), P(b, b), P(b, a), P(a, a)];
    const r = buildMultipolygons([
      { role: 'outer', geometry: sq(0, 10) },
      { role: 'outer', geometry: sq(100, 110) },
      { role: 'inner', geometry: [P(102, 102), P(102, 108), P(108, 108)] },
      { role: 'inner', geometry: [P(102, 102), P(108, 102), P(108, 108)] },
    ]);
    expect(r).toHaveLength(2);
    const first = r.find((m) => m.outer[0].lat === 0)!;
    const second = r.find((m) => m.outer[0].lat === 100)!;
    expect(first.holes).toHaveLength(0);
    expect(second.holes).toHaveLength(1);
    expect(second.holes[0]).toHaveLength(5);
  });

  it('drops a ring that cannot be closed', () => {
    const r = buildMultipolygons([
      { role: 'outer', geometry: [P(0, 0), P(0, 10), P(10, 10)] },
      { role: 'outer', geometry: [P(50, 50), P(50, 60), P(60, 60), P(60, 50), P(50, 50)] },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].outer[0].lat).toBe(50);
  });
});
