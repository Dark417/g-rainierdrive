// Tasks P2-10: pure math tests for far mountains, Rainier summit curvature drop and elevation angle.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { RAINIER_SUMMIT, curvatureDrop, elevationAngle, farPoint } from '../../src/engine/scenery';
import { ORIGIN, TELEPORTS } from '../../src/games/rainier-drive';

const enu = createEnu(ORIGIN);

describe('far mountains and Mount Rainier (P2-10)', () => {
  it('places Rainier summit at 3,400..4,400 m after curvature drop with positive elevation angle from I-5 Boeing Field', () => {
    const summit = farPoint(enu, RAINIER_SUMMIT);
    expect(summit.y).toBeGreaterThan(3400);
    expect(summit.y).toBeLessThan(4400);
    // Rainier is southeast of Space Needle (+x east, +z south)
    expect(summit.x).toBeGreaterThan(35_000);
    expect(summit.z).toBeGreaterThan(75_000);

    const i5 = enu.toLocal(TELEPORTS.i5);
    const cam = { x: i5.x, y: 5, z: i5.z };
    const angle = elevationAngle(cam, summit);
    expect(angle).toBeGreaterThan(0);
    // ~3665 m over ~85 km -> ~2.4 degrees (0.04 rad)
    expect(angle * (180 / Math.PI)).toBeGreaterThan(1.5);
    expect(angle * (180 / Math.PI)).toBeLessThan(5);
  });

  it('computes earth curvature drop accurately as d^2 / (2 R)', () => {
    expect(curvatureDrop(0)).toBe(0);
    expect(curvatureDrop(100_000)).toBeCloseTo(100_000 ** 2 / (2 * 6_371_000), 3);
  });
});
