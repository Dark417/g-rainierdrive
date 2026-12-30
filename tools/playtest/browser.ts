// `npm run playtest:browser`: headless Playwright browser playtest for `city` (Tasks P2-14).
// Probes GPU renderer, captures checkpoint screenshots (the four P3 spots reached through the real T menu, with their
// nearby street-sign names (from road data; legibility is screenshot review) and HUD checked), runs 3 x 60 s autopilot drives, and merges into Report.md + summary.json.
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import { seattleInstant, sunAt } from '../../src/games/rainier-drive/environment';
import type { Summary } from './report';
import {
  FRAME_BUDGET_MS,
  isSoftwareRenderer,
  mergeBrowserIntoReport,
  mergeBrowserIntoSummary,
  percentiles,
  sameBuild,
  type BrowserDriveResult,
  type BrowserPlaytestData,
  type CheckpointShot,
} from './browser-report';

const PHASE = 'P10';
const PORT = Number(process.env.RD_BROWSER_PORT ?? process.env.RD_TEST_PORT ?? 5185);
const DRIVE_SECONDS = Number(process.env.RD_BROWSER_DRIVE_S ?? 60);

interface CheckpointDef {
  id: string;
  label: string;
  target: string | { lat: number; lon: number };
  /** A city street: after TRAFFIC_WARMUP_TICKS there must be NPC cars to see in the shot. */
  expectTraffic?: boolean;
  /** A P3 teleport spot (P3-6): reached through the `T` menu, and road data must name a street sign within 250 m (legibility: screenshot review). */
  viaMenu?: boolean;
  /** On foot (P11): where the game starts, then beside the car after walking to it; no teleport, in this order. */
  foot?: 'start' | 'car';
  /** In the air (P12): this launch place, and how many ticks to fly straight on from there (0 = the pilot waits on the ground). */
  launch?: { id: string; ticks: number };
  /** Light (P10-F3): reload the page at the start, in the car, with this `?time=` and `?weather=` (`dusk` and `night` are worked out for the run's date). */
  light?: { time: 'noon' | 'dusk' | 'night'; weather: 'clear' | 'rain' };
}

/** Physics ticks run after each checkpoint teleport and before its screenshot (3 s), so traffic has spawned and moved. */
const TRAFFIC_WARMUP_TICKS = 180;

