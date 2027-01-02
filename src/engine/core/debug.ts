// Debug API behind window.__rd (Design Doc 4.9). Pure logic: main.ts wires it to `window`.
import type { Pose, Vec3 } from '../sim';
import type { CharacterMotion, Vehicle, VehicleState } from '../vehicle';
import type { KeyboardInput } from './input';
import type { ControlInput, Stepper } from './loop';
import { intoCar, type FlightState, type LatLon, type Scene, type VehicleAppearance } from './game';

const BODIES = new Set<string>(['sedan', 'suv', 'wagon', 'pickup', 'motorcycle'] satisfies VehicleAppearance['body'][]);

/** What was moved without an input before input `tick` (their number = after the last one): a teleport or R (`car`, `person`), another vehicle. */
export interface RecordedJump {
  tick: number;
  vehicle?: VehicleAppearance;
  car?: { pose: Pose; speed: number };
  person?: Pose;
}

/** Same shape as testkit's Recording (core may not import testkit). */
export interface DebugRecording {
  seed: number;
  scene: string;
  spawn: Pose;
  /** Forward speed at `spawn`, m/s (0 when missing). */
  speed?: number;
  inputs: ControlInput[];
  /** The scene's `trafficSnapshot()` at `spawn`; absent in recordings without traffic (and in older ones). */
  traffic?: unknown;
  /** What was driven: a motorcycle does not go where a car goes. Absent in older recordings, which play with the vehicle at hand. */
  vehicle?: VehicleAppearance;
  /** Absent in older recordings and when nothing jumped. */
  jumps?: RecordedJump[];
  /** Only when the player was on foot at some time (P11); absent = in the car all the time, as in every older recording. */
  onFoot?: {
    /** The player walked at `spawn`, which is then the person's pose, and the car stood here. */
    car?: Pose;
    /** How the person moved at `spawn`; absent in older recordings, which begin at `speed` along the nose. */
    motion?: CharacterMotion;
    /** Before input `tick`, or after the last one, the player got out and stood at `pose`, or got into the car (`pose` null). */
    changes: { tick: number; pose: Pose | null }[];
  };
  /** Only when the player flew at some time (P12): the flight at `spawn`, if it had begun, and what changed before input `tick`, or after the last one (null = in the car or on foot again). */
  flight?: {
    start: FlightState | null;
    changes: { tick: number; to: FlightState | null }[];
    /**
     * The wing after every input: x, y, z, heading, bank, speed, climb, steps since the landing; null when it was not
     * in the air. The land of the replay may be finer or coarser than the one flown over. Absent in older recordings.
     */
    track?: (number[] | null)[];
  };
}

export type DebugState = VehicleState & { roadName: string; inConstraint: boolean; fps: number; frameMsP95: number };

