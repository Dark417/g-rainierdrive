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
  /** On foot (P11): the direction `throttle` walks to, radians clockwise from north (where the camera looks). Absent = straight ahead. */
  look?: number;
  run?: number; // on foot: 0 or 1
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
  /** Optional simulation time multiplier (1 = real time, 4 = fast-forward gear, P6-5 / F10.3). Physics stays fixed SIM_DT. */
  timeScale?: () => number;
}

export interface LoopCore {
  /** Feed the wall-clock seconds since the previous call. Steps physics, then renders unless the frame came too early. */
  frame(dtSeconds: number): void;
  stepManually(n: number): void;
  /** While paused, frames still render but never step physics; only stepManually advances it. */
  setPaused(paused: boolean): void;
}

export const MAX_FRAME_DT = 0.25;
/**
 * A physics step may run this much early. Real frame times are uneven (33.3 ms, then 33.4 ms), and without the tolerance a
 * frame gets 1 step and the next gets 3, which shows as stutter. The time borrowed stays in the accumulator as debt, so the
 * average rate is still exactly 60 steps a second.
 */
const STEP_TOLERANCE = SIM_DT * 0.1;
/** Fraction of the capped frame interval by which a frame may be early and still render. */
const CAP_TOLERANCE = 0.1;

/** Accumulator loop with no clock and no requestAnimationFrame: the caller supplies dt. */
export function createLoopCore(opts: LoopOptions): LoopCore {
  let acc = 0;
  let pending = 0; // fps-cap clock: time since the last render was due
  let elapsed = 0; // real time since the last render, not yet given to physics
  let paused = false;

  return {
    frame(dtSeconds) {
      const cap = opts.fpsCap();
      const total = pending + dtSeconds;
      elapsed += dtSeconds;
      if (cap > 0) {
        // Real frame timestamps are uneven (two 60 Hz frames are 33.3 ms as often as 33.4 ms), so a frame that is within
        // CAP_TOLERANCE of being due renders now instead of waiting a whole extra display refresh. What ran over the
        // interval carries into the next one, so the average rate stays at the cap.
        const interval = 1 / cap;
        if (total < interval * (1 - CAP_TOLERANCE)) {
          pending = total;
          return;
        }
        pending = Math.min(Math.max(0, total - interval), interval);
      } else {
        pending = 0;
      }
      if (paused) {
        elapsed = 0;
        opts.render(0);
        return;
      }
      const scale = Math.max(1, Math.min(8, opts.timeScale?.() ?? 1));
      acc += Math.min(elapsed, MAX_FRAME_DT) * scale;
      elapsed = 0;
      while (acc >= SIM_DT - STEP_TOLERANCE) {
        opts.stepper.step(opts.readInput());
        acc -= SIM_DT;
      }
      opts.render(Math.max(0, acc / SIM_DT));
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