export const CHECKPOINTS: readonly CheckpointDef[] = [
  { id: 'on-foot-start', label: 'On foot at the start (P11)', target: 'spaceNeedle', expectTraffic: true, foot: 'start' },
  { id: 'on-foot-car', label: 'On foot beside the car (P11)', target: 'spaceNeedle', expectTraffic: true, foot: 'car' },
  { id: 'space-needle', label: 'Space Needle', target: 'spaceNeedle', expectTraffic: true, viaMenu: true },
  { id: 'pike-place', label: 'Pike Place', target: 'pikePlace', expectTraffic: true, viaMenu: true },
  { id: 'downtown-i5', label: 'Downtown I-5', target: { lat: 47.6085, lon: -122.3302 } },
  { id: 'stadiums', label: 'Stadiums', target: 'stadiums', expectTraffic: true, viaMenu: true },
  { id: 'boeing-field-i5', label: 'I-5 at Boeing Field', target: 'i5' },
  { id: 'seatac', label: 'SeaTac', target: 'seatac', viaMenu: true },
  { id: 'alaskan-way', label: 'Alaskan Way', target: { lat: 47.6032, lon: -122.3376 } },
  // the hero route (P10-F10-T5), with Space Needle, Boeing Field and Paradise: look at trees, rails, shoulders, ground
  { id: 'hero-sr167', label: 'Hero route: SR 167 at Kent', target: { lat: 47.33, lon: -122.245 } },
  { id: 'hero-sr161', label: 'Hero route: SR 161 at Graham', target: { lat: 47.0, lon: -122.294 } },
  { id: 'hero-eatonville', label: 'Hero route: Eatonville', target: { lat: 46.87, lon: -122.266 } },
  { id: 'hero-ashford', label: 'Hero route: SR 706 at Ashford', target: { lat: 46.757, lon: -121.96 } },
  { id: 'hero-longmire', label: 'Hero route: above Longmire', target: { lat: 46.765, lon: -121.79 } },
  { id: 'paradise', label: 'Mt. Rainier Paradise', target: 'paradise' },
  { id: 'spokane', label: 'Spokane', target: 'spokane' },
  { id: 'cannon-beach', label: 'Cannon Beach (US-101)', target: 'cannonBeach' },
  { id: 'crater-lake', label: 'Crater Lake', target: 'craterLake' },
  { id: 'portland', label: 'Portland downtown (P9 streets)', target: 'portland', expectTraffic: true },
  { id: 'tacoma', label: 'Tacoma downtown (P9 streets)', target: 'tacoma', expectTraffic: true },
  // the flying places (P12-F6-T1): look at the horizon, the forest, the haze, the pilot's height over the ground
  { id: 'fly-camp-muir', label: 'Camp Muir, before the take-off (P12)', target: 'campMuir', launch: { id: 'campMuir', ticks: 0 } },
  { id: 'fly-paradise', label: 'Four minutes from Camp Muir, over Paradise (P12)', target: 'campMuir', launch: { id: 'campMuir', ticks: 14_400 } },
  { id: 'fly-mount-si', label: 'Mount Si, before the take-off (P12)', target: 'mountSi', launch: { id: 'mountSi', ticks: 0 } },
  { id: 'fly-snoqualmie', label: 'Four minutes from Mount Si (P12)', target: 'mountSi', launch: { id: 'mountSi', ticks: 14_400 } },
  { id: 'fly-tiger', label: 'One minute from Tiger Mountain (P12)', target: 'tigerMountain', launch: { id: 'tigerMountain', ticks: 3600 } },
  // the light of P10-F3 at the start: the same place at noon, at dusk, at night and in the rain (last: each one reloads the page)
  { id: 'light-noon', label: 'Light: noon, clear (P10)', target: 'spaceNeedle', expectTraffic: true, light: { time: 'noon', weather: 'clear' } },
  { id: 'light-dusk', label: 'Light: dusk, clear (P10)', target: 'spaceNeedle', expectTraffic: true, light: { time: 'dusk', weather: 'clear' } },
  { id: 'light-night', label: 'Light: night, clear (P10)', target: 'spaceNeedle', expectTraffic: true, light: { time: 'night', weather: 'clear' } },
  { id: 'light-rain', label: 'Light: noon, rain (P10)', target: 'spaceNeedle', expectTraffic: true, light: { time: 'noon', weather: 'rain' } },
];

/** Sun below the horizon by this much: dusk (lamps on, the sky still coloured) and night. */
const DUSK_SUN_DEG = -3;
const NIGHT_SUN_DEG = -15;

