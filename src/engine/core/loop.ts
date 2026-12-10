export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;

/** One tick of controls. Cars use the first four; aircraft use the last three. Replays record exactly this. */
export interface ControlInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1, positive = right
  handbrake: number; // 0 or 1
  pitch?: number; // -1..1
  roll?: number; // -1..1
  yaw?: number; // -1..1
}

/** Advances the simulation by one SIM_DT. */
export interface Stepper {
  step(input: ControlInput): void;
}

export interface LoopOptions {
  stepper: Stepper;
  readInput: () => ControlInput;
  /** alpha: interpolation between the last two physics steps, in [0, 1). */
  render: (alpha: number) => void;
  /** 0 = uncapped. */
  fpsCap: () => number;
}

export interface LoopCore {
  /** Feed the wall-clock seconds since the previous call. Steps physics, then renders unless the frame came too early. */
  frame(dtSeconds: number): void;
  stepManually(n: number): void;
  /** While paused, frames still render but never step physics; only stepManually advances it. */
  setPaused(paused: boolean): void;
}

export const MAX_FRAME_DT = 0.25;
const EPS = 1e-9;

/** Accumulator loop with no clock and no requestAnimationFrame: the caller supplies dt. */
export function createLoopCore(opts: LoopOptions): LoopCore {
  let acc = 0;
  let pending = 0; // time from frames skipped by the fps cap
  let paused = false;

  return {
    frame(dtSeconds) {
      const cap = opts.fpsCap();
      const total = pending + dtSeconds;
      if (cap > 0 && total < 1 / cap - 1e-6) {
        pending = total;
        return;
      }
      pending = 0;
      if (paused) {
        opts.render(0);
        return;
      }
      acc += Math.min(total, MAX_FRAME_DT);
      while (acc >= SIM_DT - EPS) {
        opts.stepper.step(opts.readInput());
        acc -= SIM_DT;
      }
      if (acc < 0) acc = 0;
      opts.render(acc / SIM_DT);
    },
    stepManually(n) {
      for (let i = 0; i < n; i++) opts.stepper.step(opts.readInput());
    },
    setPaused(p) {
      paused = p;
      acc = 0;
    },
  };
}

/** requestAnimationFrame driver around createLoopCore. */
export function createLoop(opts: LoopOptions): { start(): void; stop(): void; stepManually(n: number): void; setPaused(paused: boolean): void } {
  const core = createLoopCore(opts);
  let handle: number | null = null;
  let last = 0;

  const tick = (nowMs: number): void => {
    if (handle === null) return;
    core.frame((nowMs - last) / 1000);
    last = nowMs;
    handle = requestAnimationFrame(tick);
  };

  return {
    start() {
      if (handle !== null) return;
      last = performance.now();
      handle = requestAnimationFrame(tick);
    },
    stop() {
      if (handle !== null) cancelAnimationFrame(handle);
      handle = null;
    },
    stepManually: core.stepManually,
    setPaused: core.setPaused,
  };
}
