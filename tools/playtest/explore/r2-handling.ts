// Round 2: handling after P1-14 (centre of mass 0.5 m, rounded collider). Physics arena, no walls in reach.
import { createPhysicsWorld } from '../../../src/engine/sim';
import { game, ctl, yaw } from './common';
import fs from 'node:fs';
const START = { x: -230, z: 200 };
type Inp = (t: number) => any;
(async () => {
  const rows: any[] = [];
  async function run(name: string, S: number, ticks: number, inp: Inp, opts: { y?: number; h?: number; pose?: any } = {}) {
    const physics = await createPhysicsWorld(); const scene = await game.scenes.physics({ physics, view: null }); const car = scene.active;
    const h = opts.h ?? Math.PI / 2;
    car.spawn(opts.pose ?? { position: { x: START.x, y: opts.y ?? 1, z: START.z }, rotation: yaw(h) }, S);
    let minUp = 1, maxSp = 0, flipT = -1, nan = false, resp = 0, maxVy = 0;
    for (let t = 0; t < ticks; t++) {
      scene.step(inp(t)); const s = car.state();
      if (!Number.isFinite(s.pose.position.x + s.pose.position.y + s.speed)) { nan = true; break; }
      minUp = Math.min(minUp, s.upright); maxSp = Math.max(maxSp, Math.abs(s.speed)); maxVy = Math.max(maxVy, Math.abs(s.velocity.y));
      if (s.upright < 0.3 && flipT < 0) flipT = t;
      if (Math.abs(s.pose.position.x) > 238 || Math.abs(s.pose.position.z) > 238) { car.spawn({ position: { x: START.x, y: 1, z: START.z }, rotation: yaw(h) }, S); resp++; }
    }
    const s = car.state(); const r = { name, S, minUp: +minUp.toFixed(3), flipT, maxSp: +maxSp.toFixed(1), maxVy: +maxVy.toFixed(1), finalUp: +s.upright.toFixed(2), nan, resp };
    rows.push(r); if (flipT >= 0 || nan || minUp < 0.8) console.log('!!', JSON.stringify(r)); physics.dispose();
  }
  const sq = (T: number, th = 1, hb = 0) => (t: number) => ctl(th, 0, Math.floor(t / (T * 60) * 2) % 2 === 0 ? 1 : -1, hb);
  for (const S of [15, 20, 25, 30]) {
    for (const T of [0.3, 0.5, 0.75, 1, 1.5, 2, 3]) await run(`slalom T${T}`, S, 900, sq(T));
    for (const T of [0.5, 1, 2]) await run(`slalom coast T${T}`, S, 900, sq(T, 0));
    await run('full lock left throttle', S, 900, () => ctl(1, 0, 1));
    await run('full lock right throttle', S, 900, () => ctl(1, 0, -1));
    await run('full lock left coast', S, 900, () => ctl(0, 0, 1));
    await run('full lock + brake', S, 900, () => ctl(0, 1, 1));
    await run('full lock + handbrake', S, 900, () => ctl(1, 0, 1, 1));
    await run('handbrake then lock then throttle', S, 900, (t) => t < 60 ? ctl(0, 0, 0, 1) : t < 120 ? ctl(0, 0, 1, 1) : ctl(1, 0, -1));
    await run('lock reversal each 0.2s', S, 900, (t) => ctl(1, 0, Math.floor(t / 12) % 2 ? 1 : -1));
    await run('brake slam in lock', S, 900, (t) => t < 90 ? ctl(1, 0, 1) : ctl(0, 1, 1));
    await run('steer ramp sweep', S, 900, (t) => ctl(1, 0, Math.sin(t / 30 * (1 + t / 300))));
    await run('lock hold then release', S, 900, (t) => ctl(1, 0, t < 120 ? 1 : (t < 130 ? 0 : -1)));
  }
  // reversing
  await run('reverse full lock', 0, 900, () => ctl(0, 1, 1)); await run('reverse straight then throttle', 0, 900, (t) => t < 300 ? ctl(0, 1, 0) : ctl(1, 0, 1));
  await run('reverse into forward at lock', -8, 600, (t) => t < 60 ? ctl(0, 1, 1) : ctl(1, 0, -1));
  await run('moving backwards -10 throttle lock', -10, 600, () => ctl(1, 0, 1));
  // drops
  for (const y of [2, 4, 8, 15, 30]) for (const S of [0, 20, 30]) await run(`drop ${y} m`, S, 600, () => ctl(1, 0, 0), { y });
  for (const y of [4, 15]) await run(`drop ${y} m + lock`, 25, 600, () => ctl(1, 0, 1), { y });
  // spawn rolled/ tilted then settle
  for (const roll of [0.3, 0.6, 0.9]) { const q = { x: Math.sin(roll / 2), y: 0, z: 0, w: Math.cos(roll / 2) }; await run(`spawn tilted ${roll} rad`, 0, 300, () => ctl(0, 0, 0), { pose: { position: { x: START.x, y: 1.5, z: START.z }, rotation: q } }); }
  console.log('runs', rows.length, 'flipped', rows.filter(r => r.flipT >= 0).length, 'minUp<0.8', rows.filter(r => r.minUp < 0.8).length);
  fs.writeFileSync('reports/playtest/261210-1919/replays/r2-handling.json', JSON.stringify(rows));
  const worst = rows.slice().sort((a, b) => a.minUp - b.minUp).slice(0, 8); console.log(worst.map(r => `${r.name} @${r.S}: minUp ${r.minUp}`).join('\n'));
})();
