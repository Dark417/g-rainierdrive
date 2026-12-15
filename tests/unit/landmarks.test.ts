// Tasks P2-11: unit tests for Seattle landmarks (bounds, positions, corridor clearance, OSM exclusion).
import { describe, expect, it } from 'vitest';
import { buildLandmarksGroup, partsBounds } from '../../src/engine/scenery';
import { cityWorld, createLandmarks, isInsideLandmark } from '../../src/games/rainier-drive';

describe('Seattle landmarks (P2-11)', () => {
  const { enu, corridor } = cityWorld();
  const landmarks = createLandmarks(enu, corridor);

  it('defines Space Needle (184 m at origin), Great Wheel (53 m diameter at Pier 57), and SeaTac Tower (71 m)', () => {
    expect(landmarks).toHaveLength(3);
    const byId = new Map(landmarks.map((l) => [l.id, l]));

    const needle = byId.get('space-needle')!;
    const needleB = partsBounds(needle.parts);
    expect(Math.hypot(needle.position.x, needle.position.z)).toBeLessThan(1);
    expect(needleB.height).toBeGreaterThanOrEqual(182);
    expect(needleB.height).toBeLessThanOrEqual(186);

    const wheel = byId.get('great-wheel')!;
    const wheelB = partsBounds(wheel.parts);
    const pier = enu.toLocal({ lat: 47.6062, lon: -122.3425 });
    expect(Math.hypot(wheel.position.x - pier.x, wheel.position.z - pier.z)).toBeLessThan(2);
    expect(wheelB.height).toBeGreaterThanOrEqual(53);
    expect(wheelB.height).toBeLessThanOrEqual(62);
    expect(wheelB.radius).toBeGreaterThanOrEqual(26);
    expect(wheelB.radius).toBeLessThanOrEqual(32);

    const tower = byId.get('seatac-tower')!;
    const towerB = partsBounds(tower.parts);
    const seatac = enu.toLocal({ lat: 47.449, lon: -122.305 });
    expect(Math.hypot(tower.position.x - seatac.x, tower.position.z - seatac.z)).toBeLessThan(200);
    expect(towerB.height).toBeGreaterThanOrEqual(69);
    expect(towerB.height).toBeLessThanOrEqual(73);
  });

  it('keeps every landmark clear of the road corridor polygons', () => {
    for (const lm of landmarks) {
      const b = partsBounds(lm.parts);
      // Check centre and 16 perimeter samples at the landmark's horizontal radius
      const samples: [number, number][] = [[lm.position.x, lm.position.z]];
      for (let i = 0; i < 16; i++) {
        const a = (i * 2 * Math.PI) / 16;
        samples.push([lm.position.x + Math.cos(a) * b.radius, lm.position.z + Math.sin(a) * b.radius]);
      }
      for (const [x, z] of samples) {
        expect(corridor.surfaceHeight({ x, y: lm.position.y + 1, z }), `${lm.id} intersects road at (${x.toFixed(1)}, ${z.toFixed(1)})`).toBeNull();
      }
    }
  });

  it('suppresses overlapping OSM buildings within each landmark footprint', () => {
    for (const lm of landmarks) {
      expect(isInsideLandmark(landmarks, lm.position.x, lm.position.z)).toBe(true);
      expect(isInsideLandmark(landmarks, lm.position.x + lm.excludeRadius * 0.5, lm.position.z)).toBe(true);
      expect(isInsideLandmark(landmarks, lm.position.x + lm.excludeRadius + 50, lm.position.z)).toBe(false);
    }
  });

  it('builds a Three.js landmark group and disposes cleanly', () => {
    const built = buildLandmarksGroup(landmarks);
    expect(built.group.children).toHaveLength(3);
    for (const child of built.group.children) {
      expect(child.children.length).toBeGreaterThan(3);
    }
    built.dispose();
  });

  it('resolves P3 overhead landmark labels and P3 fine-zone models near all launch spots (P3-5, F4.5, F6.5)', async () => {
    const { TELEPORTS, createP3Landmarks, nearbyLandmarkLabels, resolveLandmarkLabels } = await import('../../src/games/rainier-drive');
    const resolved = resolveLandmarkLabels(enu, corridor);
    expect(resolved.length).toBeGreaterThanOrEqual(6);
    expect(nearbyLandmarkLabels(resolved, enu.toLocal(TELEPORTS.spaceNeedle))).toContain('Space Needle');
    expect(nearbyLandmarkLabels(resolved, enu.toLocal(TELEPORTS.pikePlace))).toContain('Pike Place Market');
    expect(nearbyLandmarkLabels(resolved, enu.toLocal(TELEPORTS.stadiums))).toContain('Lumen Field');
    expect(nearbyLandmarkLabels(resolved, enu.toLocal(TELEPORTS.seatac))).toContain('SeaTac Airport');

    const p3 = createP3Landmarks(enu, corridor);
    expect(p3.map((l) => l.id)).toEqual(['pike-place', 'lumen-field', 'tmobile-park']);
    const built = buildLandmarksGroup(p3);
    expect(built.group.children).toHaveLength(3);
    built.dispose();
  });
});
