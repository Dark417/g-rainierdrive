// `npm run playtest`: one headless round of the physics scene; writes reports/playtest/<YYMMDD-HHMM>/.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INVARIANTS, monkey, replayBot, runHeadless, type Bot, type RunResult } from '../../src/engine/testkit';
import { game } from '../../src/games/rainier-drive';
import { CITY_SCENARIOS, CORRIDOR_SCENARIOS, SCENE, SCENARIOS, TICKS, runScenario } from './scenarios';
import { buildReport, buildSummary, type ScenarioOutcome } from './report';

const PHASE = 'P2';
const MONKEY_SEEDS = [1, 2, 3, 4, 5];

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
  const add = (name: string, seed: number, result: RunResult) => {
    const replays = result.violations.map((v, i) => {
      const file = `replays/${name}-s${seed}-${v.id}-t${v.tick}-${i}.json`;
      writeFileSync(join(dir, file), JSON.stringify({ scenario: name, violation: { id: v.id, tick: v.tick, detail: v.detail }, recording: result.recording }));
      return file;
    });
    outcomes.push({ name, seed, result, replays });
    console.log(`${name} seed ${seed}: ${result.ticks} ticks, ${result.distanceM.toFixed(0)} m, ${result.violations.length} violation(s)`);
  };

  for (const seed of MONKEY_SEEDS) add('monkey', seed, await run(monkey(seed), seed));
  for (const sc of SCENARIOS) add(sc.name, 0, await runScenario(game, sc));
  for (const sc of CORRIDOR_SCENARIOS) add(sc.name, sc.seed, await sc.run(game));
  for (const sc of CITY_SCENARIOS) add(sc.name, sc.seed, await sc.run(game));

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
