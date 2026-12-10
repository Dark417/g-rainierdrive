// Bots: look at the vehicle state, return the controls for this tick (Design Doc 4.9).
import { createRng, type ControlInput } from '../core';
import type { Pose } from '../sim';
import type { VehicleState } from '../vehicle';

export type Bot = (s: VehicleState, tick: number) => ControlInput;

/** Every recorded tick of a run, so it can be replayed exactly. */
export interface Recording {
  seed: number;
  scene: string;
  spawn: Pose;
  inputs: ControlInput[];
}

const MIN_HOLD = 20; // ticks a random control set is held
const MAX_HOLD = 180;

/** Random drive: every MIN_HOLD..MAX_HOLD ticks, new throttle, brake, steer and handbrake. All randomness from `seed`. */
export function monkey(seed: number): Bot {
  const rng = createRng(seed);
  let until = 0;
  let cur: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  return (_s, tick) => {
    if (tick >= until) {
      until = tick + MIN_HOLD + Math.floor(rng() * (MAX_HOLD - MIN_HOLD));
      const throttle = rng() < 0.8 ? 0.3 + 0.7 * rng() : 0;
      cur = {
        throttle,
        brake: throttle === 0 && rng() < 0.5 ? rng() : 0,
        steer: rng() < 0.3 ? 0 : rng() * 2 - 1,
        handbrake: rng() < 0.1 ? 1 : 0,
      };
    }
    return cur;
  };
}

/** Plays back a recording; past its end the car coasts. */
export function replayBot(rec: Recording): Bot {
  const idle: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  return (_s, tick) => rec.inputs[tick] ?? idle;
}
