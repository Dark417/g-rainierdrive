// P2-1: tools/lib/tiles.ts tile maths.
import { describe, expect, it } from 'vitest';
import { lonLatToTile, tileBounds, tileToLonLat } from '../../tools/lib/tiles';

const NEEDLE = { lat: 47.6205, lon: -122.3493 };

describe('tools/lib/tiles', () => {
  it('puts the Space Needle in z14 tile 2623/5721', () => {
    const t = lonLatToTile(NEEDLE.lat, NEEDLE.lon, 14);
    expect([Math.floor(t.x), Math.floor(t.y)]).toEqual([2623, 5721]);
  });
  it('round-trips lat/lon through tile coordinates', () => {
    for (const z of [8, 14, 17]) {
      const t = lonLatToTile(NEEDLE.lat, NEEDLE.lon, z);
      const p = tileToLonLat(t.x, t.y, z);
      expect(p.lat).toBeCloseTo(NEEDLE.lat, 9);
      expect(p.lon).toBeCloseTo(NEEDLE.lon, 9);
    }
  });
  it('tile bounds contain the point and are about 1.65 km tall at z14', () => {
    const b = tileBounds(14, 2623, 5721);
    expect(NEEDLE.lat).toBeLessThan(b.north);
    expect(NEEDLE.lat).toBeGreaterThan(b.south);
    expect(NEEDLE.lon).toBeGreaterThan(b.west);
    expect(NEEDLE.lon).toBeLessThan(b.east);
    expect((b.north - b.south) * 111200).toBeGreaterThan(1000);
    expect((b.north - b.south) * 111200).toBeLessThan(1700);
  });
});
