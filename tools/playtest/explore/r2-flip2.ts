import fs from 'node:fs';
import { open, ctl } from './common';
(async () => {
  const f = JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/f-fulllock-wall-flip.json', 'utf8'))[Number(process.argv[2] ?? 0)]; const o = await open(); const car = o.scene.active; car.spawn(f.spawn, f.spawnSpeed);
  for (let i = 0; i <= f.reproducedFlipTick + 2; i++) { o.scene.step(ctl(f.throttle, 0, f.steer)); const s = car.state(); const h = s.heading; const fx = Math.sin(h), fz = -Math.cos(h); const lat = s.velocity.x * fz * -1 + s.velocity.z * fx; const fwd = s.velocity.x * fx + s.velocity.z * fz;
    if (i % 5 === 0 || i > f.reproducedFlipTick - 12) console.log(i, 'fwd', fwd.toFixed(1), 'lat', lat.toFixed(1), 'vy', s.velocity.y.toFixed(2), 'y', s.pose.position.y.toFixed(2), 'up', s.upright.toFixed(2)); }
  o.close();
})();
