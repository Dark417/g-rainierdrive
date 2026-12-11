// Replays round 2 failures against the current build: f-fulllock-wall-flip (F7), f-spawn-in-wall-dead-car (F11), r2-autopilot-*.json (F8).
import { open, game, roadWorld, yaw, ctl } from './common';
import { followRoute } from '../../../src/engine/testkit';
import { placeOnRoute } from '../../../src/engine/core/debug';
import fs from 'node:fs';
const D = 'reports/playtest/261210-1919/replays/';
const { enu, corridor } = roadWorld(); const route = game.routes.loop.map((p) => enu.toLocal(p));
(async () => {
  const o = await open(); const car = o.scene.active;
  const f7 = JSON.parse(fs.readFileSync(D + 'f-fulllock-wall-flip.json', 'utf8')); let flips = 0;
  for (const c of f7) { car.spawn(c.spawn, c.spawnSpeed); let mu = 1; for (let i = 0; i < 600; i++) { o.scene.step(ctl(c.throttle, 0, c.steer)); mu = Math.min(mu, car.state().upright); } if (mu < 0.3) flips++; console.log('F7 case node', c.node, 'speed', c.spawnSpeed, 'minUp', mu.toFixed(2)); }
  console.log('F7 round-2 replays flipped now:', flips, 'of', f7.length);
  const f11 = JSON.parse(fs.readFileSync(D + 'f-spawn-in-wall-dead-car.json', 'utf8'));
  car.spawn(f11.spawn, 0); for (let i = 0; i < 120; i++) o.scene.step(ctl(0, 0, 0)); o.scene.reset!(); for (let i = 0; i < 60; i++) o.scene.step(ctl(1, 0, 0)); let s = car.state(); console.log('F11 after reset+1s throttle: speed', s.speed.toFixed(2), 'y', s.pose.position.y.toFixed(2));
  car.spawn({ position: { x: 100, y: 1, z: 100 }, rotation: yaw(0) }, 0); for (let i = 0; i < 60; i++) o.scene.step(ctl(1, 0, 0)); s = car.state(); console.log('F11 spawn (100,100) +1s: speed', s.speed.toFixed(2), 'y', s.pose.position.y.toFixed(2));
  // F8
  let n = 0, ok = 0;
  for (const file of fs.readdirSync(D).filter(f => /^r2-autopilot-\d+\.json$/.test(f))) for (const c of JSON.parse(fs.readFileSync(D + file, 'utf8'))) {
    n++; car.spawn({ position: c.pos, rotation: yaw(c.heading) }, 0); for (let t = 0; t < 30; t++) o.scene.step(ctl(0, 0, 0));
    const c0 = car.state(); const spot = placeOnRoute(route, c0.pose.position, c0.heading, (p) => corridor.contains(p));
    if (spot) car.spawn({ position: { ...spot.position, y: c0.pose.position.y }, rotation: spot.rotation }, 0);
    const bot = followRoute(route, { cruise: 22, start: car.state().pose.position }); let last = car.state(), dist = 0;
    for (let t = 0; t < 3000; t++) { o.scene.step(bot(last, t)); const q = car.state(); dist += Math.hypot(q.pose.position.x - last.pose.position.x, q.pose.position.z - last.pose.position.z); last = q; }
    const good = dist > 400 && bot.progress() > 0.005; if (good) ok++; console.log('F8 case', file, 'i', c.i, 'placed', !!spot, 'dist', dist.toFixed(0), good ? 'OK' : 'JAM');
  }
  console.log('F8 round-2 failures now ok:', ok, 'of', n); o.close();
})();
