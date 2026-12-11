// Corner / dead-end / reverse escape + reset from odd poses + random-start monkeys.
import { open, roadWorld, ctl, yaw, createRng } from './common';
import { monkey } from '../../../src/engine/testkit';
import fs from 'node:fs';

const { corridor, graph } = roadWorld();
const out: any = { corners: [], resets: [], monkeys: [] };
const N = Number(process.env.N ?? 40);

async function main() {
  const { scene, close } = await open();
  const car = scene.active;
  const rng = createRng(777);
  const w = corridor.walls, count = w.length / 4;

  // 1. acute corners: find wall vertex where consecutive segments share a point with sharp angle (inside road)
  const cands: { x: number; z: number; ang: number; bx: number; bz: number }[] = [];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    // consecutive in ring if end of i == start of j
    if (Math.hypot(w[i*4+2]-w[j*4], w[i*4+3]-w[j*4+1]) > 0.01) continue;
    const ax = w[i*4]-w[i*4+2], az = w[i*4+1]-w[i*4+3], bx = w[j*4+2]-w[j*4], bz = w[j*4+3]-w[j*4+1];
    const la = Math.hypot(ax,az), lb = Math.hypot(bx,bz); if (la<3||lb<3) continue;
    const ang = Math.acos((ax*bx+az*bz)/(la*lb));
    if (ang < 1.0) { const nx=(ax/la+bx/lb), nz=(az/la+bz/lb); const nl=Math.hypot(nx,nz)||1; cands.push({ x: w[i*4+2], z: w[i*4+3], ang, bx: nx/nl, bz: nz/nl }); }
  }
  console.log('acute vertices <57deg:', cands.length);
  let tried = 0, stuckCount = 0, minUpAll = 1, flips = 0;
  for (const c of cands.sort(() => rng() - 0.5).slice(0, N)) {
    // bisector points into either the road or out; test both, keep the one with contains at 4 m
    for (const s of [1, -1]) {
      const px = c.x + s*c.bx*6, pz = c.z + s*c.bz*6;
      if (!corridor.contains({ x: px, y: 0, z: pz }, 1.5)) continue;
      // drive toward vertex
      const h = Math.atan2(-s*c.bx, s*c.bz); // toward vertex: direction -s*b
      car.spawn({ position: { x: px, y: 1, z: pz }, rotation: yaw(h) }, Number(process.env.SP ?? 12));
      let minD = 99;
      for (let i = 0; i < 240; i++) { scene.step(ctl(1,0,0)); { const u = car.state().upright; minUpAll = Math.min(minUpAll, u); if (u < 0.3) flips++; } const p = car.state().pose.position; minD = Math.min(minD, Math.hypot(p.x-c.x,p.z-c.z)); }
      const s1 = car.state();
      const inside = corridor.contains(s1.pose.position);
      // escape: reverse (brake held, throttle 0) for 5 s
      const p0 = s1.pose.position;
      for (let i = 0; i < 60; i++) scene.step(ctl(0,1,0)); // stop
      let best = 0;
      for (let i = 0; i < 300; i++) { scene.step(ctl(0,1,0)); const p = car.state().pose.position; best = Math.max(best, Math.hypot(p.x-p0.x,p.z-p0.z)); }
      // then try forward steering out
      let best2 = 0;
      for (let i = 0; i < 300; i++) { scene.step(ctl(1,0,i<150?1:-1)); const p = car.state().pose.position; best2 = Math.max(best2, Math.hypot(p.x-p0.x,p.z-p0.z)); }
      tried++;
      const rec = { x: c.x, z: c.z, ang: +(c.ang*57.3).toFixed(0), minD: +minD.toFixed(1), inside, revMoved: +best.toFixed(1), fwdMoved: +best2.toFixed(1), up: +car.state().upright.toFixed(2) };
      const bad = !inside || (best < 2 && best2 < 2);
      if (bad) { stuckCount++; out.corners.push({ ...rec, start: { px, pz, h, speed: Number(process.env.SP ?? 12) } }); }
      break;
    }
  }
  console.log('corner tests', tried, 'bad', stuckCount, 'speed', process.env.SP, 'minUp', minUpAll.toFixed(2), 'flips', flips); fs.writeFileSync('reports/playtest/261210-1919/replays/r2-corners-'+process.env.SP+'.json', JSON.stringify(out.corners)); process.exit(0);

  // 2. resets from odd poses
  let badReset = 0;
  const nE = graph.edges.length;
  for (let k = 0; k < N * 3; k++) {
    const e = graph.edges[Math.floor(rng() * nE)];
    const pt = e.points[Math.floor(rng() * e.points.length)];
    const ox = (rng() - 0.5) * 60, oz = (rng() - 0.5) * 60; // anywhere within 30 m, maybe off-corridor
    const roll = [0, Math.PI, Math.PI/2, -Math.PI/2][k % 4];
    car.spawn({ position: { x: pt.x + ox, y: 2 + rng()*2, z: pt.z + oz }, rotation: { x: Math.sin(roll/2)*0, y: 0, z: Math.sin(roll/2), w: Math.cos(roll/2) } }, rng()*20);
    for (let i = 0; i < 90; i++) scene.step(ctl(rng(), 0, rng()*2-1));
    scene.reset!();
    for (let i = 0; i < 120; i++) scene.step(ctl(0,0,0));
    const s = car.state();
    const ok = s.upright > 0.95 && Math.abs(s.speed) < 0.5 && corridor.contains(s.pose.position, 1);
    if (!ok) { badReset++; out.resets.push({ from: [pt.x+ox, pt.z+oz], roll, up: s.upright, speed: s.speed, pos: s.pose.position, inside: corridor.contains(s.pose.position, 1) }); }
  }
  console.log('reset tests', N*3, 'bad', badReset);
  close();

  // 3. monkey from random network points
  const seeds = Number(process.env.M ?? 12);
  let mbad = 0;
  for (let sd = 100; sd < 100 + seeds; sd++) {
    const o = await open(); const c = o.scene.active; const r = createRng(sd);
    const e = graph.edges[Math.floor(r() * nE)]; const pt = e.points[Math.floor(r() * e.points.length)];
    const pose = corridor.nearestValidPose(pt);
    c.spawn(pose, 0);
    const bot = monkey(sd); let last = c.state(); let viol: string | null = null; let dist = 0; const inputs: any[] = [];
    for (let t = 0; t < 12000 && !viol; t++) {
      const inp = bot(last, t); inputs.push(inp); o.scene.step(inp);
      const s = c.state(); dist += Math.hypot(s.pose.position.x-last.pose.position.x, s.pose.position.z-last.pose.position.z); last = s;
      if (!corridor.contains(s.pose.position)) viol = `outside at t=${t} (${s.pose.position.x.toFixed(1)},${s.pose.position.z.toFixed(1)})`;
      else if (s.upright < 0.3) viol = `upright ${s.upright.toFixed(2)} at t=${t}`;
      else if (![s.pose.position.x, s.pose.position.y, s.pose.position.z, s.speed].every(Number.isFinite)) viol = `NaN t=${t}`;
      else if (s.pose.position.y > 5 || s.pose.position.y < -2) viol = `height ${s.pose.position.y.toFixed(1)} at t=${t}`;
    }
    if (viol) { mbad++; out.monkeys.push({ seed: sd, spawn: pose, viol, inputs }); }
    console.log('monkey', sd, 'dist', dist.toFixed(0), viol ?? 'ok');
    o.close();
  }
  fs.writeFileSync(process.env.OUT ?? 'explore-stuck.json', JSON.stringify(out));
  console.log('monkey bad', mbad);
}
main();
