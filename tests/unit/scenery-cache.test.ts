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

  it('never evicts an entry whose load is still in flight (GitHub Codex PR12, 2026-12-14)', async () => {
    // Bound 2, then 5 requests start before any load finishes (fine zone: 95 tiles for 96 slots, 88 pinned far).
    // Each consumer acquires only after its await, as findAvailableImagery does.
    const evicted: string[] = [];
    const c = createRefCache<string>(2, (_v, k) => evicted.push(k));
    const resolvers: (() => void)[] = [];
    const keys = ['a', 'b', 'c', 'd', 'e'];
    const consumers = keys.map((k) => (async () => {
      const v = await c.get(k, () => new Promise<string>((r) => resolvers.push(() => r(k.toUpperCase()))));
      if (v) c.acquire(k);
      return v;
    })());
    for (const r of resolvers) r();
    expect(await Promise.all(consumers)).toEqual(['A', 'B', 'C', 'D', 'E']);
    await flush();
    expect(evicted).toEqual([]); // every value went to a consumer that still holds it
    for (const k of keys) c.release(k);
    await flush();
    expect(evicted).toEqual(['a', 'b', 'c']); // once released: back to the bound, oldest first
    expect(c.size).toBe(2);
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
