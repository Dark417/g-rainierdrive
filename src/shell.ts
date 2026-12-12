/// <reference types="vite/client" />
// Browser shell: reads the URL parameters, wires physics + view + input + loop around a game's scene.
// src/main.ts starts it with the real game; tests/fixtures/corridor-page.ts with a game built from a fixture.
import { createDebugApi, createFrameStats, createKeyboardInput, createLoop, createStepRecorder, type DebugApi, type GameDefinition, type Scene } from './engine/core';
import type { VehicleState } from './engine/vehicle';
import { createView, type ChaseCameraConfig } from './engine/render';
import { createPhysicsWorld } from './engine/sim';
import { followRoute } from './engine/testkit';

/** What the shell needs from the game module besides its GameDefinition. */
export interface ShellExtras {
  cameraConfig: ChaseCameraConfig;
  /** Speed (m/s) and, when the scene has one, the road name, once per rendered frame. */
  createHud(): { update(speed: number, roadName?: string): void };
  /** `KeyboardEvent.code` that calls `scene.reset()`. */
  resetKey: string;
  /** Optional map widget (it listens for its own keys and mouse); null when the scene has nothing to draw. Updated once per frame. */
  createMap?(scene: Scene, game: GameDefinition): { update(state: VehicleState): void; state(): { open: boolean; zoom: number }; ownsKey(code: string): boolean } | null;
}

const params = new URLSearchParams(location.search);
const options = {
  tiles: params.get('tiles'),
  fps: params.get('fps'),
};

const DEFAULT_FPS = 30;
const SETTLE_STEPS = 120;

/** Valid cap: 0 (uncapped) or 5 to 240 fps. */
const validFps = (n: number) => n === 0 || (n >= 5 && n <= 240);

/** `?fps=` wins (and is remembered), then localStorage, then 30. 0 = uncapped. Invalid values are ignored. */
function resolveFpsCap(): number {
  const parse = (v: string | null) => {
    if (v === null || v.trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && validFps(n) ? n : null;
  };
  const fromUrl = parse(options.fps);
  try {
    if (fromUrl !== null) {
      localStorage.setItem('rd.fps', String(fromUrl));
      return fromUrl;
    }
    const stored = localStorage.getItem('rd.fps');
    const fromStore = parse(stored);
    if (fromStore === null && stored !== null) localStorage.removeItem('rd.fps');
    return fromStore ?? DEFAULT_FPS;
  } catch {
    return fromUrl ?? DEFAULT_FPS;
  }
}

/** Small corner message; there is no HUD in P0. */
function toast(text: string): void {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'position:fixed;right:12px;bottom:12px;padding:8px 12px;background:#000c;color:#fff;font:13px monospace;border-radius:4px;z-index:10;pointer-events:none';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

export async function startShell(game: GameDefinition, extras: ShellExtras): Promise<void> {
  const sceneName = params.get('scene') ?? game.defaultScene;
  const makeScene = Object.hasOwn(game.scenes, sceneName) ? game.scenes[sceneName] : undefined;
  if (!makeScene) {
    const el = document.getElementById('error');
    if (el) el.textContent = `Unknown scene: ${sceneName}`;
    return;
  }
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const view = createView(canvas, extras.cameraConfig);
  const fit = () => view.resize(window.innerWidth, window.innerHeight);
  fit();
  window.addEventListener('resize', fit);

  // Keys the game uses that would also scroll the page. Browser shortcuts (F5, F12, Ctrl/Alt/Meta combos) are left alone.
  const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);
  window.addEventListener('keydown', (e) => {
    if (SCROLL_KEYS.has(e.code) && !e.ctrlKey && !e.altKey && !e.metaKey) e.preventDefault();
  });

  // Mouse: hold the left button and drag sideways to orbit and up/down to tilt; release (or lose focus) and the camera recentres. Optional.
  const ORBIT_PER_PX = 0.005;
  let dragging = false;
  const endDrag = () => {
    dragging = false;
  };
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) dragging = true;
  });
  window.addEventListener('mouseup', endDrag);
  window.addEventListener('blur', endDrag);
  window.addEventListener('mousemove', (e) => {
    if (dragging) view.orbit(e.movementX * ORBIT_PER_PX, e.movementY * ORBIT_PER_PX); // drag down = camera higher, so dragging up looks up (user, 2026-12-10)
  });

  const physics = await createPhysicsWorld();
  const scene = await makeScene({ physics, view, tilesOff: options.tiles === 'off' });
  // Let the car settle onto its suspension (it comes to an exact rest by ~90 steps) so every load, and any
  // real-time frames that run before a script calls pause(), start from the same bit-identical rest state.
  for (let i = 0; i < SETTLE_STEPS; i++) scene.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 });
  const input = createKeyboardInput(window, game.bindings);
  const fpsCap = resolveFpsCap();
  const frameStats = createFrameStats();
  let lastRender = performance.now();

  const hud = extras.createHud();
  const map = extras.createMap?.(scene, game) ?? null;
  const drawFrame = (dt: number) => {
    if (dragging) view.orbit(0); // holding still keeps the camera where it is
    const s = scene.active.state();
    view.follow(s, dt);
    scene.scenery.update(view.cameraPos());
    view.render();
    hud.update(s.speed, scene.roadName?.());
    map?.update(s);
  };

  const recorder = createStepRecorder(scene);
  const loop = createLoop({
    stepper: recorder,
    readInput: () => input.read(),
    fpsCap: () => fpsCap,
    render: () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastRender) / 1000);
      lastRender = now;
      drawFrame(dt);
      frameStats.mark(now);
    },
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === extras.resetKey && !e.repeat) {
      scene.reset?.();
      view.snapCamera();
    }
  });
  if (import.meta.env.DEV) {
    const rd = createDebugApi({
      sceneName, scene, keyboard: input, keyTarget: window, loop, frameStats, recorder, canvas, drawFrame: () => drawFrame(0), snapCamera: () => view.snapCamera(),
      routes: game.routes, followRoute, map: map ? () => map.state() : undefined, passiveKey: map ? (c) => map.ownsKey(c) : undefined,
      projectWorld: (p) => view.project(p),
    });
    (window as unknown as { __rd: DebugApi }).__rd = rd; // ready signal: __rd.scene() answers
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'F9' || e.repeat) return;
      e.preventDefault();
      rd.report('F9').then((dir) => toast(`Report saved: ${dir}`), (err) => toast(`Report failed: ${String(err)}`));
    });
  }
  loop.start();
}
