import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';

const NEEDLE = { lat: 47.6205, lon: -122.3493 };
const SEATAC = { lat: 47.443, lon: -122.2961 };
const enu = createEnu(NEEDLE);

describe('engine/geo', () => {
  it('maps the origin to (0, 0, 0)', () => {
    const p = enu.toLocal(NEEDLE);
    expect(Math.hypot(p.x, p.y, p.z)).toBe(0);
  });

  it('round-trips within 1 cm at 25 km', () => {
    const far = { lat: NEEDLE.lat + 0.2, lon: NEEDLE.lon + 0.2 };
    for (const p of [SEATAC, far]) {
      const a = enu.toLocal(p);
      const b = enu.toLocal(enu.toLatLon(a));
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.01);
    }
  });

  it('1 km north is z = -1000 +- 10', () => {
    const p = enu.toLocal({ lat: NEEDLE.lat + 1000 / 111_195, lon: NEEDLE.lon });
    expect(Math.abs(p.z + 1000)).toBeLessThan(10);
    expect(p.x).toBeCloseTo(0, 6);
  });
});
