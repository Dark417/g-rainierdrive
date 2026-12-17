// Tasks P1-7: the `corridor` scene. The car drives the road corridor of a RoadWorld; runs headless (no three.js here).
import type { EngineContext, LatLon, Scene } from '../../engine/core';
import type { Pose, Vec3 } from '../../engine/sim';
import { createFlatScenery } from '../../engine/scenery';
import type { Vehicle } from '../../engine/vehicle';
import { createPlayerVehicle } from './player-vehicle';
import { createCarVisual } from './car-visual';
import type { RoadWorld } from './roads';
import { roadLabel } from './hud';

const GROUND_MARGIN = 500; // m of drawn ground beyond the outermost road
const FOG_NEAR = 300; // m; the camera's far plane is 2000 m
const FOG_FAR = 1500;
const ROAD_Y = 0.1; // m; the road surface above the ground top at y = 0 (the view adds polygon offset)
const ROAD_NAME_EVERY = 6; // steps between nearest-edge lookups for the road name
const ROUTE_AHEAD = 25; // m past the nearest route point
const ROUTE_SNAP = 150; // m; a named place this close to the route starts on it, facing along it

/** The pose on `route` nearest `p`, nose along the route; null when the route is farther than ROUTE_SNAP. */
export function poseOnRoute(route: Vec3[], p: Vec3, y: number): Pose | null {
  let best = -1;
  let bestD = ROUTE_SNAP;
  for (let i = 0; i < route.length - 1; i++) {
    const d = Math.hypot(route[i].x - p.x, route[i].z - p.z);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best < 0) return null;
  // Move a little way along the route, so the pose sits inside a block and not on a junction.
  let left = ROUTE_AHEAD;
  let i = best;
  while (i < route.length - 2 && Math.hypot(route[i + 1].x - route[i].x, route[i + 1].z - route[i].z) < left) {
    left -= Math.hypot(route[i + 1].x - route[i].x, route[i + 1].z - route[i].z);
    i++;
  }
  const a = route[i];
  const b = route[i + 1];
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const t = Math.min(left, len) / len;
  const heading = Math.atan2(b.x - a.x, -(b.z - a.z));
  return {
    position: { x: a.x + (b.x - a.x) * t, y, z: a.z + (b.z - a.z) * t },
    rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) },
  };
}

/**
 * Scene factory: the car starts on the road nearest the origin (the Space Needle), nose along the road. With `route`
 * (the game's loop), the start and every teleport within ROUTE_SNAP of it sit on the route facing its direction of
 * travel, so the autopilot never starts against the traffic on a divided road.
 */
export function createCorridorScene(world: RoadWorld, teleports: Record<string, LatLon>, route?: LatLon[]): (ctx: EngineContext) => Promise<Scene> {
  return async ({ physics, view }) => {
    const { enu, graph, corridor } = world;
    corridor.addColliders(physics);
    physics.step(); // colliders become visible to the car's wheel rays only after a step

    const local = route?.map((p) => enu.toLocal(p)) ?? [];
    const place = (p: Vec3): Pose => {
      const fallback = corridor.nearestValidPose(p);
      return poseOnRoute(local, p, fallback.position.y) ?? fallback;
    };
    const start = place({ x: 0, y: 0, z: 0 });
    const car = createPlayerVehicle(physics);
    car.spawn(start);

    const safePoses: Record<string, Pose> = {};
    for (const [name, ll] of Object.entries(teleports)) safePoses[name] = place(enu.toLocal(ll));

    const carBox = createCarVisual(view);
    carBox.setPose(start);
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
      view.addPolygons(corridor.drawPolygons?.() ?? corridor.polygons, { color: 0x6e6e6e, y: ROAD_Y });
      view.addLines(corridor.walls, { color: 0xffffff, y: ROAD_Y + 0.03 });
      view.setFog(FOG_NEAR, FOG_FAR);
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
      roads: graph,
      roadName: () => road,
      setVehicleAppearance(a) {
        car.use(a.body);
        carBox.setAppearance(a);
      },
      vehicleAppearance: () => carBox.appearance(),
      step(input) {
        const v = scene.active;
        v.applyInput(input);
        physics.step();
        v.postStep();
        const s = v.state();
        carBox.setPose(s.pose, s.lean);
        if (++steps % ROAD_NAME_EVERY === 0) road = roadLabel(graph.nearestEdge(v.state().pose.position).edge);
      },
      refresh() {
        const { pose, lean } = scene.active.state();
        carBox.setPose(pose, lean);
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
