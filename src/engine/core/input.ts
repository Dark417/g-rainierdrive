import type { ControlInput } from './loop';

export interface KeyboardInput {
  /** Controls for this tick: `override` if set (scripts; a function is called every tick, e.g. the autopilot), else the keys mapped through `bindings`. */
  read(): ControlInput;
  setOverride(input: ControlInput | (() => ControlInput) | null): void;
  dispose(): void;
}

/** Collects pressed keys as `KeyboardEvent.code`; clears them on blur so the car does not keep driving. */
export function createKeyboardInput(
  target: Window,
  bindings: (keys: ReadonlySet<string>) => ControlInput,
): KeyboardInput {
  const keys = new Set<string>();
  let override: ControlInput | (() => ControlInput) | null = null;
  const down = (e: KeyboardEvent) => void keys.add(e.code);
  const up = (e: KeyboardEvent) => void keys.delete(e.code);
  const clear = () => keys.clear();
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', clear);
  return {
    read: () => (typeof override === 'function' ? override() : override ?? bindings(keys)),
    setOverride(input) {
      override = input;
    },
    dispose() {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      target.removeEventListener('blur', clear);
    },
  };
}
