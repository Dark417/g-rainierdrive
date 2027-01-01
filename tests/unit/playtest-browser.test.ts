// Tasks P2-14: unit tests for browser playtest report merging, GPU software detection, and frame-time percentiles.
import { describe, expect, it } from 'vitest';
import { buildReport, buildSummary, type ReportMeta, type ScenarioOutcome } from '../../tools/playtest/report';
import {
  FRAME_BUDGET_MS,
  browserFailures,
  isSoftwareRenderer,
  mergeBrowserIntoReport,
  mergeBrowserIntoSummary,
  percentiles,
  sameBuild,
  type BrowserPlaytestData,
  type CheckpointShot,
} from '../../tools/playtest/browser-report';

const meta: ReportMeta = { run: '261211-2110', phase: 'P2', commit: 'abc1234', startedAt: '2026-12-11T21:10:00Z', durationS: 185.4 };
const headlessOutcome: ScenarioOutcome = { name: 'city-loop-spaceNeedle', seed: 0, result: { ticks: 5000, distanceM: 52000, violations: [] } };

const makeShots = (count = 7): CheckpointShot[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `cp-${i}`,
    label: `Checkpoint ${i}`,
    file: `shots/cp-${i}.png`,
    roadName: 'I-5',
    inConstraint: true,
    tiles: 24,
    buildings: 400,
    landmarks: 3,
    bytes: 85_000,
  }));

const cleanBrowser = (overrides: Partial<BrowserPlaytestData> = {}): BrowserPlaytestData => ({
  renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
  softwareRenderer: true,
  frameBudgetStatus: 'skipped',
  checkpoints: makeShots(7),
  drives: [
    { start: 'spaceNeedle', durationS: 60, frames: 900, frameMsP50: null, frameMsP95: null, frameBudgetStatus: 'skipped', distanceM: 950, consoleErrors: [] },
    { start: 'i5', durationS: 60, frames: 900, frameMsP50: null, frameMsP95: null, frameBudgetStatus: 'skipped', distanceM: 1200, consoleErrors: [] },
    { start: 'seatac', durationS: 60, frames: 900, frameMsP50: null, frameMsP95: null, frameBudgetStatus: 'skipped', distanceM: 880, consoleErrors: [] },
  ],
  consoleErrors: [],
  foreignRequests: [],
  durationS: 185.4,
  ...overrides,
});

