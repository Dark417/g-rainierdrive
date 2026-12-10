import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core';

const take = (seed: number, n: number): number[] => {
  const r = createRng(seed);
  return Array.from({ length: n }, () => r());
};

describe('createRng', () => {
  it('same seed gives the same sequence', () => {
    expect(take(42, 100)).toEqual(take(42, 100));
  });
  it('different seeds give different sequences', () => {
    expect(take(1, 20)).not.toEqual(take(2, 20));
  });
  it('values are in [0, 1)', () => {
    for (const v of take(7, 10000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
