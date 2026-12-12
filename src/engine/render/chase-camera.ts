import { PerspectiveCamera } from 'three';
import type { VehicleState } from '../vehicle';
import { applyOrbit, chasePosition, createChaseState, stepChase, type ChaseCameraConfig } from './chase-math';

export type { ChaseCameraConfig } from './chase-math';

export function createChaseCamera(cfg: ChaseCameraConfig): {
  update(target: VehicleState, dt: number): void;
  /** The next update() puts the camera behind the target at once (after a teleport or reset). */
  snap(): void;
  orbit(deltaYaw: number, deltaPitch?: number): void;
  zoom(delta: number): void;
  readonly camera: unknown;
} {
  const camera = new PerspectiveCamera(60, 1, 0.2, 220_000);
  const state = createChaseState();
  return {
    update(target, dt) {
      const p = target.pose.position;
      stepChase(state, cfg, { x: p.x, y: p.y, z: p.z, heading: target.heading }, dt);
      const c = chasePosition(state, cfg);
      camera.position.set(c.x, c.y, c.z);
      camera.lookAt(p.x, p.y + 1, p.z);
    },
    snap() {
      state.initialised = false;
    },
    orbit(deltaYaw, deltaPitch = 0) {
      applyOrbit(state, deltaYaw, deltaPitch, cfg);
    },
    zoom() {
      // P3 (F3.4).
    },
    camera,
  };
}
