import { open, roadWorld, yaw, ctl } from './common';
import fs from 'node:fs';
const { corridor } = roadWorld();
(async () => {
  const rows = JSON.parse(fs.readFileSync('reports/playtest/261210-2039/replays/r3-f11.json', 'utf8')).filter((r: any) => r.norecover).slice(0, 6);
  const o = await open(); const car = o.scene.active;
  for (const r of rows) {
    const vp = corridor.nearestValidPose(r.pos); car.spawn(vp, 0);
    const log: string[] = [];
    for (let i = 0; i < 300; i++) { o.scene.step(ctl(1, 0, 0)); if (i % 60 === 59) { const s = car.state(); log.push(`${s.speed.toFixed(1)}/${s.pose.position.y.toFixed(2)}/${s.onGround ? 'G' : '-'}/up${s.upright.toFixed(2)}`); } }
    // control: fresh scene spawn at same valid pose
    console.log(JSON.stringify(r.pos), 'valid', vp.position.x.toFixed(1), vp.position.z.toFixed(1), log.join(' '));
  }
  o.close();
})();
