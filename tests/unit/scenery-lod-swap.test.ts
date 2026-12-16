// PR review (P2): an old LOD tile stays until the tiles replacing it are built, so a LOD change opens no gap.
import { describe, expect, it } from 'vitest';
import { selectRemovableTiles } from '../../src/engine/scenery/open-data';

const kids = (z: number, x: number, y: number) =>
  [0, 1, 2, 3].map((i) => `${z + 1}/${x * 2 + (i & 1)}/${y * 2 + (i >> 1)}`);

describe('selectRemovableTiles', () => {
  it('keeps a parent while its desired children are not all built', () => {
    const c = kids(13, 10, 20);
    const desired = new Set(c);
    expect(selectRemovableTiles(['13/10/20'], desired)).toEqual([]);
    expect(selectRemovableTiles(['13/10/20', c[0], c[1], c[2]], desired)).toEqual([]);
  });

  it('removes the parent once all four children are built', () => {
    const c = kids(13, 10, 20);
    expect(selectRemovableTiles(['13/10/20', ...c], new Set(c))).toEqual(['13/10/20']);
  });

  it('keeps old children while the desired parent is not built, removes them after', () => {
    const c = kids(13, 10, 20);
    const desired = new Set(['13/10/20']);
    expect(selectRemovableTiles(c, desired)).toEqual([]);
    expect(selectRemovableTiles([...c, '13/10/20'], desired).sort()).toEqual([...c].sort());
  });

  it('handles mixed-depth replacements (a child itself split further)', () => {
    const c = kids(13, 10, 20);
    const grand = kids(14, c[3].split('/').map(Number)[1], c[3].split('/').map(Number)[2]);
    const desired = new Set([c[0], c[1], c[2], ...grand]);
    const base = ['13/10/20', c[0], c[1], c[2]];
    expect(selectRemovableTiles(base, desired)).toEqual([]); // grandchildren missing
    expect(selectRemovableTiles([...base, ...grand], desired)).toEqual(['13/10/20']);
  });

  it('removes tiles that left the view at once (nothing desired over them)', () => {
    expect(selectRemovableTiles(['13/1/1', '13/2/2'], new Set(['13/10/20']))).toEqual(['13/1/1', '13/2/2']);
  });

  it('removes a parent when the only children that are wanted are built (review PR21 finding 1)', () => {
    const c = kids(13, 10, 20);
    expect(selectRemovableTiles(['13/10/20', c[1]], new Set([c[1], c[3]]))).toEqual([]);
    expect(selectRemovableTiles(['13/10/20', c[1], c[3]], new Set([c[1], c[3]]))).toEqual(['13/10/20']);
  });

  it('never removes desired tiles', () => {
    expect(selectRemovableTiles(['13/10/20'], new Set(['13/10/20']))).toEqual([]);
  });
});
