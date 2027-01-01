// Tasks P2-4: the `city` scene. The car drives the layered corridor of the city world, on the road surface with heights;
// same start, teleport, reset and road-name rules as the `corridor` scene. Runs headless (no three.js here).
import { intoCar, SIM_DT, type EngineContext, type LatLon, type Scene } from '../../engine/core';
import { createCharacterMesh, createParagliderMesh, createTrafficMesh, type CharacterMesh, type ParagliderMesh, type TrafficMeshHandle } from '../../engine/render';
import type { Pose, StaticBox, Vec3 } from '../../engine/sim';
import {
  buildLandmarkLights,
  buildLandmarksGroup,
  createFlatScenery,
  createOpenDataScenery,
  createLampFinder,
  createSignLayer,
  createRoadPaintLayer,
  createStreetLampLayer,
  createBarrierFinder,
  createBarrierLayer,
  createTreeFinder,
  createStreetTreeFinder,
  createFootprintIndex,
  createFurnitureFinder,
  streetTreeObstacles,
  createFurnitureLayer,
  type FurnitureLayer,
  createTreeLayer,
  createValleyHaze,
  createWideForestFinder,
  type BarrierLayer,
  type RoadPaintLayer,
  type StreetLampLayer,
  type Tree,
  type TreeLayer,
  type ValleyHaze,
  type RoadHeightSample,
  type Scenery,
  type SignLayerHandle,
  type BackdropJson, type HighHorizonJson,
} from '../../engine/scenery';
import { createParkedCarFinder, createParkedView, createTrafficColliders, createTrafficSystem, onLevel, type DrawnParkedCar, type NpcVehicle, type TrafficSnapshot } from '../../engine/traffic';
import { createCharacter, createParaglider, DEFAULT_CHARACTER, LANDING_HEIGHT, type Air, type Vehicle } from '../../engine/vehicle';
import {
  MAX_BUILDING_BOXES_PER_CHUNK,
  buildingBoxesByChunk,
  createAboveGround,
  createFloatingOrigin,
  createRoadChunkManager,
  partitionCorridorChunks,
  type Corridor,
  type RoadChunkData,
  type RoadChunkIndex,
  type RoadEdge,
  type RoadGraph,
} from '../../engine/world';
import { createPlayerVehicle } from './player-vehicle';
import { createCarVisual } from './car-visual';
import { TRAFFIC_MODELS } from './cars';
import { poseOnRoute } from './corridor-scene';
import { createLandmarks, createP14Landmarks, createP3Landmarks, createParadise, createSeatacTerminal, isInsideLandmark, paradiseSight, nearbyLandmarkLabels, resolveLandmarkLabels } from './landmarks';
import { SPAWN_POSE } from './physics-scene';
import { AREAS, FINE_ZONES, type RoadWorld } from './roads';
import { extractRoadSigns, nearbySigns } from './signs';
import { roadLabel } from './hud';
import { canGetIn, exitSpot, GET_OUT_SPEED, inParkedCar, PERSON_HEIGHT, startSpot } from './on-foot';
import { LAUNCHES, type LaunchPlace } from './launches';
import { GROUND_DROP, buildChunkGround, groundHeight } from './ground';
import { forest } from './forest';
import { BRICK_COLOR, GRASS_COLOR, MEDIAN_LIFT, SIDEWALK, SIDEWALK_COLOR, SIDEWALK_DROP, SHOULDER_COLOR, SIDEWALK_M, barrierRule, createCurbed, motorwayShoulders, onSidewalk, splitStrip } from './sidewalk';
import backdrop from '../../../data/backdrop.json';
import highHorizon from '../../../data/high-horizon.json';

const FOG_NEAR_OFF = 300;
const FOG_FAR_OFF = 1500;
const FOG_NEAR_CITY = 25_000;
const FOG_FAR_CITY = 180_000;
const LINE_LIFT = 0.05; // m; edge lines above the road surface
/** P13-F3-T1: parked cars are looked up this far (m) round the player, again after PARKED_MOVE_M; the nearest PARKED_DRAWN are drawn. */
const PARKED_R = 120;
const PARKED_MOVE_M = 15;
const PARKED_DRAWN = 40;
const ROAD_NAME_EVERY = 6; // steps between nearest-edge lookups for the road name
const FALL_RESET = 5; // m below the road surface: the car is put back on the road
const PERSON = { originHeight: PERSON_HEIGHT, jacket: 0x2f6f9f, trousers: 0x33383f };
const PAST_CAR_M = 4; // m along the road from a car's middle to a free place for a person
const TAKE_OFF_M = 10; // m the wing lifts the pilot at take-off: on a gentle slope it would touch down again at once
const SWAP_CLEAR_M = 30; // m over the land the wing keeps when finer terrain arrives under it
const AFTER_LANDING = 90; // steps on the ground before the player is back in the car
const HIGH_UP_M = 300; // m over the ground from which on there is no traffic and no street sign: too small to see
const FOREST_M = 1500; // m, trees around a wing
const FOREST_MOVE_M = 120; // m it flies before they are placed again
const ROAD_CELL = 50; // m; the nearest road's height is looked up once per such square
const GROUND_COLOR = 0x56653f; // plain ground without terrain tiles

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
export function makeRoadHeightQuery(graph: RoadGraph, surfaceHeight: (p: Vec3) => number | null): (x: number, z: number) => RoadHeightSample | null {
  const CELL = 60;
  const MAX_DIST = 60;
  const segs: { ax: number; az: number; ay: number; dx: number; dz: number; dy: number; invL2: number; half: number }[] = [];
  const grid = new Map<string, number[]>();
  for (const e of graph.edges as RoadEdge[]) {
    if (e.bridge || e.tunnel || e.covered) continue;
    const half = e.width / 2 + (SIDEWALK.hard!(e) ? 0 : SIDEWALK_M); // the ground is flat under the sidewalk too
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

const chunkCache = new WeakMap<Corridor, RoadChunkIndex>();
/** A parked car keeps this far (m) from the outline of an off-road area the corridor joined, so it never blocks the way in. */
const AREA_PARK_CLEAR_M = 2;

/**
 * True at (x, z) inside, or within AREA_PARK_CLEAR_M of, an area of data/areas.json that `world`'s corridor joined
 * (merge of P10-F1-T2 and P13-F3-T1: a car parked at a lot's frontage blocked the way in). Null when the corridor has no areas.
 */
function nearJoinedArea(world: RoadWorld): ((x: number, z: number) => boolean) | null {
  const groups = world.corridor.areaGroups;
  if (!groups || groups.length !== AREAS.length) return null;
  const m = AREA_PARK_CLEAR_M;
  const rings = AREAS.filter((_, i) => groups[i] !== null).map((a) => {
    const pts = a.ring.map(([lat, lon]) => world.enu.toLocal({ lat, lon }));
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    return { pts, x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m };
  });
  return (x, z) => rings.some((r) => {
    if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) return false;
    let inside = false;
    for (let i = 0, j = r.pts.length - 1; i < r.pts.length; j = i++) {
      const a = r.pts[i], b = r.pts[j];
      if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
      const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
      const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
      if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < m) return true;
    }
    return inside;
  });
}

