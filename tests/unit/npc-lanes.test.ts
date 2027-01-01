// Review PR26 round 2 finding 2: NPC lanes follow the painted cross-section. Real NPC tracks in the slice round the
// Space Needle, on one-way and two-way streets with parking: no car body covers a lane line or reaches into a parking
// strip. Real data, headless.
import { describe, expect, it } from 'vitest';
import { crossSection, isParkingStreet, paintLines } from '../../src/engine/scenery';
import { createTrafficSystem } from '../../src/engine/traffic';
import type { RoadEdge } from '../../src/engine/world';
import { TELEPORTS, TRAFFIC_MODELS, cityWorld } from '../../src/games/rainier-drive';

const { graph, enu } = cityWorld();
const needle = enu.toLocal(TELEPORTS.spaceNeedle);
const END_M = 15; // away from both ends: no turn blend, no junction
const PLAYER_M = 40; // away from the player: no pulling over

/** Plan distance from (x, z) to the middle line of `e`, and how far along it that point is. */
function project(e: RoadEdge, x: number, z: number): { d: number; s: number; length: number } {
  let best = { d: Infinity, s: 0 }, run = 0;
  for (let i = 1; i < e.points.length; i++) {
    const a = e.points[i - 1], b = e.points[i];
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
    const t = L > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (L * L))) : 0;
    const d = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
    if (d < best.d) best = { d, s: run + t * L };
    run += L;
  }
  return { ...best, length: run };
}

/** Five minutes of traffic round a player standing at `at`: what NPCs on the streets checked came closest to. */
function run(at: { x: number; y: number; z: number }) {
  const traffic = createTrafficSystem(graph, { maxVehicles: 36, maxPedestrians: 0, models: TRAFFIC_MODELS });
  const seen = { oneway: 0, twoway: 0, parking: 0 };
  let onLine = { m: Infinity, what: '' }, inStrip = { m: -Infinity, what: '' };
  for (let t = 0; t < 18_000; t++) {
    traffic.step(1 / 60, at, 0, 0);
    if (t % 30 !== 0) continue;
    for (const v of traffic.vehicles()) {
      const e = graph.edges[v.edgeId];
      // two-way streets under 6 m keep their NPCs in the middle (one car at a time)
      if ((!e.oneway && e.width < 6) || Math.hypot(v.position.x - at.x, v.position.z - at.z) < PLAYER_M) continue;
      const p = project(e, v.position.x, v.position.z);
      if (p.s < END_M || p.s > p.length - END_M) continue;
      const cs = crossSection(e), half = v.visualSize[0] / 2;
      const what = `${e.name} ${e.width} m ${e.lanes} lanes${e.oneway ? ' one-way' : ''} at ${p.d.toFixed(2)} m`;
      const lines = paintLines(cs).filter((l) => l.kind !== 'parking');
      const clear = Math.min(Infinity, ...lines.map((l) => Math.abs(p.d - Math.abs(l.d)))) - half; // < 0: the body covers a line
      if (clear < onLine.m) onLine = { m: clear, what };
      if (cs.parking > 0) {
        const into = p.d + half - cs.drive / 2; // > 0: the body is in a parking strip
        if (into > inStrip.m) inStrip = { m: into, what };
        seen.parking++;
      }
      seen[e.oneway ? 'oneway' : 'twoway']++;
    }
  }
  console.log(`samples ${JSON.stringify(seen)}; closest to a line: ${onLine.what}, ${onLine.m.toFixed(2)} m clear; deepest into a strip: ${inStrip.what}, ${inStrip.m.toFixed(2)} m`);
  return { seen, onLine: onLine.m, inStrip: inStrip.m };
}

describe('NPC lanes (review PR26 round 2 finding 2)', () => {
  it('round the Space Needle (two-way streets, some with parking) and downtown (one-way streets with parking): no NPC body covers a lane line or reaches into a parking strip', () => {
    const downtown = graph.edges.find((e) => e.name === 'Union Street' && e.oneway && isParkingStreet(e))!.points[0];
    for (const [at, kind] of [[needle, 'twoway'], [downtown, 'oneway']] as const) {
      const r = run(at);
      expect(r.seen[kind]).toBeGreaterThan(200);
      expect(r.seen.parking).toBeGreaterThan(200);
      expect(r.onLine).toBeGreaterThanOrEqual(0);
      expect(r.inStrip).toBeLessThanOrEqual(0);
    }
  }, 600_000);
});
