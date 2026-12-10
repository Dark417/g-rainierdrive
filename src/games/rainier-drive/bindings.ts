import type { ControlInput } from '../../engine/core';

/** Keys are `KeyboardEvent.code`. Reverse is handled by the car (brake with no throttle). */
export function bindings(keys: ReadonlySet<string>): ControlInput {
  return {
    throttle: keys.has('KeyW') ? 1 : 0,
    brake: keys.has('KeyS') ? 1 : 0,
    steer: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
    handbrake: keys.has('Space') ? 1 : 0,
  };
}