function getChunkIndex(corridor: Corridor): RoadChunkIndex {
  let idx = chunkCache.get(corridor);
  if (!idx) {
    idx = partitionCorridorChunks(corridor);
    chunkCache.set(corridor, idx);
  }
  return idx;
}

/**
 * Scene factory: like `createCorridorScene`, on a world built with heights and `layered: true` (`cityWorld()`). Poses
 * on the route take the road surface height there. Road surface & wall colliders load on demand in 2 km chunks
 * relative to a D6 floating origin (5 km threshold, P6-2/P6-3).
 */
export function createCityScene(world: RoadWorld, teleports: Record<string, LatLon>, route?: LatLon[]): (ctx: EngineContext) => Promise<Scene> {
  return async ({ physics, view, tilesOff, landHeight, trafficOff }) => {
    const { enu, graph, corridor } = world;
    const fo = createFloatingOrigin();
    const chunkIndex = getChunkIndex(corridor);
    // cells within 50 m of the car load at once, also later in the step the car comes that near (over a second before
    // it can reach them); the rest of the 5 x 5 window streams in, one a second (60 steps), nearest first
    // Where no near terrain tiles exist (`?tiles=off`, no scenery cache, or outside its near area) a road chunk gets a
    // plain ground at road height. Off until the scenery manifest answers; chunks loaded before that get theirs then.
    let groundOn = !!tilesOff;
    let tileCovered: ((x: number, z: number) => boolean) | undefined;
    const grounds = new Map<string, { build(): void; remove(): void; at(x: number, z: number): number | null; built(): boolean }>();
    const curbed = createCurbed(graph, enu);
    const shoulders = new Map<RoadChunkData, ReturnType<typeof motorwayShoulders>>(); // made once per chunk
    /** Set with terrain tiles: tells the scenery where plain ground lies. */
    let onGrounds: ((boxes: { minX: number; maxX: number; minZ: number; maxZ: number }[]) => void) | null = null;
    const groundsChanged = (): void => {
      groundsBuilt++;
      const S = chunkIndex.chunkSize;
      onGrounds?.([...grounds].filter(([, g]) => g.built()).map(([key]) => {
        const [cx, cz] = key.split(',').map(Number);
        return { minX: cx * S, maxX: (cx + 1) * S, minZ: cz * S, maxZ: (cz + 1) * S };
      }));
    };
    let groundsBuilt = 0; // counts up: what stands on the ground is placed again
    /** P10-F2-T1: the boxes of the buildings that touch a drivable area, by road chunk; filled as building cells load. */
    const buildingBoxes = new Map<string, StaticBox[]>();
    /** P14-F5-T2: the outlines of the buildings loaded so far: a street tree whose crown would reach one is not drawn. */
    const footprints = createFootprintIndex();
    const chunks = createRoadChunkManager(chunkIndex, physics, {
      extraBoxes: (key) => buildingBoxes.get(key) ?? [],
      immediateM: 50,
      deferEvery: 60,
      deferFrom: 120, // the steps in which the shell lets the car settle: two squares built there held up the first frame by a second
      render: view?.addRemovableMesh && view?.addRemovableLines3d
        ? {
            onLoad(chunk, shiftedPos, shiftedLines) {
              const cut = chunk.roadIndices ?? chunk.indices.length;
              const mesh = cut > 0 ? view.addRemovableMesh!(shiftedPos, chunk.indices.subarray(0, cut), { color: 0x6e6e6e }) : null;
              const walks: { remove(): void }[] = [];
              if (cut < chunk.indices.length) {
                const low = shiftedPos.slice(); // a little lower than the road: where both lie over a junction the road shows
                for (let k = 1; k < low.length; k += 3) low[k] -= SIDEWALK_DROP;
                const { town, country } = splitStrip(graph, curbed, (p) => corridor.curbRise?.(p) ?? 0, chunk.positions, chunk.indices.subarray(cut));
                for (const [part, color] of [[town, SIDEWALK_COLOR], [country, SHOULDER_COLOR]] as const) {
                  if (part.length > 0) walks.push(view.addRemovableMesh!(low, part.slice(), { color }));
                }
              }
              const planted: { remove(): void }[] = [];
              if (chunk.median && chunk.median.indices.length > 0) {
                const { positions, indices, grassIndices } = chunk.median;
                const high = new Float32Array(positions.length);
                for (let k = 0; k < high.length; k++) high[k] = positions[k] - (chunk.positions[k % 3] - shiftedPos[k % 3]) + (k % 3 === 1 ? MEDIAN_LIFT : 0);
                for (const [part, color] of [[indices.subarray(0, grassIndices), GRASS_COLOR], [indices.subarray(grassIndices), BRICK_COLOR]] as const) {
                  if (part.length > 0) planted.push(view.addRemovableMesh!(high, part, { color }));
                }
              }
              let shoulder = shoulders.get(chunk);
              if (shoulder === undefined) shoulders.set(chunk, (shoulder = motorwayShoulders(graph, chunk.lines)));
              if (shoulder) {
                const o = [0, 1, 2].map((m) => chunk.positions[m] - shiftedPos[m]), local = (a: Float32Array): Float32Array => a.map((v, k) => v - o[k % 3]);
                planted.push(view.addRemovableMesh!(local(shoulder.positions), shoulder.indices, { color: SHOULDER_COLOR }));
                shiftedLines = local(shoulder.lines);
              }
              const lines = shiftedLines.length > 0 ? view.addRemovableLines3d!(shiftedLines, { color: 0xffffff }) : null;
              let groundMesh: { remove(): void } | null = null;
              let groundAt: ((x: number, z: number) => number) | null = null;
              const ground = {
                build() {
                  if (groundMesh || chunk.positions.length === 0) return;
                  const origin = { x: chunk.positions[0] - shiftedPos[0], y: chunk.positions[1] - shiftedPos[1], z: chunk.positions[2] - shiftedPos[2] };
                  // cross-boundary road triangles: the chunk's own overlap list when it has one (no neighbour region is
                  // built, review PR12 round 3); else the 8 neighbours, already built by the eager partition
                  const around: RoadChunkData[] = [];
                  if (chunk.overlap) around.push({ ...chunk, positions: chunk.overlap.positions, indices: chunk.overlap.indices });
                  else for (let di = -1; di <= 1; di++) {
                    for (let dj = -1; dj <= 1; dj++) {
                      const nb = (di || dj) ? chunkIndex.chunks.get(`${chunk.cx + di},${chunk.cz + dj}`) : undefined;
                      if (nb) around.push(nb);
                    }
                  }
                  const g = buildChunkGround(chunk, chunkIndex.chunkSize, origin, around, tileCovered);
                  if (!g) return;
                  groundMesh = view.addRemovableMesh!(g.positions, g.indices, { color: GROUND_COLOR });
                  const S = chunkIndex.chunkSize;
                  groundAt = (x, z) => groundHeight(g.positions, S, x - chunk.cx * S, z - chunk.cz * S) + origin.y;
                  groundsChanged();
                },
                built: () => groundMesh !== null,
                at: (x: number, z: number) => groundAt?.(x, z) ?? null,
                remove() {
                  if (!groundMesh) return;
                  groundMesh.remove();
                  groundMesh = null;
                  groundAt = null;
                  groundsChanged();
                },
              };
              grounds.set(chunk.key, ground);
              if (groundOn) ground.build();
              return () => {
                mesh?.remove();
                for (const w of walks) w.remove();
                for (const m of planted) m.remove();
                lines?.remove();
                ground.remove();
                if (grounds.get(chunk.key) === ground) grounds.delete(chunk.key);
              };
            },
          }
        : undefined,
    });

    /** Where the car stands while the player is out of it; null while the player drives. */
    let parked: Pose | null = null;
    const toLocalPose = (p: Pose): Pose => ({ position: fo.toLocal(p.position), rotation: p.rotation });

    /** True when the origin moved. `shiftBodies` false: the caller puts the car in its place right after. */
    const syncOriginAndChunks = (worldPos: Vec3, shiftBodies: boolean): boolean => {
      const sh = fo.maybeShift(worldPos);
      if (sh.shifted) {
        if (shiftBodies) physics.shiftOrigin(sh.delta);
        chunks.rebase(sh.origin);
        view?.setOrigin?.(sh.origin);
      }
      chunks.update(worldPos);
      if (sh.shifted && parked) car.hold(toLocalPose(parked));
      // The car casts its wheel rays before the next physics step: the rebuilt road must be visible to them already.
      if (sh.shifted && shiftBodies) physics.refreshQueries();
      return sh.shifted;
    };
    /** Outside a step, for a place that is not the car's: the car goes along with the origin and knows its new coordinates. */
    const followOrigin = (worldPos: Vec3): void => {
      if (syncOriginAndChunks(worldPos, true) && !parked) car.postStep();
    };

    const onRoad = (p: Vec3): boolean => corridor.onRoad?.(p) ?? corridor.surfaceHeight(p) !== null;
    const spawnY = SPAWN_POSE.position.y; // the corridor's poses sit this far above the road
    const local = route?.map((p) => enu.toLocal(p)) ?? [];
    const place = (p: Vec3): Pose => {
      const fallback = corridor.nearestValidPose(p, { planar: true }); // p comes from a lat/lon: no altitude
      const onRoute = poseOnRoute(local, p, fallback.position.y);
      if (!onRoute) return fallback;
      const h = corridor.surfaceHeight(onRoute.position);
      if (h !== null) onRoute.position.y = h + spawnY;
      return onRoute;
    };
    const start = place({ x: 0, y: 0, z: 0 });
    syncOriginAndChunks(start.position, false);
    physics.step(); // colliders become visible to the car's wheel rays only after a step

    const car = createPlayerVehicle(physics);
    const worldCar: Vehicle = {
      kind: car.kind,
      get topSpeed() { return car.topSpeed; },
      spawn(worldPose, speed) {
        syncOriginAndChunks(worldPose.position, false);
        if (parked) {
          parked = worldPose;
          car.hold(toLocalPose(parked));
          return;
        }
        car.spawn({ position: fo.toLocal(worldPose.position), rotation: worldPose.rotation }, speed);
      },
      applyInput: (input) => car.applyInput(input),
      postStep: () => car.postStep(),
      state() {
        const s = car.state();
        return { ...s, pose: { position: fo.toWorld(s.pose.position), rotation: s.pose.rotation } };
      },
      dispose: () => car.dispose(),
    };
    worldCar.spawn(start);

    // The person is in the physics world only while the player is on foot.
    let body: Vehicle | null = null;
    const person: Vehicle = {
      kind: 'character',
      topSpeed: DEFAULT_CHARACTER.runSpeed,
      spawn(worldPose, speed) {
        followOrigin(worldPose.position);
        body ??= createCharacter(physics);
        body.spawn({ position: fo.toLocal(worldPose.position), rotation: worldPose.rotation }, speed);
      },
      applyInput: (input) => body?.applyInput(input),
      postStep: () => body?.postStep(),
      state() {
        if (!body) throw new Error('the person has no place yet: spawn() it first');
        const s = body.state();
        return { ...s, pose: { position: fo.toWorld(s.pose.position), rotation: s.pose.rotation } };
      },
      motion: () => body!.motion!(),
      setMotion: (to) => body!.setMotion!(to),
      dispose() {
        body?.dispose();
        body = null;
      },
    };

    // P12: the wing. It flies in world coordinates and touches nothing in the physics world.
    /** Height of the land where it is known: from the caller, the terrain tiles, or the plain ground beside the roads. */
    const landAt = (x: number, z: number): number | null =>
      landHeight?.(x, z) ?? (view && !tilesOff ? scenery.heightAt(x, z) : null) ?? plainGroundAt(x, z);
    const plainGroundAt = (x: number, z: number): number | null => {
      const S = chunkIndex.chunkSize;
      return grounds.get(`${Math.floor(x / S)},${Math.floor(z / S)}`)?.at(x, z) ?? null;
    };
    const roadHeights = new Map<string, number>();
    /** The land one sees: the higher one where fine and coarse terrain are both drawn; null without any. */
    const seenLandAt = (x: number, z: number): number | null => {
      const fine = landAt(x, z), coarse = scenery.coarseHeightAt?.(x, z) ?? null;
      return fine === null || coarse === null ? fine ?? coarse : Math.max(fine, coarse);
    };
    /** The land one sees says how low one may fly, and without any the nearest road. */
    const floorAt = (x: number, z: number): number => {
      const land = seenLandAt(x, z);
      if (land !== null) return land;
      const key = `${Math.floor(x / ROAD_CELL)},${Math.floor(z / ROAD_CELL)}`;
      let y = roadHeights.get(key);
      if (y === undefined) {
        let best = Infinity;
        y = 0;
        for (const q of graph.nearestEdge({ x, y: 0, z }, { planar: true }).edge.points) {
          const d = Math.hypot(q.x - x, q.z - z);
          if (d < best) { best = d; y = q.y; }
        }
        roadHeights.set(key, y);
      }
      return y;
    };
    const air: Air = { groundAt: landAt };
    const wing = createParaglider(air);
    /** Above the land; the nearest valid pose stays one on a road, for every teleport and for the end of a flight. */
    const sky = { ...createAboveGround(floorAt, 0), nearestValidPose: corridor.nearestValidPose };
    let launch: LaunchPlace | null = null;
    let waiting = false; // at the launch place, not in the air yet
    let landedFor = 0; // steps since the landing
    let under: Vec3 | null = null; // the land below the wing after the last step
    /** A finer terrain tile took the place of a coarse one and lies higher: the wing keeps its height over it, up to SWAP_CLEAR_M. */
    const keepClearOfNewLand = (): void => {
      if (!under) return;
      const g = wing.glideState(), now = floorAt(under.x, under.z);
      const least = now + Math.min(g.position.y - under.y, SWAP_CLEAR_M);
      if (now > under.y && g.position.y < least) wing.setGlideState({ ...g, position: { ...g.position, y: least } });
    };
    /** The pilot on the ground at the launch place: on the land one sees, and at the height of the place while there is none. */
    const standAtLaunch = (): void => {
      const { at, height, heading } = launch!, p = enu.toLocal(at);
      const y = (seenLandAt(p.x, p.z) ?? height) + PERSON.originHeight;
      wing.spawn({ position: { x: p.x, y, z: p.z }, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } }, 0);
    };
    const flying = (): boolean => scene.active === wing;
    let highUp = false;
    let airTrees: TreeLayer | null = null;
    let haze: ValleyHaze | null = null;
    /** What is drawn for a pilot and not for a driver, and the other way round. */
    const dressForFlight = (): void => {
      const up = flying();
      if (!up) highUp = false;
      if (view && up && !airTrees) {
        const rule = forest((p) => enu.toLatLon(p), () => false);
        airTrees = createTreeLayer(createWideForestFinder(graph, { groundAt: landAt, density: rule.density, cedars: rule.cedars }), (t) => landAt(t.x, t.z) ?? t.roadY, FOREST_M, FOREST_MOVE_M);
        haze = createValleyHaze();
        view.attach(airTrees.group);
        view.attach(haze.mesh);
      }
      scenery.fromAbove?.(up);
      if (airTrees) airTrees.group.visible = up;
      if (haze) haze.mesh.visible = up;
      if (treeLayer) treeLayer.group.visible = !up;
      if (signLayer) signLayer.group.visible = !highUp;
      if (trafficMesh) trafficMesh.object3d.visible = !highUp;
    };

    // each teleport's pose is placed on first use (placing builds the road regions around it)
    const safePoses: Record<string, Pose> = {};
    for (const [name, ll] of Object.entries(teleports)) {
      let pose: Pose | null = null;
      Object.defineProperty(safePoses, name, { enumerable: true, get: () => (pose ??= place(enu.toLocal(ll))) });
    }

    const roadSigns = extractRoadSigns(graph);
    const landmarkLabels = resolveLandmarkLabels(enu, corridor, spawnY);
    const hasTraffic = graph.edges.length >= 10;
    const traffic = hasTraffic && !trafficOff ? createTrafficSystem(graph, {
          maxVehicles: 36,
          maxPedestrians: 44,
          models: TRAFFIC_MODELS,
        }) : null;
    const trafficColliders = hasTraffic ? createTrafficColliders(physics, 12) : null;
    // P13-F3-T1: parked cars on the parking streets of towns (cards S3, S4 = A); off while a recording from before P13 plays
    const parkedFinder = hasTraffic ? createParkedCarFinder(graph, { street: (e) => curbed(e) && !SIDEWALK.hard!(e), models: TRAFFIC_MODELS, keepClear: nearJoinedArea(world) ?? undefined }) : null;
    const parkedColliders = hasTraffic ? createTrafficColliders(physics, 12) : null;
    let parkedOn = parkedFinder !== null;
    const parkedView = parkedFinder ? createParkedView(parkedFinder, { range: PARKED_R, moveM: PARKED_MOVE_M, max: PARKED_DRAWN }) : null;
    let parkedAround: NpcVehicle[] = [];
    let parkedDrawn: DrawnParkedCar[] = [];
    /**
     * The parked cars round `p`, looked up again when the player is PARKED_MOVE_M from the last place (or `again`).
     * The drawn ones are set from `p` at every call: cars on another road level (under or on a viaduct) come after
     * those on the player's (review PR26 finding 1), and a car that gets a collider is always drawn (round 3 finding 2).
     */
    const findParked = (p: Vec3, again = false): void => {
      if (!parkedView || !parkedOn) {
        parkedView?.clear();
        parkedAround = parkedDrawn = [];
        return;
      }
      parkedView.update(p, again);
      parkedAround = parkedView.around();
      parkedDrawn = parkedView.drawn();
    };
    /** Draws the NPCs, the parked cars and the people. */
    const drawTraffic = (): void => {
      // with `trafficOff` there is no moving NPC; the parked cars are still drawn (review PR26 round 5 finding 1)
      if (traffic) trafficMesh?.sync(parkedDrawn.length > 0 ? [...traffic.vehicles(), ...parkedDrawn] : traffic.vehicles(), traffic.pedestrians());
      else if (parkedView) trafficMesh?.sync(parkedDrawn, []);
    };
    let scenery: Scenery = createFlatScenery();
    let disposeLandmarks: (() => void) | null = null;
    let signLayer: SignLayerHandle | null = null;
    let trafficMesh: TrafficMeshHandle | null = null;
    let lampLayer: StreetLampLayer | null = null;
    let paintLayer: RoadPaintLayer | null = null;
    let treeLayer: TreeLayer | null = null;
    let railLayer: BarrierLayer | null = null;
    let furnitureLayer: FurnitureLayer | null = null;
    let treeGround = '';
    /** Trees around the car; placed again at once when the ground under them was built or got finer. */
    const updateTrees = (p: Vec3, changed = false): void => {
      if (!treeLayer) return;
      const now = `${groundsBuilt},${scenery.stats?.().tiles ?? 0}`;
      treeLayer.update(p, changed || now !== treeGround);
      treeGround = now;
    };
    let canopy: ParagliderMesh | null = null;
    const carBox = createCarVisual(view, { color: CAR_SILHOUETTE_COLOR, opacity: 0.75 });
    let figure: CharacterMesh | null = null;
    let walked = 0; // metres, the phase of the limbs
    /** Draws the car (the one driven, or the one left behind) and the person. */
    const drawPlayer = (): void => {
      const { pose, lean } = car.state();
      carBox.setPose(pose, lean);
      if (!view || !parked) return;
      if (!figure) view.attach((figure = createCharacterMesh(PERSON)).root);
      if (flying()) {
        const s = wing.state();
        if (!canopy) view.attach((canopy = createParagliderMesh()).root);
        canopy.setPose(s.pose, s.lean ?? 0);
        figure.setPose(s.pose, 0, 0);
        return;
      }
      const s = person.state();
      figure.setPose(s.pose, walked, s.speed);
    };
    if (view) {
      let taken = (_x: number, _z: number): boolean => false;
      if (!tilesOff) {
        const landmarks = [...createLandmarks(enu, corridor, spawnY), ...createP3Landmarks(enu, corridor, spawnY), ...createP14Landmarks(enu, corridor, spawnY), ...createSeatacTerminal(enu, corridor, spawnY), ...createParadise(enu, corridor, spawnY)];
        // P14-F5-T8: also no tree between the nearest road and a Paradise building
        const sight = paradiseSight(landmarks.filter((l) => l.id.startsWith('paradise-')), corridor);
        taken = (x, z) => isInsideLandmark(landmarks, x, z) || sight(x, z);
        const roadHeight = makeRoadHeightQuery(graph, (p) => {
          const h = corridor.surfaceHeight(p); // terrain follows the road, not the curb
          return h === null ? null : h - (corridor.curbRise?.(p) ?? 0);
        });
        // a building over the road is not drawn; one over the sidewalk stays (road widths are estimates, so many are)
        const onRoadPlan = (x: number, z: number): boolean => {
          const h = corridor.surfaceHeight({ x, y: 0, z });
          return h !== null && onRoad({ x, y: h, z });
        };
        const excludeBuilding = (x: number, z: number): boolean =>
          onRoadPlan(x, z) || isInsideLandmark(landmarks, x, z);
        const open = createOpenDataScenery(enu, {
          roadHeight,
          excludeBuilding,
          onBuildings: (found) => {
            const drivable = (x: number, z: number): boolean => corridor.surfaceHeight({ x, y: 5_000, z }) !== null;
            for (const [key, boxes] of buildingBoxesByChunk(found, drivable, chunkIndex.chunkSize)) {
              buildingBoxes.set(key, [...(buildingBoxes.get(key) ?? []), ...boxes].slice(0, MAX_BUILDING_BOXES_PER_CHUNK));
            }
            chunks.reloadExtras();
            footprints.add(found.map((f) => f.ring));
            updateTrees(scene.active.state().pose.position, true);
          },
          toLatLon: (p) => enu.toLatLon(p),
          fineZones: FINE_ZONES,
          backdrop: backdrop as unknown as BackdropJson,
          highHorizon: highHorizon as unknown as HighHorizonJson,
          detail: 'fine',
          onLandChanged: () => {
            const p = scene.active.state().pose.position;
            if (flying()) airTrees?.update(p, true);
            else updateTrees(p, true);
          },
        });
        const lm = buildLandmarksGroup(landmarks);
        open.addLayer(lm.group, { landmarks: landmarks.length });
        // P14-F5-T9: lit windows and light rings of the own models, shown with the street lights
        const lmLights = buildLandmarkLights(landmarks);
        open.addLayer(lmLights.group);
        disposeLandmarks = () => { lm.dispose(); lmLights.dispose(); };
        scenery = open;
        void open.manifestPromise.then((m) => {
          // [south, west, north, east] of every area with near tiles; none without a cache
          const near = m?.areas ? [m.areas.near, ...(m.areas.sites ?? []).map((s) => s.box)] : [];
          if (near.length) tileCovered = (x, z) => {
            const ll = enu.toLatLon({ x, y: 0, z });
            return near.some((b) => ll.lat >= b[0] && ll.lat <= b[2] && ll.lon >= b[1] && ll.lon <= b[3]);
          };
          onGrounds = (boxes) => open.setPlainGround(boxes);
          groundOn = true;
          for (const g of grounds.values()) g.build();
        });
        view.attach(open.object3d);
        view.setFog(FOG_NEAR_CITY, FOG_FAR_CITY);
      } else {
        view.setFog(FOG_NEAR_OFF, FOG_FAR_OFF);
      }
      // Bridge side fascia panels live in worldGroup (shifted by -origin); road surface & white lines are chunk-managed.
      const bridgeSides = buildBridgeSides(graph);
      if (bridgeSides.indices.length > 0) view.addMesh(bridgeSides.positions, bridgeSides.indices, { color: 0x8a8a8a });
      if (!view.addRemovableMesh) {
        const s = corridor.surface();
        view.addMesh(s.positions, s.indices, { color: 0x6e6e6e });
        const w = corridor.walls, wy = corridor.wallY;
        const lines = new Float32Array((w.length / 4) * 6);
        for (let k = 0; k < w.length / 4; k++) {
          lines.set([w[k * 4], wy[k * 2] + LINE_LIFT, w[k * 4 + 1], w[k * 4 + 2], wy[k * 2 + 1] + LINE_LIFT, w[k * 4 + 3]], k * 6);
        }
        view.addLines3d(lines, { color: 0xffffff });
      }
      signLayer = createSignLayer(roadSigns, 250);
      signLayer.update(start.position);
      view.attach(signLayer.group);
      const lampFinder = createLampFinder(graph, onRoad);
      lampLayer = createStreetLampLayer(lampFinder);
      view.attach(lampLayer.group);
      paintLayer = createRoadPaintLayer(graph, chunkIndex.chunkSize, (e) => curbed(e) && !SIDEWALK.hard!(e));
      view.attach(paintLayer.group);
      paintLayer.update(start.position);
      // P13-F2-T1: the forest, and rows of city trees behind the sidewalks of town streets (of the buildings only the landmarks are known here)
      const townStreet = (e: RoadEdge): boolean => curbed(e) && !SIDEWALK.hard!(e);
      const furnitureFinder = createFurnitureFinder(graph, { street: townStreet });
      const woods = createTreeFinder(graph, forest((p) => enu.toLatLon(p), taken, townStreet));
      const streetTrees = createStreetTreeFinder(graph, {
        street: townStreet, signs: roadSigns, building: (x, z) => taken(x, z), obstacles: streetTreeObstacles(furnitureFinder, lampFinder),
      });
      // the buildings arrive later than the trees of a place: those in a building are left out when drawn
      const offBuildings = (t: Tree): boolean => !footprints.near(t.x, t.z, t.radius);
      treeLayer = createTreeLayer({ near: (p, r) => [...woods.near(p, r), ...streetTrees.near(p, r).filter(offBuildings)] }, (t) => {
        const S = chunkIndex.chunkSize;
        const ground = (tileCovered?.(t.x, t.z) ? scenery.heightAt(t.x, t.z) : null) ?? grounds.get(`${Math.floor(t.x / S)},${Math.floor(t.z / S)}`)?.at(t.x, t.z);
        return ground ?? t.roadY - GROUND_DROP;
      });
      view.attach(treeLayer.group);
      updateTrees(start.position);
      railLayer = createBarrierLayer(createBarrierFinder(graph, barrierRule, onRoad));
      view.attach(railLayer.group);
      railLayer.update(start.position);
      furnitureLayer = createFurnitureLayer(furnitureFinder);
      view.attach(furnitureLayer.group);
      furnitureLayer.update(start.position);
      trafficMesh = createTrafficMesh(44 + PARKED_DRAWN, 56);
      view.attach(trafficMesh.object3d);
      carBox.setPose({ position: fo.toLocal(start.position), rotation: start.rotation });
    }

    let road = roadLabel(graph.nearestEdge(start.position).edge);
    let steps = 0;

    /** True when `p` is more than FALL_RESET under the road (the nearest level, or the nearest road outside the corridor). */
    const fallen = (p: Vec3): boolean => {
      const h = corridor.surfaceHeight(p) ?? corridor.nearestValidPose(p).position.y - spawnY;
      return p.y < h - FALL_RESET;
    };

    /** A place for a person on the sidewalk beside `road` (a pose on a centre line); without one, on the road itself. Never in the parked car; null when there is no other place. */
    const besideRoad = (road: Pose): Pose | null => {
      const { edge } = graph.nearestEdge(road.position);
      const q = road.rotation, ahead = { x: -2 * q.w * q.y, z: 2 * q.y * q.y - 1 };
      const stand = (right: number, on = 0): Pose | null => {
        const p = { x: road.position.x - ahead.z * right + ahead.x * on, y: road.position.y, z: road.position.z + ahead.x * right + ahead.z * on };
        if (parked && inParkedCar(p, parked)) return null;
        const h = corridor.contains(p, DEFAULT_CHARACTER.radius + 0.2) ? corridor.surfaceHeight(p) : null;
        return h === null ? null : { position: { ...p, y: h + PERSON.originHeight }, rotation: q };
      };
      const side = edge.width / 2 + SIDEWALK_M / 2;
      return (SIDEWALK.hard!(edge) ? null : stand(side) ?? stand(-side)) ?? stand(0) ?? stand(0, -PAST_CAR_M) ?? stand(0, PAST_CAR_M) ?? (parked && inParkedCar(road.position, parked) ? null : road);
    };

    /** Whether the wing is high up, from its place alone: a replay then has traffic in the same steps. */
    const lookDown = (p: Vec3): void => {
      const up = p.y - floorAt(p.x, p.z) > HIGH_UP_M;
      if (up !== highUp) { highUp = up; dressForFlight(); }
    };

    /** The road's name and what stands beside the road, around the player. */
    const followPlayer = (p: Vec3, heading: number): void => {
      // in the air in plan: from 3,000 m up every road is 3,000 m away, and the search would go through all of them (18 ms)
      road = roadLabel(graph.nearestEdge(p, { planar: flying() }).edge);
      if (flying()) {
        lookDown(p);
        airTrees?.update(p);
        haze?.update(p);
      } else updateTrees(p);
      if (!highUp) signLayer?.update(p, heading);
      lampLayer?.update(p);
      paintLayer?.update(p);
      railLayer?.update(p);
      if (!flying()) furnitureLayer?.update(p);
    };

    const syncTrafficColliders = (worldPlayerPos: Vec3): void => {
      if (!trafficColliders) return;
      findParked(worldPlayerPos);
      const o = fo.origin();
      if (o.x === 0 && o.z === 0) {
        if (traffic) trafficColliders.sync(traffic.vehicles(), worldPlayerPos);
        parkedColliders!.sync(onLevel(parkedAround, worldPlayerPos), worldPlayerPos); // colliders only for the player's level (review PR26 finding 1)
      } else {
        if (traffic) trafficColliders.sync(traffic.vehicles().map((nv) => ({ ...nv, position: fo.toLocal(nv.position) })), fo.toLocal(worldPlayerPos));
        parkedColliders!.sync(onLevel(parkedAround, worldPlayerPos).map((nv) => ({ ...nv, position: fo.toLocal(nv.position) })), fo.toLocal(worldPlayerPos));
      }
    };

    const scene: Scene = {
      active: worldCar,
      possess(next) {
        if (next === person) person.state(); // it must have a place
        if (next !== worldCar && !parked) {
          parked = worldCar.state().pose;
          car.hold(toLocalPose(parked));
        } else if (next === worldCar && parked) {
          parked = null;
          car.hold(null);
        }
        if (next !== person) person.dispose();
        scene.active = next;
        scene.constraint = next === wing ? sky : corridor;
        if (canopy) canopy.root.visible = next === wing;
        dressForFlight();
        if (figure) figure.root.visible = parked !== null;
        carBox.setSilhouette(!parked); // it would paint the person who stands in front of the car
      },
      car: worldCar,
      person,
      launches: LAUNCHES,
      toLaunch(id) {
        const place = LAUNCHES.find((l) => l.id === id);
        if (!place) throw new Error(`unknown launch place "${id}"; there are: ${LAUNCHES.map((l) => l.id).join(', ')}`);
        launch = place;
        air.wind = place.wind;
        waiting = true;
        landedFor = 0;
        under = null;
        standAtLaunch();
        scene.possess(wing);
        scene.refresh!();
      },
      flight() {
        if (!flying()) return null;
        const { pose: { position: p }, velocity } = wing.state();
        return { waiting, height: p.y - floorAt(p.x, p.z), climb: velocity.y };
      },
      flightState: () => (flying() && parked ? structuredClone({ launch: launch!.id, waiting, landedFor, wing: wing.glideState(), car: parked }) : null),
      restoreFlight(to) {
        if (!to) return flying() ? intoCar(scene) : undefined;
        intoCar(scene);
        worldCar.spawn(to.car, 0);
        scene.toLaunch!(to.launch);
        waiting = to.waiting;
        landedFor = to.landedFor;
        wing.setGlideState(to.wing);
        scene.refresh!();
      },
      trackFlight(to, landed) {
        if (!flying() || waiting) return;
        wing.setGlideState(to);
        landedFor = landed;
        under = null; // the land of the recording may lie elsewhere
        drawPlayer();
      },
      getInOut() {
        if (flying()) {
          if (!waiting) return 'Land first';
          standAtLaunch(); // the land may have loaded since the last step
          const { pose } = wing.state();
          waiting = false;
          wing.spawn({ position: { ...pose.position, y: pose.position.y - PERSON.originHeight + TAKE_OFF_M }, rotation: pose.rotation });
          under = { ...pose.position, y: floorAt(pose.position.x, pose.position.z) }; // finer land may come before the first step
          drawPlayer();
          return null;
        }
        if (parked) {
          if (!canGetIn(scene)) return 'The car is too far away';
          scene.possess(worldCar);
        } else {
          const s = worldCar.state();
          if (Math.hypot(s.velocity.x, s.velocity.z) > GET_OUT_SPEED) return 'Stop the car first';
          if (!s.onGround) return 'Put the car back on its wheels first (R)';
          const spot = exitSpot(s, corridor, traffic?.vehicles() ?? []);
          if (!spot) return 'No room to get out here';
          person.spawn(spot);
          scene.possess(person);
        }
        drawPlayer();
        return null;
      },
      startOnFoot() {
        const spot = startSpot(worldCar.state().pose, corridor, { x: 0, y: 0, z: 0 }); // the Space Needle is the map's origin
        if (parked || !spot) return;
        person.spawn(spot);
        scene.possess(person);
        scene.refresh!();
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
      setVehicleAppearance(a) {
        car.use(a.body);
        carBox.setAppearance(a);
      },
      vehicleAppearance: () => carBox.appearance(),
      trafficStats: () => (highUp ? null : traffic?.stats()) ?? { vehicles: 0, pedestrians: 0 },
      chunkStats: () => ({ ...chunks.stats(), originShifts: fo.shifts(), origin: fo.origin() }),
      trafficSnapshot: () => (traffic?.snapshot
        ? { ...traffic.snapshot(), colliders: trafficColliders!.snapshot(), ...(parkedOn ? { parked: { colliders: parkedColliders!.snapshot(), at: parkedView!.centre() } } : {}) }
        : null),
      checkTraffic: (s) => (traffic?.check ? traffic.check(s) : null),
      restoreTraffic(s) {
        if (!traffic?.restore) return;
        traffic.restore(s as TrafficSnapshot);
        const { pose } = scene.active.state();
        // History before the sync (no jump against the old traffic, cars without a box stay so) and after it (the next
        // step compares with the recorded tick, not with this extra sync).
        const history = (s as TrafficSnapshot).colliders ?? null;
        const parkedHistory = (s as TrafficSnapshot).parked?.colliders ?? null;
        // a recording from before P13 has no parked cars: it plays without them (P13-F3)
        parkedOn = parkedFinder !== null && (s as TrafficSnapshot).parked !== undefined;
        // the cars NPCs keep clear of come from the recording's last lookup, up to PARKED_MOVE_M behind the player (review PR26 round 4 finding 1)
        const lookedAt = (s as TrafficSnapshot).parked?.at ?? null;
        if (lookedAt) findParked(lookedAt, true);
        findParked(pose.position, !lookedAt);
        trafficColliders!.restore(history && { ...history, lastRel: [] });
        parkedColliders!.restore(parkedHistory && { ...parkedHistory, lastRel: [] });
        syncTrafficColliders(pose.position);
        if (history) trafficColliders!.restore(history);
        if (parkedHistory) parkedColliders!.restore(parkedHistory);
        drawTraffic();
      },
      endReplay() {
        if (parkedOn || !parkedFinder) return;
        parkedOn = true; // the player drives on in today's world, with its parked cars
        const { pose } = scene.active.state();
        findParked(pose.position, true);
        syncTrafficColliders(pose.position);
        drawTraffic();
      },
      step(input) {
        const v = scene.active;
        const prev = v.state();
        syncOriginAndChunks(prev.pose.position, true);
        if (v === wing) lookDown(prev.pose.position);
        if (traffic && !highUp) {
          findParked(prev.pose.position);
          const kerb = parkedAround.length > 0 ? parkedAround : undefined; // P13-F3-T2: NPCs keep clear of the parked cars
          if (parked) traffic.step(SIM_DT, prev.pose.position, prev.heading, undefined, { parked: [parked.position], onFoot: true, kerb });
          else traffic.step(SIM_DT, prev.pose.position, prev.heading, prev.speed, kerb && { kerb });
          syncTrafficColliders(prev.pose.position);
        } else if (!traffic && !highUp) syncTrafficColliders(prev.pose.position); // `trafficOff`: the parked cars stay solid
        if (v === wing) {
          if (waiting) standAtLaunch();
          else if (landedFor === 0) {
            keepClearOfNewLand();
            v.applyInput(input);
          }
          physics.step(); // the rest of the world: the parked car, the boxes of the NPCs
          let s = v.state();
          const land = floorAt(s.pose.position.x, s.pose.position.z), floor = land + LANDING_HEIGHT;
          under = waiting ? null : { x: s.pose.position.x, y: land, z: s.pose.position.z };
          if (!waiting && landedFor === 0 && s.pose.position.y <= floor) {
            // land the wing does not know of (the nearest road's height, coarse terrain over the fine one it has just landed
            // on): it stands on it, whatever loads there later
            const g = wing.glideState();
            wing.setGlideState({ ...g, position: { ...g.position, y: floor }, bank: 0, speed: 0, climb: 0, landed: true });
            s = v.state();
          }
          const p = s.pose.position;
          if (!waiting && s.onGround && ++landedFor > AFTER_LANDING) {
            // card G3 = A: the player and the car are on the nearest road
            scene.possess(worldCar);
            worldCar.spawn(corridor.nearestValidPose(p, { planar: true }), 0);
            scene.refresh!();
            return;
          }
          drawPlayer();
          drawTraffic();
          if (++steps % ROAD_NAME_EVERY === 0) followPlayer(p, s.heading);
          return;
        }
        v.applyInput(parked || onRoad(prev.pose.position) ? input : onSidewalk(input, prev.speed, v.topSpeed));
        physics.step();
        v.postStep();
        if (fallen(v.state().pose.position)) scene.reset!();
        const { pose, speed } = v.state();
        walked += speed * SIM_DT;
        drawPlayer();
        drawTraffic();
        if (++steps % ROAD_NAME_EVERY === 0) followPlayer(pose.position, scene.active.state().heading);
      },
      refresh() {
        const { pose } = scene.active.state();
        followOrigin(pose.position);
        drawPlayer();
        if (hasTraffic) {
          // the parked cars are looked up again only past the threshold of `ParkedView.update`: a refresh at the end of a
          // replay keeps the recording's lookup (review PR26 round 5 finding 2)
          syncTrafficColliders(pose.position);
          drawTraffic();
        }
        followPlayer(pose.position, scene.active.state().heading);
      },
      streetLightsOn: () => lampLayer?.update(scene.active.state().pose.position),
      reset() {
        if (flying()) return scene.toLaunch!(launch!.id);
        const v = scene.active;
        const pose = corridor.nearestValidPose(v.state().pose.position);
        const to = parked ? besideRoad(pose) : pose;
        if (!to) return; // no free place: the person stays
        v.spawn(to, 0);
        scene.refresh!();
      },
      dispose() {
        chunks.dispose();
        trafficMesh?.dispose();
        trafficColliders?.dispose();
        parkedColliders?.dispose();
        signLayer?.dispose();
        lampLayer?.dispose();
        treeLayer?.dispose();
        railLayer?.dispose();
        furnitureLayer?.dispose();
        disposeLandmarks?.();
        scenery.dispose?.();
        figure?.dispose();
        canopy?.dispose();
        airTrees?.dispose();
        haze?.dispose();
        person.dispose();
        car.dispose();
      },
    };
    return scene;
  };
}
