// Tasks P2-4: the `city` scene. The car drives the layered corridor of the city world, on the road surface with heights;
// same start, teleport, reset and road-name rules as the `corridor` scene. Runs headless (no three.js here).
import { SIM_DT, type EngineContext, type LatLon, type Scene } from '../../engine/core';
import { createTrafficMesh, type TrafficMeshHandle } from '../../engine/render';
import type { Pose, Vec3 } from '../../engine/sim';
import {
  buildLandmarksGroup,
  createFlatScenery,
  createLandmarkLabelLayer,
  createOpenDataScenery,
  createSignLayer,
  type LandmarkLabelLayer,
  type RoadHeightSample,
  type Scenery,
  type SignLayerHandle,
} from '../../engine/scenery';
import { createTrafficColliders, createTrafficSystem } from '../../engine/traffic';
import { createCar, type Vehicle } from '../../engine/vehicle';
import type { RoadEdge, RoadGraph } from '../../engine/world';
import { carPhysics } from './car-physics';
import { createCarVisual } from './car-visual';
import { CAR_CATALOG } from './cars';
import { poseOnRoute } from './corridor-scene';
import { createLandmarks, createP3Landmarks, isInsideLandmark, nearbyLandmarkLabels, resolveLandmarkLabels } from './landmarks';
import { SPAWN_POSE } from './physics-scene';
import { FINE_ZONES, type RoadWorld } from './roads';
import { extractRoadSigns, nearbySigns } from './signs';
import { roadLabel } from './hud';

const FOG_NEAR_OFF = 300;
const FOG_FAR_OFF = 1500;
const FOG_NEAR_CITY = 25_000;
const FOG_FAR_CITY = 180_000;
const LINE_LIFT = 0.05; // m; edge lines above the road surface
const ROAD_NAME_EVERY = 6; // steps between nearest-edge lookups for the road name
const FALL_RESET = 5; // m below the road surface: the car is put back on the road

/** Bright cyan silhouette drawn only when the car is occluded by bridges, tunnels, or covered terrain (Tasks P2-12). */
export const CAR_SILHOUETTE_COLOR = 0x00e5ff;
/** Vertical thickness (m) of side fascia panels added along both edges of every bridge (Tasks P2-12). */
export const BRIDGE_SIDE_DEPTH = 1.2;

/** Builds vertical side fascia quads extending `depth` m downward along both edges of every `bridge` road edge (Tasks P2-12). */
export function buildBridgeSides(graph: RoadGraph, depth = BRIDGE_SIDE_DEPTH): { positions: Float32Array; indices: Uint32Array } {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const e of graph.edges as RoadEdge[]) {
    if (!e.bridge || e.points.length < 2) continue;
    const hw = e.width / 2;
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1], b = e.points[k];
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      const nx = -dz / len, nz = dx / len;
      for (const side of [-1, 1]) {
        const ox = side * nx * hw, oz = side * nz * hw;
        const base = pos.length / 3;
        pos.push(
          a.x + ox, a.y, a.z + oz,
          b.x + ox, b.y, b.z + oz,
          b.x + ox, b.y - depth, b.z + oz,
          a.x + ox, a.y - depth, a.z + oz,
        );
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

/** Fast spatial query for flattening terrain under non-bridge, non-tunnel, non-covered roads (Tasks P2-8). */
function makeRoadHeightQuery(graph: RoadGraph, surfaceHeight: (p: Vec3) => number | null): (x: number, z: number) => RoadHeightSample | null {
  const CELL = 60;
  const MAX_DIST = 60;
  const segs: { ax: number; az: number; ay: number; dx: number; dz: number; dy: number; invL2: number; half: number }[] = [];
  const grid = new Map<string, number[]>();
  for (const e of graph.edges as RoadEdge[]) {
    if (e.bridge || e.tunnel || e.covered) continue;
    const half = e.width / 2;
    for (let k = 1; k < e.points.length; k++) {
      const a = e.points[k - 1], b = e.points[k];
      const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      const idx = segs.length;
      segs.push({ ax: a.x, az: a.z, ay: a.y, dx, dz, dy: b.y - a.y, invL2: l2 === 0 ? 0 : 1 / l2, half });
      const r = half + MAX_DIST;
      for (let cx = Math.floor((Math.min(a.x, b.x) - r) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + r) / CELL); cx++) {
        for (let cz = Math.floor((Math.min(a.z, b.z) - r) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + r) / CELL); cz++) {
          const key = `${cx},${cz}`;
          const list = grid.get(key);
          if (list) list.push(idx); else grid.set(key, [idx]);
        }
      }
    }
  }
  return (x, z) => {
    const list = grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
    if (!list) return null;
    let bestD = Infinity;
    let bestH = 0;
    let bestHalf = 3.5;
    for (let i = 0; i < list.length; i++) {
      const s = segs[list[i]];
      const raw = s.invL2 === 0 ? 0 : ((x - s.ax) * s.dx + (z - s.az) * s.dz) * s.invL2;
      const u = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      const d = Math.hypot(x - s.ax - u * s.dx, z - s.az - u * s.dz);
      if (d < bestD) {
        bestD = d;
        bestH = s.ay + u * s.dy;
        bestHalf = s.half;
      }
    }
    if (bestD > bestHalf + MAX_DIST) return null;
    const sh = surfaceHeight({ x, y: bestH + 0.5, z });
    return { h: sh ?? bestH, dist: bestD, halfWidth: bestHalf };
  };
}

