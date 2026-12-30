// Fix #28 finding 1: the 400-box cap of a road chunk keeps the largest boxes over every building cell loaded, not the
// boxes of the cells that loaded first.
import { describe, expect, it } from 'vitest';
import { mergeChunkBoxes } from '../../src/engine/world';
import type { StaticBox } from '../../src/engine/sim';

const box = (half: number): StaticBox => ({ center: { x: 0, y: 0, z: 0 }, halfExtents: { x: half, y: 5, z: half }, rotationY: 0 });

describe('mergeChunkBoxes (review PR28 finding 1)', () => {
  it('a later cell with larger buildings displaces the smaller boxes of an earlier one', () => {
    const early = [box(2), box(1)];
    const late = [box(5), box(4)];
    const kept = mergeChunkBoxes(early, late, 3);
    expect(kept.map((b) => b.halfExtents.x)).toEqual([5, 4, 2]);
  });

  it('the result does not depend on the order the cells loaded in', () => {
    const a = [box(3), box(1)], b = [box(6), box(2)], c = [box(4)];
    const one = mergeChunkBoxes(mergeChunkBoxes(a, b, 3), c, 3);
    const two = mergeChunkBoxes(mergeChunkBoxes(c, b, 3), a, 3);
    expect(one.map((x) => x.halfExtents.x)).toEqual([6, 4, 3]);
    expect(two.map((x) => x.halfExtents.x)).toEqual([6, 4, 3]);
  });

  it('under the cap every box is kept', () => {
    expect(mergeChunkBoxes(undefined, [box(1), box(2)], 400)).toHaveLength(2);
  });
});
