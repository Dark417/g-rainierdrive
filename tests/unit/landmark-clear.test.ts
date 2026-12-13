// PR #12 review (P3): the Pike Place Market model must not stand on drivable road.
import { describe, expect, it } from 'vitest';
import type { LoopHeightsJson, LoopRoadsJson } from '../../src/engine/world';
import { createCityWorld, createP3Landmarks } from '../../src/games/rainier-drive';
import heights from '../../data/loop-heights.json';
import roads from '../../data/loop-roads.json';

describe('P3 landmarks and the road', () => {
  it('no road surface under the Pike Place Market roof (28 m x 16 m)', () => {
    const { enu, corridor } = createCityWorld(roads as unknown as LoopRoadsJson, heights as unknown as LoopHeightsJson);
    const pike = createP3Landmarks(enu, corridor).find((l) => l.id === 'pike-place')!;
    let onRoad = 0;
    for (let dx = -14; dx <= 14; dx += 1) {
      for (let dz = -8; dz <= 8; dz += 1) {
        if (corridor.surfaceHeight({ x: pike.position.x + dx, y: pike.position.y, z: pike.position.z + dz }) !== null) onRoad++;
      }
    }
    expect(onRoad).toBe(0);
  }, 60_000);
});
