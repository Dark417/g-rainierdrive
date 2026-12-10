// Game-facing types (Design Doc 4.1 / 4.10, Tasks.md conventions 1-2). They live here because the engine may not import games.
// The types below marked "placeholder" stand in for modules that do not exist yet; replace each with a type-only import when its
// module lands (world: WorldConstraint, geo: LatLon, render: SceneView).
import type { ControlInput } from './loop';
import type { PhysicsWorld, Pose, Vec3 } from '../sim';
import type { Scenery } from '../scenery';
import type { Vehicle } from '../vehicle';

export type { PhysicsWorld, Vehicle, Scenery };
/** Design Doc 4.5. Lives here until engine/world exists (P1). */
export interface WorldConstraint {
  contains(p: Vec3, margin?: number): boolean;
  nearestValidPose(p: Vec3): Pose;
  addColliders(world: PhysicsWorld): void;
}
/** placeholder: engine/render SceneView (P0-8 replaces it). Scenes register boxes and move them; the box handle is a pose sink. */
export interface SceneView {
  addBox(spec: { center: Vec3; halfExtents: Vec3; rotationY?: number; color: number }): { setPose(pose: Pose): void };
}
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
