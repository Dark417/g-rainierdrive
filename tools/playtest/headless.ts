// `npm run playtest`: one headless round of the physics scene; writes reports/playtest/<YYMMDD-HHMM>/.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ControlInput } from '../../src/engine/core';
import { INVARIANTS, monkey, replayBot, runHeadless, type Bot, type RunResult } from '../../src/engine/testkit';
import { game } from '../../src/games/rainier-drive';
import { buildReport, buildSummary, type ScenarioOutcome } from './report';

const PHASE = 'P0';
const SCENE = 'physics';
const TICKS = 20_000;
const MONKEY_SEEDS = [1, 2, 3, 4, 5];

const ctl = (throttle: number, brake: number, steer: number, handbrake = 0): ControlInput => ({ throttle, brake, steer, handbrake });

/** Repeats a list of [ticks, controls] steps forever. */
function script(steps: [number, ControlInput][]): Bot {
  const total = steps.reduce((n, [t]) => n + t, 0);
  return (_s, tick) => {
    let t = tick % total;
    for (const [n, c] of steps) { if (t < n) return c; t -= n; }
    return steps[0][1];
  };
}

const run = (bot: Bot, seed: number): Promise<RunResult> =>
  runHeadless({ game, scene: SCENE, bot, ticks: TICKS, seed, invariants: INVARIANTS });

async function replayDeterminism(seed: number): Promise<ScenarioOutcome['result']> {
  const first = await run(monkey(seed), seed);
  const second = await runHeadless({ game, scene: SCENE, bot: replayBot(first.recording), ticks: TICKS, seed, invariants: INVARIANTS });
  const violations = [...first.violations, ...second.violations].map(({ id, tick, detail }) => ({ id, tick, detail }));
  if (first.ticks !== second.ticks || first.distanceM !== second.distanceM) {
    violations.push({
      id: 'replay-determinism',
      tick: Math.min(first.ticks, second.ticks),
      detail: `replay differs: ${first.ticks} ticks / ${first.distanceM} m vs ${second.ticks} ticks / ${second.distanceM} m`,
    });
  }
  return { ticks: first.ticks, distanceM: first.distanceM, violations };
}

const pad = (n: number) => String(n).padStart(2, '0');

async function main(): Promise<void> {
  const started = new Date();
  const runId = `${pad(started.getFullYear() % 100)}${pad(started.getMonth() + 1)}${pad(started.getDate())}-${pad(started.getHours())}${pad(started.getMinutes())}`;
  const root = resolve(fileURLToPath(import.meta.url), '../../..');
  const dir = join(root, 'reports/playtest', runId);
  mkdirSync(join(dir, 'replays'), { recursive: true });

  const outcomes: ScenarioOutcome[] = [];
  const add = async (name: string, seed: number, bot: Bot) => {
    const result = await run(bot, seed);
    const replays = result.violations.map((v, i) => {
      const file = `replays/${name}-s${seed}-${v.id}-t${v.tick}-${i}.json`;
      writeFileSync(join(dir, file), JSON.stringify({ scenario: name, violation: { id: v.id, tick: v.tick, detail: v.detail }, recording: result.recording }));
      return file;
    });
    outcomes.push({ name, seed, result, replays });
    console.log(`${name} seed ${seed}: ${result.ticks} ticks, ${result.distanceM.toFixed(0)} m, ${result.violations.length} violation(s)`);
  };

  for (const seed of MONKEY_SEEDS) await add('monkey', seed, monkey(seed));
  await add('accelerate-brake', 0, script([[600, ctl(1, 0, 0)], [300, ctl(0, 1, 0)], [120, ctl(0, 0, 0)]]));
  await add('full-lock-circle', 0, script([[900, ctl(1, 0, 1)], [900, ctl(1, 0, -1)], [200, ctl(0, 1, 0)]]));
  await add('wall-hit', 0, script([[900, ctl(1, 0, 0)], [240, ctl(0, 1, 0)]])); // north into the test wall, back out, repeat
  await add('handbrake-turns', 0, script([[300, ctl(1, 0, 0)], [60, ctl(1, 0, 1, 1)], [300, ctl(1, 0, 0)], [60, ctl(1, 0, -1, 1)]]));

  const det = await replayDeterminism(7);
  outcomes.push({ name: 'replay-determinism', seed: 7, result: det });
  console.log(`replay-determinism seed 7: ${det.ticks} ticks, ${det.violations.length} violation(s)`);

  let commit = 'unknown';
  try { commit = execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a git checkout */ }
  const meta = { run: runId, phase: PHASE, commit, startedAt: started.toISOString(), durationS: (Date.now() - started.getTime()) / 1000 };
  writeFileSync(join(dir, 'Report.md'), buildReport(outcomes, meta));
  const summary = buildSummary(outcomes, meta);
  writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(`Verdict: ${summary.verdict}. Report: ${join(dir, 'Report.md')}`);
  process.exitCode = summary.verdict === 'PASS' ? 0 : 1;
}

main().catch((e) => { console.error(e); process.exitCode = 2; });
