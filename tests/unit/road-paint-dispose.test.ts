// Review PR31 finding 1: the road paint layer must free its last geometries and its two materials when the city scene
// is taken down; replacing a geometry on `update` freed only the one before it.
import { describe, expect, it } from 'vitest';
import { createRoadPaintLayer } from '../../src/engine/scenery';
import type { BufferGeometry, Material, Mesh } from 'three';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';

describe('road paint layer dispose (review PR31 finding 1)', () => {
  it('dispose() frees the geometry and the material of both meshes, the ones drawn last', () => {
    const world = cityWorld();
    const layer = createRoadPaintLayer(world.graph, 400, () => true);
    layer.update(world.enu.toLocal(TELEPORTS.spaceNeedle));
    expect(layer.count().white).toBeGreaterThan(0);
    const meshes = layer.group.children as Mesh<BufferGeometry, Material>[];
    expect(meshes.length).toBe(2);
    const freed: string[] = [];
    for (const m of meshes) {
      m.geometry.addEventListener('dispose', () => freed.push(`${m.name} geometry`));
      m.material.addEventListener('dispose', () => freed.push(`${m.name} material`));
    }
    layer.dispose();
    expect(freed.sort()).toEqual(['white geometry', 'white material', 'yellow geometry', 'yellow material']);
  }, 120_000);
});
