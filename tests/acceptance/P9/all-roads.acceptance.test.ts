// Locked P9 headless acceptance test (F10.6, F10.7, Roadmap P9).
// Verifies:
// 1. Local city street grids (Portland, Tacoma, Spokane) + rural roads merged into cityWorld().
// 2. Urban pedestrians spawn in Portland, Tacoma, and Spokane (not just Seattle), and 0 on motorways.
// 3. Place-name search finds cities, landmarks, and street names across WA & OR.
// 4. Random segment health-check (200 sampled segments across WA+OR) drives cleanly with 0 failures.
// 5. 1-hour simulated endurance drive (216,000 ticks) completes with 0 violations, bounded chunks, and stable memory.
import { describe, expect, it } from 'vitest';
import { createPhysicsWorld } from '../../../src/engine/sim';
import { INVARIANTS_P2, followRoute } from '../../../src/engine/testkit';
import { createPedestrianTraffic } from '../../../src/engine/traffic';
import { createCityScene, cityWorld, searchPlaces, TELEPORTS } from '../../../src/games/rainier-drive';
import { runRoadHealthCheck } from '../../../tools/health-check';

const DT = 1 / 60;

describe('P9 all-roads acceptance', () => {
  it('merges dense city street grids for Portland, Tacoma & Spokane and spawns urban pedestrians in all three', () => {
    const world = cityWorld();

    // Count non-highway urban edges within 2.5 km of Portland, Tacoma, and Spokane centers.
    const cities = [
      { name: 'Portland', loc: TELEPORTS.portland },
      { name: 'Tacoma', loc: TELEPORTS.tacoma },
      { name: 'Spokane', loc: TELEPORTS.spokane },
    ];
    const peds = createPedestrianTraffic(world.graph, { seed: 9001, maxPedestrians: 24 });

    for (const c of cities) {
      const p = world.enu.toLocal(c.loc);
      let urbanCount = 0;
      for (const e of world.graph.edges) {
        if (e.highway === 'motorway' || e.highway === 'motorway_link' || e.highway === 'trunk' || e.highway === 'trunk_link') continue;
        const mid = e.points[Math.floor(e.points.length / 2)];
        if (Math.hypot(mid.x - p.x, mid.z - p.z) < 2500) urbanCount++;
      }
      expect(urbanCount, `${c.name} should have dense urban streets (>= 12 edges within 2.5 km)`).toBeGreaterThanOrEqual(12);

      // Step pedestrians around each city center and verify urban sidewalks populate.
      peds.reset();
      for (let i = 0; i < 60; i++) peds.step(0.1, p);
      expect(peds.pedestrians().length, `${c.name} should spawn urban pedestrians`).toBeGreaterThanOrEqual(4);
      for (const ped of peds.pedestrians()) {
        const edge = world.graph.edges[ped.edgeId];
        expect(['motorway', 'motorway_link', 'trunk', 'trunk_link']).not.toContain(edge.highway);
      }
    }
  }, 120_000);

  it('searches WA & OR places and street names beyond preset teleports', () => {
    const world = cityWorld();
    const astoria = searchPlaces('Astoria', world.graph, world.enu);
    expect(astoria.length).toBeGreaterThan(0);
    expect(astoria[0].name.toLowerCase()).toContain('astoria');

    const yakima = searchPlaces('Yakima', world.graph, world.enu);
    expect(yakima.length).toBeGreaterThan(0);

    const hoodRiver = searchPlaces('Hood River', world.graph, world.enu);
    expect(hoodRiver.length).toBeGreaterThan(0);

    const street = searchPlaces('Burnside', world.graph, world.enu);
    expect(street.length).toBeGreaterThan(0);
  }, 120_000);

  it('passes random 200-segment full-map health check with 0 broken segments', async () => {
    const world = cityWorld();
    const res = await runRoadHealthCheck(world, { samples: 200, seed: 20261213, driveTicks: 45 });
    expect(res.tested).toBe(200);
    expect(res.failed, `Broken segments: ${JSON.stringify(res.failures.slice(0, 5))}`).toBe(0);
  }, 300_000);

  it('survives a 1-hour simulated endurance drive (216,000 ticks) with 0 violations and bounded chunks/memory', async () => {
    const world = cityWorld();
    const physics = await createPhysicsWorld();
    const loopPts = [
      TELEPORTS.spaceNeedle,
      { lat: 47.6198, lon: -122.3478 },
      TELEPORTS.seatac,
      TELEPORTS.spaceNeedle,
    ];
    // Build a closed multi-lap route on the Seattle loop so the car drives continuously for 1 full hour.
    // graph.route() gives node ids: expand each pair of nodes to its edge's polyline, as buildPointRoute does
    // (the shortest edge between the two nodes, in its allowed direction)
    const edgePts = new Map<string, { len: number; pts: { x: number; y: number; z: number }[] }>();
    const put = (k: string, len: number, pts: { x: number; y: number; z: number }[]): void => {
      const old = edgePts.get(k);
      if (!old || len < old.len) edgePts.set(k, { len, pts });
    };
    for (const e of world.graph.edges) {
      put(`${e.from},${e.to}`, e.length, e.points);
      if (!e.oneway) put(`${e.to},${e.from}`, e.length, [...e.points].reverse());
    }
    const routePts: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < loopPts.length - 1; i++) {
      const a = world.graph.nearestNode(world.enu.toLocal(loopPts[i]));
      const b = world.graph.nearestNode(world.enu.toLocal(loopPts[i + 1]));
      const seg = world.graph.route(a, b);
      for (let k = 1; k < seg.length; k++) for (const pt of edgePts.get(`${seg[k - 1]},${seg[k]}`)?.pts ?? []) routePts.push(pt);
    }
    expect(routePts.length).toBeGreaterThan(100);

    const scene = await createCityScene(world, TELEPORTS, [])({ physics, view: null, tilesOff: true });
    // Spawn at the route start (routePts[0]), facing routePts[1] (card "P9 endurance spawn" = A, user 2026-12-13).
    const start = world.corridor.nearestValidPose(routePts[0]);
    const h0 = Math.atan2(routePts[1].x - routePts[0].x, -(routePts[1].z - routePts[0].z));
    scene.active.spawn({ position: start.position, rotation: { x: 0, y: Math.sin(-h0 / 2), z: 0, w: Math.cos(-h0 / 2) } });

    let bot = followRoute(routePts, { cruise: 22 });
    const TOTAL_TICKS = 3600 * 60; // 1 hour at 60 Hz
    const heapStart = process.memoryUsage().heapUsed;
    let maxChunks = 0;
    let totalDist = 0;
    let prev = { ...scene.active.state().pose.position };
    // Every tick: INVARIANTS_P2 on the real car state, as in P6 (card "P9 endurance invariants" = A, user 2026-12-14)
    let run = {};
    const violations: { id: string; tick: number; detail: string }[] = [];

    for (let t = 0; t < TOTAL_TICKS; t++) {
      const st = scene.active.state();
      const input = bot(st, t);
      scene.step(input);
      const next = scene.active.state();
      for (const inv of INVARIANTS_P2) {
        const detail = inv.check({
          tick: t,
          state: next as never,
          constraint: scene.constraint as never,
          topSpeed: scene.active.topSpeed,
          input,
          bot,
          run,
        });
        if (detail !== null) violations.push({ id: inv.id, tick: t, detail });
      }
      if (violations.length > 0) break;
      if (t % 600 === 0) {
        const cur = scene.active.state().pose.position;
        expect(Number.isFinite(cur.x) && Number.isFinite(cur.y) && Number.isFinite(cur.z)).toBe(true);
        totalDist += Math.hypot(cur.x - prev.x, cur.z - prev.z);
        prev = { ...cur };
        const stats = scene.chunkStats?.();
        if (stats && stats.loaded > maxChunks) maxChunks = stats.loaded;
      }
      // Restart the route loop whenever the bot nears the end so it keeps driving for the full hour.
      // The new lap begins at the car (the route is closed), with fresh invariant run state.
      if (bot.progress() > 0.96) {
        bot = followRoute(routePts, { cruise: 22, start: scene.active.state().pose.position });
        run = {};
      }
    }

    expect(violations, `violations: ${JSON.stringify(violations.slice(0, 3))}`).toEqual([]);
    const heapEnd = process.memoryUsage().heapUsed;
    const heapGrowthMb = (heapEnd - heapStart) / (1024 * 1024);
    expect(totalDist).toBeGreaterThan(30_000); // > 30 km driven over 1 hour
    expect(maxChunks).toBeLessThan(40);
    expect(heapGrowthMb).toBeLessThan(250);
  }, 600_000);
});
