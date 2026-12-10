// Debug API behind window.__rd (Design Doc 4.9). Pure logic: main.ts wires it to `window`.
import type { Pose } from '../sim';
import type { VehicleState } from '../vehicle';
import type { KeyboardInput } from './input';
import type { ControlInput, Stepper } from './loop';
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
export const REPORT_STEPS = 600; // last 10 s at 60 Hz
const REPORT_URL = '/__rd/report';

/**
 * Wraps a scene as the loop's stepper and remembers the inputs actually applied in the last REPORT_STEPS steps,
 * plus the pose before the oldest one (the replay's spawn). Velocity is not part of a Recording, so a replay of a
 * buffer that starts mid-motion starts from rest at that pose.
 */
export function createStepRecorder(scene: Scene, capacity = REPORT_STEPS): Stepper & { recording(sceneName: string, seed: number): DebugRecording } {
  const inputs: ControlInput[] = [];
  const poses: Pose[] = [];
  return {
    step(input) {
      const pose = scene.active.state().pose;
      inputs.push({ ...input });
      poses.push({ position: { ...pose.position }, rotation: { ...pose.rotation } });
      if (inputs.length > capacity) {
        inputs.shift();
        poses.shift();
      }
      scene.step(input);
    },
    recording(sceneName, seed) {
      const spawn = poses[0] ?? scene.active.state().pose;
      return { seed, scene: sceneName, spawn: structuredClone(spawn), inputs: inputs.map((i) => ({ ...i })) };
    },
  };
}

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
  /** What the report's replay is read from; wrap the scene with createStepRecorder and give the loop the same object. */
  recorder: { recording(sceneName: string, seed: number): DebugRecording };
  /** The canvas the report screenshots (needs preserveDrawingBuffer). */
  canvas: HTMLCanvasElement;
  /** Draws one frame now, so a screenshot is never of an unrendered canvas. */
  drawFrame?: () => void;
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
  deps.keyTarget.addEventListener('keydown', (e) => {
    if (e.code !== 'F9') release(); // F9 files a report; it must not start the held scene
  });
  const notYet = (what: string) => new Error(`__rd.${what} is not available yet (arrives with a later task)`);

  return {
    state() {
      const s = scene.active.state();
      return {
        ...s,
        roadName: scene.roadName?.() ?? '',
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
      const finite = (...v: unknown[]) => v.every((x) => typeof x === 'number' && Number.isFinite(x));
      const p = rec?.spawn;
      const bad =
        !p || !p.position || !p.rotation || !finite(p.position.x, p.position.y, p.position.z, p.rotation.x, p.rotation.y, p.rotation.z, p.rotation.w) ||
        !Array.isArray(rec.inputs) || !rec.inputs.every((i) => i && finite(i.throttle, i.brake, i.steer, i.handbrake));
      if (bad) throw new Error('__rd.replay: spawn and every input must be finite numbers');
      scene.active.spawn(rec.spawn);
      for (const input of rec.inputs) scene.step(input);
    },
    async report(note = '') {
      const api = this as unknown as DebugApi;
      const res = await fetch(REPORT_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-rd-report': '1' },
        body: JSON.stringify({
          note,
          state: api.state(),
          replay: deps.recorder.recording(deps.sceneName, 0),
          screenshot: (deps.drawFrame?.(), deps.canvas.toDataURL('image/png')),
        }),
      });
      const body = (await res.json().catch(() => null)) as { dir?: string; error?: string } | null;
      if (!res.ok || !body?.dir) throw new Error(`__rd.report failed: ${body?.error ?? res.status}`);
      return body.dir;
    },
    scene: () => deps.sceneName,
  };
}
