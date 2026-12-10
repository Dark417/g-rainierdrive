// Debug API behind window.__rd (Design Doc 4.9). Pure logic: main.ts wires it to `window`.
import type { Pose } from '../sim';
import type { VehicleState } from '../vehicle';
import type { KeyboardInput } from './input';
import type { ControlInput } from './loop';
import type { LatLon, Scene } from './game';

/** Same shape as testkit's Recording (core may not import testkit). */
export interface DebugRecording {
  seed: number;
  scene: string;
  spawn: Pose;
  inputs: ControlInput[];
}

export type DebugState = VehicleState & { roadName: string; inConstraint: boolean; fps: number; frameMsP95: number };

export interface DebugApi {
  state(): DebugState;
  /** Missing fields are 0. null hands control back to the keyboard. */
  input(i: Partial<ControlInput> | null): void;
  /** P0: scene-provided names only (`center`). */
  teleport(p: LatLon | string): void;
  autopilot(route: string | null): void;
  setSeed(n: number): void;
  pause(): void;
  /** Only while paused: advances n physics steps synchronously with the current input. */
  step(n: number): void;
  resume(): void;
  /** Resets to the recording's spawn pose and plays its inputs synchronously. */
  replay(rec: DebugRecording): void;
  report(note?: string): Promise<string>;
  scene(): string;
}

const WINDOW_MS = 2000;

/** Render-frame statistics over the last ~2 s. Call mark() once per rendered frame. */
export function createFrameStats(): { mark(nowMs: number): void; read(): { fps: number; frameMsP95: number } } {
  const times: number[] = [];
  return {
    mark(nowMs) {
      times.push(nowMs);
      while (times.length > 1 && nowMs - times[0] > WINDOW_MS) times.shift();
    },
    read() {
      if (times.length < 2) return { fps: 0, frameMsP95: 0 };
      const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
      return {
        fps: (times.length - 1) / ((times[times.length - 1] - times[0]) / 1000),
        frameMsP95: gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 0.95))],
      };
    },
  };
}

export interface DebugDeps {
  sceneName: string;
  scene: Scene;
  keyboard: KeyboardInput;
  /** Where key presses are heard; the first one ends the initial hold. */
  keyTarget: Window;
  loop: { stepManually(n: number): void; setPaused(paused: boolean): void };
  frameStats: { read(): { fps: number; frameMsP95: number } };
}

/**
 * The loop starts HELD: frames render but physics does not advance until the first key press, input(), or resume().
 * Without this, the number of real-time steps that run before a script calls pause() varies per load, and a settled car
 * jitters at the last bit between two states, so "N steps from a fresh load" would not be bit-identical.
 * pause() ends the hold for good (the script is in charge); a held scene with nothing moving is physically at rest anyway.
 * Revisit when a scene has motion of its own (traffic, P4).
 */
export function createDebugApi(deps: DebugDeps): DebugApi {
  const { scene, keyboard, loop } = deps;
  let mode: 'held' | 'paused' | 'running' = 'held';
  loop.setPaused(true);
  const release = () => {
    if (mode !== 'held') return;
    mode = 'running';
    loop.setPaused(false);
  };
  deps.keyTarget.addEventListener('keydown', release);
  const notYet = (what: string) => new Error(`__rd.${what} is not available yet (arrives with a later task)`);

  return {
    state() {
      const s = scene.active.state();
      return {
        ...s,
        roadName: '',
        inConstraint: scene.constraint ? scene.constraint.contains(s.pose.position) : true,
        ...deps.frameStats.read(),
      };
    },
    input(i) {
      if (i !== null) release();
      keyboard.setOverride(i === null ? null : { throttle: 0, brake: 0, steer: 0, handbrake: 0, ...i });
    },
    teleport(p) {
      if (typeof p !== 'string') throw new Error('__rd.teleport(lat/lon) needs the geo module (P1); pass a scene pose name');
      const poses = scene.safePoses ?? {};
      const pose = Object.prototype.hasOwnProperty.call(poses, p) ? poses[p] : undefined;
      if (!pose) throw new Error(`__rd.teleport: unknown pose "${p}"; available: ${Object.keys(poses).join(', ') || '(none)'}`);
      scene.active.spawn(pose);
    },
    autopilot() {
      throw notYet('autopilot');
    },
    setSeed() {
      throw notYet('setSeed');
    },
    pause() {
      mode = 'paused';
      loop.setPaused(true);
    },
    step(n) {
      if (mode === 'running') throw new Error('__rd.step(n) needs __rd.pause() first');
      loop.stepManually(n);
    },
    resume() {
      mode = 'running';
      loop.setPaused(false);
    },
    replay(rec) {
      scene.active.spawn(rec.spawn);
      for (const input of rec.inputs) scene.step(input);
    },
    async report() {
      throw notYet('report');
    },
    scene: () => deps.sceneName,
  };
}
