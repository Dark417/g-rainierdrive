// Invariants checked after every step (Design Doc 9.3). check returns a violation description, or null when fine.
import type { WorldConstraint } from '../core';
import { DEFAULT_CAR_PHYSICS, type VehicleState } from '../vehicle';

export interface RunContext {
  tick: number;
  state: VehicleState;
  constraint: WorldConstraint | null;
  /** The car's top speed in m/s (every car shares one physics spec). */
  topSpeed: number;
}

export interface Invariant {
  id: string;
  check(ctx: RunContext): string | null;
}

const UPRIGHT_MIN = 0.3;
const SPEED_CAP_FACTOR = 1.2;

const finite: Invariant = {
  id: 'finite',
  check({ state: s }) {
    const nums = [
      s.pose.position.x, s.pose.position.y, s.pose.position.z,
      s.pose.rotation.x, s.pose.rotation.y, s.pose.rotation.z, s.pose.rotation.w,
      s.velocity.x, s.velocity.y, s.velocity.z, s.speed,
    ];
    return nums.every(Number.isFinite) ? null : 'pose or velocity is NaN or infinite';
  },
};

const noTunnel: Invariant = {
  id: 'no-tunnel',
  check({ state: s, constraint }) {
    if (!constraint) return null;
    const p = s.pose.position;
    return constraint.contains(p) ? null : `position (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) is outside the world constraint`;
  },
};

const upright: Invariant = {
  id: 'upright',
  check: ({ state: s }) => (s.upright > UPRIGHT_MIN ? null : `upright ${s.upright.toFixed(2)} is not above ${UPRIGHT_MIN}`),
};

const speedCap: Invariant = {
  id: 'speed-cap',
  check({ state: s, topSpeed }) {
    const v = Math.hypot(s.velocity.x, s.velocity.y, s.velocity.z);
    const cap = topSpeed * SPEED_CAP_FACTOR;
    return v <= cap ? null : `speed ${v.toFixed(1)} m/s is over ${cap.toFixed(1)} m/s`;
  },
};

export const INVARIANTS: Invariant[] = [finite, noTunnel, upright, speedCap];
export const DEFAULT_TOP_SPEED = DEFAULT_CAR_PHYSICS.topSpeed;