export interface DebugApi {
  state(): DebugState;
  /** Missing fields are 0. null hands control back to the keyboard. */
  input(i: Partial<ControlInput> | null): void;
  /** A name of the scene's `safePoses`, or a lat/lon: the constraint's nearest valid pose (scenes with `toLocal` only). */
  teleport(p: LatLon | string): void;
  teleport(lat: number, lon: number): void;
  /** Drives a route of the game with the bot from the car's position on it; null or any key press hands control back. */
  autopilot(route: string | null): void;
  setSeed(n: number): void;
  pause(): void;
  /** Only while paused: advances n physics steps synchronously with the current input. */
  step(n: number): void;
  resume(): void;
  /** Resets to the recording's spawn pose (and its traffic, when it has one) and plays its inputs synchronously. */
  replay(rec: DebugRecording): void;
  report(note?: string): Promise<string>;
  scene(): string;
  /** The minimap widget's state: the big map is open, zoom level of the minimap (0 without a map). */
  map(): { open: boolean; zoom: number; view?: { lat: number; lon: number; mPerPx: number } };
  /** Counts of what the scenery is drawing now; `ready` = everything near the car is loaded. */
  sceneryStats(): { ready: boolean; tiles: number; buildings: number; landmarks: number };
  /** Screen position (CSS pixels) of a point given by lat, lon and altitude in metres. */
  project(p: { lat: number; lon: number; alt: number }): { x: number; y: number; visible: boolean };
  /** Current chase camera zoom multiplier (1 = default, P3-1). */
  cameraZoom(): number;
  /** Current P3 UI overlay state (hide-UI, help overlay, teleport menu). */
  ui(): { hidden: boolean; helpOpen: boolean; teleportOpen: boolean; carMenuOpen?: boolean };
  /** The player's chosen car (P5-4): catalog id, brand, model, body and paint `#rrggbb`. */
  vehicle(): { id: string; brand: string; model: string; body: string; color: string };
  /** Picks a catalog car and optionally a `#rrggbb` paint (default: the car's first colour). */
  setVehicle(id: string, color?: string): void;
  /** Readable street/exit signs and landmark labels near the car (P3-4, P3-5). */
  signs(): { street: string[]; landmarks: string[] };
  /** Active NPC vehicle and pedestrian counts around the car (P4-4). */
  trafficStats(): { vehicles: number; pedestrians: number };
  /** Active 2 km road chunk counts and floating-origin stats (P6-3, D6). */
  chunks(): { loaded: number; total: number; originShifts: number; origin: Vec3 };
  /** Current simulation time multiplier (1 normal, 4 while Shift is held, P6-5 / F10.3). */
  timeScale(): number;
  /** Seattle clock, weather, sun elevation in degrees, and whether the lamps are on (P10-F3); null in a page without it. */
  environment(): { time: string; weather: string; sunElevation: number; lamps: boolean } | null;
  /** Car and city sound (P10-F4): really playing, muted, master volume 0..1, and the last mix (null before the first frame). */
  audio(): { running: boolean; muted: boolean; volume: number; mix: object | null };
  /** Puts the pilot at a launch place ('campMuir', 'mountSi', 'tigerMountain'), ready for E (P12). */
  launch(id: string): void;
  /** The flight now: waiting at the launch place, height over the ground (m), climb (m/s); null when not flying (P12). */
  flight(): { waiting: boolean; height: number; climb: number } | null;
  /** Boards a Puget Sound ferry crossing by id (e.g. 'seattle-bainbridge', P7-3). */
  ferry(id: string): { from: string; to: string };
  /** Searches WA/OR places and named roads (P9-3). */
  searchPlaces(query: string): { id: string; name: string; state: string; kind: string; lat: number; lon: number }[];
  /** Searches and teleports to the top matching WA/OR place or street (P9-3). */
  teleportToPlace(query: string): boolean;
  /** Active renderer capabilities and S1 lighting passes (null when unavailable). */
  renderInfo?(): {
    softwareGl: boolean;
    fullLight: boolean;
    reversedDepth: boolean;
    logarithmicDepth: boolean;
    shadows: boolean;
    gtao: boolean;
    gtaoEnabled: boolean;
    msaaSamples: number;
  } | null;
  /** Toggle GTAO pass on/off and redraw the current frame (no-op when GTAO is not active). */
  setGtao?(on: boolean): void;
}

const AUTOPILOT_MAX_OFF = 15; // m from the route beyond which the autopilot first puts the car on it

const SIGHT_STEP = 0.5; // m between the points of the car-to-route line checked with `inside`

/**
 * Where the autopilot starts the car: null when it is within 15 m of `route`, its nose is within 90 degrees of the route's
 * direction there, and every point of the straight line from the car to that nearest route point is `inside` the world
 * (so no wall stands between them, playtest P1 round 2 F8); otherwise the nearest route point, nose along the route.
 */
