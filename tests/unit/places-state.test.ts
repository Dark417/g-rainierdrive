// PR #12 review (P9): a street's state label follows the WA / OR border (Columbia River), not the 45.6 parallel.
import { describe, expect, it } from 'vitest';
import { stateOf } from '../../src/games/rainier-drive/places';

describe('stateOf', () => {
  it('labels places on both banks of the Columbia and east of it', () => {
    expect(stateOf({ lat: 45.706, lon: -121.52 })).toBe('OR'); // Hood River, Montello Avenue (north of 45.6)
    expect(stateOf({ lat: 45.5152, lon: -122.6784 })).toBe('OR'); // Portland
    expect(stateOf({ lat: 46.188, lon: -123.831 })).toBe('OR'); // Astoria
    expect(stateOf({ lat: 45.672, lon: -118.789 })).toBe('OR'); // Pendleton
    expect(stateOf({ lat: 45.639, lon: -122.661 })).toBe('WA'); // Vancouver
    expect(stateOf({ lat: 45.728, lon: -121.486 })).toBe('WA'); // White Salmon
    expect(stateOf({ lat: 46.065, lon: -118.343 })).toBe('WA'); // Walla Walla
    expect(stateOf({ lat: 47.6205, lon: -122.3493 })).toBe('WA'); // Seattle
  });
});
