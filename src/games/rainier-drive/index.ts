import type { GameDefinition } from '../../engine/core';
import { bindings } from './bindings';
import { createPhysicsScene } from './physics-scene';

export { carPhysics } from './car-physics';
export { chaseCameraConfig } from './camera';
export { ARENA_HALF, SPAWN_POSE, TEST_WALLS } from './physics-scene';
export { LOOP_VIA, ORIGIN, TELEPORTS, buildLoopRoute, createRoadWorld } from './roads';
export type { RoadWorld } from './roads';
export { createCorridorScene } from './corridor-scene';
export { createHud } from './hud';
export { RESET_KEY } from './bindings';

export const game: GameDefinition = {
  id: 'rainier-drive',
  defaultScene: 'physics',
  scenes: { physics: createPhysicsScene },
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
  routes: {},
  teleports: {},
};
