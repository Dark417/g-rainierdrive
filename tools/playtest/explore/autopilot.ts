// Autopilot: against-the-flow starts, higher cruise, many starting points along the loop.
import { open, game, roadWorld, ctl, yaw } from './common';
import { followRoute } from '../../../src/engine/testkit';
import fs from 'node:fs';
const { enu, corridor, graph } = roadWorld();
const route = game.routes.loop.map((p) => enu.toLocal(p));
const mode = process.argv[2];
const out: any[] = [];
async function lap(label: string, cruise: number, startIdx: number, flip: boolean, ticks: number) {
  const o = await open(); const car = o.scene.active;
  const a = route[startIdx], b = route[startIdx + 1];
  let h = Math.atan2(b.x - a.x, -(b.z - a.z)); if (flip) h += Math.PI;
  const pose = { position: { x: a.x, y: 1, z: a.z }, rotation: yaw(h) };
  car.spawn(pose, 0);
  const bot = followRoute(route, { cruise, start: a });
  let last = car.state(); let dist = 0, viol: string | null = null, slow = 0, maxS = 0; const inputs: any[] = [];
  for (let t = 0; t < ticks && !viol; t++) {
    const inp = bot(last, t); inputs.push(inp); o.scene.step(inp);
    const s = car.state(); dist += Math.hypot(s.pose.position.x-last.pose.position.x, s.pose.position.z-last.pose.position.z); last = s; maxS = Math.max(maxS, s.speed);
    if (!corridor.contains(s.pose.position)) viol = `outside t=${t}`;
    else if (s.upright < 0.3) viol = `upright t=${t}`;
    if (t % 600 === 599 && Math.abs(s.speed) < 0.5) slow++;
  }
  const r = { label, cruise, startIdx, flip, ticks, dist: +dist.toFixed(0), progress: +bot.progress().toFixed(3), viol, stillSamples: slow, maxS: +maxS.toFixed(1) };
  console.log(JSON.stringify(r)); if (viol || dist < ticks/60*3 || slow>3) out.push({ ...r, pose, inputs: inputs.length });
  o.close();
}
async function main() {
  if (mode === 'flip') {
    for (const i of [0, 40, 100, 200, 300, 500, 800, 1000, 1200, 1500]) { if (i + 2 < route.length) await lap('flip', 22, i, true, 2400); }
  } else if (mode === 'cruise') {
    for (const c of [28, 35, 45]) await lap('cruise', c, 0, false, 30000);
  } else if (mode === 'starts') {
    for (let i = 0; i < route.length - 2; i += Math.floor(route.length / 25)) await lap('start', 22, i, false, 3000);
  }
  fs.writeFileSync(`reports/playtest/261210-1919/replays/explore-autopilot-${mode}.json`, JSON.stringify(out));
}
main();
