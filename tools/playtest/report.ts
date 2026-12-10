// Builds Report.md (Design Doc 9.5) and summary.json from scenario outcomes. Pure: no file or clock access.
import type { RunResult } from '../../src/engine/testkit';

export interface ViolationRecord { id: string; tick: number; detail: string }

/** What one scenario produced. `result` is a RunResult, or the subset of it that matters here. */
export interface ScenarioOutcome {
  name: string;
  seed: number;
  result: Pick<RunResult, 'ticks' | 'distanceM'> & { violations: ViolationRecord[] };
  /** Path of the saved replay per violation, same order as `result.violations`. */
  replays?: string[];
}

export interface ReportMeta { run: string; phase: string; commit: string; startedAt: string; durationS: number }

export interface Summary {
  run: string;
  phase: string;
  commit: string;
  verdict: 'PASS' | 'FAIL';
  scenarios: { name: string; seed: number; ticks: number; distanceM: number; violations: ViolationRecord[] }[];
}

export function buildSummary(outcomes: ScenarioOutcome[], meta: ReportMeta): Summary {
  const failed = outcomes.some((o) => o.result.violations.length > 0);
  return {
    run: meta.run,
    phase: meta.phase,
    commit: meta.commit,
    verdict: failed || outcomes.length === 0 ? 'FAIL' : 'PASS',
    scenarios: outcomes.map((o) => ({
      name: o.name,
      seed: o.seed,
      ticks: o.result.ticks,
      distanceM: Math.round(o.result.distanceM * 10) / 10,
      violations: o.result.violations.map(({ id, tick, detail }) => ({ id, tick, detail })),
    })),
  };
}

export function buildReport(outcomes: ScenarioOutcome[], meta: ReportMeta): string {
  const summary = buildSummary(outcomes, meta);
  const findings = outcomes.flatMap((o) =>
    o.result.violations.map((v, i) => ({ o, v, replay: o.replays?.[i] })));
  const out: string[] = [
    `# Playtest ${meta.run}`,
    '',
    `Phase ${meta.phase}, commit ${meta.commit}, headless, started ${meta.startedAt}.`,
    '',
    `## Verdict: ${summary.verdict}`,
    '',
    summary.verdict === 'PASS'
      ? `All ${outcomes.length} scenarios finished with no invariant violation.`
      : `${findings.length} finding(s) in ${new Set(findings.map((f) => f.o.name)).size} scenario(s).`,
    '',
    '## Findings',
    '',
  ];
  if (findings.length === 0) out.push('None.', '');
  findings.forEach(({ o, v, replay }, i) => {
    out.push(
      `### F${i + 1} [S1] ${v.id} violated in ${o.name}`,
      '',
      `- Scenario: ${o.name} (seed ${o.seed}), tick ${v.tick}`,
      `- Invariant: \`${v.id}\``,
      `- Detail: ${v.detail}`,
      `- Evidence: ${replay ? `replay \`${replay}\`` : 'no replay saved'}`,
      '- Suspected module: unknown (triage from the replay)',
      `- Proposed regression test: replay the recording with \`replayBot\` and assert \`${v.id}\` holds for ${v.tick + 1} ticks`,
      '',
    );
  });
  out.push(
    '## Scenarios',
    '',
    '| Scenario | Seed | Ticks | Distance (m) | Violations |',
    '|---|---|---|---|---|',
    ...summary.scenarios.map((s) =>
      `| ${s.name} | ${s.seed} | ${s.ticks} | ${s.distanceM} | ${s.violations.length ? s.violations.map((v) => `${v.id}@${v.tick}`).join(', ') : 0} |`),
    '',
    '## Stats',
    '',
    '| Metric | Value |',
    '|---|---|',
    `| Scenarios | ${outcomes.length} |`,
    `| Total ticks | ${summary.scenarios.reduce((n, s) => n + s.ticks, 0)} |`,
    `| Total distance (m) | ${Math.round(summary.scenarios.reduce((n, s) => n + s.distanceM, 0))} |`,
    `| Violations | ${findings.length} |`,
    `| Wall-clock time (s) | ${meta.durationS.toFixed(1)} |`,
    '',
    '## Not tested',
    '',
    '- Browser run, screenshots, frame budget (P1 and later).',
    '',
  );
  return out.join('\n');
}
