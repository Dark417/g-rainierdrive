// Tasks P5-1: unit tests for the car catalog & selection helpers (F9.1, F9.2).
import { describe, expect, it } from 'vitest';
import { CAR_CATALOG, DEFAULT_CAR_ID, findCar, game, hexToColorInt, resolveCarSelection } from '../../src/games/rainier-drive';

describe('car catalog (P5-1, F9.1, F9.2)', () => {
  it('loads the Toyota, Subaru, and Tesla models with real dimensions and hex colors', () => {
    const ids = CAR_CATALOG.map((c) => c.id);
    expect(ids).toEqual([
      'toyota-camry',
      'toyota-rav4',
      'toyota-4runner',
      'toyota-highlander',
      'toyota-tacoma',
      'toyota-tundra',
      'subaru-ascent',
      'tesla-model-y',
      'tesla-cybertruck',
    ]);
    expect(game.vehicles).toEqual(CAR_CATALOG);

    for (const c of CAR_CATALOG) {
      expect(c.visualSize).toHaveLength(3);
      expect(c.visualSize[0]).toBeGreaterThan(1.7);
      expect(c.visualSize[1]).toBeGreaterThan(1.4);
      expect(c.visualSize[2]).toBeGreaterThan(4.5);
      expect(c.colors.length).toBeGreaterThanOrEqual(4);
      for (const hex of c.colors) expect(hex).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it('resolves car id and paint color with safe defaults', () => {
    expect(findCar('toyota-tacoma')?.body).toBe('pickup');
    expect(findCar('nonexistent')).toBeUndefined();

    const def = resolveCarSelection();
    expect(def.car.id).toBe(DEFAULT_CAR_ID);
    expect(def.color).toBe(def.car.colors[0]);

    const picked = resolveCarSelection('tesla-model-y', '#a61c24');
    expect(picked.car.id).toBe('tesla-model-y');
    expect(picked.color).toBe('#a61c24');

    const badColor = resolveCarSelection('toyota-rav4', 'not-a-hex');
    expect(badColor.car.id).toBe('toyota-rav4');
    expect(badColor.color).toBe(badColor.car.colors[0]);

    expect(hexToColorInt('#1f3a93')).toBe(0x1f3a93);
    expect(hexToColorInt('bad')).toBe(0x1f3a93);
  });
});