/** `?time=` for a light shot: the first Seattle minute after noon, on the run's date, with the sun at or below `deg` (23:59 at most). */
export function clockWhenSunBelow(now: number, deg: number): string {
  let m = 12 * 60;
  while (m < 23 * 60 + 59 && sunAt(seattleInstant(now, m)).elevation > deg) m++;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function lightQuery(light: NonNullable<CheckpointDef['light']>, now: number): string {
  const time = light.time === 'noon' ? 'noon' : clockWhenSunBelow(now, light.time === 'dusk' ? DUSK_SUN_DEG : NIGHT_SUN_DEG);
  return `time=${time}&weather=${light.weather}`;
}

const AUTOPILOT_STARTS = ['spaceNeedle', 'i5', 'seatac'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const formatRunId = (d: Date) =>
  `${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;

/** Reuses `RD_PLAYTEST_RUN` or a recent (<15 min) headless run directory if present so browser merges into the same report. */
function resolveRunDir(root: string, started: Date, commit: string): { runId: string; dir: string } {
  const base = join(root, 'reports/playtest');
  /** The run in `dir` has no summary yet, or one of this commit: results of another build are never mixed. */
  const mergeable = (dir: string): boolean => {
    const summaryPath = join(dir, 'summary.json');
    if (!existsSync(summaryPath)) return true;
    try {
      return sameBuild(JSON.parse(readFileSync(summaryPath, 'utf8')) as Summary, { commit });
    } catch {
      return false;
    }
  };
  const explicit = process.env.RD_PLAYTEST_RUN?.trim();
  if (explicit) {
    const dir = join(base, explicit);
    if (!mergeable(dir)) throw new Error(`RD_PLAYTEST_RUN=${explicit} holds results of another commit (now ${commit}); pick another run id`);
    return { runId: explicit, dir };
  }

  if (existsSync(base)) {
    const recent = readdirSync(base)
      .filter((name) => /^\d{6}-\d{4}$/.test(name))
      .sort()
      .reverse()[0];
    if (recent) {
      const candidate = join(base, recent);
      const reportPath = join(candidate, 'Report.md');
      const shotsDir = join(candidate, 'shots');
      if (existsSync(reportPath) && !existsSync(shotsDir)) {
        const ageMs = started.getTime() - statSync(reportPath).mtimeMs;
        if (ageMs >= 0 && ageMs < 15 * 60_000 && mergeable(candidate)) return { runId: recent, dir: candidate };
      }
    }
  }
  const runId = formatRunId(started);
  return { runId, dir: join(base, runId) };
}

async function waitForServer(url: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function ensureDevServer(root: string, port: number): Promise<{ url: string; stop(): void }> {
  const url = `http://localhost:${port}`;
  if (await waitForServer(url, 600)) return { url, stop() {} };

  // Node refuses to spawn a .cmd without a shell on Windows (EINVAL), so run Vite's JS CLI with this Node.
  const viteCli = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  const child: ChildProcess = spawn(process.execPath, [viteCli, '--port', String(port), '--strictPort', '--bypass-lock'], {
    cwd: root,
    stdio: 'ignore',
    detached: process.platform !== 'win32',
  });
  const ok = await waitForServer(url, 30_000);
  if (!ok) {
    stopChild(child);
    throw new Error(`Dev server failed to start on ${url}`);
  }
  return { url, stop: () => stopChild(child) };
}

function stopChild(child: ChildProcess): void {
  if (!child.pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, 'SIGTERM');
    }
  } catch {
    try { child.kill('SIGKILL'); } catch { /* already dead */ }
  }
}

async function probeWebGL(page: Page): Promise<string> {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') ?? c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const unmasked = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof unmasked === 'string' && unmasked.trim()) return unmasked.trim();
    }
    const r = gl.getParameter(gl.RENDERER);
    return typeof r === 'string' ? r.trim() : '';
  });
}

/** Launches headless Chromium, trying hardware WebGL first and falling back to SwiftShader cleanly. */
async function launchBrowser(): Promise<{ browser: Browser; renderer: string }> {
  const hwArgs = process.platform === 'win32'
    ? ['--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist']
    : ['--enable-webgl', '--ignore-gpu-blocklist'];
  const swArgs = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

  for (const args of [hwArgs, swArgs]) {
    let browser: Browser | null = null;
    try {
      browser = await chromium.launch({ headless: true, args });
      const page = await browser.newPage();
      const renderer = await probeWebGL(page);
      await page.close();
      if (renderer) return { browser, renderer };
      await browser.close();
    } catch {
      if (browser) await browser.close().catch(() => {});
    }
  }
  const browser = await chromium.launch({ headless: true, args: swArgs });
  return { browser, renderer: 'SwiftShader (fallback)' };
}

type BrowserRd = {
  scene(): string;
  state(): { speed: number; inConstraint: boolean; roadName: string; pose: { position: { x: number; y: number; z: number } } };
  sceneryStats(): { ready: boolean; tiles: number; buildings: number; landmarks: number };
  teleport(p: string | { lat: number; lon: number }): void;
  autopilot(route: string | null): void;
  pause(): void;
  step(n: number): void;
  resume(): void;
  signs?(): { street: string[]; landmarks: string[] };
};

/** Teleports like a player: T opens `#teleport-menu`, a click on the spot's button, the menu closes. Returns what failed. */
async function teleportViaMenu(page: Page, id: string): Promise<string | undefined> {
  const menu = page.locator('#teleport-menu');
  await page.keyboard.press('KeyT');
  if (!(await menu.isVisible())) return 'did not open on T';
  const btn = menu.locator(`[data-teleport="${id}"]`);
  if ((await btn.count()) === 0) {
    await page.keyboard.press('Escape');
    return `has no button for ${id}`;
  }
  await btn.click();
  if (await menu.isVisible()) {
    await page.keyboard.press('Escape');
    return 'stayed open after the click';
  }
  return undefined;
}

