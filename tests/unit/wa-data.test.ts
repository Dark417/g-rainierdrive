import { describe, expect, it } from 'vitest';
import { TELEPORTS, cityWorld, game } from '../../src/games/rainier-drive';

describe('WA statewide highway network (P7-2)', () => {
  it('connects all 8 WA teleports and builds bellingham, spokane, and olympic routes', () => {
    const { enu, corridor } = cityWorld();
    for (const id of ['tacoma', 'bellevue', 'olympia', 'spokane', 'bellingham', 'leavenworth', 'mtBaker', 'olympic'] as const) {
      const loc = enu.toLocal(TELEPORTS[id]);
      const pose = corridor.nearestValidPose(loc);
      expect(Math.hypot(pose.position.x - loc.x, pose.position.z - loc.z), `${id}`).toBeLessThan(3_000);
    }

    const routeLen = (name: string) => {
      const pts = game.routes[name].map((ll) => enu.toLocal(ll));
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      return len;
    };
    expect(routeLen('bellingham')).toBeGreaterThan(110_000);
    expect(routeLen('spokane')).toBeGreaterThan(350_000);
    expect(routeLen('olympic')).toBeGreaterThan(300_000);
  }, 90_000);
});
