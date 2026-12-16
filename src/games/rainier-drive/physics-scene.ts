// The P0 `physics` scene: a 500 m flat arena, 2 m perimeter walls, three test walls, one car at the centre facing north.
import type { ColliderHandle, Pose, Vec3 } from '../../engine/sim';
import type { EngineContext, Scene, WorldConstraint } from '../../engine/core';
import { createFlatScenery } from '../../engine/scenery';
import type { Vehicle } from '../../engine/vehicle';
import { createPlayerVehicle } from './player-vehicle';
import { createCarVisual } from './car-visual';

export const ARENA_HALF = 250; // m, the arena is 500 m square
export const WALL_HEIGHT = 2; // m
const WALL_HALF_THICKNESS = 0.5;

export interface WallBox { center: Vec3; halfExtents: Vec3; rotationY?: number }

/** Three test walls in the arena, all within 150 m of the spawn. */
export const TEST_WALLS: readonly WallBox[] = [
  { center: { x: 0, y: 1, z: -100 }, halfExtents: { x: 10, y: 1, z: 0.5 } }, // dead ahead of the spawn, faces south
  { center: { x: 60, y: 1, z: -40 }, halfExtents: { x: 15, y: 1, z: 0.5 }, rotationY: Math.PI / 4 },
  { center: { x: -50, y: 1, z: 60 }, halfExtents: { x: 0.5, y: 1, z: 20 } },
];

const T = WALL_HALF_THICKNESS;
const H = WALL_HEIGHT / 2;
const PERIMETER: readonly WallBox[] = [
  { center: { x: 0, y: H, z: -ARENA_HALF - T }, halfExtents: { x: ARENA_HALF + 2 * T, y: H, z: T } },
  { center: { x: 0, y: H, z: ARENA_HALF + T }, halfExtents: { x: ARENA_HALF + 2 * T, y: H, z: T } },
  { center: { x: -ARENA_HALF - T, y: H, z: 0 }, halfExtents: { x: T, y: H, z: ARENA_HALF } },
  { center: { x: ARENA_HALF + T, y: H, z: 0 }, halfExtents: { x: T, y: H, z: ARENA_HALF } },
];
const GROUND: WallBox = { center: { x: 0, y: -0.5, z: 0 }, halfExtents: { x: ARENA_HALF, y: 0.5, z: ARENA_HALF } };

/** Where the car starts and where teleport('center') puts it: the centre, 1 m up, facing north. */
export const SPAWN_POSE: Pose = { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };

/** The arena as a WorldConstraint: inside the perimeter walls and above the floor. */
export function createArenaConstraint(): WorldConstraint & { handles: ColliderHandle[] } {
  const handles: ColliderHandle[] = [];
  return {
    handles,
    contains(p, margin = 0) {
      const lim = ARENA_HALF - margin;
      return Math.abs(p.x) <= lim && Math.abs(p.z) <= lim && p.y > -2;
    },
    nearestValidPose(p) {
      const lim = ARENA_HALF - 5;
      const c = (v: number) => Math.max(-lim, Math.min(lim, v));
      return { position: { x: c(p.x), y: 1, z: c(p.z) }, rotation: { ...SPAWN_POSE.rotation } };
    },
    addColliders(world) {
      for (const b of [GROUND, ...PERIMETER]) handles.push(world.addStaticBox(b.center, b.halfExtents));
    },
  };
}

export async function createPhysicsScene(ctx: EngineContext): Promise<Scene> {
  const { physics, view } = ctx;
  const constraint = createArenaConstraint();
  constraint.addColliders(physics);
  const handles = constraint.handles;
  for (const w of TEST_WALLS) handles.push(physics.addStaticBox(w.center, w.halfExtents, w.rotationY));
  physics.step(); // colliders become visible to the car's wheel rays only after a step

  const car = createPlayerVehicle(physics);
  car.spawn(SPAWN_POSE);

  const carBox = createCarVisual(view);
  carBox.setPose(SPAWN_POSE);
  if (view) {
    view.addBox({ ...GROUND, color: 0x6b8f5e, grid: true });
    for (const w of PERIMETER) view.addBox({ ...w, color: 0x888888 });
    for (const w of TEST_WALLS) view.addBox({ ...w, color: 0xc0504d });
  }

  const scene: Scene = {
    setVehicleAppearance(a) {
      car.use(a.body);
      carBox.setAppearance(a);
    },
    vehicleAppearance: () => carBox.appearance(),
    active: car as Vehicle,
    possess(next) {
      scene.active = next;
    },
    constraint,
    scenery: createFlatScenery(),
    safePoses: { center: SPAWN_POSE },
    step(input) {
      const v = scene.active;
      v.applyInput(input);
      physics.step();
      v.postStep();
      const s = v.state();
      carBox.setPose(s.pose, s.lean);
    },
    dispose() {
      for (const h of handles) physics.remove(h);
      handles.length = 0;
      car.dispose();
    },
  };
  return scene;
}
