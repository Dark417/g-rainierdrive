// Tasks P1-7: the `corridor` scene. The car drives the road corridor of a RoadWorld; runs headless (no three.js here).
import type { EngineContext, LatLon, Scene } from '../../engine/core';
import type { Pose } from '../../engine/sim';
import { createFlatScenery } from '../../engine/scenery';
import { createCar, type Vehicle } from '../../engine/vehicle';
import { carPhysics } from './car-physics';
import type { RoadWorld } from './roads';
import { roadLabel } from './hud';

const GROUND_MARGIN = 500; // m of drawn ground beyond the outermost road
const FOG_NEAR = 300; // m; the camera's far plane is 2000 m
const FOG_FAR = 1500;
const ROAD_NAME_EVERY = 6; // steps between nearest-edge lookups for the road name

/** Scene factory: the car starts on the road nearest the origin (the Space Needle), nose along the road. */
export function createCorridorScene(world: RoadWorld, teleports: Record<string, LatLon>): (ctx: EngineContext) => Promise<Scene> {
  return async ({ physics, view }) => {
    const { enu, graph, corridor } = world;
    corridor.addColliders(physics);
    physics.step(); // colliders become visible to the car's wheel rays only after a step

    const start = corridor.nearestValidPose({ x: 0, y: 0, z: 0 });
    const car = createCar(physics, carPhysics);
    car.spawn(start);

    const safePoses: Record<string, Pose> = {};
    for (const [name, ll] of Object.entries(teleports)) safePoses[name] = corridor.nearestValidPose(enu.toLocal(ll));

    let carBox: { setPose(pose: Pose): void } | null = null;
    if (view) {
      // Ground under the whole network, grey road surface, white edge lines; the walls themselves stay invisible.
      const w = corridor.walls;
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < w.length; i += 2) {
        minX = Math.min(minX, w[i]); maxX = Math.max(maxX, w[i]);
        minZ = Math.min(minZ, w[i + 1]); maxZ = Math.max(maxZ, w[i + 1]);
      }
      view.addBox({
        center: { x: (minX + maxX) / 2, y: -0.5, z: (minZ + maxZ) / 2 },
        halfExtents: { x: (maxX - minX) / 2 + GROUND_MARGIN, y: 0.5, z: (maxZ - minZ) / 2 + GROUND_MARGIN },
        color: 0x6b8f5e,
      });
      view.addPolygons(corridor.polygons, { color: 0x6e6e6e, y: 0.03 });
      view.addLines(corridor.walls, { color: 0xffffff, y: 0.06 });
      view.setFog(FOG_NEAR, FOG_FAR);
      carBox = view.addBox({ center: start.position, halfExtents: carPhysics.halfExtents, color: 0x1f3a93, marker: 0xf2e6b0 });
    }

    let road = roadLabel(graph.nearestEdge(start.position).edge);
    let steps = 0;

    const scene: Scene = {
      active: car as Vehicle,
      possess(next) {
        scene.active = next;
      },
      constraint: corridor,
      scenery: createFlatScenery(),
      safePoses,
      toLocal: (p) => enu.toLocal(p),
      roadName: () => road,
      step(input) {
        const v = scene.active;
        v.applyInput(input);
        physics.step();
        v.postStep();
        carBox?.setPose(v.state().pose);
        if (++steps % ROAD_NAME_EVERY === 0) road = roadLabel(graph.nearestEdge(v.state().pose.position).edge);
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
