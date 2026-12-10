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
  /** Seconds since the last orbit() call. */
  idle: number;
  /** Seconds spent recentring; 0 when not recentring. */
  recentred: number;
  /** Yaw at the moment recentring began. */
  recentreFrom: number;
}

export interface ChaseTarget {
  x: number;
  y: number;
  z: number;
  heading: number;
}

export function createChaseState(): ChaseState {
  return { initialised: false, x: 0, y: 0, z: 0, heading: 0, yaw: 0, idle: 0, recentred: 0, recentreFrom: 0 };
}

const TAU = Math.PI * 2;

/** Wrap to (-PI, PI]. */
export function wrapAngle(a: number): number {
  const w = a - TAU * Math.floor((a + Math.PI) / TAU);
  return w === -Math.PI ? Math.PI : w;
}

export function applyOrbit(s: ChaseState, deltaYaw: number): void {
  s.yaw += deltaYaw;
  s.idle = 0;
  s.recentred = 0;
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
  s.heading = wrapAngle(s.heading + wrapAngle(t.heading - s.heading) * k);

  s.idle += dt;
  if (s.idle >= cfg.recenterDelay && s.yaw !== 0) {
    if (s.recentred === 0) s.recentreFrom = wrapAngle(s.yaw); // shortest way round
    s.recentred += dt;
    const u = cfg.recenterTime > 0 ? Math.min(1, s.recentred / cfg.recenterTime) : 1;
    const ease = u * u * (3 - 2 * u);
    s.yaw = u >= 1 ? 0 : s.recentreFrom * (1 - ease);
    if (u >= 1) s.recentred = 0;
  }
}

/** Where the camera sits for the current state. */
export function chasePosition(s: ChaseState, cfg: ChaseCameraConfig): { x: number; y: number; z: number } {
  const a = s.heading + s.yaw;
  // Forward is (sin a, -cos a); the camera sits behind it.
  return { x: s.x - Math.sin(a) * cfg.distance, y: s.y + cfg.height, z: s.z + Math.cos(a) * cfg.distance };
}
