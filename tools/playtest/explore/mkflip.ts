import fs from 'node:fs';
import { open, ctl } from './common';
const R = 'reports/playtest/261210-1801/replays/';
(async () => {
  const flips = JSON.parse(fs.readFileSync(R + 'explore-wallflip-sp30.json', 'utf8'));
  const out: any[] = [];
  for (const f of flips) {
    const o = await open(); const car = o.scene.active; car.spawn(f.pose, 30);
    let flipT = -1; for (let i = 0; i < 180; i++) { o.scene.step(ctl(1,0,0)); if (car.state().upright < 0.3 && flipT < 0) flipT = i; }
    console.log('wall', f.wall, 'angle', f.deg, 'repro flipT', flipT, 'final', car.state().upright.toFixed(2)); o.close();
    out.push({ seed: 99, scene: 'corridor', spawn: f.pose, spawnSpeed: 30, wall: f.wall, angleDeg: f.deg, inputs: 'throttle=1 steer=0 for 180 ticks', reproducedFlipTick: flipT });
  }
  const o = await open(); const car = o.scene.active;
  const pose = { position: { x: -340.3616867107492, y: 1, z: 312.4804144721614 }, rotation: { x: 0, y: -0.37969430844296537, z: 0, w: 0.925112010588998 } };
  car.spawn(pose, 28); let ft = -1; for (let i = 0; i < 200; i++) { o.scene.step(ctl(1,0,0)); if (car.state().upright < 0.3 && ft < 0) ft = i; }
  out.push({ seed: 31, scene: 'corridor', spawn: pose, spawnSpeed: 28, inputs: 'throttle=1 for 200 ticks', reproducedFlipTick: ft, note: 'full-throttle straight into the wall at residential 7 m road (-340,312)' });
  fs.writeFileSync(R + 'f-flip-at-wall.json', JSON.stringify(out, null, 1)); console.log('straight case flipT', ft); o.close();
})();
