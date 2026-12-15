// Review card "Terrain under roads outside Seattle": far-terrain curvature drop fades out near roads.
import { describe, expect, it } from 'vitest';
import { ROAD_BLEND_END_M, ROAD_FLAT_M, createRoadDistance, curvatureDrop, roadBlendedDrop } from '../../src/engine/scenery';

describe('road-blended curvature drop', () => {
  const d = 130_000; // about 840 m of curvature, like Paradise from the Seattle origin
  it('is zero at and within ROAD_FLAT_M of a road, full from ROAD_BLEND_END_M', () => {
    expect(roadBlendedDrop(d, 0)).toBe(0);
    expect(roadBlendedDrop(d, ROAD_FLAT_M)).toBe(0);
    expect(roadBlendedDrop(d, ROAD_BLEND_END_M)).toBeCloseTo(curvatureDrop(d), 6);
    expect(roadBlendedDrop(d, Infinity)).toBeCloseTo(curvatureDrop(d), 6);
    expect(curvatureDrop(d)).toBeGreaterThan(800);
  });
  it('rises monotonically in between', () => {
    let prev = -1;
    for (let r = ROAD_FLAT_M; r <= ROAD_BLEND_END_M; r += 250) {
      const v = roadBlendedDrop(d, r);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
  it('road distance field: near 0 on a road, within one cell of truth, Infinity far away', () => {
    const q = createRoadDistance([[{ x: 0, z: 0 }, { x: 10_000, z: 0 }]]);
    expect(q(5_000, 0)).toBeLessThan(1_000);
    expect(Math.abs(q(5_000, 4_000) - 4_000)).toBeLessThan(1_000);
    expect(q(5_000, 20_000)).toBe(Infinity);
    // Paradise-like: 1,652 m road, 130 km out; terrain on the road keeps its raw height, far from it drops fully.
    const raw = 1_652;
    expect(raw - roadBlendedDrop(d, q(5_000, 0))).toBeGreaterThan(raw - 100);
    expect(raw - roadBlendedDrop(d, q(5_000, 30_000))).toBeLessThan(raw - 800);
  });
  it('never returns NaN across the edge of the field (review PR12 round 2, P2 far.ts)', () => {
    const q = createRoadDistance([[{ x: 0, z: 0 }, { x: 10_000, z: 0 }]]);
    let nan = 0;
    for (let z = -14_000; z <= 14_000; z += 37) {
      for (let x = -14_000; x <= 24_000; x += 113) if (Number.isNaN(q(x, z))) nan++;
    }
    expect(nan).toBe(0);
  });
});
