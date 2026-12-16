// P10-F9-T1: wherever on the map one clicks, the car lands on a road and faces along it, never against a one-way.
import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/engine/core';
import { cityWorld } from '../../src/games/rainier-drive';
import { SPAWN_POSE } from '../../src/games/rainier-drive/physics-scene';

describe('teleport to any point (P10-F9-T1)', () => {
  it('60 random points of WA and OR: on the nearest road, heading along it', () => {
    const { enu, graph, corridor } = cityWorld();
    const rng = createRng(7);
    const ends = new Map<number, number>();
    for (const e of graph.edges) for (const n of [e.from, e.to]) ends.set(n, (ends.get(n) ?? 0) + 1);
    let inner = 0;
    for (let k = 0; k < 60; k++) {
      const ll = { lat: 42.1 + rng() * 6.8, lon: -124.3 + rng() * 7.2 };
      const p = enu.toLocal(ll);
      const pose = corridor.nearestValidPose(p, { planar: true });
      expect(corridor.contains(pose.position, 0.5), JSON.stringify(ll)).toBe(true);
      const road = corridor.surfaceHeight({ ...pose.position, y: pose.position.y - SPAWN_POSE.position.y })!;
      expect(Math.abs(pose.position.y - SPAWN_POSE.position.y - road)).toBeLessThan(0.3);
      const { edge, t, dist } = graph.nearestEdge(p, { planar: true });
      expect(Math.hypot(pose.position.x - p.x, pose.position.z - p.z)).toBeLessThan(dist + 10); // dead ends: pulled in a little
      // direction of the edge where the car stands
      let left = t * edge.length, i = 1;
      for (; i < edge.points.length - 1; i++) {
        const s = Math.hypot(edge.points[i].x - edge.points[i - 1].x, edge.points[i].z - edge.points[i - 1].z);
        if (left <= s) break;
        left -= s;
      }
      const a = edge.points[i - 1], b = edge.points[i];
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      const h = -2 * Math.atan2(pose.rotation.y, pose.rotation.w);
      const along = (Math.sin(h) * (b.x - a.x) - Math.cos(h) * (b.z - a.z)) / L;
      expect(Math.abs(along), JSON.stringify(ll)).toBeGreaterThan(Math.cos((5 * Math.PI) / 180));
      const nearEnd = Math.min(t, 1 - t) * edge.length < 60; // at a dead end the car faces away from the wall
      if (!nearEnd) {
        inner++;
        expect(along, `one-way or drawn direction at ${JSON.stringify(ll)}`).toBeGreaterThan(0);
      }
    }
    expect(inner).toBeGreaterThan(15);
  }, 240_000);
});
