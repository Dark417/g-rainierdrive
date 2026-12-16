// The player's drawn car or motorcycle, shared by every scene (P5-2). Visual only.
import type { Pose } from '../../engine/sim';
import type { SceneView, VehicleAppearance } from '../../engine/core';
import type { CarHandle } from '../../engine/render';
import { carPhysics } from './car-physics';
import { hexToColorInt, resolveCarSelection } from './cars';

export interface CarVisual {
  /** `lean` (radians, positive = right) tips a motorcycle about the line where its tyres touch the road. */
  setPose(pose: Pose, lean?: number): void;
  setAppearance(a: VehicleAppearance): void;
  appearance(): VehicleAppearance;
  /** Shown through what hides it: on while it is driven, off while it is parked. */
  setSilhouette(on: boolean): void;
  remove(): void;
}

export function defaultAppearance(): VehicleAppearance {
  const { car, color } = resolveCarSelection();
  return { id: car.id, body: car.body as VehicleAppearance['body'], visualSize: car.visualSize, color: hexToColorInt(color) };
}

/** Body origin over flat ground at rest with the shared car physics (measured: 0.8764 m; `tests/unit/car-mesh.test.ts`). */
export const CAR_RIDE_HEIGHT = 0.876;

/** `pose` turned by `lean` about the nose, with the spot on the road under the body's middle kept where it is. */
export function leanPose(pose: Pose, lean: number): Pose {
  if (lean === 0) return pose;
  const { x, y, z, w } = pose.rotation, s = Math.sin(-lean / 2), c = Math.cos(-lean / 2); // the back is +z: right is clockwise seen from behind
  const r = { x: x * c + y * s, y: y * c - x * s, z: z * c + w * s, w: w * c - z * s };
  const up = (q: typeof r) => ({ x: 2 * (q.x * q.y - q.w * q.z), y: 1 - 2 * (q.x * q.x + q.z * q.z), z: 2 * (q.y * q.z + q.w * q.x) });
  const a = up(pose.rotation), b = up(r), p = pose.position;
  return { position: { x: p.x + CAR_RIDE_HEIGHT * (b.x - a.x), y: p.y + CAR_RIDE_HEIGHT * (b.y - a.y), z: p.z + CAR_RIDE_HEIGHT * (b.z - a.z) }, rotation: r };
}

/** `view` null (headless) keeps only the record. `silhouette` draws the cyan see-through pass (city). */
export function createCarVisual(view: SceneView | null, silhouette?: { color: number; opacity?: number }): CarVisual {
  let current = defaultAppearance();
  const handle: CarHandle | null = view
    ? view.addCar({ ...current, physicsHalfHeight: carPhysics.halfExtents.y, rideHeight: CAR_RIDE_HEIGHT, silhouette })
    : null;
  return {
    setPose: (pose, lean = 0) => handle?.setPose(leanPose(pose, lean)),
    setAppearance(a) {
      current = { ...a };
      handle?.setAppearance(a);
    },
    appearance: () => current,
    setSilhouette: (on) => handle?.setSilhouette?.(on),
    remove: () => handle?.remove(),
  };
}
