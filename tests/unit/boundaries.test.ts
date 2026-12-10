// Guards Design Doc 3.1: engine never imports games; only render/scenery import three; modules meet via index.ts.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = resolve(__dirname, '../../src');
const norm = (p: string) => p.replace(/\\/g, '/');

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk(src).map((f) => {
  const text = readFileSync(f, 'utf8');
  const specs = [...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  return { rel: norm(f.slice(src.length + 1)), dir: dirname(f), specs };
});

describe('module boundaries', () => {
  it('engine never imports games', () => {
    for (const f of files.filter((f) => f.rel.startsWith('engine/'))) {
      for (const s of f.specs) expect(s, `${f.rel} imports a game`).not.toMatch(/games\//);
    }
  });

  it('only engine/render and engine/scenery import three', () => {
    for (const f of files) {
      for (const s of f.specs) {
        if (s === 'three' || s.startsWith('three/')) {
          expect(f.rel, `${f.rel} imports three`).toMatch(/^engine\/(render|scenery)\//);
        }
      }
    }
  });

  it('modules are reached through index.ts only', () => {
    for (const f of files) {
      const own = /^engine\/([^/]+)\//.exec(f.rel)?.[1];
      for (const s of f.specs.filter((s) => s.startsWith('.'))) {
        const target = norm(resolve(f.dir, s)).slice(norm(src).length + 1);
        const m = /^engine\/([^/]+)\/(.+)$/.exec(target);
        if (!m || m[1] === own) continue;
        expect(m[2], `${f.rel} reaches into engine/${m[1]} via ${s}`).toBe('index');
      }
    }
  });
});