export function placeOnRoute(route: Vec3[], position: Vec3, heading: number, inside: (p: Vec3) => boolean = () => true): Pose | null {
  let best = Infinity;
  let at = { x: 0, z: 0 };
  let dir = 0;
  for (let i = 0; i + 1 < route.length; i++) {
    const a = route[i], b = route[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l2 = dx * dx + dz * dz;
    if (l2 === 0) continue;
    const t = Math.max(0, Math.min(1, ((position.x - a.x) * dx + (position.z - a.z) * dz) / l2));
    const d = Math.hypot(position.x - a.x - t * dx, position.z - a.z - t * dz);
    if (d < best) { best = d; at = { x: a.x + t * dx, z: a.z + t * dz }; dir = Math.atan2(dx, -dz); }
  }
  if (best === Infinity) return null;
  const off = Math.abs(Math.atan2(Math.sin(heading - dir), Math.cos(heading - dir)));
  if (best <= AUTOPILOT_MAX_OFF && off <= Math.PI / 2) {
    const n = Math.ceil(best / SIGHT_STEP);
    let clear = true;
    for (let i = 0; i <= n && clear; i++) {
      const t = n === 0 ? 0 : i / n;
      clear = inside({ x: position.x + (at.x - position.x) * t, y: 0, z: position.z + (at.z - position.z) * t });
    }
    if (clear) return null;
  }
  return { position: { x: at.x, y: 0, z: at.z }, rotation: { x: 0, y: Math.sin(-dir / 2), z: 0, w: Math.cos(-dir / 2) } };
}

const WINDOW_MS = 2000;
export const REPORT_STEPS = 600; // last 10 s at 60 Hz
const REPORT_URL = '/__rd/report';

/** What the recorder keeps of one step; everything but `input` and `flown` as it was before the step. */
interface Frame {
  input: ControlInput;
  pose: Pose;
  speed: number;
  /** Where the car stood while the player walked; null = in the car or flying. */
  car: Pose | null;
  motion: CharacterMotion | null;
  flight: FlightState | null;
  traffic: unknown; // the scene's traffic snapshot, null in scenes without traffic
  look: VehicleAppearance | null;
  /** What moved since the step before, without an input. */
  jump: Omit<RecordedJump, 'tick'> | null;
  /** The flight after the step. */
  flown: FlightState | null;
}

const JUMP_M = 0.01; // m; less is the rounding of a moved origin
const moved = (a: Pose, b: Pose): boolean => {
  const p = a.position, q = b.position, r = a.rotation, s = b.rotation;
  return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) > JUMP_M || Math.abs(r.x * s.x + r.y * s.y + r.z * s.z + r.w * s.w) < 1 - 1e-6;
};

/** One entry of a recording's `flight.track`: the flight after an input. */
export const flightTrack = (f: FlightState | null): number[] | null =>
  f && !f.waiting ? [f.wing.position.x, f.wing.position.y, f.wing.position.z, f.wing.heading, f.wing.bank, f.wing.speed, f.wing.climb, f.landedFor] : null;

/**
 * Wraps a scene as the loop's stepper and remembers the inputs actually applied in the last REPORT_STEPS steps,
 * plus the pose and forward speed before the oldest one (the replay's spawn), and what moved the player between two
 * steps (teleport, R, another vehicle). Sideways and vertical velocity and spin of a car are not recorded, so a replay
 * that starts mid-slide is close, not exact.
 */
