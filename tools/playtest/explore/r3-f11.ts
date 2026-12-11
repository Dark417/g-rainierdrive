// F11 re-check: spawn at random poses. Classify by whether the car footprint (2.2 x 5.2 m) fits the corridor.
// For fitting poses the car must drive away. For non-fitting poses it may be stuck, but must recover on the next valid spawn.
import { open, roadWorld, yaw, ctl, createRng } from './common';
const { corridor, graph } = roadWorld();
(async () => {
  const rng = createRng(Number(process.env.SEED ?? 5)); const o = await open(); const car = o.scene.active;
  const nodes = [...graph.nodes.values()];
  const kinds: Record<string, { n: number; dead: number; noRecover: number; flat: number }> = {}; const rows: any[] = [];
  for (let k = 0; k < Number(process.env.N ?? 300); k++) {
    const nd = nodes[Math.floor(rng() * nodes.length)]; const off = rng() * 14, d = rng() * 6.28, h = rng() * 6.28;
    const pos = { x: nd.pos.x + Math.cos(d) * off, y: 1, z: nd.pos.z + Math.sin(d) * off };
    const fits = [[2.6,1.1],[2.6,-1.1],[-2.6,1.1],[-2.6,-1.1],[0,0],[2.6,0],[-2.6,0],[0,1.1],[0,-1.1]].every(([f,l]) => corridor.contains({ x: pos.x + Math.sin(h)*f + Math.cos(h)*l, y: 0, z: pos.z - Math.cos(h)*f + Math.sin(h)*l }, 0));
    const kind = fits ? 'fits' : 'overlaps-wall/outside'; const t = (kinds[kind] ??= { n: 0, dead: 0, noRecover: 0, flat: 0 }); t.n++;
    car.spawn({ position: pos, rotation: yaw(h) }, 0);
    for (let i = 0; i < 90; i++) o.scene.step(ctl(0, 0, 0));
    const s0 = car.state(); const p0 = s0.pose.position;
    for (let i = 0; i < 180; i++) o.scene.step(ctl(1, 0, 0));
    const s1 = car.state(); const moved = Math.hypot(s1.pose.position.x - p0.x, s1.pose.position.z - p0.z);
    if (s0.pose.position.y < 0.5) t.flat++;
    if (moved < 0.5) { t.dead++; rows.push({ pos, h, fits, y0: s0.pose.position.y, moved, up: s1.upright, ground: s1.onGround });
      // recovery: spawn at nearest valid pose
      car.spawn(corridor.nearestValidPose(pos), 0); for (let i = 0; i < 150; i++) o.scene.step(ctl(1, 0, 0));
      const s2 = car.state(); if (s2.speed < 4 || !s2.onGround) { t.noRecover++; rows.push({ norecover: true, pos, speed: s2.speed, ground: s2.onGround }); } }
  }
  console.log(JSON.stringify(kinds)); console.log(JSON.stringify(rows.filter(r => r.fits).slice(0, 6)));
  (await import('node:fs')).writeFileSync('reports/playtest/261210-2039/replays/r3-f11.json', JSON.stringify(rows)); o.close();
})();
