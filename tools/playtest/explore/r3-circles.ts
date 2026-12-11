// Full-lock circle at a junction node with random heading, per steer sign and speed; flips and why.
import { open, roadWorld, ctl, yaw, createRng } from './common';
const { graph, corridor } = roadWorld();
(async () => {
  const rng = createRng(Number(process.env.SEED ?? 31)); const o = await open(); const car = o.scene.active;
  const deg = new Map<number, number>(); for (const e of graph.edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
  const junc = [...graph.nodes.values()].filter(n => (deg.get(n.id) ?? 0) >= 3).sort(() => rng() - 0.5).slice(0, Number(process.env.NJ ?? 150));
  const table: Record<string, { n: number; flips: number; out: number }> = {};
  for (const n of junc) { const h = rng() * Math.PI * 2;
    for (const sp of [15, 20, 25, 30]) for (const st of [1, -1]) for (const th of [1, 0]) {
      const key = `sp${sp} steer${st > 0 ? '+' : '-'} thr${th}`; const t = (table[key] ??= { n: 0, flips: 0, out: 0 }); t.n++;
      car.spawn({ position: { x: n.pos.x, y: 1, z: n.pos.z }, rotation: yaw(h) }, sp);
      for (let i = 0; i < 400; i++) { o.scene.step(ctl(th, 0, st)); const s = car.state(); if (s.upright < 0.3) { t.flips++; break; } if (!corridor.contains(s.pose.position)) { t.out++; break; } }
    } }
  console.table(table); o.close();
})();
