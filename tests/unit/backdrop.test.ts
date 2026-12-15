// P10-F7-T1: the far backdrop: from six towns the nearest big mountain stands at its true bearing and height, and all
// regions together stay under 20,000 triangles.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { BACKDROP_REGIONS, backdropRegionAt, buildBackdropStrip, destination, type BackdropJson } from '../../src/engine/scenery/backdrop';
import { curvatureDrop } from '../../src/engine/scenery/far';
import json from '../../data/backdrop.json';

const data = json as unknown as BackdropJson;
const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
const DEG = 180 / Math.PI;

// summit positions and heights from the USGS names database (public figures), not from the tiles the data was made of
const PEAKS = {
  Rainier: [46.8523, -121.7603, 4392], Hood: [45.3735, -121.6959, 3429], Adams: [46.2024, -121.4909, 3743],
  'South Sister': [44.1035, -121.7693, 3157], 'Mount Spokane': [47.9235, -117.113, 1793],
} as const;
const SPOTS: [string, number, number, number, keyof typeof PEAKS, string][] = [
  ['Space Needle', 47.6205, -122.3493, 45, 'Rainier', 'seattle'],
  ['Portland', 45.5202, -122.6742, 15, 'Hood', 'portland'],
  ['Hood River', 45.7105, -121.5147, 50, 'Hood', 'hoodRiver'],
  ['Hood River', 45.7105, -121.5147, 50, 'Adams', 'hoodRiver'],
  ['Bend', 44.0582, -121.3153, 1105, 'South Sister', 'bend'],
  ['Spokane', 47.6588, -117.4260, 575, 'Mount Spokane', 'spokane'],
  ['Olympia', 47.0379, -122.9007, 30, 'Rainier', 'olympia'],
];

/** The skyline of a strip from `eye`: the highest angle (degrees) at a bearing in the local frame, over all curtains it meets. */
function skyline(s: ReturnType<typeof buildBackdropStrip>, eye: { x: number; y: number; z: number }): (bearing: number) => number {
  return (bearing) => {
    const ux = Math.sin(bearing / DEG), uz = -Math.cos(bearing / DEG);
    let best = -Infinity;
    for (let q = 0; q < s.indices.length; q += 6) {
      const a = s.indices[q] * 3, b = s.indices[q + 2] * 3; // the two top corners
      const ax = s.positions[a] - eye.x, az = s.positions[a + 2] - eye.z, bx = s.positions[b] - eye.x, bz = s.positions[b + 2] - eye.z;
      const ca = ux * az - uz * ax, cb = ux * bz - uz * bx;
      if (ca * cb > 0 || ca === cb) continue;
      const t = ca / (ca - cb), d = (ax + t * (bx - ax)) * ux + (az + t * (bz - az)) * uz;
      if (d <= 0) continue;
      best = Math.max(best, Math.atan2(s.positions[a + 1] + t * (s.positions[b + 1] - s.positions[a + 1]) - eye.y, d) * DEG);
    }
    return best;
  };
}

describe('far backdrop', () => {
  for (const [spot, lat, lon, alt, peak, region] of SPOTS) {
    it(`${peak} from ${spot}: bearing and height within 0.2 degrees`, () => {
      const eye = { ...enu.toLocal({ lat, lon }), y: alt };
      expect(backdropRegionAt(data, enu, eye.x, eye.z)).toBe(region);
      const [plat, plon, palt] = PEAKS[peak];
      const top = enu.toLocal({ lat: plat, lon: plon });
      const d = Math.hypot(top.x - eye.x, top.z - eye.z);
      const bearing = Math.atan2(top.x - eye.x, -(top.z - eye.z)) * DEG;
      const height = Math.atan2(palt - curvatureDrop(d) - eye.y, d) * DEG;
      const at = skyline(buildBackdropStrip(data.regions[region], enu), eye);
      const line = Array.from({ length: 301 }, (_, k) => ({ b: bearing + (k - 150) * 0.02, h: at(bearing + (k - 150) * 0.02) }));
      const h = Math.max(...line.map((q) => q.h));
      // flat summits (South Sister is a crater 500 m wide): any point less than 0.05 degrees, half a pixel, under the top counts as the top
      const tops = line.filter((q) => q.h > h - 0.05).sort((p, q) => Math.abs(p.b - bearing) - Math.abs(q.b - bearing));
      const best = { b: tops[0].b, h };
      console.log(`${peak} from ${spot}: ${(d / 1000).toFixed(0)} km, bearing ${bearing.toFixed(2)} drawn ${best.b.toFixed(2)}, height ${height.toFixed(2)} drawn ${best.h.toFixed(2)}`);
      expect(Math.abs(best.b - bearing)).toBeLessThan(0.2);
      expect(Math.abs(best.h - height)).toBeLessThan(0.2);
    });
  }

  it('one mesh per region, under 20,000 triangles for all of them, every number finite', () => {
    expect(Object.keys(data.regions)).toEqual(BACKDROP_REGIONS.map((r) => r.id));
    let triangles = 0;
    for (const r of Object.values(data.regions)) {
      const s = buildBackdropStrip(r, enu);
      triangles += s.indices.length / 3;
      expect(s.positions.every(Number.isFinite)).toBe(true);
      expect(s.colors.every((v) => v >= 0 && v <= 1)).toBe(true);
      expect(Math.max(...s.indices, ...s.steps)).toBe(s.positions.length / 3 - 1);
    }
    expect(triangles).toBeLessThanOrEqual(20_000);
    expect(triangles).toBeGreaterThan(5_000);
  });

  it('destination: a degree of latitude north, and back along the same way', () => {
    const p = destination(45, -122, 0, 111_195);
    expect(p.lat).toBeCloseTo(46, 3);
    const q = destination(47.6, -122.3, 2, 80_000), b = enu.toLocal(q), a = enu.toLocal({ lat: 47.6, lon: -122.3 });
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(79_600);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(80_400);
  });
});
