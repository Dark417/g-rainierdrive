import fs from 'node:fs';
import { open, roadWorld, ctl, yaw, createRng } from './common';
const { graph } = roadWorld();
(async () => {
  const rng = createRng(31); const deg = new Map<number, number>(); for (const e of graph.edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
  const junc = [...graph.nodes.values()].filter(n => (deg.get(n.id) ?? 0) >= 3).sort(() => rng() - 0.5).slice(0, 150);
  const o = await open(); const car = o.scene.active; const out: any[] = [];
  const cfgs = [{ sp: 25, st: -1, th: 1 }, { sp: 30, st: 1, th: 0 }, { sp: 30, st: -1, th: 1 }];
  for (const n of junc) { const h = rng() * Math.PI * 2; for (const c of cfgs) { const pose = { position: { x: n.pos.x, y: 1, z: n.pos.z }, rotation: yaw(h) };
    if (out.filter(x => x.spawnSpeed === c.sp && x.steer === c.st).length >= 4) continue;
    car.spawn(pose, c.sp); let ft = -1; for (let i = 0; i < 400; i++) { o.scene.step(ctl(c.th, 0, c.st)); if (car.state().upright < 0.3) { ft = i; break; } }
    if (ft >= 0) out.push({ seed: 31, scene: 'corridor', node: n.id, spawn: pose, spawnSpeed: c.sp, steer: c.st, throttle: c.th, inputs: `throttle=${c.th} steer=${c.st} constant`, reproducedFlipTick: ft }); } }
  fs.writeFileSync('reports/playtest/261210-1919/replays/f-fulllock-wall-flip.json', JSON.stringify(out, null, 1)); console.log('cases', out.length, out.map(x => `${x.spawnSpeed}/${x.steer}/${x.throttle}@${x.reproducedFlipTick}`).join(' '));
  // verify in fresh worlds
  for (const x of out) { const p = await open(); p.scene.active.spawn(x.spawn, x.spawnSpeed); let ft = -1; for (let i = 0; i < 400; i++) { p.scene.step(ctl(x.throttle, 0, x.steer)); if (p.scene.active.state().upright < 0.3) { ft = i; break; } } if (ft !== x.reproducedFlipTick) console.log('NOT deterministic across fresh worlds', x.node, ft, x.reproducedFlipTick); p.close(); }
  o.close();
})();
