// The player's drawn car, shared by every scene (P5-2). Visual only; physics never changes (F9.3).
import type { Pose } from '../../engine/sim';
import type { SceneView, VehicleAppearance } from '../../engine/core';
import type { CarHandle } from '../../engine/render';
import { carPhysics } from './car-physics';
import { hexToColorInt, resolveCarSelection } from './cars';

export interface CarVisual {
  setPose(pose: Pose): void;
  setAppearance(a: VehicleAppearance): void;
  appearance(): VehicleAppearance;
  remove(): void;
}

export function defaultAppearance(): VehicleAppearance {
  const { car, color } = resolveCarSelection();
  return { id: car.id, body: car.body as VehicleAppearance['body'], visualSize: car.visualSize, color: hexToColorInt(color) };
}

/** `view` null (headless) keeps only the record. `silhouette` draws the cyan see-through pass (city). */
export function createCarVisual(view: SceneView | null, silhouette?: { color: number; opacity?: number }): CarVisual {
  let current = defaultAppearance();
  const handle: CarHandle | null = view
    ? view.addCar({ ...current, physicsHalfHeight: carPhysics.halfExtents.y, silhouette })
    : null;
  return {
    setPose: (pose) => handle?.setPose(pose),
    setAppearance(a) {
      current = { ...a };
      handle?.setAppearance(a);
    },
    appearance: () => current,
    remove: () => handle?.remove(),
  };
}
