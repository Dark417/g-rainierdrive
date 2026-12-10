// P1-2: the committed OSM extract (data/loop-roads.json) has what the loop needs.
import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import roads from '../../data/loop-roads.json';

interface Way { id: number; name: string; ref: string; tunnel: boolean; nodes: number[] }
const ways = (roads as unknown as { ways: Way[] }).ways;
const nodes = (roads as unknown as { nodes: Record<string, [number, number]> }).nodes;
const hasRef = (w: Way, ref: string) => w.ref.split(';').map((r) => r.trim()).includes(ref);

describe('data/loop-roads.json', () => {
  it('every way node has coordinates', () => {
    for (const w of ways) for (const n of w.nodes) expect(nodes[String(n)], `way ${w.id} node ${n}`).toBeDefined();
  });

  it('is smaller than 15 MB', () => {
    expect(statSync(new URL('../../data/loop-roads.json', import.meta.url)).size).toBeLessThan(15 * 1024 * 1024);
  });

  it('has the four highways and Alaskan Way', () => {
    for (const ref of ['I 5', 'SR 518', 'SR 509', 'SR 99']) expect(ways.some((w) => hasRef(w, ref)), ref).toBe(true);
    expect(ways.some((w) => w.name === 'Alaskan Way')).toBe(true);
  });

  it('has no SR 99 tunnel way', () => {
    expect(ways.filter((w) => hasRef(w, 'SR 99') && w.tunnel)).toEqual([]);
  });
});
