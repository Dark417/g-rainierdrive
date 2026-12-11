import { open, roadWorld, yaw, ctl } from './common';
import fs from 'node:fs';
const { corridor } = roadWorld();
(async () => { const o = await open(); const car = o.scene.active;
  const cases = [...JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/r2-autopilot-11.json', 'utf8')).slice(0, 1), ...JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/r2-autopilot-12.json', 'utf8')).filter((c: any) => c.i === 91)];
  for (const c of cases) { const h = c.heading; const q = c.pos;
    const pts = [[2.6,1.1],[2.6,-1.1],[-2.6,1.1],[-2.6,-1.1]].map(([f,l]) => corridor.contains({ x: q.x + Math.sin(h)*f + Math.cos(h)*l, y: 0, z: q.z - Math.cos(h)*f + Math.sin(h)*l }, 0));
    car.spawn({ position: q, rotation: yaw(h) }, 0); for (let t = 0; t < 30; t++) o.scene.step(ctl(0,0,0)); const a = car.state().pose.position;
    for (let t = 0; t < 120; t++) o.scene.step(ctl(1,0,0)); const b = car.state().pose.position; for (let t = 0; t < 120; t++) o.scene.step(ctl(0,1,0)); const d = car.state().pose.position;
    console.log('i', c.i, 'corners inside', JSON.stringify(pts), 'throttle moved', Math.hypot(b.x-a.x,b.z-a.z).toFixed(2), 'reverse moved', Math.hypot(d.x-b.x,d.z-b.z).toFixed(2)); }
  o.close(); })();
