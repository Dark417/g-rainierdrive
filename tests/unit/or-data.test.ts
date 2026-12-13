import { describe, expect, it } from 'vitest';
import { TELEPORTS, cityWorld, game } from '../../src/games/rainier-drive';

describe('Oregon statewide highway network (P8-1)', () => {
  it('stitches OR to WA across Columbia River with all 7 OR teleports and real mountain elevations', () => {
    const { enu, corridor } = cityWorld();
    for (const id of ['portland', 'mtHood', 'columbiaGorge', 'cannonBeach', 'bend', 'craterLake', 'eugene'] as const) {
      const loc = enu.toLocal(TELEPORTS[id]);
      const pose = corridor.nearestValidPose(loc);
      expect(Math.hypot(pose.position.x - loc.x, pose.position.z - loc.z), `${id}`).toBeLessThan(3_000);
    }
    expect(corridor.nearestValidPose(enu.toLocal(TELEPORTS.craterLake)).position.y).toBeGreaterThan(1_700);
    expect(corridor.nearestValidPose(enu.toLocal(TELEPORTS.mtHood)).position.y).toBeGreaterThan(1_100);

    const routeLen = (name: string) => {
      const pts = game.routes[name].map((ll) => enu.toLocal(ll));
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      return len;
    };
    expect(routeLen('portland')).toBeGreaterThan(150_000);
    expect(routeLen('craterLake')).toBeGreaterThan(350_000);
    expect(routeLen('us101Oregon')).toBeGreaterThan(450_000);
  }, 120_000);
});
