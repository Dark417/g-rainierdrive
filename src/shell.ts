/// <reference types="vite/client" />
// Browser shell: reads the URL parameters, wires physics + view + input + loop around a game's scene.
// src/main.ts starts it with the real game; tests/fixtures/corridor-page.ts with a game built from a fixture.
import { createDebugApi, createFrameStats, createKeyboardInput, createLoop, createStepRecorder, type ControlInput, type DebugApi, type GameDefinition, type Scene } from './engine/core';
import { createCarAudio } from './engine/audio';
import type { VehicleState } from './engine/vehicle';
import { createView, type ChaseCameraConfig, type ViewEnvironment } from './engine/render';
import { preloadFocus, type DetailZone } from './engine/scenery';
import { createPhysicsWorld } from './engine/sim';
import { followRoute } from './engine/testkit';

/** What the shell needs from the game module besides its GameDefinition. */
export interface ShellExtras {
  cameraConfig: ChaseCameraConfig;
  /** The camera while the player is on foot (P11); default: the same. */
  footCameraConfig?: ChaseCameraConfig;
  /** The camera in the air (P12); default: the same. */
  flightCameraConfig?: ChaseCameraConfig;
  /** Speed (m/s), road name, optional time scale (4x fast-forward) and the flight (P12), once per rendered frame. */
  createHud(): { update(speed: number, roadName?: string, timeScale?: number, flight?: { height: number; climb: number } | null): void };
  /** `KeyboardEvent.code` that calls `scene.reset()`. */
  resetKey: string;
  /** Optional time of day and weather from the `?time=` and `?weather=` values (null = not given). */
  createEnvironment?(time: string | null, weather: string | null): {
    look(): ViewEnvironment;
    info(): { time: string; weather: string; sunElevation: number; lamps: boolean };
  };
  /** Optional car and city sound: starts on the first key press (browsers refuse it earlier); `muteKey` switches it off and on. */
  sound?: {
    muteKey: string;
    /** Master volume, 0..1. */
    volume: number;
    topSpeed: number;
    load(input: ControlInput, speed: number): number;
    city(scene: Scene): number;
  };
  /** Optional map widget (it listens for its own keys and mouse); null when the scene has nothing to draw. Updated once per frame. */
  createMap?(scene: Scene, game: GameDefinition, onAfterTeleport?: () => void): {
    update(state: VehicleState): void;
    state(): { open: boolean; zoom: number; view?: { lat: number; lon: number; mPerPx: number } };
    ownsKey(code: string): boolean;
    searchPlaces?(query: string): { id: string; name: string; state: string; kind: string; lat: number; lon: number }[];
    teleportToPlace?(query: string): boolean;
  } | null;
  /** Optional P3 UI overlays (controls help, hide UI, teleport menu). */
  createUi?(scene: Scene, game: GameDefinition, onAfterTeleport: () => void): {
    state(): { hidden: boolean; helpOpen: boolean; teleportOpen: boolean; carMenuOpen?: boolean };
    vehicle?(): { id: string; brand: string; model: string; body: string; color: string };
    setVehicle?(id: string, color?: string): void;
    ferry?(id: string): { from: string; to: string };
    modalOpen(): boolean;
    ownsKey(code: string): boolean;
    /** Once per rendered frame (for hints that follow the car, such as the ferry key). */
    update?(state: VehicleState): void;
  } | null;
}

const params = new URLSearchParams(location.search);
const options = {
  tiles: params.get('tiles'),
  fps: params.get('fps'),
  detail: params.get('detail'),
  // a test server sets VITE_RD_TIME=noon, so pictures do not depend on when the tests run
  time: params.get('time') ?? (import.meta.env.VITE_RD_TIME as string | undefined) ?? null,
  weather: params.get('weather'),
  light: params.get('light'),
  // the game starts on foot; a test server sets VITE_RD_START=car, so tests start where they always did
  start: params.get('start') ?? (import.meta.env.VITE_RD_START as string | undefined) ?? null,
};

const DETAIL_ZONES = new Set<DetailZone>(['fine', 'medium', 'coarse']);

const DEFAULT_FPS = 30;
/** Pixels per line for a wheel that reports lines (WheelEvent.deltaMode 1): 3 lines = one 100 px notch. */
const WHEEL_LINE_PX = 100 / 3;
const SETTLE_STEPS = 120;
const FOOT_SETTLE_STEPS = 10; // the person comes to stand on the ground
/** The sun moves a quarter of a degree per second at most (a game day in 24 minutes). */
const ENVIRONMENT_EVERY_MS = 250;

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

