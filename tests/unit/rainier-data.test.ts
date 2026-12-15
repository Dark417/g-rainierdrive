import { describe, expect, it } from 'vitest';
import { TELEPORTS, cityWorld, game } from '../../src/games/rainier-drive';

describe('SeaTac -> Mt. Rainier Paradise data (P6-1)', () => {
  it('connects SeaTac to Paradise in cityWorld with real elevation > 1,400 m and > 100 km length', () => {
    const { enu, corridor } = cityWorld();
    const route = game.routes.rainier;
    expect(route.length).toBeGreaterThan(200);
    const pts = route.map((ll) => enu.toLocal(ll));
    let len = 0;
    let maxH = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      const h = corridor.surfaceHeight(pts[i]);
      expect(h).not.toBeNull();
      if (h! > maxH) maxH = h!;
    }
    expect(len).toBeGreaterThan(100_000);
    expect(maxH).toBeGreaterThan(1_400);
    const pEnd = enu.toLocal(TELEPORTS.paradise);
    expect(Math.hypot(pts[pts.length - 1].x - pEnd.x, pts[pts.length - 1].z - pEnd.z)).toBeLessThan(500);
  }, 60_000);
});
