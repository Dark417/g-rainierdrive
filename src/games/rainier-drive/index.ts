import type { GameDefinition } from '../../engine/core';
import { bindings } from './bindings';
import { CAR_CATALOG } from './cars';
import { createPhysicsScene } from './physics-scene';
import { createCorridorScene } from './corridor-scene';
import { createCityScene } from './city-scene';
import { HERO_VIA, LOOP_VIA, OLYMPIC_VIA, TELEPORTS, buildLoopRoute, buildPointRoute, cityWorld, roadWorld } from './roads';

export { carPhysics, motorcyclePhysics } from './car-physics';
export { CAR_CATALOG, DEFAULT_CAR_ID, MOTORCYCLES, PLAYER_VEHICLES, TRAFFIC_MODELS, findCar, hexToColorInt, resolveCarSelection } from './cars';
export { chaseCameraConfig, flightCameraConfig, footCameraConfig } from './camera';
export { ARENA_HALF, SPAWN_POSE, TEST_WALLS } from './physics-scene';
export { FINE_ZONES, LOOP_VIA, OLYMPIC_VIA, ORIGIN, TELEPORTS, buildLoopRoute, buildPointRoute, cityWorld, createCityWorld, createRoadWorld, roadWorld } from './roads';
export type { RoadWorld, TeleportId } from './roads';
export { createCorridorScene } from './corridor-scene';
export { BRIDGE_SIDE_DEPTH, CAR_SILHOUETTE_COLOR, buildBridgeSides, createCityScene } from './city-scene';
export {
  LANDMARK_LABELS,
  LANDMARK_LOCATIONS,
  createLandmarks,
  createP3Landmarks,
  createP14Landmarks,
  createParadise,
  paradiseSight,
  createSeatacTerminal,
  SEATAC_CANOPY_CLEAR_M,
  PARADISE_SNOW,
  PIKE_CORNER,
  pikePlaceArcadeParts,
  pikePlaceCornerParts,
  GREAT_WHEEL_GONDOLAS,
  GREAT_WHEEL_GONDOLA_R,
  GREAT_WHEEL_HUB_Y,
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
export { TELEPORT_MENU_ITEMS, createTeleportMenu, sceneHasTeleport, teleportToTarget } from './teleport-menu';
export type { TeleportMenuHandle, TeleportMenuItem } from './teleport-menu';
export { CONTROLS_HELP, createUiControls, createUiState } from './ui-controls';
export type { UiControlsHandle, UiSnapshot, UiStateController } from './ui-controls';
export { extractRoadSigns, nearbySigns } from './signs';
export type { RoadSignSpec } from './signs';
export { FERRY_ROUTES, findFerry, nearbyFerry, takeFerry } from './ferries';
export type { FerryRoute } from './ferries';
export { PLACES, searchPlaces } from './places';
export type { PlaceEntry } from './places';
export { LAUNCHES } from './launches';
export type { LaunchPlace } from './launches';
export { RESET_KEY } from './bindings';
export { sound } from './sound';
export { createEnvironment, lookFor, parseTime, parseWeather, seattleInstant, sunAt } from './environment';
export type { EnvironmentInfo, GameEnvironment, TimeMode, Weather } from './environment';

const loop = buildLoopRoute(roadWorld(), LOOP_VIA);
/** The destinations on the Seattle loop: the only ones the corridor scene (loop roads only) can reach. */
const LOOP_TELEPORTS = {
  spaceNeedle: TELEPORTS.spaceNeedle,
  pikePlace: TELEPORTS.pikePlace,
  stadiums: TELEPORTS.stadiums,
  seatac: TELEPORTS.seatac,
  i5: TELEPORTS.i5,
};
let rainierCache: ReturnType<typeof buildPointRoute> | null = null;
let heroCache: ReturnType<typeof buildPointRoute> | null = null;
let bellinghamCache: ReturnType<typeof buildPointRoute> | null = null;
let spokaneCache: ReturnType<typeof buildPointRoute> | null = null;
let olympicCache: ReturnType<typeof buildLoopRoute> | null = null;
let portlandCache: ReturnType<typeof buildPointRoute> | null = null;
let craterLakeCache: ReturnType<typeof buildPointRoute> | null = null;
let us101OregonCache: ReturnType<typeof buildPointRoute> | null = null;
const routes = {
  loop,
  get rainier() {
    return (rainierCache ??= buildPointRoute(cityWorld(), TELEPORTS.seatac, TELEPORTS.paradise));
  },
  /** The hero route (P10-F10): Space Needle, I-5, SR 167, SR 512, SR 161, SR 7, SR 706, Paradise (168 km). */
  get hero() {
    return (heroCache ??= buildPointRoute(cityWorld(), TELEPORTS.spaceNeedle, TELEPORTS.paradise, HERO_VIA));
  },
  get bellingham() {
    return (bellinghamCache ??= buildPointRoute(cityWorld(), TELEPORTS.spaceNeedle, TELEPORTS.bellingham, [
      { lat: 47.6198, lon: -122.3478 }, // John St eastbound (matches Space Needle spawn heading)
    ]));
  },
  get spokane() {
    return (spokaneCache ??= buildPointRoute(cityWorld(), TELEPORTS.spaceNeedle, TELEPORTS.spokane, [
      { lat: 47.6198, lon: -122.3478 }, // John St eastbound
    ]));
  },
  get olympic() {
    return (olympicCache ??= buildLoopRoute(cityWorld(), OLYMPIC_VIA));
  },
  get portland() {
    return (portlandCache ??= buildPointRoute(cityWorld(), TELEPORTS.olympia, TELEPORTS.portland));
  },
  get craterLake() {
    return (craterLakeCache ??= buildPointRoute(cityWorld(), TELEPORTS.portland, TELEPORTS.craterLake, [TELEPORTS.bend]));
  },
  get us101Oregon() {
    return (us101OregonCache ??= buildPointRoute(
      cityWorld(),
      { lat: 46.1879, lon: -123.8313 }, // Astoria (Astoria-Megler Bridge)
      { lat: 41.9999, lon: -124.2084 }, // US 101 at the California line (OSM node 35858017, 10 m south of 42 N)
      [TELEPORTS.cannonBeach],
    ));
  },
};

export const game: GameDefinition = {
  id: 'rainier-drive',
  defaultScene: 'city',
  scenes: {
    physics: createPhysicsScene,
    corridor: (ctx) => createCorridorScene(roadWorld(), LOOP_TELEPORTS, loop)(ctx),
    city: (ctx) => createCityScene(cityWorld(), TELEPORTS, loop)(ctx),
  },
  vehicles: [...CAR_CATALOG],
  bindings,
  routes,
  teleports: TELEPORTS,
};
