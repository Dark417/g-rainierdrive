// Tasks P2-9: pure unit tests for OSM building extrusion (L-shape with hole, outward wall normals, default heights).
import { describe, expect, it } from 'vitest';
import { extrudeBuilding, resolveBuildingHeight } from '../../src/engine/scenery';

describe('OSM building extrusion (P2-9)', () => {
  it('extrudes an L-shaped footprint with an inner courtyard hole: expected vertex/triangle counts and outward normals', () => {
    // L-shape outer ring (6 vertices, 6 wall edges) with a square courtyard hole (4 vertices, 4 wall edges)
    const outer = [0, 0, 20, 0, 20, 10, 10, 10, 10, 20, 0, 20];
    const hole = [2, 2, 6, 2, 6, 6, 2, 6];
    const g = extrudeBuilding({ id: 42, h: 15, minH: 0, ring: outer, holes: [hole], kind: 'office' }, 10);

    // 10 wall edges * 4 vertices = 40 wall vertices + 10 roof vertices = 50 vertices
    expect(g.positions.length / 3).toBe(50);
    // 10 wall edges * 2 tris = 20 wall tris; polygon with 6 outer + 4 hole vertices has 6 + 4 + 2*1 - 2 = 10 roof tris -> 30 total
    expect(g.indices.length / 3).toBe(30);

    // Verify wall normals point outward for outer ring (away from the interior) and inward into the hole
    const checkNormal = (ax: number, az: number, bx: number, bz: number, expectedNx: number, expectedNz: number) => {
      let found = false;
      for (let i = 0; i < 40; i += 4) {
        const x0 = g.positions[i * 3], z0 = g.positions[i * 3 + 2];
        const x1 = g.positions[(i + 1) * 3], z1 = g.positions[(i + 1) * 3 + 2];
        const match = (Math.abs(x0 - ax) < 1e-4 && Math.abs(z0 - az) < 1e-4 && Math.abs(x1 - bx) < 1e-4 && Math.abs(z1 - bz) < 1e-4) ||
          (Math.abs(x0 - bx) < 1e-4 && Math.abs(z0 - bz) < 1e-4 && Math.abs(x1 - ax) < 1e-4 && Math.abs(z1 - az) < 1e-4);
        if (!match) continue;
        found = true;
        expect(g.normals[i * 3]).toBeCloseTo(expectedNx, 4);
        expect(g.normals[i * 3 + 1]).toBe(0);
        expect(g.normals[i * 3 + 2]).toBeCloseTo(expectedNz, 4);
      }
      expect(found, `wall (${ax},${az})-(${bx},${bz})`).toBe(true);
    };
    // North outer wall (0,0)-(20,0) faces -z (north = outward)
    checkNormal(0, 0, 20, 0, 0, -1);
    // West outer wall (0,20)-(0,0) faces -x (west = outward)
    checkNormal(0, 20, 0, 0, -1, 0);
    // North edge of hole (2,2)-(6,2) faces +z (south = into courtyard = outward from building mass)
    checkNormal(2, 2, 6, 2, 0, 1);

    // Roof triangles all face +y
    let roofTris = 0;
    for (let t = 20; t < 30; t++) {
      const a = g.indices[t * 3] * 3, b = g.indices[t * 3 + 1] * 3, c = g.indices[t * 3 + 2] * 3;
      const ny = (g.positions[b + 2] - g.positions[a + 2]) * (g.positions[c] - g.positions[a]) -
        (g.positions[b] - g.positions[a]) * (g.positions[c + 2] - g.positions[a + 2]);
      expect(ny).toBeGreaterThan(0);
      expect(g.positions[a + 1]).toBe(25); // baseY (10) + h (15)
      roofTris++;
    }
    expect(roofTris).toBe(10);
  });

  it('uses kind-based default heights when h is missing', () => {
    expect(resolveBuildingHeight({ kind: 'residential' })).toBe(7);
    expect(resolveBuildingHeight({ kind: 'house' })).toBe(7);
    expect(resolveBuildingHeight({ kind: 'commercial' })).toBe(12);
    expect(resolveBuildingHeight({ kind: 'office' })).toBe(12);
    expect(resolveBuildingHeight({ kind: 'yes' })).toBe(9);
    expect(resolveBuildingHeight({})).toBe(9);
    expect(resolveBuildingHeight({ h: 45, kind: 'house' })).toBe(45);
  });
});