export function createStepRecorder(scene: Scene, capacity = REPORT_STEPS): Stepper & { recording(sceneName: string, seed: number): DebugRecording } {
  const frames: Frame[] = [];
  const theCar = (): Vehicle => scene.car ?? scene.active;
  /** Where everybody is after a step. */
  const places = () => ({ active: scene.active, player: scene.active.state(), car: theCar().state(), look: scene.vehicleAppearance?.() ?? null });
  let after: ReturnType<typeof places> | null = null;
  const jumpSince = (last: ReturnType<typeof places>, now: ReturnType<typeof places>): Frame['jump'] => {
    const jump: NonNullable<Frame['jump']> = {};
    if (now.look && JSON.stringify(now.look) !== JSON.stringify(last.look)) jump.vehicle = now.look;
    const driving = now.active === last.active && now.active === theCar();
    if (moved(now.car.pose, last.car.pose) || (driving && Math.abs(now.car.speed - last.car.speed) > 0.01)) jump.car = { pose: now.car.pose, speed: now.car.speed };
    if (now.active === scene.person && last.active === scene.person && moved(now.player.pose, last.player.pose)) jump.person = now.player.pose;
    return Object.keys(jump).length > 0 ? jump : null;
  };
  const capture = (input: ControlInput, now: ReturnType<typeof places>): Frame => {
    const onFoot = !!scene.car && scene.active === scene.person;
    return {
      input: { ...input },
      pose: structuredClone(now.player.pose),
      speed: now.player.speed,
      car: onFoot ? now.car.pose : null,
      motion: onFoot ? scene.person!.motion?.() ?? null : null,
      flight: scene.flightState?.() ?? null,
      traffic: scene.trafficSnapshot?.() ?? null,
      look: now.look,
      jump: after && jumpSince(after, now),
      flown: null,
    };
  };
  return {
    step(input) {
      frames.push(capture(input, places()));
      if (frames.length > capacity) frames.shift();
      scene.step(input);
      after = places();
      frames[frames.length - 1].flown = scene.flightState?.() ?? null;
    },
    recording(sceneName, seed) {
      // How it is now: F9 before the first step, or after something was done since the last one (the game is paused).
      const all = [...frames, capture({ throttle: 0, brake: 0, steer: 0, handbrake: 0 }, places())], first = all[0];
      const rec: DebugRecording = { seed, scene: sceneName, spawn: first.pose, speed: first.speed, inputs: frames.map((f) => f.input) };
      // Only when every recorded step has its snapshot: the oldest one is the traffic at `spawn`.
      if (frames.length > 0 && frames.every((f) => f.traffic !== null)) rec.traffic = first.traffic;
      if (first.look) rec.vehicle = first.look;
      const jumps = all.flatMap((f, tick) => (tick > 0 && f.jump ? [{ tick, ...f.jump }] : []));
      if (jumps.length > 0) rec.jumps = jumps;
      if (all.some((f) => f.car !== null)) {
        const changes = all.flatMap((f, tick) => (tick > 0 && (f.car === null) !== (all[tick - 1].car === null) ? [{ tick, pose: f.car && f.pose }] : []));
        rec.onFoot = { ...(first.car ? { car: first.car } : {}), ...(first.motion ? { motion: first.motion } : {}), changes };
      }
      if (all.some((f) => f.flight !== null)) {
        // a launch place, a take-off, a return to the launch place and the end of a flight are not in the inputs; R and a new
        // take-off before the next step end in the same phase, but not where the step left the wing
        const phase = (f: FlightState | null): string => (f ? `${f.launch} ${f.waiting}` : '');
        rec.flight = {
          start: first.flight,
          changes: all.flatMap(({ flight: to }, tick) => (tick > 0 && (phase(to) !== phase(all[tick - 1].flight) || JSON.stringify(to) !== JSON.stringify(all[tick - 1].flown)) ? [{ tick, to }] : [])),
          track: frames.map((f) => flightTrack(f.flown)),
        };
      }
      return structuredClone(rec);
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
  /** Puts the camera behind the car at once; called after the car was moved by teleport or autopilot placement. */
  snapCamera?: () => void;
  /** Draws one frame now, so a screenshot is never of an unrendered canvas. */
  drawFrame?: () => void;
  /** The map widget's state for `map()`; absent = no map. */
  map?: () => { open: boolean; zoom: number; view?: { lat: number; lon: number; mPerPx: number } };
  /** Keys that do not hand control back from the autopilot (the map keys). They still end the initial hold. */
  passiveKey?: (code: string) => boolean;
  /** Routes `autopilot(name)` may drive, lat/lon (the game's `routes`). */
  routes?: Record<string, LatLon[]>;
  /** The autopilot's bot (core may not import testkit: the shell passes testkit's followRoute). */
  followRoute?: (route: Vec3[], opts: { start: Vec3 }) => (s: VehicleState, tick: number) => ControlInput;
  /** Projects a world-space point to screen CSS pixels (for `project()`). */
  projectWorld?: (p: Vec3) => { x: number; y: number; visible: boolean };
  /** Current chase camera zoom multiplier (P3-1). */
  cameraZoom?: () => number;
  /** Current P3 UI overlay state (P3-3). */
  ui?: () => { hidden: boolean; helpOpen: boolean; teleportOpen: boolean; carMenuOpen?: boolean };
  vehicle?: () => { id: string; brand: string; model: string; body: string; color: string };
  setVehicle?: (id: string, color?: string) => void;
  timeScale?: () => number;
  ferry?: (id: string) => { from: string; to: string };
  environment?: () => { time: string; weather: string; sunElevation: number; lamps: boolean };
  audio?: () => { running: boolean; muted: boolean; volume: number; mix: object | null };
  searchPlaces?: (query: string) => { id: string; name: string; state: string; kind: string; lat: number; lon: number }[];
  teleportToPlace?: (query: string) => boolean;
  renderInfo?: () => {
    softwareGl: boolean;
    fullLight: boolean;
    reversedDepth: boolean;
    logarithmicDepth: boolean;
    shadows: boolean;
    gtao: boolean;
    gtaoEnabled: boolean;
    msaaSamples: number;
  } | null;
  setGtao?: (on: boolean) => void;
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
  let autopilotOn = false;
  const stopAutopilot = () => {
    if (!autopilotOn) return;
    autopilotOn = false;
    keyboard.setOverride(null);
  };
  deps.keyTarget.addEventListener('keydown', (e) => {
    if (e.code === 'F9') return; // F9 files a report; it must not start the held scene or take over from the autopilot
    release();
    if (!deps.passiveKey?.(e.code)) stopAutopilot(); // the player takes over
  });
  /** After the car was moved without a step: refresh what depends on its place, snap the camera, draw (the loop may be held). */
  const jumped = () => {
    scene.refresh?.();
    deps.snapCamera?.();
    deps.drawFrame?.();
  };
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
      autopilotOn = false;
      keyboard.setOverride(i === null ? null : { throttle: 0, brake: 0, steer: 0, handbrake: 0, ...i });
    },
    teleport(at: LatLon | string | number, lon?: number) {
      const p = typeof at === 'number' ? { lat: at, lon: lon as number } : at;
      if (typeof p !== 'string') {
        const { constraint, toLocal } = scene;
        if (!constraint || !toLocal) throw new Error('__rd.teleport(lat/lon) needs a scene on the map (P1 corridor); pass a scene pose name');
        if (!Number.isFinite(p?.lat) || !Number.isFinite(p?.lon)) throw new Error('__rd.teleport: lat and lon must be finite numbers');
        intoCar(scene);
        scene.active.spawn(constraint.nearestValidPose(toLocal(p), { planar: true }));
        return jumped();
      }
      const poses = scene.safePoses ?? {};
      const pose = Object.prototype.hasOwnProperty.call(poses, p) ? poses[p] : undefined;
      if (!pose) throw new Error(`__rd.teleport: unknown pose "${p}"; available: ${Object.keys(poses).join(', ') || '(none)'}`);
      intoCar(scene);
      scene.active.spawn(pose);
      jumped();
    },
    autopilot(name) {
      if (name === null) return stopAutopilot();
      const routes = deps.routes ?? {};
      const route = Object.hasOwn(routes, name) ? routes[name] : undefined;
      if (!route) throw new Error(`__rd.autopilot: unknown route "${name}"; available: ${Object.keys(routes).join(', ') || '(none)'}`);
      const { toLocal } = scene;
      if (!toLocal || !deps.followRoute) throw new Error('__rd.autopilot needs a scene on the map (P1 corridor)');
      intoCar(scene);
      const local = route.map((p) => toLocal(p));
      const car = scene.active.state();
      const { constraint } = scene;
      const spot = placeOnRoute(local, car.pose.position, car.heading, constraint ? (p) => constraint.contains(p) : undefined);
      if (spot) {
        scene.active.spawn({ position: { ...spot.position, y: car.pose.position.y }, rotation: spot.rotation }, 0);
        jumped();
      }
      const bot = deps.followRoute(local, { start: scene.active.state().pose.position });
      let tick = 0;
      release();
      autopilotOn = true;
      keyboard.setOverride(() => bot(scene.active.state(), tick++));
    },
    map: () => deps.map?.() ?? { open: false, zoom: 0 },
    sceneryStats: () => scene.scenery.stats?.() ?? { ready: scene.scenery.ready(), tiles: 0, buildings: 0, landmarks: 0 },
    project(p) {
      if (!scene.toLocal || !deps.projectWorld) return { x: 0, y: 0, visible: false };
      const local = scene.toLocal({ lat: p.lat, lon: p.lon });
      return deps.projectWorld({ x: local.x, y: p.alt, z: local.z });
    },
    cameraZoom: () => deps.cameraZoom?.() ?? 1,
    ui: () => deps.ui?.() ?? { hidden: false, helpOpen: false, teleportOpen: false },
    vehicle() {
      if (!deps.vehicle) throw new Error('__rd.vehicle: this game has no car menu');
      return deps.vehicle();
    },
    setVehicle(id, color) {
      if (!deps.setVehicle) throw new Error('__rd.setVehicle: this game has no car menu');
      deps.setVehicle(id, color);
    },
    signs: () => scene.signs?.() ?? { street: [], landmarks: [] },
    trafficStats: () => scene.trafficStats?.() ?? { vehicles: 0, pedestrians: 0 },
    chunks: () => scene.chunkStats?.() ?? { loaded: 0, total: 0, originShifts: 0, origin: { x: 0, y: 0, z: 0 } },
    timeScale: () => deps.timeScale?.() ?? 1,
    launch(id) {
      if (!scene.toLaunch) throw new Error('__rd.launch: nobody can fly in this scene');
      scene.toLaunch(id);
      jumped();
    },
    flight: () => scene.flight?.() ?? null,
    ferry(id) {
      if (!deps.ferry) throw new Error('__rd.ferry: this game has no ferries');
      const res = deps.ferry(id);
      deps.snapCamera?.();
      deps.drawFrame?.();
      return res;
    },
    environment: () => deps.environment?.() ?? null,
    audio: () => deps.audio?.() ?? { running: false, muted: false, volume: 0, mix: null },
    searchPlaces: (query) => deps.searchPlaces?.(query) ?? [],
    teleportToPlace(query) {
      if (!deps.teleportToPlace) return false;
      const ok = deps.teleportToPlace(query);
      if (ok) {
        deps.snapCamera?.();
        deps.drawFrame?.();
      }
      return ok;
    },
    renderInfo: () => deps.renderInfo?.() ?? null,
    setGtao(on) {
      deps.setGtao?.(on);
      deps.drawFrame?.();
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
      if (bad || (rec.speed !== undefined && !finite(rec.speed))) throw new Error('__rd.replay: spawn, speed and every input must be finite numbers');
      const look = rec.vehicle;
      const okLook = (v: VehicleAppearance) => !!v && typeof v.id === 'string' && BODIES.has(v.body) && Array.isArray(v.visualSize) && v.visualSize.length === 3 && finite(...v.visualSize, v.color);
      const okPose = (q: Pose | null | undefined) => !!q?.position && !!q.rotation && finite(q.position.x, q.position.y, q.position.z, q.rotation.x, q.rotation.y, q.rotation.z, q.rotation.w);
      const okTick = (t: unknown) => Number.isInteger(t) && (t as number) >= 0;
      if (look !== undefined && !okLook(look)) {
        throw new Error('__rd.replay: vehicle must have id, body, visualSize and color');
      }
      // Check the whole traffic snapshot before anything moves (review PR12 round 2); files without `traffic` stay valid.
      if (rec.traffic !== undefined && rec.traffic !== null) {
        const t = rec.traffic as { vehicles?: Record<string, unknown>; pedestrians?: Record<string, unknown> };
        const part = (o: Record<string, unknown> | undefined, list: string) =>
          !!o && typeof o === 'object' && finite(o.rng, o.nextId, o.spawnCooldown) && Array.isArray(o[list]) &&
          (o[list] as { position?: { x: unknown; y: unknown; z: unknown } }[]).every((a) => !!a && !!a.position && finite(a.position.x, a.position.y, a.position.z));
        if (typeof t !== 'object' || !part(t.vehicles, 'cars') || !part(t.pedestrians, 'peds')) {
          throw new Error('__rd.replay: traffic must have vehicles {rng, nextId, spawnCooldown, cars} and pedestrians {rng, nextId, spawnCooldown, peds}');
        }
        // Every field of every car and pedestrian, before anything moves (review PR12 round 3 finding 2).
        const err = scene.checkTraffic?.(rec.traffic);
        if (err) throw new Error(`__rd.replay: ${err}`);
      }
      const { car, person } = scene;
      if (rec.jumps !== undefined && !(Array.isArray(rec.jumps) && rec.jumps.every((j) => !!j && okTick(j.tick) && (j.vehicle === undefined || okLook(j.vehicle)) &&
        (j.car === undefined || (!!j.car && okPose(j.car.pose) && finite(j.car.speed))) && (j.person === undefined || (okPose(j.person) && !!person))))) {
        throw new Error('__rd.replay: jumps must be [{tick, vehicle?, car?: {pose, speed}, person?}]');
      }
      const walk = rec.onFoot;
      if (walk !== undefined) {
        const okChanges = Array.isArray(walk?.changes) && walk.changes.every((c) => !!c && okTick(c.tick) && (c.pose === null || okPose(c.pose)));
        const go = walk?.motion, okMotion = go === undefined || (!!go && finite(go.vx, go.vz, go.fall) && typeof go.onGround === 'boolean');
        if (!okChanges || !okMotion || (walk.car !== undefined && !okPose(walk.car))) throw new Error('__rd.replay: onFoot must have changes [{tick, pose}] and, when it starts on foot, the place of the car');
        if (!car || !person) throw new Error('__rd.replay: the player cannot get out of the car in this scene');
      }
      const air = rec.flight;
      if (air !== undefined) {
        const okFlight = (f: FlightState | null) => f === null || (!!f && !!scene.launches?.some((l) => l.id === f.launch) && typeof f.waiting === 'boolean' &&
          !!f.wing?.position && typeof f.wing.landed === 'boolean' && !!f.car?.position && !!f.car.rotation &&
          finite(f.landedFor, f.wing.position.x, f.wing.position.y, f.wing.position.z, f.wing.heading, f.wing.bank, f.wing.speed, f.wing.climb,
            f.car.position.x, f.car.position.y, f.car.position.z, f.car.rotation.x, f.car.rotation.y, f.car.rotation.z, f.car.rotation.w));
        if (!scene.restoreFlight) throw new Error('__rd.replay: nobody can fly in this scene');
        if (!air || air.start === undefined || !okFlight(air.start) || !Array.isArray(air.changes) || !air.changes.every((c) => !!c && okTick(c.tick) && c.to !== undefined && okFlight(c.to)) ||
          (air.track !== undefined && !(Array.isArray(air.track) && air.track.every((w) => w === null || (Array.isArray(w) && w.length === 8 && finite(...w)))))) {
          throw new Error('__rd.replay: flight must have a start (or null) and changes [{tick, to}], each with launch, waiting, landedFor, wing and car; track: 8 numbers or null per input');
        }
      }
      if (look) scene.setVehicleAppearance?.(look);
      intoCar(scene);
      if (air?.start) scene.restoreFlight!(air.start);
      else if (walk?.car) {
        car!.spawn(walk.car);
        person!.spawn(rec.spawn, rec.speed ?? 0);
        if (walk.motion) person!.setMotion?.(walk.motion);
        scene.possess(person!);
      } else scene.active.spawn(rec.spawn, rec.speed ?? 0);
      try {
        if (rec.traffic !== undefined && rec.traffic !== null) scene.restoreTraffic?.(rec.traffic);
        else scene.replayWithoutTraffic?.(); // review PR26 round 6 finding 1
        const changes = new Map(walk?.changes.map((c) => [c.tick, c.pose]));
        const flights = new Map(air?.changes.map((c) => [c.tick, c.to]));
        const jumps = new Map(rec.jumps?.map((j) => [j.tick, j]));
        /** What was done between two steps, before input `tick`. */
        const between = (tick: number): void => {
          const jump = jumps.get(tick), to = changes.get(tick), flight = flights.get(tick);
          // in the order of the game: out of everything into the car, the car to its place, then out of it
          if (jump?.vehicle) scene.setVehicleAppearance?.(jump.vehicle);
          if (flight === null) scene.restoreFlight!(null);
          if (to === null) scene.possess(car!);
          if (jump?.car) (car ?? scene.active).spawn(jump.car.pose, jump.car.speed);
          if (to) {
            person!.spawn(to);
            scene.possess(person!);
          } else if (jump?.person) person!.spawn(jump.person, 0);
          if (jump?.car || jump?.person) scene.refresh?.();
          if (flight) scene.restoreFlight!(flight);
        };
        rec.inputs.forEach((input, tick) => {
          between(tick);
          scene.step(input);
          const w = air?.track?.[tick];
          if (w) scene.trackFlight?.({ position: { x: w[0], y: w[1], z: w[2] }, heading: w[3], bank: w[4], speed: w[5], climb: w[6], landed: w[7] > 0 }, w[7]);
        });
        if (rec.inputs.length > 0) between(rec.inputs.length);
      } finally {
        scene.endReplay?.(); // review PR26 round 2 finding 1: an old recording switches parked cars off only while it plays
      }
      scene.refresh?.(); // no step follows: draw the player where the replay ends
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
