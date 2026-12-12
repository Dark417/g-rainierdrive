import type { GameDefinition } from '../../engine/core';
import { bindings } from './bindings';
import { createPhysicsScene } from './physics-scene';
import { createCorridorScene } from './corridor-scene';
import { createCityScene } from './city-scene';
import { LOOP_VIA, TELEPORTS, buildLoopRoute, cityWorld, roadWorld } from './roads';

export { carPhysics } from './car-physics';
export { chaseCameraConfig } from './camera';
export { ARENA_HALF, SPAWN_POSE, TEST_WALLS } from './physics-scene';
export { FINE_ZONES, LOOP_VIA, ORIGIN, TELEPORTS, buildLoopRoute, cityWorld, createCityWorld, createRoadWorld, roadWorld } from './roads';
export type { RoadWorld, TeleportId } from './roads';
export { createCorridorScene } from './corridor-scene';
export { BRIDGE_SIDE_DEPTH, CAR_SILHOUETTE_COLOR, buildBridgeSides, createCityScene } from './city-scene';
export {
  LANDMARK_LABELS,
  LANDMARK_LOCATIONS,
  createLandmarks,
  createP3Landmarks,
  greatWheelParts,
  isInsideLandmark,
  nearbyLandmarkLabels,
  pikePlaceParts,
  resolveLandmarkLabels,
  seatacTowerParts,
  spaceNeedleParts,
  stadiumParts,
} from './landmarks';
export type { LandmarkLabelSpec, ResolvedLandmarkLabel } from './landmarks';
export { createHud } from './hud';
export { createMap } from './minimap';
export { TELEPORT_MENU_ITEMS, createTeleportMenu, teleportToTarget } from './teleport-menu';
export type { TeleportMenuHandle, TeleportMenuItem } from './teleport-menu';
export { CONTROLS_HELP, createUiControls, createUiState } from './ui-controls';
export type { UiControlsHandle, UiSnapshot, UiStateController } from './ui-controls';
export { extractRoadSigns, nearbySigns } from './signs';
export type { RoadSignSpec } from './signs';
export { RESET_KEY } from './bindings';

const loop = buildLoopRoute(roadWorld(), LOOP_VIA);

export const game: GameDefinition = {
  id: 'rainier-drive',
  defaultScene: 'city',
  scenes: {
    physics: createPhysicsScene,
    corridor: (ctx) => createCorridorScene(roadWorld(), TELEPORTS, loop)(ctx),
    city: (ctx) => createCityScene(cityWorld(), TELEPORTS, loop)(ctx),
  },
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
  routes: { loop },
  teleports: TELEPORTS,
};
