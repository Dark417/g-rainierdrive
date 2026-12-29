// P14-F1-T2: a finer Great Wheel: 42 gondolas on the rim and over the pier, paired spokes, light rings; same size and
// place, at most 15,000 triangles, one mesh per colour.
import { describe, expect, it } from 'vitest';
import { Mesh } from 'three';
import { buildCompoundModel, partsBounds } from '../../src/engine/scenery';
import { GREAT_WHEEL_GONDOLAS, GREAT_WHEEL_GONDOLA_R, GREAT_WHEEL_HUB_Y, cityWorld, createLandmarks } from '../../src/games/rainier-drive';

describe('Great Wheel (P14-F1-T2)', () => {
  const { enu, corridor } = cityWorld();
  const wheel = createLandmarks(enu, corridor).find((l) => l.id === 'great-wheel')!;

  it('42 gondolas, evenly round the rim, every one above the pier deck', () => {
    const cabins = wheel.parts.filter((p) => p.kind === 'box' && p.color === 0x9cc3dd);
    expect(GREAT_WHEEL_GONDOLAS).toBe(42);
    expect(cabins).toHaveLength(42);
    const angles = cabins.map((p) => Math.atan2(p.pos[1] + 0.25 - GREAT_WHEEL_HUB_Y, p.pos[0])).sort((a, b) => a - b);
    for (const p of cabins) {
      expect(Math.hypot(p.pos[0], p.pos[1] + 0.25 - GREAT_WHEEL_HUB_Y)).toBeCloseTo(GREAT_WHEEL_GONDOLA_R, 3);
      expect(p.pos[1] - (p.kind === 'box' ? p.size[1] / 2 : 0)).toBeGreaterThan(3); // deck top
    }
    for (let i = 1; i < angles.length; i++) expect(angles[i] - angles[i - 1]).toBeCloseTo((2 * Math.PI) / 42, 6);
  });

  it('keeps its size and place (53 m rim, 34 m exclusion)', () => {
    const b = partsBounds(wheel.parts);
    expect(b.max.y).toBeGreaterThan(56);
    expect(b.max.y).toBeLessThanOrEqual(60);
    expect(b.radius).toBeLessThanOrEqual(wheel.excludeRadius);
  });

  it('at most 15,000 triangles, drawn as one mesh per colour', () => {
    const built = buildCompoundModel(wheel);
    let tris = 0, meshes = 0;
    built.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      meshes++;
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.getAttribute('position').count) / 3;
    });
    expect(wheel.mergeByColor).toBe(true);
    expect(tris).toBeLessThanOrEqual(15_000);
    expect(meshes).toBe(new Set(wheel.parts.map((p) => p.color)).size);
    console.log(`Great Wheel: ${wheel.parts.length} parts, ${tris} triangles, ${meshes} meshes`);
    built.dispose();
  });
});
