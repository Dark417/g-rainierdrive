import { open, game, roadWorld, yaw } from './common';
import { followRoute } from '../../../src/engine/testkit';
import { placeOnRoute } from '../../../src/engine/core/debug';
import fs from 'node:fs';
const { enu, corridor } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
(async () => {
  const f = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); const c = f[Number(process.argv[3])];
  const o = await open(); const car = o.scene.active;
  car.spawn({ position: c.pos, rotation: yaw(c.heading) }, 0);
  for (let t = 0; t < 30; t++) o.scene.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0 });
  let s = car.state(); console.log('after settle', JSON.stringify({ p: s.pose.position, up: s.upright, y: s.pose.position.y, inC: corridor.contains(s.pose.position, 0.5) }));
  const spot = placeOnRoute(route, s.pose.position, s.heading); console.log('spot', JSON.stringify(spot?.position));
  if (spot) car.spawn({ position: { ...spot.position, y: s.pose.position.y }, rotation: spot.rotation }, 0);
  const bot = followRoute(route, { cruise: 22, start: car.state().pose.position });
  for (let t = 0; t < 3000; t++) { const st = car.state(); const inp = bot(st, t); o.scene.step(inp); if (t % 300 === 0) console.log(t, JSON.stringify({ p: [st.pose.position.x.toFixed(1), st.pose.position.y.toFixed(2), st.pose.position.z.toFixed(1)], sp: st.speed.toFixed(2), h: st.heading.toFixed(2), up: st.upright.toFixed(2), inp })); }
  o.close();
})();
