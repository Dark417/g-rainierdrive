// Replays the followRoute run into a real stuck state, then tries to get the car out with player inputs.
import { open, roadWorld, yaw, ctl } from './common';
import { followRoute } from '../../../src/engine/testkit';
import fs from 'node:fs';
const world = roadWorld(); const { graph, corridor } = world;
function openRoute(a: number, b: number) {
  const path = graph.route(a, b); const pts: any[] = [];
  for (let i = 1; i < path.length; i++) {
    let best: any = null, rev = false;
    for (const e of graph.edges) {
      if (e.from === path[i-1] && e.to === path[i] && (!best || e.length < best.length)) { best = e; rev = false; }
      else if (!e.oneway && e.to === path[i-1] && e.from === path[i] && (!best || e.length < best.length)) { best = e; rev = true; }
    }
    for (const p of (rev ? best.points.slice().reverse() : best.points)) { const q = pts[pts.length-1]; if (!q || Math.hypot(p.x-q.x,p.z-q.z) > 1e-6) pts.push({ x: p.x, y: 0, z: p.z }); }
  }
  return pts;
}
const bad = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter((b: any) => b.viol.startsWith('stuck'));
const CR = Number(process.argv[3] ?? 14);
(async () => {
  const results: any[] = [];
  for (const b of bad) {
    const route = openRoute(b.a, b.b);
    const trial = async (name: string, f: (o: any, car: any) => void) => {
      const o = await open(); const car = o.scene.active;
      const a0 = route[0], b0 = route[1]; const h = Math.atan2(b0.x-a0.x, -(b0.z-a0.z));
      car.spawn({ position: { x: a0.x, y: 1, z: a0.z }, rotation: yaw(h) }, 0);
      const bot = followRoute(route, { cruise: CR, start: a0 }); let last = car.state(), still = 0, t = 0;
      for (; t < 12000; t++) { o.scene.step(bot(last, t)); last = car.state(); if (Math.abs(last.speed) < 0.3 && t > 60) { if (++still > 480) break; } else still = 0; if (bot.progress() >= 0.999) return null; }
      if (still <= 480) return null;
      const out = f(o, car); o.close(); return out;
    };
    const base = await trial('base', (o, car) => ({ pos: [car.state().pose.position.x, car.state().pose.position.z], hd: car.state().heading }));
    if (!base) { continue; }
    const attempts: Record<string, any> = {};
    const tries: [string, (n: number) => any][] = [
      ['reverse', () => ctl(0,1,0)], ['reverse+L', () => ctl(0,1,-1)], ['reverse+R', () => ctl(0,1,1)],
      ['wiggle', (n) => { const ph = Math.floor(n/60)%2; return ph===0 ? ctl(0,1,(Math.floor(n/120)%2)?1:-1) : ctl(1,0,(Math.floor(n/120)%2)?-1:1); }],
    ];
    for (const [name, f] of tries) {
      attempts[name] = await trial(name, (o, car) => { const p0 = car.state().pose.position; let far = 0; for (let n = 0; n < 900; n++) { o.scene.step(f(n)); const p = car.state().pose.position; far = Math.max(far, Math.hypot(p.x-p0.x,p.z-p0.z)); } return +far.toFixed(1); });
    }
    attempts.reset = await trial('reset', (o, car) => { o.scene.reset!(); for (let n = 0; n < 60; n++) o.scene.step(ctl(0,0,0)); const p0 = car.state().pose.position; for (let n = 0; n < 180; n++) o.scene.step(ctl(1,0,0)); const p = car.state().pose.position; return { moved: +Math.hypot(p.x-p0.x,p.z-p0.z).toFixed(1), inCorr: corridor.contains(p) }; });
    const r = { a: b.a, b: b.b, stuckAt: base.pos.map((v: number) => +v.toFixed(1)), heading: +base.hd.toFixed(2), attempts };
    console.log(JSON.stringify(r)); results.push(r);
  }
  fs.writeFileSync('reports/playtest/261210-1801/replays/explore-escape.json', JSON.stringify(results, null, 1));
})();
