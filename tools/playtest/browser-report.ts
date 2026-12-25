// Pure browser playtest report & summary merging helpers (Tasks P2-14). No Playwright or file I/O here.
import type { ReportMeta, Summary } from './report';

/** p95 frame-time budget in ms for 30 fps on hardware GPUs (Design Doc 9.3). */
export const FRAME_BUDGET_MS = 33;

export interface CheckpointShot {
  id: string;
  label: string;
  file: string;
  roadName: string;
  inConstraint: boolean;
  tiles: number;
  buildings: number;
  landmarks: number;
  bytes: number;
  /** NPC cars and pedestrians alive when the shot was taken (after the warm-up ticks). */
  vehicles?: number;
  pedestrians?: number;
  /** A city-street checkpoint: no NPC car at all is a finding. */
  expectTraffic?: boolean;
  /** Reached through the real `T` menu (a click on its button) rather than `__rd.teleport()`. */
  viaMenu?: boolean;
  /** What went wrong in the menu path (menu did not open, no button, did not close); a finding. */
  menuError?: string;
  /**
   * Street/exit sign names the road data has within 250 m of the car at the shot (`__rd.signs()`). Not proof that a
   * sign is drawn, in view or legible: readability is left to screenshot review (review PR12 round 2).
   */
  signs?: string[];
  /** A P3 teleport spot: no sign name nearby in the road data is a finding. */
  expectSigns?: boolean;
  /** The HUD shows the road name at the shot. */
  hudShown?: boolean;
}

export interface BrowserDriveResult {
  start: string;
  durationS: number;
  frames: number;
  frameMsP50: number | null;
  frameMsP95: number | null;
  frameBudgetStatus: 'pass' | 'fail' | 'skipped';
  distanceM: number;
  consoleErrors: string[];
}

export interface SpotMeasure {
  id: string;
  label: string;
  frames: number;
  frameMsP50: number | null;
  frameMsP95: number | null;
  heapUsedMB: number | null;
  tiles: number;
  buildings: number;
}

export interface BrowserPlaytestData {
  renderer: string;
  softwareRenderer: boolean;
  frameBudgetStatus: 'pass' | 'fail' | 'skipped';
  checkpoints: CheckpointShot[];
  spots?: SpotMeasure[];
  drives: BrowserDriveResult[];
  consoleErrors: string[];
  foreignRequests: string[];
  durationS: number;
}

export interface MergedSummary extends Summary {
  browser?: BrowserPlaytestData;
}

/** True when the WebGL renderer string belongs to a software rasteriser (e.g. SwiftShader, llvmpipe). */
export function isSoftwareRenderer(renderer: string): boolean {
  const s = renderer.trim();
  if (!s) return true;
  return /swiftshader|llvmpipe|softpipe|basic render driver|software/i.test(s);
}

/** Returns p50 and p95 from a list of positive frame deltas (ms), rounded to 0.1 ms. */
export function percentiles(samples: readonly number[]): { p50: number; p95: number } {
  const clean = samples.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (clean.length === 0) return { p50: 0, p95: 0 };
  const at = (q: number) => Math.round(clean[Math.min(clean.length - 1, Math.floor((clean.length - 1) * q))] * 10) / 10;
  return { p50: at(0.5), p95: at(0.95) };
}

/** Evaluates overall browser pass/fail reasons (empty array = PASS). */
export function browserFailures(browser: BrowserPlaytestData): string[] {
  const reasons: string[] = [];
  if (browser.checkpoints.length < 7) {
    reasons.push(`expected >= 7 checkpoint screenshots, got ${browser.checkpoints.length}`);
  }
  for (const cp of browser.checkpoints) {
    if (!cp.inConstraint) reasons.push(`checkpoint ${cp.id} is outside the road corridor`);
    if (cp.bytes <= 0) reasons.push(`checkpoint ${cp.id} produced an empty screenshot`);
    if (cp.expectTraffic && (cp.vehicles ?? 0) === 0) reasons.push(`checkpoint ${cp.id} shows no traffic (0 NPC cars after the warm-up)`);
    if (cp.menuError) reasons.push(`checkpoint ${cp.id}: teleport menu ${cp.menuError}`);
    if (cp.expectSigns && (cp.signs ?? []).length === 0) reasons.push(`checkpoint ${cp.id} has no street sign name within 250 m in the road data`);
    if (cp.hudShown === false) reasons.push(`checkpoint ${cp.id}: the HUD does not show the road name`);
  }
  if (browser.consoleErrors.length > 0) {
    reasons.push(`${browser.consoleErrors.length} console/page error(s): ${browser.consoleErrors[0]}`);
  }
  if (browser.foreignRequests.length > 0) {
    reasons.push(`${browser.foreignRequests.length} non-localhost request(s): ${browser.foreignRequests[0]}`);
  }
  if (browser.frameBudgetStatus === 'fail') {
    const worst = Math.max(...browser.drives.map((d) => d.frameMsP95 ?? 0));
    reasons.push(`frame-budget exceeded on hardware GPU (worst p95 ${worst.toFixed(1)} ms > ${FRAME_BUDGET_MS} ms)`);
  }
  return reasons;
}

