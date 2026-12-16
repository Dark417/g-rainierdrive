import { PerspectiveCamera } from 'three';
import type { VehicleState } from '../vehicle';
import { applyOrbit, applyZoom, chasePosition, createChaseState, shiftChase, stepChase, type ChaseCameraConfig } from './chase-math';

export type { ChaseCameraConfig } from './chase-math';

/** Time constant (s) of the glide from one config to another. */
const GLIDE_S = 0.25;
const LOOK_AHEAD = 18;
const LOOK_UP = 2.5;

export function createChaseCamera(first: ChaseCameraConfig): {
  update(target: VehicleState, dt: number): void;
  /** The next update() puts the camera behind the target at once (after a teleport or reset). */
  snap(): void;
  /** Moves the smoothed state by `d` (the frame moved by `d`; floating-origin switch). */
  shift(d: { x: number; y: number; z: number }): void;
  orbit(deltaYaw: number, deltaPitch?: number): void;
  zoom(delta: number): void;
  getZoom(): number;
  /** Another set of distances, for another kind of target; the camera glides there. */
  use(next: ChaseCameraConfig): void;
  /** The way it looks on the map, radians clockwise from north. */
  heading(): number;
  readonly camera: unknown;
} {
  const camera = new PerspectiveCamera(60, 1, 0.2, 220_000);
  const state = createChaseState();
  let want = first;
  let cfg = first;
  let seen: number | null = null; // the way the picture looks on the map, while a person is followed
  return {
    update(target, dt) {
      const p = target.pose.position;
      if (cfg !== want) {
        const k = state.initialised ? 1 - Math.exp(-dt / GLIDE_S) : 1, to = (a: number, b: number): number => a + (b - a) * k;
        cfg = Math.abs(cfg.distance - want.distance) * (1 - k) < 0.01 ? want : {
          ...want,
          distance: to(cfg.distance, want.distance),
          height: to(cfg.height, want.height),
          lookAhead: to(cfg.lookAhead ?? LOOK_AHEAD, want.lookAhead ?? LOOK_AHEAD),
          lookUp: to(cfg.lookUp ?? LOOK_UP, want.lookUp ?? LOOK_UP),
        };
      }
      stepChase(state, cfg, { x: p.x, y: p.y, z: p.z, heading: target.heading, speed: target.speed }, dt);
      const c = chasePosition(state, cfg);
      camera.position.set(c.x, c.y, c.z);
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const h = Math.hypot(dx, dz);
      const lookAhead = (cfg.lookAhead ?? LOOK_AHEAD) * Math.max(0, Math.cos(state.pitch));
      seen = null;
      if (cfg.followTurn !== undefined) {
        // Along the orbit, not through the person: somebody who runs towards a near, high camera gets past it.
        const a = state.heading + state.yaw, tx = dx + Math.sin(a) * lookAhead, tz = dz - Math.cos(a) * lookAhead;
        seen = Math.atan2(tx, -tz);
        camera.lookAt(c.x + tx, p.y + (cfg.lookUp ?? LOOK_UP), c.z + tz);
      } else if (h > 1e-3 && lookAhead > 0.1) {
        camera.lookAt(p.x + (dx / h) * lookAhead, p.y + (cfg.lookUp ?? LOOK_UP), p.z + (dz / h) * lookAhead);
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
    use(next) {
      want = next;
    },
    heading: () => seen ?? state.heading + state.yaw,
    camera,
  };
}
