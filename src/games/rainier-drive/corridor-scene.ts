// Tasks P1-7: the `corridor` scene. The car drives the road corridor of a RoadWorld; runs headless (no three.js here).
import type { EngineContext, LatLon, Scene } from '../../engine/core';
import type { Pose } from '../../engine/sim';
import { createFlatScenery } from '../../engine/scenery';
import { createCar, type Vehicle } from '../../engine/vehicle';
import { carPhysics } from './car-physics';
import type { RoadWorld } from './roads';

/** Scene factory: the car starts on the road nearest the origin (the Space Needle), nose along the road. */
export function createCorridorScene(world: RoadWorld, teleports: Record<string, LatLon>): (ctx: EngineContext) => Promise<Scene> {
  return async ({ physics, view }) => {
    const { enu, corridor } = world;
    corridor.addColliders(physics);
    physics.step(); // colliders become visible to the car's wheel rays only after a step

    const start = corridor.nearestValidPose({ x: 0, y: 0, z: 0 });
    const car = createCar(physics, carPhysics);
    car.spawn(start);

    const safePoses: Record<string, Pose> = {};
    for (const [name, ll] of Object.entries(teleports)) safePoses[name] = corridor.nearestValidPose(enu.toLocal(ll));

    let carBox: { setPose(pose: Pose): void } | null = null;
    if (view) {
      // P1-10: road surface (corridor polygons) and walls.
      carBox = view.addBox({ center: start.position, halfExtents: carPhysics.halfExtents, color: 0x1f3a93, marker: 0xf2e6b0 });
    }

    const scene: Scene = {
      active: car as Vehicle,
      possess(next) {
        scene.active = next;
      },
      constraint: corridor,
      scenery: createFlatScenery(),
      safePoses,
      step(input) {
        const v = scene.active;
        v.applyInput(input);
        physics.step();
        v.postStep();
        carBox?.setPose(v.state().pose);
      },
      reset() {
        const v = scene.active;
        v.spawn(corridor.nearestValidPose(v.state().pose.position), 0);
      },
      dispose() {
        // Corridor colliders stay in `physics` (addColliders returns no handles); the owner disposes the world.
        car.dispose();
      },
    };
    return scene;
  };
}