/**
 * True when `existing` is a result of the same commit, so new browser results may be merged into it. The phase is
 * not compared: the headless and the browser tool label their runs with different phase constants.
 */
export function sameBuild(existing: Pick<Summary, 'commit'> | null, meta: Pick<ReportMeta, 'commit'>): boolean {
  return existing !== null && existing.commit === meta.commit;
}

/** Merges browser playtest data into an existing headless summary (or creates a standalone browser summary). */
export function mergeBrowserIntoSummary(
  existing: Summary | null,
  browser: BrowserPlaytestData,
  meta: ReportMeta,
): MergedSummary {
  const failures = browserFailures(browser);
  const browserOk = failures.length === 0;
  // A summary without scenarios that carries a `browser` block came from a browser-only run: it holds no headless
  // result, so its old verdict must not count as a headless failure.
  const browserOnly = existing !== null && existing.scenarios.length === 0 && (existing as MergedSummary).browser !== undefined;
  const base: Summary = (browserOnly ? null : existing) ?? {
    run: meta.run,
    phase: meta.phase,
    commit: meta.commit,
    verdict: 'PASS',
    scenarios: [],
  };
  const headlessOk = base.scenarios.length > 0 ? base.scenarios.every((s) => s.violations.length === 0) : base.verdict !== 'FAIL';
  return {
    ...base,
    run: meta.run,
    phase: meta.phase,
    commit: meta.commit,
    verdict: !headlessOk || !browserOk ? 'FAIL' : 'PASS',
    browser,
  };
}

function buildBrowserSection(browser: BrowserPlaytestData): string {
  const lines: string[] = [
    '## Browser',
    '',
    `- Renderer: \`${browser.renderer || 'unknown'}\` (${browser.softwareRenderer ? 'software — frame-budget skipped' : 'hardware GPU'})`,
    `- Frame budget: \`${browser.frameBudgetStatus}\` (threshold p95 <= ${FRAME_BUDGET_MS} ms on hardware GPU)`,
    `- Console errors: ${browser.consoleErrors.length}`,
    `- Non-localhost requests: ${browser.foreignRequests.length}`,
    `- Wall-clock time: ${browser.durationS.toFixed(1)} s`,
    '',
    '### Checkpoints',
    '',
    'Signs: sign names in the road data within 250 m of the car. Whether they are drawn and legible is not checked by this tool (see Not tested).',
    '',
    '| Checkpoint | Road | In Corridor | Via | Signs (data) | Tiles | Buildings | Landmarks | Screenshot |',
    '|---|---|---|---|---|---|---|---|---|',
    ...browser.checkpoints.map((c) => {
      const via = c.menuError ? `T menu: ${c.menuError}` : c.viaMenu ? 'T menu' : '__rd';
      const signs = c.signs === undefined ? '—' : c.signs.length === 0 ? (c.expectSigns ? 'NONE' : '0') : c.signs.slice(0, 3).join(', ');
      return `| ${c.label} | ${c.roadName || '—'} | ${c.inConstraint ? 'yes' : 'NO'} | ${via} | ${signs} | ${c.tiles} | ${c.buildings} | ${c.landmarks} | \`${c.file}\` |`;
    }),
    '',
    '### Autopilot Drives',
    '',
    '| Start | Duration (s) | Distance (m) | Frames | p50 (ms) | p95 (ms) | Frame Budget | Errors |',
    '|---|---|---|---|---|---|---|---|',
    ...browser.drives.map((d) => {
      const p50 = d.frameMsP50 === null ? 'skipped' : d.frameMsP50.toFixed(1);
      const p95 = d.frameMsP95 === null ? 'skipped' : d.frameMsP95.toFixed(1);
      return `| ${d.start} | ${d.durationS.toFixed(1)} | ${Math.round(d.distanceM)} | ${d.frames} | ${p50} | ${p95} | ${d.frameBudgetStatus} | ${d.consoleErrors.length} |`;
    }),
    '',
  ];
  if (browser.spots && browser.spots.length > 0) {
    lines.push(
      '### Fixed Spots (S0)',
      '',
      '| Spot | Frames | p50 (ms) | p95 (ms) | JS Heap (MB) | Tiles | Buildings |',
      '|---|---|---|---|---|---|---|',
      ...browser.spots.map((s) => {
        const p50 = s.frameMsP50 === null ? 'skipped' : s.frameMsP50.toFixed(1);
        const p95 = s.frameMsP95 === null ? 'skipped' : s.frameMsP95.toFixed(1);
        const heap = s.heapUsedMB === null ? '—' : s.heapUsedMB.toFixed(1);
        return `| ${s.label} | ${s.frames} | ${p50} | ${p95} | ${heap} | ${s.tiles} | ${s.buildings} |`;
      }),
      '',
    );
  }
  return lines.join('\n');
}

