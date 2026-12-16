// P12-F2: the world constraint of something that flies: stay above the land. No walls, no colliders.
import type { WorldConstraint } from './corridor';

export interface AboveGround extends WorldConstraint {
  /** Height of the land; null where it is not known (there everything is allowed). */
  groundAt(x: number, z: number): number | null;
}

/** `clearance`: how far (m) above the land `nearestValidPose` puts a pose that lies lower. */
export function createAboveGround(groundAt: (x: number, z: number) => number | null, clearance: number): AboveGround {
  return {
    groundAt,
    contains(p, margin = 0) {
      const h = groundAt(p.x, p.z);
      return h === null || p.y >= h + margin;
    },
    nearestValidPose(p) {
      const h = groundAt(p.x, p.z);
      return { position: { x: p.x, y: h === null ? p.y : Math.max(p.y, h + clearance), z: p.z }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
    },
    addColliders() {},
  };
}
