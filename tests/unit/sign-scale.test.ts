// Finding "Sign size at distance" (P3-4): the nearest signs ahead grow so their text stays readable.
import { describe, expect, it } from 'vitest';
import { aheadSignScales, projectedTextPx, signScale } from '../../src/engine/scenery/signs';

const sign = (id: string, x: number, z: number, kind: 'street' | 'exit' = 'street') => ({ id, kind, x, z });

describe('sign scale', () => {
  it('keeps real size when the text is already tall enough', () => {
    expect(signScale(5, 4.2)).toBe(1);
  });

  it('makes the text row >= 10 px at 200 m (720p, 60 deg) for street and exit signs', () => {
    for (const w of [4.2, 6.4]) {
      expect(projectedTextPx(w, 1, 200)).toBeLessThan(2);
      expect(projectedTextPx(w, signScale(200, w), 200)).toBeGreaterThanOrEqual(10 - 1e-9);
    }
  });

  it('scales only the nearest 4 signs ahead (heading 0 = -z)', () => {
    const signs = [10, 20, 30, 40, 50, 60].map((d, i) => sign(`a${i}`, 0, -d));
    const scales = aheadSignScales(signs, { x: 0, z: 0 }, 0);
    expect([...scales.keys()]).toEqual(['a0', 'a1', 'a2', 'a3']);
    expect(scales.get('a3')!).toBeGreaterThan(scales.get('a0')!);
  });

  it('never scales signs behind the car', () => {
    const scales = aheadSignScales([sign('behind', 0, 30), sign('ahead', 0, -150)], { x: 0, z: 0 }, 0);
    expect(scales.has('behind')).toBe(false);
    expect(scales.get('ahead')!).toBeGreaterThan(1);
  });

  it('follows the heading (heading pi/2 faces +x)', () => {
    const scales = aheadSignScales([sign('east', 100, 0), sign('west', -100, 0)], { x: 0, z: 0 }, Math.PI / 2);
    expect([...scales.keys()]).toEqual(['east']);
  });
});
