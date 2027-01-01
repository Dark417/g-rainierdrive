// Review PR26 round 9 finding 1: `parked.at` of an imported recording is checked before a replay. The parked car lookup
// loops over map cells from it, so `"Infinity"` (or a place far off the map) would never end; a missing or `null`
// value (older recordings) stays allowed. Real road data, no scene.
import { describe, expect, it } from 'vitest';
import { createTrafficSystem } from '../../src/engine/traffic';
import { cityWorld } from '../../src/games/rainier-drive';

describe('traffic check: parked.at (review PR26 round 9)', () => {
  const { graph } = cityWorld();
  const traffic = createTrafficSystem(graph, { seed: 1 });
  const on = graph.edges[0].points[0];
  const snap = (at: unknown, withAt = true): unknown => JSON.parse(JSON.stringify({
    ...traffic.snapshot!(),
    parked: { colliders: { ghosts: [], lastRel: [] }, ...(withAt ? { at } : {}) },
  }));

  it('a place on the map, `null` and no `at` are accepted', () => {
    expect(traffic.check!(snap({ x: on.x, y: on.y, z: on.z }))).toBeNull();
    expect(traffic.check!(snap(null))).toBeNull();
    expect(traffic.check!(snap(undefined, false))).toBeNull();
  });

  it('a value that is not a finite place is refused', () => {
    for (const at of [{ x: 'Infinity', y: 0, z: 0 }, { x: 0, y: 0, z: '-Infinity' }, { x: '12', y: 0, z: 0 }, { x: 0, z: 0 }, { x: null, y: 0, z: 0 }, 5, 'here', []]) {
      expect(traffic.check!(snap(at)), JSON.stringify(at)).toMatch(/parked\.at/);
    }
    const s = snap({ x: on.x, y: on.y, z: on.z }) as { parked: { at: { x: number } } };
    s.parked.at.x = Infinity; // not through JSON
    expect(traffic.check!(s)).toMatch(/parked\.at/);
    s.parked.at.x = NaN;
    expect(traffic.check!(s)).toMatch(/parked\.at/);
  });

  it('a finite place far off the map is refused (the cell loop would not end in time, or not at all)', () => {
    for (const at of [{ x: 1e300, y: 0, z: 0 }, { x: on.x, y: 0, z: -1e12 }, { x: on.x + 5e6, y: 0, z: on.z }]) {
      expect(traffic.check!(snap(at)), JSON.stringify(at)).toMatch(/parked\.at/);
    }
  });
});