describe('browser playtest report & helpers (P2-14)', () => {
  it('detects software renderers and hardware GPUs accurately', () => {
    expect(isSoftwareRenderer('Google SwiftShader')).toBe(true);
    expect(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3 (SwiftShader Device))')).toBe(true);
    expect(isSoftwareRenderer('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
    expect(isSoftwareRenderer('Microsoft Basic Render Driver')).toBe(true);
    expect(isSoftwareRenderer('')).toBe(true);
    expect(isSoftwareRenderer('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0)')).toBe(false);
    expect(isSoftwareRenderer('Apple M3 Pro')).toBe(false);
  });

  it('computes p50 and p95 frame-time percentiles cleanly', () => {
    const samples = Array.from({ length: 100 }, (_, i) => i + 1);
    const p = percentiles(samples);
    expect(p.p50).toBe(50);
    expect(p.p95).toBe(95);
    expect(percentiles([])).toEqual({ p50: 0, p95: 0 });
  });

  it('merges browser screenshots and drives into an existing headless Report.md and summary.json', () => {
    const existingMd = buildReport([headlessOutcome], meta);
    const existingSummary = buildSummary([headlessOutcome], meta);
    const browser = cleanBrowser();

    const mergedSummary = mergeBrowserIntoSummary(existingSummary, browser, meta);
    expect(mergedSummary.verdict).toBe('PASS');
    expect(mergedSummary.scenarios).toHaveLength(1);
    expect(mergedSummary.browser?.checkpoints).toHaveLength(7);

    const mergedMd = mergeBrowserIntoReport(existingMd, browser, meta);
    expect(mergedMd).toContain('## Verdict: PASS');
    expect(mergedMd).toContain('city-loop-spaceNeedle');
    expect(mergedMd).toContain('## Browser');
    expect(mergedMd).toContain('shots/cp-0.png');
    expect(mergedMd).toContain('skipped');
    expect(mergedMd).toContain('## Not tested');
    expect(mergedMd).toMatch(/## Not tested[\s\S]*Sign legibility/); // review PR12 round 3 finding 4
    expect(mergedMd).not.toContain('by eye');
    expect(mergedMd).toContain('software');
  });

  it('fails the merged verdict when console errors occur or hardware GPU exceeds frame budget', () => {
    const existingSummary = buildSummary([headlessOutcome], meta);
    const existingMd = buildReport([headlessOutcome], meta);

    const badGpu = cleanBrowser({
      renderer: 'NVIDIA GeForce RTX 4070',
      softwareRenderer: false,
      frameBudgetStatus: 'fail',
      drives: [
        { start: 'spaceNeedle', durationS: 60, frames: 1200, frameMsP50: 28, frameMsP95: FRAME_BUDGET_MS + 12, frameBudgetStatus: 'fail', distanceM: 1100, consoleErrors: [] },
      ],
    });
    expect(browserFailures(badGpu).length).toBeGreaterThan(0);
    expect(mergeBrowserIntoSummary(existingSummary, badGpu, meta).verdict).toBe('FAIL');
    const md = mergeBrowserIntoReport(existingMd, badGpu, meta);
    expect(md).toContain('## Verdict: FAIL');
    expect(md).toContain('frame-budget exceeded');

    const withConsoleErr = cleanBrowser({ consoleErrors: ['Uncaught TypeError: boom'] });
    expect(mergeBrowserIntoSummary(null, withConsoleErr, meta).verdict).toBe('FAIL');
    expect(mergeBrowserIntoReport(null, withConsoleErr, meta)).toContain('Uncaught TypeError: boom');

    // Re-merging a clean browser run over a previously failed browser merge restores PASS
    const failedSummary = mergeBrowserIntoSummary(existingSummary, badGpu, meta);
    const failedMd = mergeBrowserIntoReport(existingMd, badGpu, meta);
    expect(mergeBrowserIntoSummary(failedSummary, cleanBrowser(), meta).verdict).toBe('PASS');
    const recoveredMd = mergeBrowserIntoReport(failedMd, cleanBrowser(), meta);
    expect(recoveredMd).toContain('## Verdict: PASS');
    expect(recoveredMd).not.toContain('### FB1');
  });
  // PR #12 review (P2): a failed browser-only run is not a headless failure, and builds are never mixed.
  it('a clean rerun over a failed browser-only run is PASS in both files', () => {
    const bad = cleanBrowser({ consoleErrors: ['Uncaught TypeError: boom'] });
    const failedSummary = mergeBrowserIntoSummary(null, bad, meta);
    const failedMd = mergeBrowserIntoReport(null, bad, meta);
    expect(failedSummary.verdict).toBe('FAIL');
    expect(failedMd).toContain('### F1');
    expect(mergeBrowserIntoSummary(failedSummary, cleanBrowser(), meta).verdict).toBe('PASS');
    const md = mergeBrowserIntoReport(failedMd, cleanBrowser(), meta);
    expect(md).toContain('## Verdict: PASS');
    expect(md).not.toContain('### F1');
    expect(md).not.toContain('boom');
  });

  it('sameBuild: only a summary of the same commit may be merged into', () => {
    expect(sameBuild({ commit: 'abc1234' }, meta)).toBe(true);
    expect(sameBuild({ commit: 'fff0000' }, meta)).toBe(false);
    expect(sameBuild(null, meta)).toBe(false);
  });

  // PR #12 review (P3): the P3 spots go through the real T menu; a broken menu, no readable sign or no HUD fails the run.
  it('counts teleport-menu failures, missing street signs and a missing HUD as failures', () => {
    const ok = makeShots(7).map((c, i) => (i < 4 ? { ...c, viaMenu: true, expectSigns: true, signs: ['5th Ave N'], hudShown: true } : c));
    expect(browserFailures(cleanBrowser({ checkpoints: ok }))).toEqual([]);
    const bad = ok.map((c, i) =>
      i === 0 ? { ...c, viaMenu: false, menuError: 'did not open on T' } : i === 1 ? { ...c, signs: [] } : i === 2 ? { ...c, hudShown: false } : c);
    const reasons = browserFailures(cleanBrowser({ checkpoints: bad }));
    expect(reasons).toEqual([
      'checkpoint cp-0: teleport menu did not open on T',
      'checkpoint cp-1 has no street sign name within 250 m in the road data',
      'checkpoint cp-2: the HUD does not show the road name',
    ]);
    const md = mergeBrowserIntoReport(null, cleanBrowser({ checkpoints: bad }), meta);
    expect(md).toContain('| T menu: did not open on T |');
    expect(md).toContain('| NONE |');
  });

  it('writes the Fixed Spots (S0) table into Report.md when spot metrics are present', () => {
    const withSpots = cleanBrowser({
      renderer: 'NVIDIA GeForce RTX 3080',
      softwareRenderer: false,
      frameBudgetStatus: 'pass',
      drives: [
        { start: 'spaceNeedle', durationS: 60, frames: 3600, frameMsP50: 16.7, frameMsP95: 18.2, frameBudgetStatus: 'pass', distanceM: 950, consoleErrors: [] },
      ],
      spots: [
        { id: 'space-needle', label: 'Space Needle', frames: 120, frameMsP50: 16.6, frameMsP95: 17.5, heapUsedMB: 142.3, tiles: 24, buildings: 410 },
      ],
    });
    const md = mergeBrowserIntoReport(null, withSpots, meta);
    expect(md).toContain('### Fixed Spots (S0)');
    expect(md).toContain('| Space Needle | 120 | 16.6 | 17.5 | 142.3 | 24 | 410 |');
  });
});
