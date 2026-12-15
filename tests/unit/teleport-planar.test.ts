// PR #12 review (P2): a lat/lon teleport has no altitude; y = 0 must not pull the car to a lower, farther road.
import { describe, expect, it } from 'vitest';
import type { LoopHeightsJson, LoopRoadsJson } from '../../src/engine/world';
import { createCityWorld } from '../../src/games/rainier-drive';
import heights from '../../data/loop-heights.json';
import roads from '../../data/loop-roads.json';

describe('nearestValidPose({ planar })', () => {
  it('a point on the West Seattle Bridge lands on the bridge deck, not on the lower road 14 m away', () => {
    const { enu, corridor, graph } = createCityWorld(roads as unknown as LoopRoadsJson, heights as unknown as LoopHeightsJson);
    const p = enu.toLocal({ lat: 47.5712598, lon: -122.3248052 });
    const planar = corridor.nearestValidPose(p, { planar: true });
    const byHeight = corridor.nearestValidPose(p);
    const off = (q: { x: number; z: number }) => Math.hypot(q.x - p.x, q.z - p.z);
    expect(off(planar.position)).toBeLessThan(3);
    expect(off(byHeight.position)).toBeGreaterThan(10); // the old behaviour, still right for a car with a real height
    expect(planar.position.y).toBeGreaterThan(byHeight.position.y + 3);
    expect(corridor.contains(planar.position)).toBe(true);
    expect(graph.nearestEdge(p, { planar: true }).dist).toBeLessThan(3);
  }, 60_000);
});
