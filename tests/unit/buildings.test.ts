// Tasks P2-9: pure unit tests for OSM building extrusion (L-shape with hole, outward wall normals, default heights).
import { describe, expect, it } from 'vitest';
import { buildBuildingChunkData, extrudeBuilding, lowestGround, resolveBuildingHeight } from '../../src/engine/scenery';
import { createEnu } from '../../src/engine/geo';
import { tileLocalBounds } from '../../src/engine/scenery';
import { buildTileGeometry, lowGroundNearRoads, type RoadHeightSample } from '../../src/engine/scenery/open-data';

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

  // P14-F5-T1: on a bluff the ground under a wall can lie far below the ground at the building's corners.
  it('a building over a gully: the walls go down to the lowest ground under the footprint, the roof stays', () => {
    const ground = (x: number, z: number): number => (x > 8 && x < 14 ? -9 + z * 0.01 : 0); // a gully 9 m deep crosses the footprint
    const b = { id: 7, h: 12, kind: 'yes', ring: [0, 0, 22, 0, 22, 16, 0, 16] };
    const atCorners = Math.min(...[0, 2, 4, 6].map((i) => ground(b.ring[i], b.ring[i + 1])));
    expect(atCorners).toBe(0);
    const low = lowestGround(b.ring, ground);
    expect(low).toBeLessThanOrEqual(-8.8);
    expect(low).toBeGreaterThanOrEqual(-9);
    const g = buildBuildingChunkData([b], () => atCorners, (q) => lowestGround(q.ring, ground));
    const ys = Array.from({ length: g.positions.length / 3 }, (_, i) => g.positions[i * 3 + 1]);
    // every wall's foot is under the ground along it: sampled every metre
    const foot = Math.min(...ys);
    for (let x = 0; x <= 22; x++) for (const z of [0, 16]) expect(foot).toBeLessThan(ground(x, z));
    expect(Math.max(...ys)).toBe(12); // the roof where it was
    // on level ground nothing changes, bit for bit
    const flat = buildBuildingChunkData([b], () => 0, (q) => lowestGround(q.ring, () => 0));
    const before = buildBuildingChunkData([b], () => 0);
    expect(Buffer.from(flat.positions.buffer).equals(Buffer.from(before.positions.buffer))).toBe(true);
    expect(Buffer.from(flat.uvs.buffer).equals(Buffer.from(before.uvs.buffer))).toBe(true);
    // the wall above the old foot keeps its windows where they were: v = 0 at the old foot
    const old = extrudeBuilding(b, 0), deep = extrudeBuilding(b, 0, low);
    expect(deep.uvs[5]).toBeCloseTo(old.uvs[5], 6); // v at the top of the first wall
    expect(deep.uvs[1]).toBeLessThan(0);
  });

  it('lowestGround looks inside a wide footprint too, and costs at most a few hundred samples', () => {
    let calls = 0;
    const pit = (x: number, z: number): number => { calls++; return Math.hypot(x - 50, z - 40) < 12 ? -6 : 0; }; // a hollow in the middle
    expect(lowestGround([0, 0, 100, 0, 100, 80, 0, 80], pit)).toBe(-6);
    expect(calls).toBeLessThanOrEqual(400);
    calls = 0;
    lowestGround([0, 0, 600, 0, 600, 500, 0, 500], pit);
    expect(calls).toBeLessThanOrEqual(400);
    expect(lowestGround([0, 0, 1, 0], pit)).toBe(0); // not a footprint: its corners
    expect(lowestGround([0, 0, 10, 0, 10, 10], () => Number.NaN)).toBe(Infinity); // no ground known
  });

  // P14-F5-T6: beside a road the terrain is drawn bent down to the road (a cut in a slope), lower than the DEM a
  // building stands on: its walls must reach that drawn ground (the strip in the air at Elliott Way).
  it('beside a road cut into a slope the walls reach the drawn ground, which lies lower than the DEM', () => {
    const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
    const id = { z: 17, x: 2623 * 8 + 3, y: 5721 * 8 + 3 };
    const bounds = tileLocalBounds(id, enu);
    const roadX = (bounds.minX + bounds.maxX) / 2, midZ = (bounds.minZ + bounds.maxZ) / 2;
    // a plateau 30 m up; a road cut through it at 10 m, running north to south
    const dem = (): number => 30;
    const road = (h: number) => (x: number): RoadHeightSample | null => (Math.abs(x - roadX) > 65 ? null : { h, dist: Math.abs(x - roadX), halfWidth: 5 });
    const cut = road(10);
    const { geo } = buildTileGeometry(id, bounds, enu, dem, cut);
    const pos = geo.getAttribute('position').array as Float32Array;
    // a building 12 x 10 m, its near wall 16 m from the middle of the road
    const ring = [roadX + 16, midZ - 5, roadX + 28, midZ - 5, roadX + 28, midZ + 5, roadX + 16, midZ + 5];
    let drawn = Infinity;
    for (let i = 0; i < 33 * 33; i++) {
      const x = pos[i * 3], z = pos[i * 3 + 2];
      if (x > roadX + 9 && x < roadX + 35 && z > midZ - 12 && z < midZ + 12) drawn = Math.min(drawn, pos[i * 3 + 1]);
    }
    expect(drawn).toBeLessThan(20); // the ground under the building is drawn far under the plateau...
    expect(lowestGround(ring, dem)).toBe(30); // ...which is all the DEM knows: walls from there hang in the air
    const low = lowGroundNearRoads(dem, cut);
    expect(lowestGround(ring, low)).toBeLessThanOrEqual(drawn + 1e-3); // the tile holds 32-bit heights
    const g = buildBuildingChunkData([{ id: 9, h: 4, ring, kind: 'yes' }], () => 30, (q) => lowestGround(q.ring, low));
    let foot = Infinity;
    for (let i = 1; i < g.positions.length; i += 3) foot = Math.min(foot, g.positions[i]);
    expect(foot).toBeLessThan(drawn);
    // far from every road, and beside a road that lies higher than the land, the DEM stays
    expect(low(roadX + 200, midZ)).toBe(30);
    expect(lowGroundNearRoads(dem, road(45))(roadX + 20, midZ)).toBe(30);
    expect(lowGroundNearRoads(dem)(roadX + 20, midZ)).toBe(30);
  });
});
