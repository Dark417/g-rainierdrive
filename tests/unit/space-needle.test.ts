// P13-F5-T1: a finer Space Needle: same height and place, curved legs, at most 15,000 triangles, one mesh per colour.
import { describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { buildCompoundModel, partsBounds } from '../../src/engine/scenery';
import { cityWorld, createLandmarks, spaceNeedleParts } from '../../src/games/rainier-drive';

describe('Space Needle (P13-F5-T1)', () => {
  const { enu, corridor } = cityWorld();
  const needle = createLandmarks(enu, corridor).find((l) => l.id === 'space-needle')!;

  it('keeps its height (184 m), place and footprint', () => {
    const b = partsBounds(needle.parts);
    expect(b.max.y).toBeCloseTo(184, 3);
    expect(Math.hypot(needle.position.x, needle.position.z)).toBeLessThan(1);
    expect(b.radius).toBeGreaterThan(20);
    expect(b.radius).toBeLessThanOrEqual(needle.excludeRadius);
  });

  it('at most 15,000 triangles, drawn as one mesh per colour', () => {
    const built = buildCompoundModel(needle);
    let tris = 0, meshes = 0;
    built.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      meshes++;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
    });
    const colours = new Set(needle.parts.map((p) => p.color)).size;
    expect(tris).toBeLessThanOrEqual(15_000);
    expect(tris).toBeGreaterThan(3_000);
    expect(meshes).toBe(colours);
    expect(needle.parts.length).toBeGreaterThan(150);
    built.dispose();
  });

  it('merged meshes stand where the single parts stood', () => {
    const merged = buildCompoundModel(needle);
    const single = buildCompoundModel({ ...needle, mergeByColor: false });
    const box = (g: typeof merged.group) => {
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      g.updateMatrixWorld(true);
      g.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld);
        lo = [Math.min(lo[0], bb.min.x), Math.min(lo[1], bb.min.y), Math.min(lo[2], bb.min.z)];
        hi = [Math.max(hi[0], bb.max.x), Math.max(hi[1], bb.max.y), Math.max(hi[2], bb.max.z)];
      });
      return [...lo, ...hi];
    };
    const a = box(merged.group), b = box(single.group);
    for (let i = 0; i < 6; i++) expect(a[i]).toBeCloseTo(b[i], 3);
    merged.dispose();
    single.dispose();
  });

  it('the legs are curved: in to the waist, out to the saucer', () => {
    const legs = spaceNeedleParts().filter((p) => p.kind === 'cylinder' && p.color === 0xf2f0eb && p.pos[1] < 150 && Math.hypot(p.pos[0], p.pos[2]) > 5.5);
    const r = (y0: number, y1: number) => {
      const s = legs.filter((p) => p.pos[1] >= y0 && p.pos[1] < y1).map((p) => Math.hypot(p.pos[0], p.pos[2]));
      return s.reduce((a, b) => a + b, 0) / s.length;
    };
    // A straight leg from r 18 at the ground to r 5.8 at 105 m would be at r 11.9 half way up; this one is further in.
    expect(r(45, 60)).toBeLessThan(11);
    expect(r(45, 60)).toBeGreaterThan(7);
    expect(r(0, 15)).toBeGreaterThan(14);
    expect(r(140, 152)).toBeGreaterThan(9);
  });
});
