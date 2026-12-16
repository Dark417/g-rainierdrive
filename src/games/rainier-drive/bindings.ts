import type { ControlInput } from '../../engine/core';

/** Puts the car back on the road (`Scene.reset`); the shell listens for it. */
export const RESET_KEY = 'KeyR';

/** Keys are `KeyboardEvent.code`. Reverse is handled by the car (brake with no throttle). */
export function bindings(keys: ReadonlySet<string>): ControlInput {
  return {
    throttle: keys.has('KeyW') ? 1 : 0,
    brake: keys.has('KeyS') ? 1 : 0,
    steer: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
    handbrake: keys.has('Space') ? 1 : 0,
    ...(keys.has('ShiftLeft') || keys.has('ShiftRight') ? { run: 1 } : {}), // on foot; a car ignores it
  };
}
