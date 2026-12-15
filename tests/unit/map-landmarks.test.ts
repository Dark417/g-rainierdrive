// P10-F9-T2: the landmark list, and which icons and names a crowded map shows.
import { describe, expect, it } from 'vitest';
import { cityWorld } from '../../src/games/rainier-drive';
import { ICON_GAP_PX, MAP_LANDMARKS, layoutMarkers, markerAt } from '../../src/games/rainier-drive/map-landmarks';

const item = (name: string, x: number, y: number) => ({ item: { name }, x, y });
const area = { w: 800, h: 600 };
const width = (n: string): number => n.length * 7;

describe('landmark list', () => {
  it('at least 25 places, unique ids, each with a short text', () => {
    expect(MAP_LANDMARKS.length).toBeGreaterThanOrEqual(25);
    expect(new Set(MAP_LANDMARKS.map((l) => l.id)).size).toBe(MAP_LANDMARKS.length);
    for (const l of MAP_LANDMARKS) {
      expect(l.text.length, l.id).toBeGreaterThan(40);
      expect(l.text.length, l.id).toBeLessThan(260);
    }
  });

  it('every place has a road within 1.5 km to drive to', () => {
    const { enu, graph } = cityWorld();
    const far = MAP_LANDMARKS.map((l) => ({ id: l.id, d: Math.round(graph.nearestEdge(enu.toLocal(l), { planar: true }).dist) })).filter((l) => l.d > 1500);
    expect(far).toEqual([]);
  }, 60_000);
});

describe('layout on the map', () => {
  it('drops an icon on top of an earlier one, and everything outside the map', () => {
    const m = layoutMarkers([item('a', 100, 100), item('b', 100 + ICON_GAP_PX - 1, 100), item('c', 100, 100 + ICON_GAP_PX + 1), item('d', -5, 50), item('e', 801, 50)], area, null);
    expect(m.map((k) => k.item.name)).toEqual(['a', 'c']);
    expect(m.every((k) => !k.label)).toBe(true);
  });

  it('never writes a name over another name or icon, nor past the right edge; the earlier name stays', () => {
    const m = layoutMarkers([item('first name', 100, 100), item('second', 130, 110), item('third', 100, 300), item('near edge', 790, 400)], area, width);
    expect(m.length).toBe(4);
    expect(m.filter((k) => k.label).map((k) => k.item.name)).toEqual(['second', 'third']); // 'first name' would run over the icon of 'second'
    const n = layoutMarkers([item('long first name', 100, 100), item('x', 60, 112)], area, () => 80);
    expect(n.map((k) => k.label)).toEqual([true, false]); // x's name would cross the first icon and name
  });

  it('a click finds the nearest marker within reach', () => {
    const m = layoutMarkers([item('a', 100, 100), item('b', 115, 100)], area, null);
    expect(markerAt(m, 109, 100)?.name).toBe('b');
    expect(markerAt(m, 103, 103)?.name).toBe('a');
    expect(markerAt(m, 100, 130)).toBeNull();
  });
});
