// Tasks P6-3: Floating origin controller (Design Doc D6, section 11 P6).
// Keeps Rapier physics & WebGL render coordinates within +-thresholdM (default 5 km) of (0, 0, 0)
// while upper-layer world logic (RoadGraph, Corridor, routes, traffic, minimap) stays in f64 world coordinates.
import type { Vec3 } from '../sim';

export const DEFAULT_ORIGIN_THRESHOLD = 5_000;

export interface OriginShiftResult {
  readonly shifted: boolean;
  readonly delta: Vec3;
  readonly origin: Vec3;
}

export interface FloatingOrigin {
  origin(): Vec3;
  shifts(): number;
  toLocal(worldPos: Vec3): Vec3;
  toWorld(localPos: Vec3): Vec3;
  /** Shifts horizontally to `round(worldPos)` when horizontal distance from current origin exceeds `thresholdM`. */
  maybeShift(worldPos: Vec3): OriginShiftResult;
}

export function createFloatingOrigin(thresholdM = DEFAULT_ORIGIN_THRESHOLD): FloatingOrigin {
  let ox = 0;
  let oz = 0;
  let count = 0;

  return {
    origin: () => ({ x: ox, y: 0, z: oz }),
    shifts: () => count,
    toLocal: (p) => ({ x: p.x - ox, y: p.y, z: p.z - oz }),
    toWorld: (p) => ({ x: p.x + ox, y: p.y, z: p.z + oz }),
    maybeShift(worldPos) {
      if (Math.hypot(worldPos.x - ox, worldPos.z - oz) <= thresholdM) {
        return { shifted: false, delta: { x: 0, y: 0, z: 0 }, origin: { x: ox, y: 0, z: oz } };
      }
      const nx = Math.round(worldPos.x);
      const nz = Math.round(worldPos.z);
      const delta = { x: nx - ox, y: 0, z: nz - oz };
      ox = nx;
      oz = nz;
      count++;
      return { shifted: true, delta, origin: { x: ox, y: 0, z: oz } };
    },
  };
}
