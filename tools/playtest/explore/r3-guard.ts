// Wheel-ray guard side effects while grinding walls: ground loss, hops, sinking, speed jerk.
import { open, roadWorld, yaw, ctl, createRng } from './common';
const { graph, corridor } = roadWorld();
(async () => {
  const rng = createRng(Number(process.env.SEED ?? 777)); const o = await open(); const car = o.scene.active;
  const edges = graph.edges.filter(e => e.points.length >= 2 && e.length > 20);
  let runs = 0, air5 = 0, sunk = 0, hops = 0, maxVy = 0, maxAir = 0, outside = 0, stoppedDead = 0; const ex: any[] = [];
  for (let k = 0; k < Number(process.env.N ?? 200); k++) {
    const e = edges[Math.floor(rng() * edges.length)]; const i = Math.floor(rng() * (e.points.length - 1)); const a = e.points[i], b = e.points[i + 1];
    const t = rng(); const pos = { x: a.x + (b.x - a.x) * t, y: 1, z: a.z + (b.z - a.z) * t };
    const base = Math.atan2(b.x - a.x, -(b.z - a.z)); const ang = (rng() - 0.5) * 2.4;
    for (const sp of [10, 20, 30]) for (const st of [1, -1, 0.3]) {
      runs++; car.spawn({ position: pos, rotation: yaw(base + ang) }, sp); let air = 0, mAir = 0, minY = 9, mvy = 0, maxY = -9;
      for (let j = 0; j < 480; j++) { o.scene.step(ctl(1, 0, st)); const s = car.state(); if (j < 40) continue; air = s.onGround ? 0 : air + 1; mAir = Math.max(mAir, air); minY = Math.min(minY, s.pose.position.y); maxY = Math.max(maxY, s.pose.position.y); mvy = Math.max(mvy, Math.abs(s.velocity.y));
        if (!corridor.contains(s.pose.position, 0.3)) { outside++; ex.push({ pos, h: base + ang, sp, st, j, why: 'outside' }); break; } }
      maxAir = Math.max(maxAir, mAir); maxVy = Math.max(maxVy, mvy); if (mAir >= 5) { air5++; if (ex.length < 20) ex.push({ pos, h: base + ang, sp, st, why: 'air', mAir }); } if (minY < 0.3) sunk++; if (maxY > 1.3) hops++;
      for (let j = 0; j < 240; j++) o.scene.step(ctl(1, 0, 0)); const s = car.state(); if (Math.abs(s.speed) < 0.5) stoppedDead++;
    }
  }
  console.log(JSON.stringify({ runs, ground_lost_5ticks: air5, maxAirTicks: maxAir, sunk_below_0_3: sunk, hops_above_1_3: hops, maxVy: +maxVy.toFixed(2), outside_corridor_0_3m: outside, stopped_after_grind: stoppedDead })); console.log(ex.slice(0, 5).map(x => JSON.stringify(x)).join('\n'));
  (await import('node:fs')).writeFileSync('reports/playtest/261210-2039/replays/r3-guard.json', JSON.stringify(ex)); o.close();
})();
