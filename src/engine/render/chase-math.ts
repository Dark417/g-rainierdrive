// Chase camera maths: pure functions, no three, no DOM. Driven by explicit dt only.
export interface ChaseCameraConfig {
  /** Metres behind the car. */
  distance: number;
  /** Metres above the car. */
  height: number;
  /** Time constant (seconds) of the position and heading smoothing. 0 = rigid. */
  positionLag: number;
  /** Seconds after the last orbit() before the yaw starts returning to 0. */
  recenterDelay: number;
  /** Seconds the return to 0 takes. */
  recenterTime: number;
  /** Lowest camera elevation above the ground plane, radians. Default 5 degrees. */
  minPitch?: number;
  /** Highest camera elevation above the ground plane, radians. Default 80 degrees. */
  maxPitch?: number;
  /** Where it looks: this far (m) past the target, default 18, and this far above its middle, default 2.5. */
  lookAhead?: number;
  lookUp?: number;
  /**
   * For a person (P11): the mouse turns the view itself and nothing recentres. The view turns after the target only while
   * that moves, at most this fast (radians per second, when the target goes sideways), and not at all when it comes
   * towards the camera.
   */
  followTurn?: number;
}

export const DEFAULT_MIN_PITCH = (5 * Math.PI) / 180;
export const DEFAULT_MAX_PITCH = (80 * Math.PI) / 180;
/** Camera zoom multiplier bounds: 0.5 (close-up ~4 m high) to 3.75 (city overview ~30 m high). */
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3.75;

/** Elevation angle implied by the config distance and height, radians above the ground plane. */
export function defaultElevation(cfg: ChaseCameraConfig): number {
  return Math.atan2(cfg.height, cfg.distance);
}

/** Allowed pitch offsets: elevation stays within [minPitch, maxPitch], and 0 (the default view) is always allowed. */
function pitchRange(cfg: ChaseCameraConfig): [number, number] {
  const e0 = defaultElevation(cfg);
  return [Math.min(0, (cfg.minPitch ?? DEFAULT_MIN_PITCH) - e0), Math.max(0, (cfg.maxPitch ?? DEFAULT_MAX_PITCH) - e0)];
}

export interface ChaseState {
  initialised: boolean;
  /** Lagged point the camera is anchored to. */
  x: number;
  y: number;
  z: number;
  /** Lagged heading, radians clockwise from north (-z). */
  heading: number;
  /** Mouse orbit offset added to the heading, radians. */
  yaw: number;
  /** Mouse orbit elevation offset from the default elevation, radians (positive = higher). */
  pitch: number;
  /** Distance multiplier applied to the chase radius (1 = default, P3-1). */
  zoom: number;
  /** Seconds since the last orbit() call. */
  idle: number;
  /** Seconds spent recentring; 0 when not recentring. */
  recentred: number;
  /** Yaw at the moment recentring began. */
  recentreFrom: number;
  /** Pitch at the moment recentring began. */
  recentrePitchFrom: number;
}

export interface ChaseTarget {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** m/s; only `followTurn` reads it. */
  speed?: number;
}

export function createChaseState(): ChaseState {
  return { initialised: false, x: 0, y: 0, z: 0, heading: 0, yaw: 0, pitch: 0, zoom: 1, idle: 0, recentred: 0, recentreFrom: 0, recentrePitchFrom: 0 };
}

const TAU = Math.PI * 2;

/** Moves the lagged anchor by `d` when the coordinate frame moves (floating-origin switch), so the camera does not glide across the old frame. */
export function shiftChase(s: ChaseState, d: { x: number; y: number; z: number }): void {
  s.x += d.x;
  s.y += d.y;
  s.z += d.z;
}

/** Wrap to (-PI, PI]. */
export function wrapAngle(a: number): number {
  const w = a - TAU * Math.floor((a + Math.PI) / TAU);
  return w === -Math.PI ? Math.PI : w;
}

/** `deltaPitch` > 0 raises the camera. Pass `cfg` to clamp the elevation to its limits. */
export function applyOrbit(s: ChaseState, deltaYaw: number, deltaPitch = 0, cfg?: ChaseCameraConfig): void {
  if (cfg?.followTurn !== undefined) s.heading = wrapAngle(s.heading + deltaYaw);
  else s.yaw += deltaYaw;
  s.pitch += deltaPitch;
  if (cfg) {
    const [lo, hi] = pitchRange(cfg);
    s.pitch = Math.min(hi, Math.max(lo, s.pitch));
  }
  s.idle = 0;
  s.recentred = 0;
}

/** `delta` > 0 zooms out toward city overview; `delta` < 0 zooms closer to the car. Clamped to [MIN_ZOOM, MAX_ZOOM]. */
export function applyZoom(s: ChaseState, delta: number): number {
  if (!Number.isFinite(delta)) return s.zoom;
  s.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, s.zoom * Math.exp(delta)));
  return s.zoom;
}

export function stepChase(s: ChaseState, cfg: ChaseCameraConfig, t: ChaseTarget, dt: number): void {
  if (!s.initialised) {
    s.x = t.x;
    s.y = t.y;
    s.z = t.z;
    s.heading = t.heading;
    s.initialised = true;
    return;
  }
  const k = cfg.positionLag > 0 ? 1 - Math.exp(-dt / cfg.positionLag) : 1;
  s.x += (t.x - s.x) * k;
  s.y += (t.y - s.y) * k;
  s.z += (t.z - s.z) * k;
  if (cfg.followTurn !== undefined) {
    s.heading = wrapAngle(s.heading + s.yaw + Math.sin(t.heading - s.heading - s.yaw) * cfg.followTurn * Math.min(1, Math.abs(t.speed ?? 0)) * dt);
    s.yaw = 0;
    s.idle = 0;
    return;
  }
  s.heading = wrapAngle(s.heading + wrapAngle(t.heading - s.heading) * k);

  s.idle += dt;
  if (s.idle >= cfg.recenterDelay && (s.yaw !== 0 || s.pitch !== 0)) {
    if (s.recentred === 0) {
      s.recentreFrom = wrapAngle(s.yaw); // shortest way round
      s.recentrePitchFrom = s.pitch;
    }
    s.recentred += dt;
    const u = cfg.recenterTime > 0 ? Math.min(1, s.recentred / cfg.recenterTime) : 1;
    const ease = u * u * (3 - 2 * u);
    s.yaw = u >= 1 ? 0 : s.recentreFrom * (1 - ease);
    s.pitch = u >= 1 ? 0 : s.recentrePitchFrom * (1 - ease);
    if (u >= 1) s.recentred = 0;
  }
}

/** Where the camera sits for the current state: on a sphere round the car, radius = hypot(distance, height) * zoom. */
export function chasePosition(s: ChaseState, cfg: ChaseCameraConfig): { x: number; y: number; z: number } {
  const a = s.heading + s.yaw;
  const radius = Math.hypot(cfg.distance, cfg.height) * s.zoom;
  const e = defaultElevation(cfg) + s.pitch;
  const flat = radius * Math.cos(e);
  // Forward is (sin a, -cos a); the camera sits behind it.
  return { x: s.x - Math.sin(a) * flat, y: s.y + radius * Math.sin(e), z: s.z + Math.cos(a) * flat };
}
