// P1-15 F6: the road does not depth-fight the ground. A real GPU is needed to see flicker (the playtest ran under
// software rendering), so this checks the values: surface y = 0.1, polygon offset on its material, edge lines above it.
import { describe, expect, it } from 'vitest';
import { createRoadMaterial } from '../../src/engine/render/view';
import type { SceneView } from '../../src/engine/render';
import { createPhysicsWorld } from '../../src/engine/sim';
import type { LoopRoadsJson } from '../../src/engine/world';
import { createCorridorScene, createRoadWorld } from '../../src/games/rainier-drive';
import mini from '../fixtures/mini-roads.json';

describe('road surface', () => {
  it('road material pulls toward the camera with polygon offset', () => {
    const m = createRoadMaterial(0x6e6e6e);
    expect(m.polygonOffset).toBe(true);
    expect(m.polygonOffsetFactor).toBeLessThan(0);
    expect(m.polygonOffsetUnits).toBeLessThan(0);
  });

  it('the corridor scene draws the surface at y = 0.1 and the edge lines above it', async () => {
    const seen: { poly?: number; lines?: number } = {};
    const view = {
      addBox: () => ({ setPose() {} }),
      addCar: () => ({ setPose() {}, setAppearance() {}, remove() {} }),
      addPolygons: (_p: unknown, o: { y: number }) => { seen.poly = o.y; },
      addLines: (_l: unknown, o: { y: number }) => { seen.lines = o.y; },
      setFog() {},
    } as unknown as SceneView;
    const physics = await createPhysicsWorld();
    const scene = await createCorridorScene(createRoadWorld(mini as unknown as LoopRoadsJson), {})({ physics, view });
    scene.dispose();
    physics.dispose();
    expect(seen.poly).toBe(0.1);
    expect(seen.lines).toBeGreaterThan(0.1);
    expect(seen.lines).toBeLessThan(0.3);
  });
});
