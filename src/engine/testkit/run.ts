// Headless runner: builds the world and scene in Node, drives a bot for N ticks, checks invariants every tick.
import type { ControlInput, GameDefinition } from '../core';
import { createPhysicsWorld } from '../sim';
import type { VehicleState } from '../vehicle';
import type { Bot, Recording } from './bots';
import type { Invariant } from './invariants';

export interface RunOptions {
  /** Passed in by the caller: the engine does not know which game exists. */
  game: GameDefinition;
  scene: string;
  bot: Bot;
  ticks: number;
  seed: number;
  invariants: Invariant[];
  /** m/s for the speed-cap invariant; default is the active car's own top speed. */
  topSpeed?: number;
}

export interface Violation {
  id: string;
  tick: number;
  detail: string;
  state: VehicleState;
}

export interface RunResult {
  ok: boolean;
  /** Ticks actually run: fewer than asked when a violation stops the run. */
  ticks: number;
  /** Top speed in m/s of the car under test (the cap the speed-cap invariant used). */
  topSpeed: number;
  /** Path length on the ground plane, in metres. */
  distanceM: number;
  violations: Violation[];
  recording: Recording;
}

/** Runs until `ticks` or the first tick with a violation (all invariants violated on that tick are reported). */
export async function runHeadless(opts: RunOptions): Promise<RunResult> {
  const { game, scene: sceneName, bot, ticks, seed, invariants } = opts;
  const factory = game.scenes[sceneName];
  if (!factory) throw new Error(`unknown scene "${sceneName}"`);
  const physics = await createPhysicsWorld();
  const scene = await factory({ physics, view: null });
  try {
    let state = scene.active.state();
    const recording: Recording = { seed, scene: sceneName, spawn: state.pose, inputs: [] };
    const violations: Violation[] = [];
    let distanceM = 0;
    let ran = 0;
    const run = {};
    for (let tick = 0; tick < ticks; tick++) {
      const input: ControlInput = bot(state, tick);
      recording.inputs.push(input);
      scene.step(input);
      ran = tick + 1;
      const next = scene.active.state();
      distanceM += Math.hypot(next.pose.position.x - state.pose.position.x, next.pose.position.z - state.pose.position.z);
      state = next;
      for (const inv of invariants) {
        const detail = inv.check({ tick, state, constraint: scene.constraint, topSpeed: opts.topSpeed ?? scene.active.topSpeed, input, bot, run });
        if (detail !== null) violations.push({ id: inv.id, tick, detail, state });
      }
      if (violations.length > 0) break;
    }
    return { ok: violations.length === 0, ticks: ran, topSpeed: opts.topSpeed ?? scene.active.topSpeed, distanceM, violations, recording };
  } finally {
    scene.dispose();
    physics.dispose();
  }
}
