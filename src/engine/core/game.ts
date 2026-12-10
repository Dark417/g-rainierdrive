// Game-facing types (Design Doc 4.1 / 4.10, Tasks.md conventions 1-2). They live here because the engine may not import games.
// The types below marked "placeholder" stand in for modules that do not exist yet; replace each with a type-only import when its
// module lands (sim: PhysicsWorld, vehicle: Vehicle, world: WorldConstraint, scenery: Scenery, geo: LatLon, render: SceneView).
import type { ControlInput } from './loop';

/** placeholder: engine/sim PhysicsWorld */
export interface PhysicsWorld {}
/** placeholder: engine/vehicle Vehicle */
export interface Vehicle {}
/** placeholder: engine/world WorldConstraint */
export interface WorldConstraint {}
/** placeholder: engine/scenery Scenery */
export interface Scenery {}
/** placeholder: engine/render SceneView */
export interface SceneView {}
export interface LatLon {
  lat: number;
  lon: number;
}

/** `view: null` means headless (Node). */
export interface EngineContext {
  physics: PhysicsWorld;
  view: SceneView | null;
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

export interface Scene {
  active: Vehicle;
  possess(next: Vehicle): void;
  constraint: WorldConstraint | null;
  scenery: Scenery;
  step(input: ControlInput): void;
  dispose(): void;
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
