// F7 re-check with new poses: spawn on edge centreline mid-edge, heading rotated by an angle into the wall, full lock either way.
import { open, roadWorld, yaw, ctl, createRng } from './common';
const { graph, corridor } = roadWorld();
(async () => {
  const rng = createRng(Number(process.env.SEED ?? 4242)); const o = await open(); const car = o.scene.active;
  const edges = graph.edges.filter(e => e.points.length >= 2 && e.length > 20);
  const tab: Record<string, { n: number; flips: number; hops: number; airborne: number }> = {}; const bad: any[] = [];
  const N = Number(process.env.N ?? 300);
  for (let k = 0; k < N; k++) {
    const e = edges[Math.floor(rng() * edges.length)]; const i = Math.floor(rng() * (e.points.length - 1)); const a = e.points[i], b = e.points[i + 1];
    const t = rng(); const pos = { x: a.x + (b.x - a.x) * t, y: 1, z: a.z + (b.z - a.z) * t };
    const base = Math.atan2(b.x - a.x, -(b.z - a.z)); const ang = (rng() - 0.5) * 2 * 1.2;
    for (const sp of [25, 30, 35]) for (const st of [1, -1]) for (const th of [1, 0]) {
      const key = `sp${sp}`; const T = (tab[key] ??= { n: 0, flips: 0, hops: 0, airborne: 0 }); T.n++;
      car.spawn({ position: pos, rotation: yaw(base + ang) }, sp);
      let air = 0, hop = false;
      for (let j = 0; j < 360; j++) { o.scene.step(ctl(th, 0, st)); const s = car.state();
        if (s.upright < 0.3) { T.flips++; bad.push({ pos, h: base + ang, sp, st, th, j, why: 'flip' }); break; }
        if (s.pose.position.y > 1.6 || s.pose.position.y < -0.2) { hop = true; }
        if (!s.onGround) air++; }
      if (hop) { T.hops++; if (bad.length < 40) bad.push({ pos, h: base + ang, sp, st, th, why: 'hop/drop' }); }
      if (air > 120) T.airborne++;
    }
  }
  console.log(JSON.stringify(tab)); (await import('node:fs')).writeFileSync(`reports/playtest/261210-2039/replays/r3-grind-${process.env.SEED ?? 4242}.json`, JSON.stringify(bad)); o.close();
})();
