import { open, game, roadWorld, yaw, ctl, createRng } from './common';
import { followRoute } from '../../../src/engine/testkit';
const { enu, corridor, graph } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
const SEED = Number(process.env.SEED), CRUISE = Number(process.env.CRUISE), K = Number(process.env.K);
(async () => {
  const rng = createRng(SEED); let pos: any, heading = 0, i = 0;
  for (let k = 0; k <= K; k++) {
    i = Math.floor(rng() * (route.length - 2)); const a = route[i];
    heading = rng() * Math.PI * 2; const off = rng() * 25, dir = rng() * Math.PI * 2;
    pos = { x: a.x + Math.cos(dir) * off, y: 1, z: a.z + Math.sin(dir) * off };
    const fits = (q: any) => [[2.6,1.1],[2.6,-1.1],[-2.6,1.1],[-2.6,-1.1],[0,0]].every(([f,l]) => corridor.contains({ x: q.x + Math.sin(heading)*f + Math.cos(heading)*l, y: 0, z: q.z - Math.cos(heading)*f + Math.sin(heading)*l }, 0));
    if (!fits(pos)) pos = { x: a.x, y: 1, z: a.z };
  }
  const o = await open(); const car = o.scene.active; car.spawn({ position: pos, rotation: yaw(heading) }, 0);
  for (let t = 0; t < 30; t++) o.scene.step(ctl(0, 0, 0));
  const bot = followRoute(route, { cruise: CRUISE, start: car.state().pose.position }); let last = car.state();
  console.log('start', pos.x.toFixed(1), pos.z.toFixed(1), 'heading', heading.toFixed(2), 'route idx', i, 'route pt', route[i].x.toFixed(1), route[i].z.toFixed(1), 'next', route[i+1].x.toFixed(1), route[i+1].z.toFixed(1));
  const ne = graph.nearestEdge({ x: pos.x, y: 0, z: pos.z }); console.log('nearest edge', ne.edge.id, ne.edge.highway, 'w', ne.edge.width, 'oneway', (ne.edge as any).oneway, 'dist', ne.dist.toFixed(1));
  for (let t = 0; t < 1200; t++) { const inp = bot(last, t); o.scene.step(inp); last = car.state();
    if (t % 120 === 0) console.log(t, 'pos', last.pose.position.x.toFixed(1), last.pose.position.z.toFixed(1), 'sp', last.speed.toFixed(1), 'h', last.heading.toFixed(2), 'in', JSON.stringify(inp), 'prog', bot.progress().toFixed(4)); }
  o.close();
})();
