// Game-facing types (Design Doc 4.1 / 4.10, Tasks.md conventions 1-2). They live here because the engine may not import games.
import type { ControlInput } from './loop';
import type { PhysicsWorld, Pose, Vec3 } from '../sim';
import type { Scenery } from '../scenery';
import type { GlideState, Vehicle } from '../vehicle';
import type { SceneView } from '../render';
import type { LatLon } from '../geo';
import type { RoadGraph, WorldConstraint } from '../world';

export type { PhysicsWorld, Vehicle, Scenery, SceneView, LatLon, WorldConstraint };

/** `view: null` means headless (Node). `tilesOff` disables open-data scenery (`?tiles=off`). */
export interface EngineContext {
  physics: PhysicsWorld;
  view: SceneView | null;
  tilesOff?: boolean;
  /** Height of the land (world metres) where the caller knows it: headless flights (P12). Before the scenery's own height. */
  landHeight?(x: number, z: number): number | null;
  /** No moving NPC cars or pedestrians (parked cars stay): tests that drive a route through traffic-free streets. */
  trafficOff?: boolean;
}

/** One entry of data/cars.json "cars". Display only; physics is the single shared CarPhysicsSpec. */
export interface VehicleCatalogEntry {
  id: string;
  brand: string;
  model: string;
  body: string;
  visualSize: [number, number, number];
  model3d: string | null;
  colors: string[];
}

/** Everything a replay needs to go on with a flight (P12); JSON-safe. */
export interface FlightState {
  launch: string;
  /** Still at the launch place. */
  waiting: boolean;
  /** Steps since the landing; 0 in the air. */
  landedFor: number;
  wing: GlideState;
  /** Where the car waits. */
  car: Pose;
}

/** Look of the player's car (P5-2): every car shares one physics; only `motorcycle` has its own (P10-F11). */
export interface VehicleAppearance {
  id: string;
  body: 'sedan' | 'suv' | 'wagon' | 'pickup' | 'motorcycle';
  visualSize: [number, number, number];
  color: number;
}

export interface Scene {
  active: Vehicle;
  possess(next: Vehicle): void;
  /** The player's car, also while the player is out of it. Present where the player can get out (P11), like `person`. */
  car?: Vehicle;
  /**
   * The player on foot. Give it a place with `spawn()`, then `possess()` it: the car stays where it is, fixed and solid.
   * `possess(car)` takes the person out of the world again.
   */
  person?: Vehicle;
  /** The player gets into the car or out of it. Returns why that is not possible now, or null when it is done. */
  getInOut?(): string | null;
  /** Places to take off from (P12); absent where nobody can fly. */
  launches?: readonly { id: string; label: string; subtitle: string }[];
  /** Puts the pilot at launch place `id`, ready to go; the car stays where it is until the flight ends. `getInOut()` takes off. */
  toLaunch?(id: string): void;
  /** The flight now, or null: `waiting` = still at the launch place; height over the ground in m, climb in m/s. */
  flight?(): { waiting: boolean; height: number; climb: number } | null;
  /** The flight for a recording, null when not flying; `restoreFlight` goes on from it (null = ends the flight, into the car). */
  flightState?(): FlightState | null;
  restoreFlight?(to: FlightState | null): void;
  /** Puts the wing that is flying now where a recording has it, whatever land is loaded (F9). */
  trackFlight?(wing: GlideState, landedFor: number): void;
  /** The start of the game on foot (P11): the player stands a few steps from the parked car. */
  startOnFoot?(): void;
  constraint: WorldConstraint | null;
  scenery: Scenery;
  /** Named poses `__rd.teleport` may use; each must be safe to spawn on (spawn() itself accepts bad poses). */
  safePoses?: Record<string, Pose>;
  /** Local metres of a lat/lon; scenes on the map have it, `__rd.teleport({ lat, lon })` needs it. */
  toLocal?(p: LatLon): Vec3;
  /** The road network the scene is built on (the map widgets draw it); absent in scenes without roads. */
  roads?: RoadGraph;
  /** Label of the road under the active vehicle, refreshed by the scene every few steps; HUD and `__rd.state()` show it. */
  roadName?(): string;
  /** Readable street/exit signs and landmark labels near the active vehicle (P3-4, P3-5). */
  signs?(): { street: string[]; landmarks: string[] };
  /** Active NPC vehicle and pedestrian counts around the player (P4-4). */
  trafficStats?(): { vehicles: number; pedestrians: number };
  /** Active 2 km road chunk counts and floating-origin shift stats (P6-3, D6). */
  chunkStats?(): { loaded: number; total: number; originShifts: number; origin: Vec3 };
  /** Swaps the drawn player car (shape, size, colour); between a car and a motorcycle the physics too (P5-2, P10-F11). */
  setVehicleAppearance?(a: VehicleAppearance): void;
  /** The last appearance set, or null before any. */
  vehicleAppearance?(): VehicleAppearance | null;
  /** JSON-safe copy of the scene's NPC traffic now (cars, pedestrians, rng, spawn timers); null without traffic. F9 replay. */
  trafficSnapshot?(): unknown;
  /** Continues the scene's traffic from a `trafficSnapshot()` of the same scene kind. */
  restoreTraffic?(s: unknown): void;
  /** The first problem that would stop `restoreTraffic(s)`, or null; checked before a replay moves anything. */
  checkTraffic?(s: unknown): string | null;
  /** A replay of a recording without a traffic snapshot starts: what such a recording cannot have had is off until `endReplay` (parked cars, P13). */
  replayWithoutTraffic?(): void;
  /** A replay ended (or failed): what `restoreTraffic` switched off for an old recording comes back (parked cars, P13). */
  endReplay?(): void;
  step(input: ControlInput): void;
  /** Re-reads everything derived from the active vehicle's place (road name, drawn car) after it was moved without a step. */
  refresh?(): void;
  /** Street lights were just switched on: brings them to the active vehicle before the picture is drawn. Moves nothing else. */
  streetLightsOn?(): void;
  /** Puts the active vehicle back at `constraint.nearestValidPose`, upright and at rest. */
  reset?(): void;
  dispose(): void;
}

/** Before a teleport: a player on foot or in the air gets into the car first, so that the car comes along (P11, P12). */
export function intoCar(scene: Scene): void {
  if (scene.car && scene.active !== scene.car) scene.possess(scene.car);
}

export interface GameDefinition {
  id: string;
  defaultScene: string;
  scenes: Record<string, (ctx: EngineContext) => Promise<Scene>>;
  vehicles: VehicleCatalogEntry[];
  bindings: (keys: ReadonlySet<string>) => ControlInput;
  routes: Record<string, LatLon[]>;
  teleports: Record<string, LatLon>;
}
