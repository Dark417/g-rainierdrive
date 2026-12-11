// Tasks P2-4: the `city` scene. The car drives the layered corridor of the city world, on the road surface with heights;
// same start, teleport, reset and road-name rules as the `corridor` scene. Runs headless (no three.js here).
import type { EngineContext, LatLon, Scene } from '../../engine/core';
import type { Pose, Vec3 } from '../../engine/sim';
import { createFlatScenery } from '../../engine/scenery';
import { createCar, type Vehicle } from '../../engine/vehicle';
import { carPhysics } from './car-physics';
import { poseOnRoute } from './corridor-scene';
import { SPAWN_POSE } from './physics-scene';
import type { RoadWorld } from './roads';
import { roadLabel } from './hud';

const FOG_NEAR = 300; // m; the camera's far plane is 2000 m
const FOG_FAR = 1500;
const LINE_LIFT = 0.05; // m; edge lines above the road surface
const ROAD_NAME_EVERY = 6; // steps between nearest-edge lookups for the road name
const FALL_RESET = 5; // m below the road surface: the car is put back on the road

/**
 * Scene factory: like `createCorridorScene`, on a world built with heights and `layered: true` (`cityWorld()`). Poses
 * on the route take the road surface height there. The road surface (a trimesh) and the walls are the only colliders.
 */
export function createCityScene(world: RoadWorld, teleports: Record<string, LatLon>, route?: LatLon[]): (ctx: EngineContext) => Promise<Scene> {
  return async ({ physics, view }) => {
    const { enu, graph, corridor } = world;
    corridor.addColliders(physics);
    physics.step(); // colliders become visible to the car's wheel rays only after a step

    const spawnY = SPAWN_POSE.position.y; // the corridor's poses sit this far above the road
    const local = route?.map((p) => enu.toLocal(p)) ?? [];
    const place = (p: Vec3): Pose => {
      const fallback = corridor.nearestValidPose(p);
      const onRoute = poseOnRoute(local, p, fallback.position.y);
      if (!onRoute) return fallback;
      const h = corridor.surfaceHeight(onRoute.position);
      if (h !== null) onRoute.position.y = h + spawnY;
      return onRoute;
    };
    const start = place({ x: 0, y: 0, z: 0 });
    const car = createCar(physics, carPhysics);
    car.spawn(start);

    const safePoses: Record<string, Pose> = {};
    for (const [name, ll] of Object.entries(teleports)) safePoses[name] = place(enu.toLocal(ll));

    let carBox: { setPose(pose: Pose): void } | null = null;
    if (view) {
      // Grey road surface and white edge lines at their heights; the walls themselves stay invisible.
      const s = corridor.surface();
      view.addMesh(s.positions, s.indices, { color: 0x6e6e6e });
      const w = corridor.walls, wy = corridor.wallY;
      const lines = new Float32Array((w.length / 4) * 6);
      for (let k = 0; k < w.length / 4; k++) {
        lines.set([w[k * 4], wy[k * 2] + LINE_LIFT, w[k * 4 + 1], w[k * 4 + 2], wy[k * 2 + 1] + LINE_LIFT, w[k * 4 + 3]], k * 6);
      }
      view.addLines3d(lines, { color: 0xffffff });
      view.setFog(FOG_NEAR, FOG_FAR);
      carBox = view.addBox({ center: start.position, halfExtents: carPhysics.halfExtents, color: 0x1f3a93, marker: 0xf2e6b0 });
    }

    let road = roadLabel(graph.nearestEdge(start.position).edge);
    let steps = 0;

    /** True when `p` is more than FALL_RESET under the road (the nearest level, or the nearest road outside the corridor). */
    const fallen = (p: Vec3): boolean => {
      const h = corridor.surfaceHeight(p) ?? corridor.nearestValidPose(p).position.y - spawnY;
      return p.y < h - FALL_RESET;
    };

    const scene: Scene = {
      active: car as Vehicle,
      possess(next) {
        scene.active = next;
      },
      constraint: corridor,
      scenery: createFlatScenery(),
      safePoses,
      toLocal: (p) => enu.toLocal(p),
      roads: graph,
      roadName: () => road,
      step(input) {
        const v = scene.active;
        v.applyInput(input);
        physics.step();
        v.postStep();
        if (fallen(v.state().pose.position)) scene.reset!();
        carBox?.setPose(v.state().pose);
        if (++steps % ROAD_NAME_EVERY === 0) road = roadLabel(graph.nearestEdge(v.state().pose.position).edge);
      },
      refresh() {
        const { pose } = scene.active.state();
        carBox?.setPose(pose);
        road = roadLabel(graph.nearestEdge(pose.position).edge);
      },
      reset() {
        const v = scene.active;
        v.spawn(corridor.nearestValidPose(v.state().pose.position), 0);
        scene.refresh!();
      },
      dispose() {
        // Corridor colliders stay in `physics` (addColliders returns no handles); the owner disposes the world.
        car.dispose();
      },
    };
    return scene;
  };
}
