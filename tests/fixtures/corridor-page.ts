// Test-only page (dev server: /tests/fixtures/corridor.html?tiles=off): the real shell and game, with the `corridor`
// scene, loop route and teleports built from the synthetic fixture mini-roads.json instead of data/loop-roads.json.
import { startShell } from '../../src/shell';
import type { LoopRoadsJson } from '../../src/engine/world';
import { ORIGIN, RESET_KEY, buildLoopRoute, chaseCameraConfig, createCorridorScene, createHud, createMap, createRoadWorld, game } from '../../src/games/rainier-drive';
import mini from './mini-roads.json';

const world = createRoadWorld(mini as unknown as LoopRoadsJson);
const L = (x: number, z: number) => world.enu.toLatLon({ x, y: 0, z });
/** Same as tests/unit/corridor-scene.test.ts: grid, I 5 southbound (x = 390), SR 518 (z = 2800). */
const FIXTURE_TELEPORTS = { spaceNeedle: ORIGIN, seatac: L(0, 2800), i5: L(390, 1500) };
const VIA = [ORIGIN, L(380, 1500), L(0, 2810), L(-400, 1500), L(-300, 250)];

void startShell(
  {
    ...game,
    defaultScene: 'corridor',
    scenes: { ...game.scenes, corridor: createCorridorScene(world, FIXTURE_TELEPORTS) },
    routes: { loop: buildLoopRoute(world, VIA) },
    teleports: FIXTURE_TELEPORTS,
  },
  { cameraConfig: chaseCameraConfig, createHud, resetKey: RESET_KEY, createMap },
);
