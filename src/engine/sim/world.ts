// Thin Rapier wrapper (Design Doc 4.2). Knows nothing about cars or roads.
import RAPIER from '@dimforge/rapier3d-compat';
import { SIM_DT } from '../core';

export interface Vec3 { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }
export interface Pose { position: Vec3; rotation: Quat }
export type ColliderHandle = number;
/** `rotation` (a full rotation, Tasks P2-4: walls tilted along a slope) wins over `rotationY`. */
export interface StaticBox { center: Vec3; halfExtents: Vec3; rotationY?: number; rotation?: Quat }

export interface KinematicBoxHandle {
  /** Sets the kinematic box's next-step target position and heading (radians clockwise from -z). */
  setPose(center: Vec3, heading: number): void;
  /** Gives the box another size, about its centre. */
  setHalfExtents(halfExtents: Vec3): void;
  remove(): void;
}

export interface PhysicsWorld {
  /** The Rapier `World`; only the vehicle module (and tests) may touch it. */
  readonly raw: unknown;
  addStaticBox(center: Vec3, halfExtents: Vec3, rotationY?: number): ColliderHandle;
  /**
   * Many static boxes as ONE collider (a compound): step time does not grow with the box count, unlike one collider per
   * box (measured: 40000 separate boxes cost about 5 ms per step). `opts.friction`: the boxes' friction; a contact
   * then uses the lower of the two colliders' frictions. Empty `boxes` adds nothing and returns -1.
   */
  addStaticBoxes(boxes: readonly StaticBox[], opts?: { friction?: number }): ColliderHandle;
  addStaticTrimesh(vertices: Float32Array, indices: Uint32Array): ColliderHandle;
  /** Position-based kinematic box collider for moving obstacles like nearby NPC vehicles (Design Doc D7, P4-2). */
  addKinematicBox(center: Vec3, halfExtents: Vec3, opts?: { friction?: number }): KinematicBoxHandle;
  remove(handle: ColliderHandle): void;
  /** Rapier updates its query structures in `step()`: added/removed colliders are visible to rays after the next step. */
  raycastDown(from: Vec3, maxDist: number): { point: Vec3; normal: Vec3 } | null;
  /** Advances exactly one SIM_DT. */
  step(): void;
  /** Translates all rigid bodies by `-delta` when the floating origin shifts (Design Doc D6, P6-3). */
  shiftOrigin(delta: Vec3): void;
  /**
   * Makes colliders added, removed or moved since the last step visible to rays now, without advancing time
   * (a step of length 0). For the tick in which the floating origin moves and the road colliders are rebuilt.
   */
  refreshQueries(): void;
  dispose(): void;
}

let ready: Promise<void> | null = null;

export async function createPhysicsWorld(): Promise<PhysicsWorld> {
  ready ??= RAPIER.init();
  await ready;
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = SIM_DT;
  const down = { x: 0, y: -1, z: 0 };

  return {
    raw: world,
    addStaticBox(c, h, rotationY = 0) {
      const desc = RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z)
        .setTranslation(c.x, c.y, c.z)
        .setRotation({ x: 0, y: Math.sin(rotationY / 2), z: 0, w: Math.cos(rotationY / 2) });
      return world.createCollider(desc).handle;
    },
    addStaticBoxes(boxes, opts = {}) {
      if (boxes.length === 0) return -1;
      const desc = RAPIER.ColliderDesc.compound(
        boxes.map((b) => new RAPIER.Cuboid(b.halfExtents.x, b.halfExtents.y, b.halfExtents.z)),
        boxes.map((b) => b.center),
        boxes.map((b) => b.rotation ?? { x: 0, y: Math.sin((b.rotationY ?? 0) / 2), z: 0, w: Math.cos((b.rotationY ?? 0) / 2) }),
      );
      if (opts.friction !== undefined) desc.setFriction(opts.friction).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
      return world.createCollider(desc).handle;
    },
    addStaticTrimesh(vertices, indices) {
      return world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices)).handle;
    },
    addKinematicBox(c, h, opts = {}) {
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(c.x, c.y, c.z));
      const desc = RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z);
      if (opts.friction !== undefined) desc.setFriction(opts.friction).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);
      const collider = world.createCollider(desc, body);
      let removed = false;
      return {
        setPose(center, heading) {
          if (removed) return;
          body.setTranslation(center, true);
          body.setRotation({ x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) }, true);
        },
        setHalfExtents(half) {
          if (!removed) collider.setHalfExtents(half);
        },
        remove() {
          if (removed) return;
          removed = true;
          world.removeRigidBody(body);
        },
      };
    },
    remove(handle) {
      const collider = world.getCollider(handle);
      if (collider) world.removeCollider(collider, false);
    },
    /** Rapier updates its query structures in `step()`: added/removed colliders are visible to rays after the next step. */
  raycastDown(from, maxDist) {
      const hit = world.castRayAndGetNormal(new RAPIER.Ray(from, down), maxDist, true);
      if (!hit) return null;
      const t = hit.timeOfImpact;
      return {
        point: { x: from.x, y: from.y - t, z: from.z },
        normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
      };
    },
    step() {
      world.step();
    },
    shiftOrigin(delta) {
      if (delta.x === 0 && delta.y === 0 && delta.z === 0) return;
      world.forEachRigidBody((b) => {
        const t = b.translation();
        b.setTranslation({ x: t.x - delta.x, y: t.y - delta.y, z: t.z - delta.z }, true);
      });
    },
    refreshQueries() {
      const dt = world.timestep;
      world.timestep = 0;
      world.step();
      world.timestep = dt;
    },
    dispose() {
      world.free();
    },
  };
}
