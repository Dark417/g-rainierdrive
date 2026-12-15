import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const cmd = readFileSync(join(resolve(__dirname, '../..'), 'start.cmd'), 'utf8');

describe('start.cmd', () => {
  it('uses CRLF line endings only', () => {
    expect(cmd.includes('\r\n')).toBe(true);
    expect(/[^\r]\n/.test(cmd)).toBe(false);
  });

  it('is ASCII only', () => {
    expect(/^[\x00-\x7f]*$/.test(cmd)).toBe(true);
  });

  it('runs from its own folder', () => {
    expect(cmd).toContain('cd /d "%~dp0"');
  });

  it('checks for node and pauses when missing', () => {
    expect(cmd).toMatch(/where node[\s\S]*pause/);
  });

  it('checks node_modules before npm install', () => {
    const guard = cmd.indexOf('node_modules');
    expect(guard).toBeGreaterThan(-1);
    expect(cmd.indexOf('npm install')).toBeGreaterThan(guard);
  });

  it('checks data\\cache\\manifest.json before npm run fetch:scenery and states size and time', () => {
    const guard = cmd.indexOf('data\\cache\\manifest.json');
    expect(guard).toBeGreaterThan(-1);
    const fetchIdx = cmd.indexOf('npm run fetch:scenery');
    expect(fetchIdx).toBeGreaterThan(guard);
    expect(cmd).toMatch(/\bMB\b/i);
    expect(cmd).toMatch(/minute/i);
  });

  it('opens the game with npm run dev -- --open', () => {
    expect(cmd).toContain('npm run dev -- --open');
  });
});
