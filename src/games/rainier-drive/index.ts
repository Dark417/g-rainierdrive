import type { GameDefinition } from '../../engine/core';
import { bindings } from './bindings';
import { createPhysicsScene } from './physics-scene';
import { TELEPORTS, buildLoop } from './roads';

export { carPhysics } from './car-physics';
export { chaseCameraConfig } from './camera';
export { ORIGIN, roadWorld } from './roads';
export { ARENA_HALF, SPAWN_POSE, TEST_WALLS } from './physics-scene';

export const game: GameDefinition = {
  id: 'rainier-drive',
  defaultScene: 'physics',
  // P1-7 replaces the corridor placeholder with the real scene.
  scenes: { physics: createPhysicsScene, corridor: () => Promise.reject(new Error('the corridor scene arrives with P1-7')) },
  // One placeholder car; the real catalogue arrives with P5 (data/cars.json "cars").
  vehicles: [
    {
      id: 'placeholder',
      brand: 'Generic',
      model: 'Box',
      body: 'sedan',
      visualSize: [1.8, 1.5, 4.6],
      model3d: null,
      colors: ['#1f3a93'],
    },
  ],
  bindings,
  routes: { loop: buildLoop() },
  teleports: TELEPORTS,
};