function buildNotTestedSection(browser: BrowserPlaytestData, hadHeadless: boolean): string {
  const items: string[] = [];
  // Review PR12 round 3 finding 4: no person has recorded a screenshot review in this run, so legibility is untested.
  items.push('- Sign legibility: whether signs are drawn and readable needs a person to review the screenshots; not recorded by this run.');
  if (!hadHeadless) items.push('- Headless physics/corridor/city soak scenarios (run `npm run playtest`).');
  if (browser.softwareRenderer) {
    items.push(`- Frame budget (p95 <= ${FRAME_BUDGET_MS} ms): skipped because WebGL renderer is software (\`${browser.renderer || 'unknown'}\`).`);
  }
  const hasTiles = browser.checkpoints.some((c) => c.tiles > 0);
  if (!hasTiles) {
    items.push('- Open-data terrain tiles and OSM buildings (`data/cache/` absent in this environment).');
  }
  if (items.length === 0) items.push('- None.');
  return ['## Not tested', '', ...items, ''].join('\n');
}

/**
 * Merges browser playtest results into an existing headless `Report.md` (if present), or generates a complete
 * standalone `Report.md` when run without a prior headless report.
 */
export function mergeBrowserIntoReport(
  existingMd: string | null,
  browser: BrowserPlaytestData,
  meta: ReportMeta,
): string {
  const failures = browserFailures(browser);
  const browserSection = buildBrowserSection(browser);
  const notTested = buildNotTestedSection(browser, existingMd !== null && !/^Phase .*, browser, started /m.test(existingMd));

  // A report written by a browser-only run (see the header below) has no headless part to keep: write it afresh.
  if (existingMd && !/^Phase .*, browser, started /m.test(existingMd)) {
    let md = existingMd;
    md = md.replace(/### FB\d+ \[S2\] Browser playtest failure\n[\s\S]*?(?=\n### |\n## )/g, '');
    const hasHeadlessFindings = /^### F\d+/m.test(md);
    if (failures.length > 0) {
      md = md.replace(/^## Verdict: PASS$/m, '## Verdict: FAIL');
      const extraFindings = failures
        .map((r, i) => `### FB${i + 1} [S2] Browser playtest failure\n\n- Detail: ${r}\n`)
        .join('\n');
      if (/^## Findings\s*\n\s*None\.\s*$/m.test(md)) {
        md = md.replace(/^## Findings\s*\n\s*None\.\s*$/m, `## Findings\n\n${extraFindings}`);
      } else {
        md = md.replace(/^## Scenarios/m, `${extraFindings}\n## Scenarios`);
      }
    } else if (!hasHeadlessFindings) {
      md = md.replace(/^## Verdict: FAIL$/m, '## Verdict: PASS');
      md = md.replace(/^## Findings\s*\n+(?=## Scenarios)/m, '## Findings\n\nNone.\n\n');
    }
    // Strip any old ## Browser and ## Not tested blocks before re-appending cleanly
    md = md.replace(/\n## Browser[\s\S]*?(?=\n## Not tested|$)/, '');
    md = md.replace(/\n## Not tested[\s\S]*$/, '');
    return `${md.trimEnd()}\n\n${browserSection}\n${notTested}`;
  }

  const verdict = failures.length === 0 ? 'PASS' : 'FAIL';
  const findingsBlock =
    failures.length === 0
      ? 'None.\n'
      : failures.map((r, i) => `### F${i + 1} [S2] Browser playtest failure\n\n- Detail: ${r}\n`).join('\n');

  return [
    `# Playtest ${meta.run}`,
    '',
    `Phase ${meta.phase}, commit ${meta.commit}, browser, started ${meta.startedAt}.`,
    '',
    `## Verdict: ${verdict}`,
    '',
    verdict === 'PASS'
      ? `Captured ${browser.checkpoints.length} checkpoints and ran ${browser.drives.length} autopilot drives with 0 errors.`
      : `${failures.length} browser finding(s).`,
    '',
    '## Findings',
    '',
    findingsBlock.trimEnd(),
    '',
    browserSection.trimEnd(),
    '',
    notTested.trimEnd(),
    '',
  ].join('\n');
}
