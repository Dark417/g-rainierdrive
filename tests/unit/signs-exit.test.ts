// PR #12 review (P3): exit signs stand only where a car on the mainline can drive into the ramp.
import { describe, expect, it } from 'vitest';
import { createEnu } from '../../src/engine/geo';
import { buildRoadGraph, type LoopRoadsJson } from '../../src/engine/world';
import { ORIGIN, extractRoadSigns } from '../../src/games/rainier-drive';

const enu = createEnu(ORIGIN);
const at = (x: number, z: number): [number, number] => {
  const ll = enu.toLatLon({ x, y: 0, z });
  return [ll.lat, ll.lon];
};
const way = (id: number, name: string, highway: string, nodes: number[]) =>
  ({ id, name, ref: '', highway, lanes: 2, oneway: true, bridge: false, tunnel: false, covered: false, layer: 0, nodes });

describe('exit signs and ramp direction', () => {
  it('signs the off-ramp node and not the on-ramp node', () => {
    // One-way mainline 1 -> 2 -> 3 -> 4 heading north; off-ramp leaves at 2; on-ramp joins at 3.
    const data = {
      meta: {},
      nodes: { 1: at(0, 600), 2: at(0, 300), 3: at(0, -300), 4: at(0, -600), 5: at(150, 100), 6: at(150, -100) },
      ways: [
        way(1, 'SR 518', 'motorway', [1, 2]),
        way(2, 'SR 518', 'motorway', [2, 3]),
        way(3, 'SR 518', 'motorway', [3, 4]),
        way(4, 'Airport Exit', 'motorway_link', [2, 5]),
        way(5, 'Airport Entry', 'motorway_link', [6, 3]),
      ],
    } as unknown as LoopRoadsJson;
    const exits = extractRoadSigns(buildRoadGraph(data, enu)).filter((s) => s.kind === 'exit');
    expect(exits.map((s) => s.id)).toEqual(['exit-2']);
    expect(exits[0].text).toBe('EXIT · Airport Exit');
  });
});
