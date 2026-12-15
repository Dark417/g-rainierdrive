// Tasks P9-4: Full-map random-segment road health check across WA + OR.
// Randomly samples N road edges, teleports a real physics vehicle onto each segment, drives forward briefly,
// and flags any broken road (NaN, out-of-corridor, falling through surface, or stuck immediately).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRng } from '../src/engine/core';
import { createPhysicsWorld } from '../src/engine/sim';
import { SPAWN_POSE, createCityScene, cityWorld, TELEPORTS, type RoadWorld } from '../src/games/rainier-drive';

export interface HealthCheckOptions {
  samples?: number;
  seed?: number;
  driveTicks?: number;
}

export interface HealthCheckFailure {
  edgeId: number;
  roadName: string;
  highway: string;
  lat: number;
  lon: number;
  reason: string;
}

export interface HealthCheckResult {
  tested: number;
  passed: number;
  failed: number;
  failures: HealthCheckFailure[];
}

export async function runRoadHealthCheck(world: RoadWorld, opts: HealthCheckOptions = {}): Promise<HealthCheckResult> {
  const samples = opts.samples ?? 200;
  if (!Number.isInteger(samples) || samples < 1) throw new Error(`health check: samples must be a whole number from 1 up, got ${samples}`);
  const seed = opts.seed ?? 20261213;
  const driveTicks = opts.driveTicks ?? 45;
  const rng = createRng(seed);

  // Pick drivable candidate edges >= 25 m long
  const candidates = world.graph.edges.filter((e) => e.length >= 25 && e.points.length >= 2);
  const picked: typeof candidates = [];
  const used = new Set<number>();
  const target = Math.min(samples, candidates.length);
  while (picked.length < target) {
    const idx = Math.floor(rng() * candidates.length);
    if (used.has(idx)) continue;
    used.add(idx);
    picked.push(candidates[idx]);
  }

  const physics = await createPhysicsWorld();
  const scene = await createCityScene(world, TELEPORTS, [])({ physics, view: null, tilesOff: true });
  const failures: HealthCheckFailure[] = [];

  for (const edge of picked) {
    // Start on the sampled edge itself (its middle point, facing along it): nearestValidPose would search the whole
    // network again and can answer with another edge where roads overlap or share a node.
    const k = Math.min(edge.points.length - 2, Math.max(0, Math.floor(edge.points.length / 2) - 1));
    const a = edge.points[k], b = edge.points[k + 1];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
    const ll = world.enu.toLatLon(mid);
    const heading = Math.atan2(b.x - a.x, -(b.z - a.z));
    const surface = world.corridor.surfaceHeight(mid) ?? mid.y;
    scene.active.spawn({
      position: { x: mid.x, y: surface + SPAWN_POSE.position.y, z: mid.z },
      rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) },
    });
    const startPos = { ...scene.active.state().pose.position };
    if (!Number.isFinite(startPos.x) || !Number.isFinite(startPos.y) || !Number.isFinite(startPos.z)) {
      failures.push({ edgeId: edge.id, roadName: edge.name || '(unnamed)', highway: edge.highway, lat: ll.lat, lon: ll.lon, reason: 'non-finite spawn' });
      continue;
    }

    let badReason = '';
    for (let t = 0; t < driveTicks; t++) {
      scene.step({ throttle: 0.65, brake: 0, steer: 0, handbrake: 0 });
      const st = scene.active.state();
      const pos = st.pose.position;
      if (!Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) {
        badReason = `non-finite pose at tick ${t}`;
        break;
      }
      if (pos.y < startPos.y - 8) {
        badReason = `fell through surface (dy=${(pos.y - startPos.y).toFixed(1)} m) at tick ${t}`;
        break;
      }
    }

    if (!badReason) {
      const endSt = scene.active.state();
      const endPos = endSt.pose.position;
      const moved = Math.hypot(endPos.x - startPos.x, endPos.z - startPos.z);
      if (!world.corridor.contains(endPos)) {
        badReason = 'left road corridor';
      } else if (moved < 0.25 && Math.abs(endSt.speed) < 0.25) {
        badReason = `stuck on spawn (moved=${moved.toFixed(2)} m, speed=${endSt.speed.toFixed(2)} m/s)`;
      }
    }

    if (badReason) {
      failures.push({
        edgeId: edge.id,
        roadName: edge.name || '(unnamed)',
        highway: edge.highway,
        lat: Number(ll.lat.toFixed(5)),
        lon: Number(ll.lon.toFixed(5)),
        reason: badReason,
      });
    }
  }

  return {
    tested: picked.length,
    passed: picked.length - failures.length,
    failed: failures.length,
    failures,
  };
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const raw = process.env.RD_HEALTH_SAMPLES ?? '200';
  const samples = /^\d+$/.test(raw.trim()) ? Number(raw) : NaN;
  if (!Number.isInteger(samples) || samples < 1) {
    console.error(`RD_HEALTH_SAMPLES must be a whole number from 1 up (got "${raw}")`);
    process.exit(2);
  }
  const world = cityWorld();
  runRoadHealthCheck(world, { samples }).then((res) => {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const dir = resolve(root, 'reports', 'health-check');
    mkdirSync(dir, { recursive: true });
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outPath = resolve(dir, `${ts}.md`);
    const lines = [
      `# Road Network Health Check (${ts})`,
      '',
      `- Tested segments: ${res.tested}`,
      `- Passed: ${res.passed}`,
      `- Failed: ${res.failed}`,
      '',
    ];
    if (res.failures.length > 0) {
      lines.push('## Failures', '', '| Edge | Road | Highway | Lat, Lon | Reason |', '|---|---|---|---|---|');
      for (const f of res.failures) {
        lines.push(`| ${f.edgeId} | ${f.roadName} | ${f.highway} | ${f.lat}, ${f.lon} | ${f.reason} |`);
      }
    }
    writeFileSync(outPath, lines.join('\n') + '\n');
    console.log(`Health check: ${res.passed}/${res.tested} passed, ${res.failed} failed. Report: ${outPath}`);
    process.exit(res.failed === 0 && res.tested > 0 ? 0 : 1);
  }).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
