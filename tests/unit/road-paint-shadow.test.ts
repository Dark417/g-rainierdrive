// Review PR26 round 7 finding 1: road paint lies 5 cm above the road; as a shadow caster it drew dark stripes beside
// itself in low sun and put the paint of nine squares into the shadow pass. It takes shadows and casts none.
import { describe, expect, it } from 'vitest';
import type { Mesh } from 'three';
import { tagShadows } from '../../src/engine/render/shadows';
import { createRoadPaintLayer } from '../../src/engine/scenery';
import { TELEPORTS, cityWorld } from '../../src/games/rainier-drive';

describe('road paint shadows (review PR26 round 7 finding 1)', () => {
  it('both paint meshes receive shadows and cast none once the view has tagged them', () => {
    const world = cityWorld();
    const layer = createRoadPaintLayer(world.graph, 400, () => true);
    layer.update(world.enu.toLocal(TELEPORTS.spaceNeedle));
    expect(layer.count().white).toBeGreaterThan(0);
    tagShadows(layer.group); // what `view.attach()` does
    const meshes = layer.group.children as Mesh[];
    expect(meshes.map((m) => m.name).sort()).toEqual(['white', 'yellow']);
    for (const m of meshes) {
      expect(m.receiveShadow, `${m.name} receives`).toBe(true);
      expect(m.castShadow, `${m.name} casts`).toBe(false);
    }
  }, 120_000);
});
