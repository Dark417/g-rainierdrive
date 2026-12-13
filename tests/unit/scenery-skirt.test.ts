// PR #12 review (P2): terrain skirts face away from their tile, so they hide LOD seams seen from the neighbour.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { tileLocalBounds } from '../../src/engine/scenery';
import { buildTileGeometry } from '../../src/engine/scenery/open-data';

describe('terrain tile skirts', () => {
  it('every skirt triangle has its front (counter-clockwise) side facing out of the tile', () => {
    const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
    const id = { z: 14, x: 2623, y: 5721 };
    const bounds = tileLocalBounds(id, enu);
    const { geo } = buildTileGeometry(id, bounds, enu, () => 50);
    const pos = geo.getAttribute('position').array as Float32Array;
    const idx = geo.getIndex()!.array as ArrayLike<number>;
    const cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
    const P = (i: number) => ({ x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2] });
    let skirtTris = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = P(idx[t]), b = P(idx[t + 1]), c = P(idx[t + 2]);
      if (Math.min(a.y, b.y, c.y) > 40) continue; // a top-surface triangle (all at 50 m)
      skirtTris++;
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
      const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx;
      const mx = (a.x + b.x + c.x) / 3 - cx, mz = (a.z + b.z + c.z) / 3 - cz;
      expect(nx * mx + nz * mz, `skirt triangle ${t / 3}`).toBeGreaterThan(0);
    }
    expect(skirtTris).toBe(4 * 32 * 2);
  });
});
