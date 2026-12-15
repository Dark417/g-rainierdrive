import { PerspectiveCamera } from 'three';
import type { VehicleState } from '../vehicle';
import { applyOrbit, applyZoom, chasePosition, createChaseState, shiftChase, stepChase, type ChaseCameraConfig } from './chase-math';

export type { ChaseCameraConfig } from './chase-math';

export function createChaseCamera(cfg: ChaseCameraConfig): {
  update(target: VehicleState, dt: number): void;
  /** The next update() puts the camera behind the target at once (after a teleport or reset). */
  snap(): void;
  /** Moves the smoothed state by `d` (the frame moved by `d`; floating-origin switch). */
  shift(d: { x: number; y: number; z: number }): void;
  orbit(deltaYaw: number, deltaPitch?: number): void;
  zoom(delta: number): void;
  getZoom(): number;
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
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const h = Math.hypot(dx, dz);
      const lookAhead = 18 * Math.max(0, Math.cos(state.pitch));
      if (h > 1e-3 && lookAhead > 0.1) {
        camera.lookAt(p.x + (dx / h) * lookAhead, p.y + 2.5, p.z + (dz / h) * lookAhead);
      } else {
        camera.lookAt(p.x, p.y + 1, p.z);
      }
    },
    snap() {
      state.initialised = false;
    },
    shift(d) {
      shiftChase(state, d);
      camera.position.set(camera.position.x + d.x, camera.position.y + d.y, camera.position.z + d.z);
    },
    orbit(deltaYaw, deltaPitch = 0) {
      applyOrbit(state, deltaYaw, deltaPitch, cfg);
    },
    zoom(delta) {
      applyZoom(state, delta);
    },
    getZoom() {
      return state.zoom;
    },
    camera,
  };
}
