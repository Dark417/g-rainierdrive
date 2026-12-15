// Tasks P3-4: unit tests for intersection street signs and highway exit sign extraction.
import { describe, expect, it } from 'vitest';
import { TELEPORTS, cityWorld, extractRoadSigns, nearbySigns, roadWorld, type TeleportId } from '../../src/games/rainier-drive';

describe('road signs extraction (P3-4, F6.4)', () => {
  it('extracts both street intersection signs and highway exit signs from the real road graph', () => {
    const { graph } = roadWorld();
    const signs = extractRoadSigns(graph);
    const streets = signs.filter((s) => s.kind === 'street');
    const exits = signs.filter((s) => s.kind === 'exit');

    expect(streets.length).toBeGreaterThan(100);
    expect(exits.length).toBeGreaterThan(20);
    for (const s of signs) {
      expect(s.text.trim().length).toBeGreaterThan(0);
      expect(Number.isFinite(s.x + s.y + s.z + s.heading)).toBe(true);
    }
    expect(exits.some((e) => e.text.startsWith('EXIT · '))).toBe(true);
  });

  it('places readable signs within 250 m of every launch teleport spot in cityWorld', () => {
    const { enu, graph, corridor } = cityWorld();
    const signs = extractRoadSigns(graph);
    const spots: TeleportId[] = ['spaceNeedle', 'pikePlace', 'stadiums', 'seatac', 'i5'];
    for (const id of spots) {
      const pose = corridor.nearestValidPose(enu.toLocal(TELEPORTS[id]));
      const near = nearbySigns(signs, pose.position, 250);
      expect(near.length, `expected >= 1 sign within 250 m of ${id}`).toBeGreaterThanOrEqual(1);
    }
  }, 60_000);
});
