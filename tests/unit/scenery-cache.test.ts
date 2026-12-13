// PR review (P2): the scenery decode caches are bounded and release textures once the last tile user leaves.
import { describe, expect, it } from 'vitest';
import { Texture } from 'three';
import { createRefCache } from '../../src/engine/scenery/open-data';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('createRefCache', () => {
  it('loads each key once and evicts the oldest unreferenced entry past the bound', async () => {
    const evicted: string[] = [];
    const c = createRefCache<string>(2, (_v, k) => evicted.push(k));
    let loads = 0;
    const load = (v: string) => () => { loads++; return Promise.resolve(v); };
    await c.get('a', load('A'));
    await c.get('a', load('A'));
    expect(loads).toBe(1);
    await c.get('b', load('B'));
    await c.get('c', load('C'));
    await flush();
    expect(evicted).toEqual(['a']);
    expect(c.size).toBe(2);
  });

  it('keeps referenced and pinned entries, and evicts a released one', async () => {
    const evicted: string[] = [];
    const c = createRefCache<string>(1, (_v, k) => evicted.push(k));
    await c.get('held', () => Promise.resolve('H'));
    c.acquire('held');
    await c.get('pin', () => Promise.resolve('P'), true);
    await c.get('x', () => Promise.resolve('X'));
    await flush();
    expect(evicted).toEqual([]); // held + pinned survive, 'x' is the newest so it is kept
    c.release('held');
    await flush();
    expect(evicted).toEqual(['held', 'x']); // over the bound again: oldest unreferenced first, pinned stays
    expect(c.size).toBe(1);
  });

  it('disposes a texture and closes its bitmap on eviction', async () => {
    let closed = 0;
    const tex = new Texture({ close: () => { closed++; } } as unknown as ImageBitmap);
    let disposed = 0;
    tex.addEventListener('dispose', () => { disposed++; });
    const c = createRefCache<Texture>(0, (t) => { t.dispose(); (t.image as { close?: () => void }).close?.(); });
    await c.get('t', () => Promise.resolve(tex));
    c.acquire('t');
    c.release('t');
    await flush();
    expect(disposed).toBe(1);
    expect(closed).toBe(1);
    expect(c.size).toBe(0);
  });

  it('clear() evicts everything', async () => {
    const evicted: string[] = [];
    const c = createRefCache<string>(5, (_v, k) => evicted.push(k));
    await c.get('a', () => Promise.resolve('A'), true);
    c.acquire('a');
    await c.get('b', () => Promise.resolve('B'));
    c.clear();
    await flush();
    expect(evicted.sort()).toEqual(['a', 'b']);
  });
});
