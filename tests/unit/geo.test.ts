import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';

const ORIGIN = { lat: 47.6205, lon: -122.3493 };
const SEATAC = { lat: 47.443, lon: -122.2961 };

describe('engine/geo', () => {
  const enu = createEnu(ORIGIN);

  it('maps the origin to (0, 0, 0)', () => {
    const o = enu.toLocal(ORIGIN);
    expect(Math.hypot(o.x, o.y, o.z)).toBe(0);
  });

  it('round-trips within 1 cm at 25 km', () => {
    for (const p of [SEATAC, { lat: 47.8, lon: -122.1 }, { lat: 47.45, lon: -122.6 }]) {
      const local = enu.toLocal(p);
      const again = enu.toLocal(enu.toLatLon(local));
      expect(Math.hypot(again.x - local.x, again.z - local.z)).toBeLessThan(0.01);
    }
  });

  it('north 1 km is z = -1000 and east is +x', () => {
    const n = enu.toLocal({ lat: ORIGIN.lat + 1000 / 111_195, lon: ORIGIN.lon });
    expect(n.z).toBeGreaterThan(-1010);
    expect(n.z).toBeLessThan(-990);
    expect(enu.toLocal({ lat: ORIGIN.lat, lon: ORIGIN.lon + 0.01 }).x).toBeGreaterThan(0);
  });
});
