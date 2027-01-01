// P10-F1-T2: off-road areas join the city corridor. The car leaves the road into three named areas of data/areas.json
// (two Seattle Center lots and a Downtown one), drives a circle there and comes back onto the road, with 0 invariant
// violations: `in-corridor` and `on-surface` count the areas as inside. No SeaTac lot joins (each one touches a ramp or
// no road), and the Crater Lake viewpoint joins but its road runs through it: no room there for a circle off the road.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { INVARIANTS_P2, followRoute } from '../../src/engine/testkit';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { AREAS } from '../../src/games/rainier-drive/roads';
import { SIDEWALK } from '../../src/games/rainier-drive/sidewalk';

// Diamond Parking, U-Park System #001, U-Park System #090
const AREA_IDS = { seattleCenter: 243503391, downtown: 240457611, 'seattleCenter 2': 239699013 };
const CRATER_LAKE = 152423539;

let world: PhysicsWorld;
let scene: Scene;
beforeAll(async () => {
  world = await createPhysicsWorld();
  scene = await game.scenes.city({ physics: world, view: null } as never);
}, 300_000);
afterAll(() => world?.dispose());

const ringOf = (id: number): Vec3[] => {
  const { enu } = cityWorld();
  return AREAS.find((a) => a.id === id)!.ring.map(([lat, lon]) => enu.toLocal({ lat, lon }));
};
function inRing(r: Vec3[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) odd = !odd;
  }
  return odd;
}
function toRing(r: Vec3[], x: number, z: number): number {
  let d = Infinity;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const s = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    d = Math.min(d, Math.hypot(x - a.x - s * dx, z - a.z - s * dz));
  }
  return d;
}