/** Walks straight on (the start looks at the car) until the page offers to get in. Returns what failed. */
async function walkToCar(page: Page): Promise<string | undefined> {
  const hint = page.locator('#car-hint');
  await page.evaluate(() => (window as unknown as { __rd: BrowserRd }).__rd.pause());
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 80 && !(await hint.isVisible()); i++) {
    await page.evaluate(() => (window as unknown as { __rd: BrowserRd }).__rd.step(15));
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  }
  await page.keyboard.up('KeyW');
  return (await hint.isVisible()) ? undefined : 'never reached the car on foot';
}

async function waitSceneryReady(page: Page, timeoutMs = 120_000): Promise<void> {
  await page.waitForFunction(
    () => (window as unknown as { __rd?: BrowserRd }).__rd?.sceneryStats().ready === true,
    undefined,
    { timeout: timeoutMs },
  );
  await page.waitForTimeout(400);
}

async function runAutopilotDrive(
  page: Page,
  start: string,
  durationS: number,
  softwareRenderer: boolean,
  pageErrors: string[],
): Promise<BrowserDriveResult> {
  const errBefore = pageErrors.length;
  await page.evaluate((s) => (window as unknown as { __rd: BrowserRd }).__rd.teleport(s), start);
  await waitSceneryReady(page);

  await page.evaluate(`(() => {
    const win = window;
    win.__ptFrames = [];
    win.__ptDist = 0;
    win.__ptStop = false;
    let prevPos = win.__rd.state().pose.position;
    let prevT = performance.now();
    win.__rd.autopilot('loop');
    function tick(now) {
      if (win.__ptStop) return;
      const dt = now - prevT;
      prevT = now;
      if (dt > 0) win.__ptFrames.push(dt); // stalls stay in: a 2 s freeze is a frame the player sees
      const pos = win.__rd.state().pose.position;
      win.__ptDist += Math.hypot(pos.x - prevPos.x, pos.z - prevPos.z);
      prevPos = pos;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  })()`);

  const t0 = Date.now();
  await page.waitForTimeout(durationS * 1000);
  const elapsedS = (Date.now() - t0) / 1000;

  const res = await page.evaluate(() => {
    const win = window as unknown as {
      __rd: BrowserRd;
      __ptFrames?: number[];
      __ptDist?: number;
      __ptStop?: boolean;
    };
    win.__ptStop = true;
    win.__rd.autopilot(null);
    return { frames: win.__ptFrames ?? [], distanceM: win.__ptDist ?? 0 };
  });

  const stats = percentiles(res.frames);
  const driveErrors = pageErrors.slice(errBefore);
  const frameBudgetStatus: BrowserDriveResult['frameBudgetStatus'] = softwareRenderer
    ? 'skipped'
    : stats.p95 <= FRAME_BUDGET_MS
      ? 'pass'
      : 'fail';

  return {
    start,
    durationS: elapsedS,
    frames: res.frames.length,
    frameMsP50: softwareRenderer ? null : stats.p50,
    frameMsP95: softwareRenderer ? null : stats.p95,
    frameBudgetStatus,
    distanceM: res.distanceM,
    consoleErrors: driveErrors,
  };
}

/** To a launch place and, with ticks, off it and straight on. Says what went wrong, if anything. */
async function fly(page: Page, { id, ticks }: { id: string; ticks: number }): Promise<string | undefined> {
  type Rd = BrowserRd & { launch(id: string): void; flight(): { waiting: boolean; height: number } | null };
  await page.evaluate((to) => {
    const rd = (window as unknown as { __rd: Rd }).__rd;
    rd.resume();
    rd.launch(to);
  }, id);
  await waitSceneryReady(page); // the pilot stands on the real ground as soon as it is loaded
  if (ticks > 0) {
    await page.keyboard.press('KeyE');
    await page.evaluate((n) => {
      const rd = (window as unknown as { __rd: Rd }).__rd;
      rd.pause();
      rd.step(n);
    }, ticks);
  }
  const f = await page.evaluate(() => (window as unknown as { __rd: Rd }).__rd.flight());
  if (!f) return 'not flying';
  if (f.waiting !== (ticks === 0)) return f.waiting ? 'did not take off' : 'took off by itself';
  return f.height < 0 ? `under the ground (${f.height.toFixed(0)} m)` : undefined;
}

