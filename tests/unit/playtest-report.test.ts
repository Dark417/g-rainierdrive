import { describe, expect, it } from 'vitest';
import { buildReport, buildSummary, type ReportMeta, type ScenarioOutcome } from '../../tools/playtest/report';

const meta: ReportMeta = { run: '261209-1530', phase: 'P0', commit: 'abc1234', startedAt: '2026-12-09T15:30:00Z', durationS: 12.3 };
const clean: ScenarioOutcome = { name: 'monkey', seed: 1, result: { ticks: 20000, distanceM: 1234.56, violations: [] } };
const bad: ScenarioOutcome = {
  name: 'wall-hit', seed: 0,
  result: { ticks: 812, distanceM: 90, violations: [{ id: 'no-tunnel', tick: 811, detail: 'outside' }] },
  replays: ['replays/wall-hit-s0-no-tunnel-t811-0.json'],
};

describe('playtest report', () => {
  it('passes when no scenario has a violation', () => {
    const md = buildReport([clean], meta);
    expect(md).toMatch(/^# Playtest 261209-1530/);
    expect(md).toContain('## Verdict: PASS');
    expect(md).toContain('## Stats');
    expect(buildSummary([clean], meta).verdict).toBe('PASS');
  });

  it('fails with one finding per violation, naming seed, tick and replay', () => {
    const md = buildReport([clean, bad, bad], meta);
    expect(md).toContain('## Verdict: FAIL');
    expect(md.match(/^### F\d+ \[S1\]/gm)).toHaveLength(2);
    expect(md).toContain('no-tunnel');
    expect(md).toContain('replays/wall-hit-s0-no-tunnel-t811-0.json');
    expect(buildSummary([clean, bad], meta).scenarios[1].violations).toHaveLength(1);
  });

  it('is FAIL when there are no scenarios', () => {
    expect(buildSummary([], meta).verdict).toBe('FAIL');
  });
});
