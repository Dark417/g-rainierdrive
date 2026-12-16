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

  // Review PR #16 finding 2.
  it('at the end of a one-way road the car still looks the way one drives there, with road ahead of it', () => {
    const { enu, graph, corridor } = cityWorld();
    /** How far the car looks along the direction of the road it stands on, -1..1. */
    const along = (p: { x: number; y: number; z: number }) => {
      const pose = corridor.nearestValidPose(p, { planar: true }), { edge } = graph.nearestEdge(pose.position, { planar: true });
      let best = Infinity, dir = 0;
      const h = -2 * Math.atan2(pose.rotation.y, pose.rotation.w);
      for (let i = 1; i < edge.points.length; i++) {
        const a = edge.points[i - 1], b = edge.points[i], L2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
        if (L2 === 0) continue;
        const t = Math.max(0, Math.min(1, ((pose.position.x - a.x) * (b.x - a.x) + (pose.position.z - a.z) * (b.z - a.z)) / L2));
        const d = Math.hypot(pose.position.x - a.x - t * (b.x - a.x), pose.position.z - a.z - t * (b.z - a.z));
        if (d < best) { best = d; dir = (Math.sin(h) * (b.x - a.x) - Math.cos(h) * (b.z - a.z)) / Math.sqrt(L2); }
      }
      return { dir, oneway: edge.oneway, pose };
    };
    const ramp = along(enu.toLocal({ lat: 47.571687, lon: -122.324765 })); // an I-5 ramp
    expect(ramp.oneway).toBe(true);
    expect(ramp.dir).toBeGreaterThan(0.9);
    const degree = new Map<number, number>();
    for (const e of graph.edges) for (const n of [e.from, e.to]) degree.set(n, (degree.get(n) ?? 0) + 1);
    let n = 0;
    for (const e of graph.edges) {
      if (!e.oneway || degree.get(e.to) !== 1 || Math.hypot(e.points[0].x, e.points[0].z) > 8000 || n >= 40) continue;
      const end = e.points[e.points.length - 1], a = along(end);
      if (!a.oneway) continue;
      n++;
      expect(a.dir, `${e.name || e.highway} at ${end.x.toFixed(0)}, ${end.z.toFixed(0)}`).toBeGreaterThan(0.9);
      if (e.length > 30) expect(Math.hypot(a.pose.position.x - end.x, a.pose.position.z - end.z)).toBeGreaterThan(15);
    }
    expect(n).toBeGreaterThan(3);
  }, 120_000);
});
