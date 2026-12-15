import { describe, expect, it } from 'vitest';
import localRoads from '../../data/local-roads.json';
import localHeights from '../../data/local-heights.json';
import { PLACES, searchPlaces } from '../../src/games/rainier-drive';

describe('P9 local roads & places unit checks', () => {
  it('local-roads.json and local-heights.json have matching ways and 20 m step', () => {
    expect(localHeights.meta.step).toBe(20);
    expect(localRoads.ways.length).toBeGreaterThanOrEqual(200);
    for (const w of localRoads.ways) {
      const h = (localHeights.ways as Record<string, number[]>)[String(w.id)];
      expect(Array.isArray(h) && h.length >= 2).toBe(true);
    }
  });

  it('searchPlaces finds WA and OR cities, landmarks, and ranks prefix matches first', () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(45);
    const ast = searchPlaces('Astoria');
    expect(ast[0]?.id).toBe('astoria');
    expect(ast[0]?.state).toBe('OR');

    const yak = searchPlaces('yak');
    expect(yak.some((p) => p.id === 'yakima')).toBe(true);

    const hr = searchPlaces('Hood River');
    expect(hr[0]?.id).toBe('hoodRiver');
  });
});
