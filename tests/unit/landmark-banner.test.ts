// Finding "Landmark name on arrival" (P3-5): a banner once per entry into a landmark's label radius.
import { describe, expect, it } from 'vitest';
import { landmarkEntries } from '../../src/games/rainier-drive/hud';

describe('landmarkEntries', () => {
  it('reports a landmark when the car enters its radius', () => {
    expect(landmarkEntries([], ['Space Needle'])).toEqual(['Space Needle']);
  });

  it('does not report it again while the car stays inside', () => {
    expect(landmarkEntries(['Space Needle'], ['Space Needle'])).toEqual([]);
  });

  it('reports only the newly entered one when another is already inside', () => {
    expect(landmarkEntries(['Space Needle'], ['Space Needle', 'Climate Pledge Arena'])).toEqual(['Climate Pledge Arena']);
  });

  it('reports again only after the car has left and come back', () => {
    let inside: string[] = [];
    const seen: string[][] = [];
    for (const now of [['Space Needle'], ['Space Needle'], [], [], ['Space Needle']]) {
      seen.push(landmarkEntries(inside, now));
      inside = now;
    }
    expect(seen).toEqual([['Space Needle'], [], [], [], ['Space Needle']]);
  });
});