let lastToast: HTMLElement | null = null;
/** Small corner message; a new one replaces the last. */
function toast(text: string): void {
  lastToast?.remove();
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'position:fixed;right:12px;bottom:34px;padding:8px 12px;background:#000c;color:#fff;font:13px monospace;border-radius:4px;z-index:10;pointer-events:none';
  document.body.appendChild(el);
  lastToast = el;
  setTimeout(() => el.remove(), 6000);
}

function createLoadingBar(): { show(fraction: number): void; hide(): void; visible(): boolean } {
  const el = document.getElementById('loading');
  const text = document.getElementById('loading-text');
  const bar = document.getElementById('loading-bar');
  return {
    show(fraction) {
      if (!el) return;
      const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
      el.hidden = false;
      const label = `Loading ${pct}%`;
      if (text) {
        if (text.textContent !== label) text.textContent = label;
      } else if (el.textContent !== label) {
        el.textContent = label;
      }
      if (bar) bar.style.width = `${pct}%`;
    },
    hide() {
      if (el) el.hidden = true;
    },
    visible() {
      return !!el && !el.hidden;
    },
  };
}

export async function startShell(game: GameDefinition, extras: ShellExtras): Promise<void> {
  const sceneName = params.get('scene') ?? game.defaultScene;
  const makeScene = Object.hasOwn(game.scenes, sceneName) ? game.scenes[sceneName] : undefined;
  if (!makeScene) {
    const el = document.getElementById('error');
    if (el) el.textContent = `Unknown scene: ${sceneName}`;
    return;
  }
  const loading = createLoadingBar();
  if (options.tiles !== 'off') loading.show(0);

  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const view = createView(canvas, extras.cameraConfig, { fullLight: options.light === 'full' });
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
  if (options.detail && DETAIL_ZONES.has(options.detail as DetailZone)) {
    scene.scenery.setDetail(options.detail as DetailZone);
  }
  // Let the car settle onto its suspension (it comes to an exact rest by ~90 steps) so every load, and any
  // real-time frames that run before a script calls pause(), start from the same bit-identical rest state.
  for (let i = 0; i < SETTLE_STEPS; i++) scene.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 });
  if (options.start !== 'car' && scene.startOnFoot) {
    scene.startOnFoot();
    for (let i = 0; i < FOOT_SETTLE_STEPS; i++) scene.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 });
  }
  const input = createKeyboardInput(window, game.bindings);
  const fpsCap = resolveFpsCap();
  const frameStats = createFrameStats();
  let lastRender = performance.now();

  let initialLoaded = scene.scenery.ready();
  let renderedOnce = false;
  if (initialLoaded) loading.hide();
  else loading.show(scene.scenery.progress?.() ?? 0);

  const environment = extras.createEnvironment?.(options.time, options.weather) ?? null;
  let environmentAt = -Infinity;
  let streetLights = false;
  const hud = extras.createHud();
  let drawFrame: (dt: number) => void = () => {};
  const afterTeleport = () => {
    view.snapCamera();
    drawFrame(0);
  };
  const map = extras.createMap?.(scene, game, afterTeleport) ?? null;
  const ui = extras.createUi?.(scene, game, afterTeleport) ?? null;
  canvas.addEventListener('wheel', (e) => {
    // U hides the whole UI, the big map included, without closing it: the wheel is taken only by a map on screen.
    const mapShown = map?.state().open && !document.body.classList.contains('ui-hidden');
    if (mapShown || ui?.modalOpen()) return;
    if (e.deltaY === 0) return;
    e.preventDefault();
    // deltaY in pixels: a wheel that reports lines (often 3 a notch) or pages is converted first, so a notch zooms
    // about as much as Chrome's 100 px notch
    const px = e.deltaY * (e.deltaMode === 1 ? WHEEL_LINE_PX : e.deltaMode === 2 ? window.innerHeight : 1);
    view.zoom(Math.sign(px) * Math.min(0.25, Math.abs(px) * 0.0012));
  }, { passive: false });
  // each Shift key on its own: 4x lasts while either is held (releasing one of two keeps it)
  const shiftsHeld = new Set<string>();
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shiftsHeld.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shiftsHeld.delete(e.code);
  });
  window.addEventListener('blur', () => { shiftsHeld.clear(); });
  const currentTimeScale = (): number => (shiftsHeld.size > 0 && scene.active.kind !== 'character' && !ui?.modalOpen() && !map?.state().open ? 4 : 1);

  drawFrame = (dt: number) => {
    if (dragging) view.orbit(0); // holding still keeps the camera where it is
    const s = scene.active.state();
    const onFoot = scene.active.kind === 'character';
    const inAir = scene.active.kind === 'paraglider';
    view.useCamera((onFoot ? extras.footCameraConfig : inAir ? extras.flightCameraConfig : null) ?? extras.cameraConfig);
    view.follow(s, dt, onFoot ? scene.car?.state().pose : undefined);
    const eye = view.cameraPos();
    scene.scenery.update(preloadFocus(eye, s.heading, s.speed), eye);
    if (!initialLoaded) {
      if (scene.scenery.ready()) {
        initialLoaded = true;
        loading.hide();
      } else {
        loading.show(scene.scenery.progress?.() ?? 0);
      }
    }
    if (environment && performance.now() - environmentAt >= ENVIRONMENT_EVERY_MS) {
      environmentAt = performance.now();
      const look = environment.look();
      view.setEnvironment(look);
      // the scene places the lamps while it steps: without this the first frame of a night, or a paused one, has none
      if (look.streetLights && !streetLights) scene.streetLightsOn?.();
      streetLights = look.streetLights;
    }
    // Skip redundant 3D passes behind the initial #loading overlay so scenery tiles stream in without stalling on software GL.
    if (initialLoaded || !renderedOnce) {
      renderedOnce = true;
      view.render();
    }
    hud.update(s.speed, scene.roadName?.(), currentTimeScale(), scene.flight?.());
    map?.update(s);
    ui?.update?.(s);
    if (snd) audio?.update({ speed: s.speed, topSpeed: snd.topSpeed, throttle: snd.load(lastInput, s.speed), city: snd.city(scene), engine: !onFoot && !inAir });
  };

  const snd = extras.sound;
  const audio = snd ? createCarAudio(snd.volume) : null;
  let lastInput: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  if (snd && audio) {
    window.addEventListener('keydown', (e) => {
      audio.start(); // every key, not only the first: Esc or a lone Shift does not count as a gesture for the browser
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.code !== snd.muteKey || e.repeat || e.ctrlKey || e.altKey || e.metaKey || tag === 'INPUT' || tag === 'TEXTAREA') return;
      audio.setMuted(!audio.state().muted);
      toast(audio.state().muted ? 'Sound off (N)' : 'Sound on (N)');
    });
    // no frames are drawn in a hidden tab, so the last engine note would go on there
    document.addEventListener('visibilitychange', () => audio.setPaused(document.hidden));
  }

  const recorder = createStepRecorder(scene);
  const loop = createLoop({
    stepper: recorder,
    readInput: () => {
      lastInput = input.read();
      if (scene.active.kind === 'character') lastInput = { look: view.lookHeading(), ...lastInput }; // W walks to where the camera looks
      return lastInput;
    },
    fpsCap: () => fpsCap,
    timeScale: currentTimeScale,
    render: () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastRender) / 1000);
      lastRender = now;
      drawFrame(dt);
      frameStats.mark(now);
    },
  });
  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === extras.resetKey && !e.repeat) {
      scene.reset?.();
      view.snapCamera();
    }
  });
  if (import.meta.env.DEV) {
    const rd = createDebugApi({
      sceneName, scene, keyboard: input, keyTarget: window, loop, frameStats, recorder, canvas, drawFrame: () => drawFrame(0), snapCamera: () => view.snapCamera(),
      routes: game.routes, followRoute, map: map ? () => map.state() : undefined,
      passiveKey: (c) => c === snd?.muteKey || (map?.ownsKey(c) ?? false) || (ui?.ownsKey(c) ?? false),
      projectWorld: (p) => view.project(p),
      cameraZoom: () => view.cameraZoom(),
      ui: ui ? () => ui.state() : undefined,
      vehicle: ui?.vehicle ? () => ui.vehicle!() : undefined,
      setVehicle: ui?.setVehicle ? (id, color) => ui.setVehicle!(id, color) : undefined,
      timeScale: currentTimeScale,
      environment: environment ? () => environment.info() : undefined,
      audio: audio ? () => audio.state() : undefined,
      ferry: ui?.ferry ? (id) => ui.ferry!(id) : undefined,
      searchPlaces: map?.searchPlaces ? (q) => map.searchPlaces!(q) : undefined,
      teleportToPlace: map?.teleportToPlace ? (q) => map.teleportToPlace!(q) : undefined,
      renderInfo: view.renderInfo ? () => view.renderInfo!() : undefined,
      setGtao: view.setGtao ? (on) => view.setGtao!(on) : undefined,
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
