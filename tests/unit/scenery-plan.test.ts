// Tasks P2-7: pure tile & building-grid planning for `npm run fetch:scenery`.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lonLatToTile } from '../../tools/lib/tiles';
import { buildingHeights, defaultBuildingHeight, parseHeightMeters, planScenery, tilesForBbox, type SceneryAreasConfig } from '../../tools/lib/scenery-plan';

const cfg = JSON.parse(readFileSync(resolve(__dirname, '../../data/scenery-areas.json'), 'utf8')) as SceneryAreasConfig;

describe('scenery download plan (P2-7)', () => {
  it('plans terrain, imagery and building cells with near z16 count in 1,500..4,000 and Space Needle included', () => {
    const plan = planScenery(cfg);
    const nearZ16 = tilesForBbox(cfg.near, 16);
    expect(nearZ16.length).toBeGreaterThanOrEqual(1500);
    expect(nearZ16.length).toBeLessThanOrEqual(4000);

    const sn = lonLatToTile(47.6205, -122.3493, 16);
    const snX = Math.floor(sn.x), snY = Math.floor(sn.y);
    expect(plan.imagery.some((t) => t.z === 16 && t.x === snX && t.y === snY)).toBe(true);

    // Rainier summit must be covered by far z8..10 terrain and imagery
    const rn = lonLatToTile(46.8523, -121.7603, 10);
    expect(plan.terrain.some((t) => t.z === 10 && t.x === Math.floor(rn.x) && t.y === Math.floor(rn.y))).toBe(true);
    expect(plan.imagery.some((t) => t.z === 10 && t.x === Math.floor(rn.x) && t.y === Math.floor(rn.y))).toBe(true);

    // Building grid cells are each <= 0.05 deg
    expect(plan.buildingCells.length).toBeGreaterThanOrEqual(10);
    for (const c of plan.buildingCells) {
      expect(c.bbox[2] - c.bbox[0]).toBeLessThanOrEqual(0.0501);
      expect(c.bbox[3] - c.bbox[1]).toBeLessThanOrEqual(0.0501);
    }
  });

  it('parses OSM building heights, levels and kind defaults', () => {
    expect(parseHeightMeters('184')).toBe(184);
    expect(parseHeightMeters('25 m')).toBe(25);
    expect(parseHeightMeters('100 ft')).toBeCloseTo(30.48, 2);
    expect(parseHeightMeters('nope')).toBeNull();
    expect(defaultBuildingHeight('house')).toBe(7);
    expect(defaultBuildingHeight('office')).toBe(12);
    expect(defaultBuildingHeight('yes')).toBe(9);
    expect(buildingHeights({ building: 'office', 'building:levels': '10' })).toEqual({ h: 32, minH: 0, kind: 'office' });
    expect(buildingHeights({ building: 'yes', height: '42', min_height: '6' })).toEqual({ h: 42, minH: 6, kind: 'yes' });
  });
});