describe('off-road areas (P10-F1-T2)', () => {
  it('joins the areas of the drive and Crater Lake, and leaves out the ones no street reaches', () => {
    const groups = cityWorld().corridor.areaGroups!;
    expect(groups).toHaveLength(AREAS.length);
    for (const id of [...Object.values(AREA_IDS), CRATER_LAKE]) expect(groups[AREAS.findIndex((a) => a.id === id)]).not.toBeNull();
    // Park N' Fly at SeaTac: no road or sidewalk reaches its outline
    expect(groups[AREAS.findIndex((a) => a.id === 276643612)]).toBeNull();
    const joined = groups.filter((g) => g !== null).length;
    console.log(`areas joined: ${joined} of ${AREAS.length}`);
    expect(joined).toBeGreaterThanOrEqual(3);
  });

  for (const [zone, id] of Object.entries(AREA_IDS)) {
    it(`drives into ${zone} area ${id} and back onto the road, 0 violations`, () => {
      const { corridor, graph, enu } = cityWorld();
      const ring = ringOf(id);
      // where the car may be: on a surface, at least 1.3 m from every wall
      const free = (x: number, z: number): boolean => {
        const h = corridor.surfaceHeight({ x, y: 5_000, z });
        return h !== null && corridor.contains({ x, y: h + 0.5, z }, 1.3);
      };
      const freeLine = (a: { x: number; z: number }, b: { x: number; z: number }): boolean => {
        const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
        for (let k = 0; k <= n; k++) if (!free(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false;
        return true;
      };
      /** How far (x, z) lies beyond the nearest road's sidewalk. */
      const offRoad = (x: number, z: number): number => {
        const n = graph.nearestEdge({ x, y: 0, z }, { planar: true });
        return n.dist - n.edge.width / 2 - SIDEWALK.width;
      };
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      const inner: { x: number; z: number; edge: number; road: number }[] = []; // 1 m grid inside the outline
      for (let x = Math.ceil(x0); x <= x1; x++) for (let z = Math.ceil(z0); z <= z1; z++) {
        if (inRing(ring, x, z)) inner.push({ x, z, edge: toRing(ring, x, z), road: offRoad(x, z) });
      }
      // the circle's centre: the point farthest from both the outline and the roads with their sidewalks
      const c = inner.reduce((b, q) => (Math.min(q.edge, q.road) > Math.min(b.edge, b.road) ? q : b));
      const radius = Math.min(8, Math.min(c.edge, c.road) - 3.5);
      expect(radius).toBeGreaterThan(4);
      const circleAt = (from: { x: number; z: number }): Vec3[] => {
        const a0 = Math.atan2(from.z - c.z, from.x - c.x);
        return Array.from({ length: 25 }, (_, k): Vec3 => {
          const a = a0 + (k / 24) * 2 * Math.PI;
          return { x: c.x + radius * Math.cos(a), y: 0, z: c.z + radius * Math.sin(a) };
        });
      };
      // the way in: the point 2.5 m inside the outline nearest a road from which a straight line reaches it, then the circle
      let route: Vec3[] | null = null, leave: Vec3 = { x: 0, y: 0, z: 0 }, back: Vec3 = leave, enter: Vec3 = leave;
      for (const d of inner.filter((q) => q.edge >= 2.5).sort((p, q) => p.road - q.road)) {
        const near = graph.nearestEdge({ x: d.x, y: 0, z: d.z }, { planar: true });
        const along = (s: number): Vec3 => {
          const pts = near.edge.points;
          let left = Math.max(0, Math.min(near.edge.length, s));
          for (let k = 1; k < pts.length; k++) {
            const L = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
            if (left <= L || k === pts.length - 1) { const t = L === 0 ? 0 : Math.min(1, left / L); return { x: pts[k - 1].x + t * (pts[k].x - pts[k - 1].x), y: 0, z: pts[k - 1].z + t * (pts[k].z - pts[k - 1].z) }; }
            left -= L;
          }
          return pts[pts.length - 1];
        };
        const s0 = near.t * near.edge.length;
        const ahead = near.edge.length - s0 >= s0 ? 1 : -1; // on along the longer side of the edge
        enter = along(s0); leave = along(s0 + ahead * 30); back = along(s0 - ahead * 30);
        const circle = circleAt(d);
        const legs = [back, enter, d, ...circle, d, enter, leave];
        if (legs.every((p, k) => k === 0 || freeLine(legs[k - 1], p))) { route = legs.map((p) => ({ x: p.x, y: 0, z: p.z })); break; }
      }
      expect(route).not.toBeNull();

      // the circle lies off the road and its sidewalk, so only the area holds it
      const centre = { x: c.x, y: corridor.surfaceHeight({ x: c.x, y: 5_000, z: c.z })!, z: c.z };
      expect(corridor.contains({ ...centre, y: centre.y + 0.5 })).toBe(true);
      expect(corridor.onRoad!(centre)).toBe(false);
      expect(c.road).toBeGreaterThan(radius + 3);

      const start = corridor.nearestValidPose(back, { planar: true });
      const fwd = { x: enter.x - back.x, z: enter.z - back.z };
      const heading = Math.atan2(fwd.x, -fwd.z);
      scene.active.spawn({ position: start.position, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } }, 0);
      scene.refresh!();
      const bot = followRoute(route!, { cruise: 8 });
      const run = {};
      let bad: string | null = null, inArea = 0, deepest = 0;
      let tick = 0;
      for (; tick < 60 * 120 && bot.progress() < 1 && !bad; tick++) {
        const input = bot(scene.active.state(), tick);
        scene.step(input);
        const state = scene.active.state();
        for (const inv of INVARIANTS_P2) {
          const detail = inv.check({ tick, state, constraint: scene.constraint!, topSpeed: scene.active.topSpeed, input, bot, run });
          if (detail !== null) bad = `${inv.id} at tick ${tick}, ${JSON.stringify(enu.toLatLon(state.pose.position))}: ${detail}`;
        }
        const p = state.pose.position;
        if (inRing(ring, p.x, p.z) && !corridor.onRoad!(p)) { inArea++; deepest = Math.max(deepest, toRing(ring, p.x, p.z)); }
      }
      const end = scene.active.state().pose.position;
      console.log(`${zone} ${id}: ${(tick / 60).toFixed(0)} s, ${(inArea / 60).toFixed(0)} s in the area, up to ${deepest.toFixed(1)} m inside its outline, circle r ${radius.toFixed(1)} m`);
      expect(bad).toBeNull();
      expect(bot.progress()).toBe(1);
      expect(inArea).toBeGreaterThan(5 * 60); // seconds off the road, inside the area
      expect(deepest).toBeGreaterThan(3); // m inside its outline
      expect(corridor.onRoad!(end)).toBe(true);
      expect(Math.hypot(end.x - leave.x, end.z - leave.z)).toBeLessThan(5);
    }, 300_000);
  }
});
