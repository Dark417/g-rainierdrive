// Tasks P10-F4-T2: how Rainier Drive uses the engine sound (cards C6 = A, C7 = A): low volume, mute on N.
import type { ControlInput, Scene } from '../../engine/core';
import { carPhysics } from './car-physics';

/** Cars and people around the player that count as a full city. */
const BUSY = 40;

export const sound = {
  muteKey: 'KeyN',
  /** Master volume: low on purpose, the sound is on without being asked for. */
  volume: 0.12,
  topSpeed: carPhysics.topSpeed,
  /** How hard the engine works: the throttle, or the brake key while it drives the car backwards. */
  load: (input: ControlInput, speed: number): number => (speed < 0.5 ? Math.max(input.throttle, speed < -0.1 ? input.brake : 0) : input.throttle),
  /** 0..1: pedestrians are only near towns, NPC cars also on highways, so people count double. */
  city(scene: Scene): number {
    const t = scene.trafficStats?.();
    return t ? Math.min(1, (t.vehicles * 0.5 + t.pedestrians) / BUSY) : 0;
  },
} as const;
