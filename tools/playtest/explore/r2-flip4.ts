import fs from 'node:fs';
import { open, ctl } from './common';
(async () => {
  const all = JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/f-fulllock-wall-flip.json', 'utf8'));
  for (let idx = 0; idx < all.length; idx++) { const f = all[idx]; const res: string[] = [];
    for (const [name, fn] of [['as recorded', () => ctl(f.throttle, 0, f.steer)], ['steer 0 throughout', () => ctl(f.throttle, 0, 0)], ['steer 0 from tick 30', (i: number) => ctl(f.throttle, 0, i < 30 ? f.steer : 0)], ['brake from tick 30', (i: number) => i < 30 ? ctl(f.throttle, 0, f.steer) : ctl(0, 1, f.steer)]] as any) {
      const o = await open(); const car = o.scene.active; car.spawn(f.spawn, f.spawnSpeed); let ft = -1, hit = -1, prev = f.spawnSpeed, maxVy = 0;
      for (let i = 0; i < 400; i++) { o.scene.step(fn(i)); const s = car.state(); maxVy = Math.max(maxVy, s.velocity.y); if (hit < 0 && prev - s.speed > 2) hit = i; prev = s.speed; if (s.upright < 0.3) { ft = i; break; } }
      res.push(`${name}: ${ft >= 0 ? 'FLIP@' + ft : 'ok'} (first hit ${hit}, max vy ${maxVy.toFixed(1)})`); o.close(); }
    console.log(idx, f.spawnSpeed, f.steer, f.throttle, '|', res.join(' | ')); }
})();
