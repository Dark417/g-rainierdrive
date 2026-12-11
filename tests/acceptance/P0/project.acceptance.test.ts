// P0 acceptance: command contract, start.cmd, playtest report (Requirements F1.1, design doc 9.5, 10).
// Locked for implementers.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../../..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('P0 project contract', () => {
  it('has the npm scripts of the command contract', () => {
    const scripts = JSON.parse(read('package.json')).scripts ?? {};
    for (const name of ['dev', 'verify:logic', 'verify', 'playtest', 'verify:phase', 'test:acceptance']) {
      expect(scripts[name], `script ${name}`).toBeTruthy();
    }
  });

  it('guards the module boundaries with a unit test', () => {
    expect(existsSync(join(root, 'tests/unit/boundaries.test.ts'))).toBe(true);
  });

  it('keeps engine free of game imports and three inside render and scenery only', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name)) files.push(p);
      }
    };
    walk(join(root, 'src'));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const rel = f.slice(root.length + 1).replace(/\\/g, '/');
      const imports = [...readFileSync(f, 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
      for (const spec of imports) {
        if (rel.startsWith('src/engine/')) expect(spec, `${rel} imports a game`).not.toMatch(/games\//);
        if (spec === 'three' || spec.startsWith('three/')) {
          expect(rel, `${rel} imports three`).toMatch(/^src\/engine\/(render|scenery)\//);
        }
      }
    }
  });

  it('never calls Math.random in src', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(name) && readFileSync(p, 'utf8').includes('Math.random')) hits.push(p);
      }
    };
    walk(join(root, 'src'));
    expect(hits).toEqual([]);
  });

  it('has a start.cmd that installs when needed and opens the game (F1.1)', () => {
    const cmd = read('start.cmd');
    expect(cmd.includes('\r\n')).toBe(true);
    expect(/[^\r]\n/.test(cmd)).toBe(false);
    expect(cmd).toContain('%~dp0');
    expect(cmd).toContain('npm run dev -- --open');
    const guard = cmd.indexOf('node_modules');
    const install = cmd.indexOf('npm install');
    expect(guard).toBeGreaterThan(-1);
    expect(install).toBeGreaterThan(guard);
  });

  it('npm run playtest passes and writes Report.md and summary.json', () => {
    const dir = join(root, 'reports/playtest');
    const before = new Set(existsSync(dir) ? readdirSync(dir) : []);
    execSync('npm run playtest', { cwd: root, stdio: 'pipe', timeout: 540_000 });
    const fresh = readdirSync(dir).filter((d) => !before.has(d));
    // A run in the same minute as an earlier one reuses the directory; fall back to the newest.
    const run = fresh[0] ?? readdirSync(dir).filter((d) => /^\d{6}-\d{4}/.test(d)).sort().pop()!;
    expect(run).toMatch(/^\d{6}-\d{4}/);
    const report = readFileSync(join(dir, run, 'Report.md'), 'utf8');
    expect(report).toMatch(/^# Playtest \d{6}-\d{4}/);
    expect(report).toMatch(/## Verdict: PASS/);
    expect(report).toMatch(/## Stats/);
    const summary = JSON.parse(readFileSync(join(dir, run, 'summary.json'), 'utf8'));
    expect(summary.verdict).toBe('PASS');
    expect(summary.phase).toMatch(/^P\d+$/); // planner, 2026-12-10 (P1-9): the playtest names the current phase
    expect(summary.scenarios.length).toBeGreaterThanOrEqual(5);
    // Planner, 2026-12-10 (P1-13): later phases add short scripted scenarios (100 wall hits, reset); at least 5 runs stay long.
    expect(summary.scenarios.filter((s: { ticks: number }) => s.ticks >= 20_000).length).toBeGreaterThanOrEqual(5);
    for (const s of summary.scenarios) {
      expect(s.ticks).toBeGreaterThan(0);
      expect(s.violations).toEqual([]);
    }
  }, 600_000);
});
