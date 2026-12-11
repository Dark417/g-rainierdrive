import { open, roadWorld, ctl, yaw, createRng } from './common';
const { graph, corridor } = roadWorld();
(async () => {
  const rng = createRng(31); const o = await open(); const car = o.scene.active;
  const deg = new Map<number, number>(); for (const e of graph.edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
  const junc = [...graph.nodes.values()].filter(n => (deg.get(n.id) ?? 0) >= 3);
  console.log('junction nodes', junc.length);
  const report = { out: 0, upright: 0, nan: 0, stuck: 0, n: 0 }; const bad: any[] = [];
  const modes: [string, (n: number) => any, number][] = [
    ['fulllock-circle', () => ctl(1,0,1), 20], ['fulllock-circle-L', () => ctl(1,0,-1), 25],
    ['handbrake-topspeed', (n) => n < 300 ? ctl(1,0,0) : n < 420 ? ctl(1,0,0.5,1) : ctl(0,1,0), 28],
    ['reverse-hard', () => ctl(0,1,rng() < 0.5 ? 1 : -1), 0], ['reverse-ramp', () => ctl(0,1,0), 0],
    ['flip-flop-steer', (n) => ctl(1,0,Math.floor(n/10)%2?1:-1), 28],
  ];
  const sample = junc.sort(() => rng()-0.5).slice(0, Number(process.env.NJ ?? 120));
  const links = graph.edges.filter(e => /link/.test(e.highway)).sort(() => rng()-0.5).slice(0, 80);
  const run = (name: string, pose: any, f: any, sp: number, label: string) => {
    car.spawn(pose, sp); report.n++;
    for (let i = 0; i < 700; i++) {
      o.scene.step(f(i)); const s = car.state(); const p = s.pose.position;
      if (!corridor.contains(p)) { report.out++; bad.push({ name, label, why: 'outside', i, pose, sp }); return; }
      if (s.upright < 0.3) { report.upright++; bad.push({ name, label, why: 'upright', i, pose, sp }); return; }
      if (![p.x,p.y,p.z,s.speed].every(Number.isFinite)) { report.nan++; bad.push({ name, why: 'nan', i, pose, sp }); return; }
      if (p.y > 3 || p.y < -1) { bad.push({ name, label, why: 'height '+p.y.toFixed(1), i, pose, sp }); return; }
    }
  };
  for (const n of sample) for (const [name, f, sp] of modes) {
    const h = rng() * Math.PI * 2; run(name, { position: { x: n.pos.x, y: 1, z: n.pos.z }, rotation: yaw(h) }, f, sp, `node ${n.id}`);
  }
  for (const e of links) { const pts = e.points; const a = pts[Math.floor(pts.length/2)-0], b = pts[Math.min(pts.length-1, Math.floor(pts.length/2)+1)];
    const h = Math.atan2(b.x-a.x, -(b.z-a.z)); run('reverse-ramp', { position: { x: a.x, y: 1, z: a.z }, rotation: yaw(h) }, () => ctl(0,1,0), 0, `link ${e.id}`); run('reverse-into-ramp-steer', { position: { x: a.x, y: 1, z: a.z }, rotation: yaw(h) }, (n: number) => ctl(0,1,Math.sin(n/40)), 0, `link ${e.id}`); }
  console.log(JSON.stringify(report)); const cnt: any = {}; for (const b of bad) { const k = b.name + ' ' + b.why.split(' ')[0] + ' sp' + b.sp; cnt[k] = (cnt[k] || 0) + 1; } console.log(JSON.stringify(cnt)); (await import('node:fs')).writeFileSync('reports/playtest/261210-1919/replays/r2-moves-bad.json', JSON.stringify(bad)); process.exit(0);
  // long idle
  car.spawn(corridor.nearestValidPose({ x: 0, y: 0, z: 0 }), 0); const p0 = car.state().pose.position; for (let i = 0; i < 60*60*10; i++) o.scene.step(ctl(0,0,0));
  const p1 = car.state().pose.position; console.log('10 min idle drift', Math.hypot(p1.x-p0.x, p1.z-p0.z).toFixed(3), 'y', p1.y.toFixed(3));
  o.close();
})();
