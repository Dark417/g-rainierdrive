// P10-F6-T3: the gap between the two carriageways of one street is ground the car can cross, with grass or brick on it;
// the median of a motorway stays a wall.
import { afterEach, describe, expect, it } from 'vitest';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { INVARIANTS_P2 } from '../../src/engine/testkit';
import { buildCorridor, type RoadEdge } from '../../src/engine/world';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { CAR_RIDE_HEIGHT } from '../../src/games/rainier-drive/car-visual';
import { SIDEWALK } from '../../src/games/rainier-drive/sidewalk';

type P = { x: number; y: number; z: number };
let physics: PhysicsWorld | null = null;
afterEach(() => { physics?.dispose(); physics = null; });

/** A way straight across from the middle of `e`, to the first carriageway `is` accepts: both middles, and the gap between the road edges. */
function acrossFrom(e: RoadEdge, s: number, others: RoadEdge[]): { from: P; to: P; gap: number; heading: number; ids: number[] } | null {
  const a = e.points[0], b = e.points[e.points.length - 1], L = Math.hypot(b.x - a.x, b.z - a.z);
  if (e.length - L > 0.1) return null;
  const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, from = { x: a.x + ux * s, y: 0, z: a.z + uz * s };
  const k1 = e.points.findIndex((p) => Math.hypot(p.x - a.x, p.z - a.z) >= s), p0 = e.points[k1 - 1], p1 = e.points[k1], s0 = Math.hypot(p0.x - a.x, p0.z - a.z);
  from.y = p0.y + ((p1.y - p0.y) * (s - s0)) / (Math.hypot(p1.x - a.x, p1.z - a.z) - s0);
  let best: { from: P; to: P; gap: number; heading: number; ids: number[] } | null = null;
  for (const f of others) {
    for (let k = 1; k < f.points.length; k++) {
      const c = f.points[k - 1], d = f.points[k], l = Math.hypot(d.x - c.x, d.z - c.z);
      if (((d.x - c.x) * ux + (d.z - c.z) * uz) / l > -0.97) continue;
      const v = -((c.x - from.x) * ux + (c.z - from.z) * uz) / ((d.x - c.x) * ux + (d.z - c.z) * uz);
      if (!(v >= 0 && v <= 1)) continue;
      const to = { x: c.x + v * (d.x - c.x), y: c.y + v * (d.y - c.y), z: c.z + v * (d.z - c.z) };
      const gap = Math.hypot(to.x - from.x, to.z - from.z) - e.width / 2 - f.width / 2;
      if (gap > 0 && (!best || gap < best.gap)) best = { from, to, gap, heading: Math.atan2(to.x - from.x, -(to.z - from.z)), ids: [e.id, f.id] };
    }
  }
  return best;
}
const distTo = (e: RoadEdge, p: P): number => Math.min(...e.points.slice(1).map((b, k) => {
  const a = e.points[k], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
})) - e.width / 2;
const pairsOf = (pick: (e: RoadEdge) => boolean, min: number, max: number, y = 1): { from: P; to: P; gap: number; heading: number; ids: number[]; name: string }[] => {
  const { graph } = cityWorld();
  const es = graph.edges.filter((e) => pick(e) && e.oneway && !e.bridge && !e.tunnel);
  const out = [];
  for (const e of es) {
    for (let s = 25; s < e.length - 25; s += 20) {
      const r = acrossFrom(e, s, es.filter((f) => f !== e));
      if (r && r.gap >= min && r.gap <= max && Math.abs(r.from.y - r.to.y) < y) out.push({ ...r, name: e.name || e.ref });
    }
  }
  return out;
};