/**
 * Scene factory: like `createCorridorScene`, on a world built with heights and `layered: true` (`cityWorld()`). Poses
 * on the route take the road surface height there. The road surface (a trimesh) and the walls are the only colliders.
 */
export function createCityScene(world: RoadWorld, teleports: Record<string, LatLon>, route?: LatLon[]): (ctx: EngineContext) => Promise<Scene> {
  return async ({ physics, view, tilesOff }) => {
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

    const roadSigns = extractRoadSigns(graph);
    const landmarkLabels = resolveLandmarkLabels(enu, corridor, spawnY);
    const hasTraffic = graph.edges.length >= 10;
    const traffic = hasTraffic ? createTrafficSystem(graph, {
          maxVehicles: 36,
          maxPedestrians: 44,
          models: CAR_CATALOG.map((c) => ({ id: c.id, body: c.body as 'sedan' | 'suv' | 'wagon', visualSize: c.visualSize, colors: c.colors })),
        }) : null;
    const trafficColliders = hasTraffic ? createTrafficColliders(physics, 12) : null;
    let scenery: Scenery = createFlatScenery();
    let disposeLandmarks: (() => void) | null = null;
    let signLayer: SignLayerHandle | null = null;
    let labelLayer: LandmarkLabelLayer | null = null;
    let trafficMesh: TrafficMeshHandle | null = null;
    const carBox = createCarVisual(view, { color: CAR_SILHOUETTE_COLOR, opacity: 0.75 });
    if (view) {
      if (!tilesOff) {
        const landmarks = [...createLandmarks(enu, corridor, spawnY), ...createP3Landmarks(enu, corridor, spawnY)];
        const roadHeight = makeRoadHeightQuery(graph, (p) => corridor.surfaceHeight(p));
        const excludeBuilding = (x: number, z: number): boolean =>
          corridor.surfaceHeight({ x, y: 0, z }) !== null || isInsideLandmark(landmarks, x, z);
        const open = createOpenDataScenery(enu, {
          roadHeight,
          excludeBuilding,
          toLatLon: (p) => enu.toLatLon(p),
          fineZones: FINE_ZONES,
          detail: 'fine',
        });
        const lm = buildLandmarksGroup(landmarks);
        open.addLayer(lm.group, { landmarks: landmarks.length });
        disposeLandmarks = lm.dispose;
        scenery = open;
        view.attach(open.object3d);
        view.setFog(FOG_NEAR_CITY, FOG_FAR_CITY);
      } else {
        view.setFog(FOG_NEAR_OFF, FOG_FAR_OFF);
      }
      // Grey road surface, bridge side fascia panels, and white edge lines at their heights; walls stay invisible.
      const s = corridor.surface();
      view.addMesh(s.positions, s.indices, { color: 0x6e6e6e });
      const bridgeSides = buildBridgeSides(graph);
      if (bridgeSides.indices.length > 0) view.addMesh(bridgeSides.positions, bridgeSides.indices, { color: 0x8a8a8a });
      const w = corridor.walls, wy = corridor.wallY;
      const lines = new Float32Array((w.length / 4) * 6);
      for (let k = 0; k < w.length / 4; k++) {
        lines.set([w[k * 4], wy[k * 2] + LINE_LIFT, w[k * 4 + 1], w[k * 4 + 2], wy[k * 2 + 1] + LINE_LIFT, w[k * 4 + 3]], k * 6);
      }
      view.addLines3d(lines, { color: 0xffffff });
      signLayer = createSignLayer(roadSigns, 250);
      signLayer.update(start.position);
      view.attach(signLayer.group);
      labelLayer = createLandmarkLabelLayer(landmarkLabels);
      labelLayer.update(start.position);
      view.attach(labelLayer.group);
      trafficMesh = createTrafficMesh(44, 56);
      view.attach(trafficMesh.object3d);
      carBox.setPose(start);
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
      scenery,
      safePoses,
      toLocal: (p) => enu.toLocal(p),
      roads: graph,
      roadName: () => road,
      signs() {
        const pos = scene.active.state().pose.position;
        return {
          street: nearbySigns(roadSigns, pos, 250).map((s) => (s.subtext ? `${s.text} & ${s.subtext}` : s.text)),
          landmarks: nearbyLandmarkLabels(landmarkLabels, pos),
        };
      },
      setVehicleAppearance: (a) => carBox.setAppearance(a),
      vehicleAppearance: () => carBox.appearance(),
      trafficStats: () => traffic?.stats() ?? { vehicles: 0, pedestrians: 0 },
      step(input) {
        const v = scene.active;
        const prev = v.state();
        if (traffic) {
          traffic.step(SIM_DT, prev.pose.position, prev.heading);
          trafficColliders?.sync(traffic.vehicles(), prev.pose.position);
        }
        v.applyInput(input);
        physics.step();
        v.postStep();
        if (fallen(v.state().pose.position)) scene.reset!();
        const pose = v.state().pose;
        carBox.setPose(pose);
        if (traffic) trafficMesh?.sync(traffic.vehicles(), traffic.pedestrians());
        if (++steps % ROAD_NAME_EVERY === 0) {
          road = roadLabel(graph.nearestEdge(pose.position).edge);
          signLayer?.update(pose.position);
          labelLayer?.update(pose.position);
        }
      },
      refresh() {
        const { pose } = scene.active.state();
        carBox.setPose(pose);
        if (traffic) {
          trafficColliders?.sync(traffic.vehicles(), pose.position);
          trafficMesh?.sync(traffic.vehicles(), traffic.pedestrians());
        }
        road = roadLabel(graph.nearestEdge(pose.position).edge);
        signLayer?.update(pose.position);
        labelLayer?.update(pose.position);
      },
      reset() {
        const v = scene.active;
        v.spawn(corridor.nearestValidPose(v.state().pose.position), 0);
        scene.refresh!();
      },
      dispose() {
        // Corridor colliders stay in `physics` (addColliders returns no handles); the owner disposes the world.
        trafficMesh?.dispose();
        trafficColliders?.dispose();
        labelLayer?.dispose();
        signLayer?.dispose();
        disposeLandmarks?.();
        scenery.dispose?.();
        car.dispose();
      },
    };
    return scene;
  };
}
