// Task P2-M: the map maths and road selection (no DOM).
import { describe, expect, it } from 'vitest';
import type { RoadEdge, RoadGraph } from '../../src/engine/world';
import { MAX_ZOOM, ZOOM_WIDTHS, buildMapIndex, edgesInView, mapToWorld, maxTier, roadTier, viewBox, worldToMap, type MapView } from '../../src/games/rainier-drive/minimap';

const view = (heading: number): MapView => ({ cx: 100, cz: -50, scale: 0.5, heading, w: 220, h: 220 });

describe('world <-> map pixels (P2-M)', () => {
  it('round-trips for any heading', () => {
    for (const h of [0, 0.7, Math.PI / 2, 3, -2.2]) {
      const v = view(h);
      const p = worldToMap(v, 321, 77);
      const q = mapToWorld(v, p.x, p.y);
      expect(q.x).toBeCloseTo(321, 6);
      expect(q.z).toBeCloseTo(77, 6);
    }
  });

  it('the car sits in the middle', () => {
    const p = worldToMap(view(1.2), 100, -50);
    expect(p).toEqual({ x: 110, y: 110 });
  });

  it('heading east: a point 100 m ahead (east) is straight above the centre; south is to the right', () => {
    const v = view(Math.PI / 2);
    const ahead = worldToMap(v, 200, -50);
    expect(ahead.x).toBeCloseTo(110, 6);
    expect(ahead.y).toBeCloseTo(110 - 50, 6);
    const south = worldToMap(v, 100, 50); // the car's right-hand side
    expect(south.x).toBeCloseTo(160, 6);
    expect(south.y).toBeCloseTo(110, 6);
  });

  it('heading north: north is up and east is right', () => {
    const v = view(0);
    expect(worldToMap(v, 100, -150).y).toBeCloseTo(60, 6);
    expect(worldToMap(v, 200, -50).x).toBeCloseTo(160, 6);
  });
});

function edge(id: number, highway: string, pts: [number, number][]): RoadEdge {
  return {
    id, from: id, to: id + 1000, points: pts.map(([x, z]) => ({ x, y: 0, z })), length: 1, name: '', ref: '', highway,
    lanes: 2, oneway: false, width: 7, bridge: false, tunnel: false, covered: false, layer: 0,
  };
}

describe('road selection (P2-M)', () => {
  const graph = { edges: [edge(0, 'motorway', [[0, 0], [10, 0]]), edge(1, 'primary', [[0, 5], [10, 5]]), edge(2, 'residential', [[0, 9], [10, 9]]), edge(3, 'secondary_link', [[0, 3], [10, 3]]), edge(4, 'trunk', [[-5000, 400], [5000, 400]])] } as unknown as RoadGraph;
  const index = buildMapIndex(graph);

  it('tiers', () => {
    expect([roadTier('motorway'), roadTier('motorway_link'), roadTier('trunk'), roadTier('primary'), roadTier('secondary_link'), roadTier('service')]).toEqual([0, 0, 1, 1, 2, 3]);
  });

  it('the farthest zoom level shows only motorway, trunk and primary', () => {
    const widest = ZOOM_WIDTHS[0];
    expect(Math.max(...ZOOM_WIDTHS)).toBe(widest);
    expect(maxTier(widest)).toBe(1);
    const box = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
    expect(edgesInView(index, box, maxTier(widest)).map((e) => e.id).sort()).toEqual([0, 1]);
    expect(edgesInView(index, box, maxTier(ZOOM_WIDTHS[MAX_ZOOM])).map((e) => e.id).sort()).toEqual([0, 1, 2, 3]);
  });

  it('draws dimmest roads first', () => {
    const ids = edgesInView(index, { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, 3).map((e) => e.id);
    expect(ids.indexOf(2)).toBeLessThan(ids.indexOf(3));
    expect(ids.indexOf(3)).toBeLessThan(ids.indexOf(1));
    expect(ids.indexOf(1)).toBeLessThan(ids.indexOf(0));
  });

  it('keeps an edge that crosses the view with both end points outside, drops one that misses it', () => {
    const v = { cx: 0, cz: 400, scale: 1, heading: 0.4, w: 220, h: 220 };
    const ids = edgesInView(index, viewBox(v), 3).map((e) => e.id);
    expect(ids).toContain(4);
    expect(ids).not.toContain(0);
  });
});
