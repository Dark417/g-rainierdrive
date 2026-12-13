import { describe, expect, it } from 'vitest';
import { cityWorld, game } from '../../src/games/rainier-drive';

// Review P7 [P1]: the Spokane route turned back on itself at the Bellevue teleport point and the Olympic route
// went 4.7 km out and back on a side road at Quilcene; the autopilot cannot make a U-turn inside the corridor.
describe('long routes have no out-and-back spur', () => {
  it('spokane and olympic never turn more than 150 degrees at one point', () => {
    const { enu } = cityWorld();
    for (const name of ['spokane', 'olympic'] as const) {
      const pts = game.routes[name].map((ll) => enu.toLocal(ll));
      let worst = 0;
      for (let i = 1; i < pts.length - 1; i++) {
        const ax = pts[i].x - pts[i - 1].x, az = pts[i].z - pts[i - 1].z;
        const bx = pts[i + 1].x - pts[i].x, bz = pts[i + 1].z - pts[i].z;
        const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
        if (la < 0.5 || lb < 0.5) continue;
        worst = Math.max(worst, Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb)))));
      }
      expect((worst * 180) / Math.PI, name).toBeLessThan(150);
    }
  }, 180_000);
});