describe('medians', () => {
  it('Mercer Street and 1st Avenue South at 15 m/s: on the other carriageway within 3 s, upright, always on the surface', async () => {
    physics = await createPhysicsWorld();
    const scene = await game.scenes.city({ physics, view: null, trafficOff: true } as never); // card B (2026-12-29): crossing the median, not NPCs
    const { corridor, graph } = cityWorld();
    // the strips of two roads 5.6 m apart or less met before this task
    const plain = buildCorridor(graph, { spawnY: 0.6, layered: true, softStrip: { ...SIDEWALK, medians: false } });
    let wide = 0;
    for (const name of ['Mercer Street', '1st Avenue South']) {
      const spots = pairsOf((e) => e.name === name && !SIDEWALK.hard!(e), 2, 9.5);
      expect(spots.length, name).toBeGreaterThan(2);
      let n = 0;
      for (const w of spots) {
        const mid = { x: (w.from.x + w.to.x) / 2, y: (w.from.y + w.to.y) / 2 + 0.5, z: (w.from.z + w.to.z) / 2 };
        if (graph.edgesNear(mid.x, mid.z, mid.x, mid.z).some((e) => SIDEWALK.hard!(e) && distTo(e, mid) < w.gap / 2 + 2)) continue; // a ramp between them
        if (corridor.edgeGroup[w.ids[0]] !== corridor.edgeGroup[w.ids[1]]) continue; // two surfaces (Mercer Street at Taylor Avenue, beside a third, lower carriageway)
        if (Math.abs(w.from.y - w.to.y) > 0.2 * (10.6 - w.gap)) continue; // one of them lies too high above the other (Mercer Street at Fairview: 1.6 m)
        n++;
        if (!plain.contains(mid)) wide++;
        // at the car's ride height: at 0.75 m the body's floor touched the road and, at 15 m/s on a road rising 0.4%, it
        // dug in and tipped the car (upright 0.943, Fix #26)
        scene.active.spawn({ position: { ...w.from, y: corridor.surfaceHeight({ ...w.from, y: w.from.y + 0.5 })! + CAR_RIDE_HEIGHT }, rotation: { x: 0, y: Math.sin(-w.heading / 2), z: 0, w: Math.cos(-w.heading / 2) } }, 15);
        const D = Math.hypot(w.to.x - w.from.x, w.to.z - w.from.z), run = {};
        let at = -1, low = 1;
        for (let tick = 0; tick < 180 && at < 0; tick++) {
          scene.step({ throttle: 0.5, brake: 0, steer: 0, handbrake: 0 });
          const s = scene.active.state(), p = s.pose.position;
          low = Math.min(low, s.upright);
          for (const inv of INVARIANTS_P2) {
            const bad = inv.check({ tick, state: s, constraint: scene.constraint, topSpeed: 30, run });
            if (bad) expect.fail(`${name}, gap ${w.gap.toFixed(1)} m at ${mid.x.toFixed(0)}, ${mid.z.toFixed(0)}: ${bad}`);
          }
          if (((p.x - w.from.x) * (w.to.x - w.from.x) + (p.z - w.from.z) * (w.to.z - w.from.z)) / D >= D - 0.5) at = tick;
        }
        expect(at, `${name}, gap ${w.gap.toFixed(1)} m, ${w.from.y.toFixed(2)} to ${w.to.y.toFixed(2)} at ${mid.x.toFixed(0)}, ${mid.z.toFixed(0)}: never across`).toBeGreaterThan(0);
        expect(low).toBeGreaterThan(0.95);
      }
      expect(n, name).toBeGreaterThan(2);
      console.log(`${name}: ${n} crossings, gaps ${Math.min(...spots.map((s) => s.gap)).toFixed(1)} to ${Math.max(...spots.map((s) => s.gap)).toFixed(1)} m`);
    }
    expect(wide).toBeGreaterThan(2); // some of them were walls before
    scene.dispose();
  }, 120_000);

  it('a motorway keeps its median as it is', () => {
    const { corridor, graph } = cityWorld();
    const plain = buildCorridor(graph, { spawnY: 0.6, layered: true });
    let walls = 0;
    const spots = pairsOf((e) => e.highway === 'motorway' && e.points.every((p) => Math.abs(p.x) < 4000 && Math.abs(p.z) < 12_000), 1.5, 10, 3);
    expect(spots.length).toBeGreaterThan(10);
    for (const w of spots) {
      const mid = { x: (w.from.x + w.to.x) / 2, y: (w.from.y + w.to.y) / 2 + 0.5, z: (w.from.z + w.to.z) / 2 };
      if (!plain.contains(mid)) walls++;
      expect(corridor.contains(mid), `${mid.x.toFixed(0)}, ${mid.z.toFixed(0)}, gap ${w.gap.toFixed(1)}`).toBe(plain.contains(mid));
    }
    expect(walls).toBeGreaterThan(10);
  });

  it('is drawn: grass where it is wide, brick where it is narrow, at the height of the ground under it, never on a road', () => {
    const { corridor } = cityWorld();
    let grass = 0, brick = 0;
    for (const [ci, cj] of [[0, -1], [0, 1]]) {
      const { median } = corridor.region!(ci, cj)!;
      const { positions: P, indices: I, grassIndices } = median!;
      for (let t = 0; t < I.length; t += 3) {
        const p = { x: 0, y: 0, z: 0 };
        for (const v of [I[t], I[t + 1], I[t + 2]]) { p.x += P[v * 3] / 3; p.y += P[v * 3 + 1] / 3; p.z += P[v * 3 + 2] / 3; }
        expect(corridor.onRoad!(p), `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(false);
        expect(Math.abs(corridor.surfaceHeight({ ...p, y: p.y + 0.3 })! - p.y)).toBeLessThan(0.15);
        const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
        const area = ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2])) / 2;
        expect(area).toBeGreaterThanOrEqual(0); // facing up
        if (t < grassIndices) grass += area; else brick += area;
      }
    }
    console.log(`grass ${grass.toFixed(0)} m2, brick ${brick.toFixed(0)} m2`);
    expect(grass).toBeGreaterThan(1000);
    expect(brick).toBeGreaterThan(300);
  });
});
