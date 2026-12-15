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

  it('Lambert Conformal Conic stays < 1 cm round-trip and < 0.3% scale error across WA & OR (P7-1)', () => {
    const R = 6_371_008.8;
    const haversine = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
      const dLat = ((b.lat - a.lat) * Math.PI) / 180;
      const dLon = ((b.lon - a.lon) * Math.PI) / 180;
      const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    };
    for (const ll of [
      { lat: 47.6588, lon: -117.426 }, // Spokane
      { lat: 48.7519, lon: -122.4787 }, // Bellingham
      { lat: 45.5152, lon: -122.6784 }, // Portland
      { lat: 42.9446, lon: -122.109 }, // Crater Lake
    ]) {
      const p = enu.toLocal(ll);
      const back = enu.toLocal(enu.toLatLon(p));
      expect(Math.hypot(p.x - back.x, p.z - back.z)).toBeLessThan(0.01);
      const dProj = Math.hypot(p.x, p.z);
      const dTrue = haversine(NEEDLE, ll);
      expect(Math.abs(dProj - dTrue) / dTrue).toBeLessThan(0.003);
    }
  });
  it('origins beyond 81.5 degrees (both standard parallels clamped to 80) still project finitely (review P3)', () => {
    for (const lat of [82, 85, -84]) {
      const e = createEnu({ lat, lon: 10 });
      const o = e.toLocal({ lat, lon: 10 });
      expect(o.x).toBe(0);
      expect(Math.abs(o.z)).toBeLessThan(1e-6);
      const p = e.toLocal({ lat: lat > 0 ? lat - 0.5 : lat + 0.5, lon: 11 });
      expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
      const back = e.toLatLon(p);
      expect(back.lat).toBeCloseTo(lat > 0 ? lat - 0.5 : lat + 0.5, 6);
      expect(back.lon).toBeCloseTo(11, 6);
    }
  });
});