async function main(): Promise<void> {
  const started = new Date();
  const root = resolve(fileURLToPath(import.meta.url), '../../..');
  let commit = 'unknown';
  try { commit = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* ignore */ }
  const { runId, dir } = resolveRunDir(root, started, commit);
  const shotsDir = join(dir, 'shots');
  mkdirSync(shotsDir, { recursive: true });

  const server = await ensureDevServer(root, PORT);
  let browser: Browser | null = null;
  try {
    const launched = await launchBrowser();
    browser = launched.browser;
    const renderer = launched.renderer;
    const softwareRenderer = isSoftwareRenderer(renderer);
    console.log(`gpu-probe: renderer="${renderer}" (${softwareRenderer ? 'software -> frame-budget skipped' : 'hardware GPU'})`);

    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const consoleErrors: string[] = [];
    const foreignRequests: string[] = [];
    page.on('pageerror', (e) => consoleErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('request', (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) foreignRequests.push(r.url()); });

    // fps=0 (uncapped): the game then renders on every animation frame, so the gaps sampled in driveSegment are the
    // game's real frame times. With the default 30 fps cap they would read ~16.7 ms on a 60 Hz screen whatever the game does.
    await page.goto(`${server.url}/?scene=city&fps=0&time=noon&start=foot`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => (window as unknown as { __rd?: BrowserRd }).__rd?.scene() === 'city',
      undefined,
      { timeout: 120_000 },
    );
    await waitSceneryReady(page);

    const checkpoints: CheckpointShot[] = [];
    let relit = false;
    for (const cp of CHECKPOINTS) {
      if (cp.light) {
        relit = true;
        await page.goto(`${server.url}/?scene=city&fps=0&start=car&${lightQuery(cp.light, started.getTime())}`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => (window as unknown as { __rd?: BrowserRd }).__rd?.scene() === 'city', undefined, { timeout: 120_000 });
      }
      const menuError = cp.viaMenu && typeof cp.target === 'string' ? await teleportViaMenu(page, cp.target) : undefined;
      if (cp.foot) {
        const lost = cp.foot === 'car' ? await walkToCar(page) : undefined;
        if (lost) consoleErrors.push(`${cp.id}: ${lost}`);
      } else if (cp.launch) {
        const lost = await fly(page, cp.launch);
        if (lost) consoleErrors.push(`${cp.id}: ${lost}`);
      } else if (cp.light) {
        // the page starts here: no teleport
      } else if (!cp.viaMenu || menuError) {
        await page.evaluate((t) => (window as unknown as { __rd: BrowserRd }).__rd.teleport(t), cp.target);
      }
      await waitSceneryReady(page);
      // The page is held or paused here: nothing moves by itself. Run the simulation so the shot shows live traffic,
      // then give the renderer two frames to draw it.
      await page.evaluate((n) => {
        const rd = (window as unknown as { __rd: BrowserRd }).__rd;
        rd.pause();
        rd.step(n);
      }, cp.launch ? 1 : TRAFFIC_WARMUP_TICKS);
      await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      const relFile = `shots/${cp.id}.png`;
      const absFile = join(dir, relFile);
      const buf = await page.screenshot({ path: absFile });
      const info = await page.evaluate((air) => {
        const rd = (window as unknown as { __rd: BrowserRd & { trafficStats?: () => { vehicles: number; pedestrians: number } } }).__rd;
        const st = rd.state();
        const sc = rd.sceneryStats();
        const tr = rd.trafficStats?.() ?? { vehicles: 0, pedestrians: 0 };
        const sg = rd.signs?.() ?? { street: [], landmarks: [] };
        const hud = document.getElementById('hud');
        const inAir = document.getElementById('hud')?.textContent?.includes(' m up') === true; // height and climb stand in place of the road
        const hudShown = !!hud && hud.getClientRects().length > 0 && !!st.roadName // fixed-position: offsetParent is always null
           && (air ? inAir : (hud.textContent ?? '').includes(st.roadName));
        return { roadName: st.roadName, inConstraint: st.inConstraint, tiles: sc.tiles, buildings: sc.buildings, landmarks: sc.landmarks, vehicles: tr.vehicles, pedestrians: tr.pedestrians, signs: sg.street, hudShown };
      }, cp.launch !== undefined);
      const env = cp.light
        ? await page.evaluate(() => (window as unknown as { __rd: { environment(): { time: string; weather: string; sunElevation: number; lamps: boolean } | null } }).__rd.environment())
        : null;
      const label = env ? `${cp.label}: ${env.time}, sun ${env.sunElevation.toFixed(1)}°, lamps ${env.lamps ? 'on' : 'off'}` : cp.label;
      checkpoints.push({
        id: cp.id, label, file: relFile, roadName: info.roadName, inConstraint: info.inConstraint, tiles: info.tiles, buildings: info.buildings,
        landmarks: info.landmarks, bytes: buf.length, vehicles: info.vehicles, pedestrians: info.pedestrians, expectTraffic: cp.expectTraffic === true,
        viaMenu: cp.viaMenu === true && !menuError, menuError, signs: info.signs, expectSigns: cp.viaMenu === true, hudShown: info.hudShown,
      });
      console.log(`shot ${cp.id}: ${info.roadName || '—'}, inConstraint=${info.inConstraint}, ${cp.viaMenu ? `T menu ${menuError ?? 'ok'}, ` : ''}signs=${info.signs.length}, tiles=${info.tiles}, buildings=${info.buildings}, landmarks=${info.landmarks}, traffic=${info.vehicles}v/${info.pedestrians}p (${buf.length} B)`);
    }

    if (relit) {
      // the drives run in the light of before P10-F3 (their frame budget is compared with earlier runs)
      await page.goto(`${server.url}/?scene=city&fps=0&time=noon&start=foot`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => (window as unknown as { __rd?: BrowserRd }).__rd?.scene() === 'city', undefined, { timeout: 120_000 });
      await waitSceneryReady(page);
    }
    await page.evaluate(() => (window as unknown as { __rd: BrowserRd }).__rd.resume());
    const drives: BrowserDriveResult[] = [];
    for (const start of AUTOPILOT_STARTS) {
      const d = await runAutopilotDrive(page, start, DRIVE_SECONDS, softwareRenderer, consoleErrors);
      drives.push(d);
      console.log(`drive ${start}: ${d.durationS.toFixed(1)} s, ${Math.round(d.distanceM)} m, ${d.frames} frames, frameBudget=${d.frameBudgetStatus}`);
    }

    const frameBudgetStatus: BrowserPlaytestData['frameBudgetStatus'] = softwareRenderer
      ? 'skipped'
      : drives.every((d) => d.frameBudgetStatus === 'pass')
        ? 'pass'
        : 'fail';

    const browserData: BrowserPlaytestData = {
      renderer,
      softwareRenderer,
      frameBudgetStatus,
      checkpoints,
      drives,
      consoleErrors,
      foreignRequests,
      durationS: (Date.now() - started.getTime()) / 1000,
    };

    const meta = { run: runId, phase: PHASE, commit, startedAt: started.toISOString(), durationS: browserData.durationS };

    const reportPath = join(dir, 'Report.md');
    const summaryPath = join(dir, 'summary.json');
    const existingMd = existsSync(reportPath) ? readFileSync(reportPath, 'utf8') : null;
    const existingSummary = existsSync(summaryPath) ? (JSON.parse(readFileSync(summaryPath, 'utf8')) as Summary) : null;

    const mergedSummary = mergeBrowserIntoSummary(existingSummary, browserData, meta);
    const mergedMd = mergeBrowserIntoReport(existingMd, browserData, meta);

    writeFileSync(reportPath, mergedMd);
    writeFileSync(summaryPath, JSON.stringify(mergedSummary, null, 2));
    console.log(`Verdict: ${mergedSummary.verdict}. Shots: ${checkpoints.length}. Report: ${reportPath}`);
    process.exitCode = mergedSummary.verdict === 'PASS' ? 0 : 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.stop();
  }
}

if (resolve(process.argv[1] ?? '') === resolve(fileURLToPath(import.meta.url))) {
  main().catch((e) => { console.error(e); process.exitCode = 2; });
}
