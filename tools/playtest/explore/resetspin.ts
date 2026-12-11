import { open, ctl, roadWorld } from './common';
(async () => {
  const o = await open(); const car = o.scene.active; const { graph } = roadWorld();
  const e = graph.edges[5]; const p = e.points[Math.floor(e.points.length/2)];
  for (const [label, steer, hb] of [['straight',0,0],['full-lock',1,0],['handbrake-slide',1,1]] as const) {
    car.spawn({ position: { x: p.x, y: 1, z: p.z }, rotation: { x:0,y:0,z:0,w:1 } }, 25);
    for (let i = 0; i < 120; i++) o.scene.step(ctl(1,0,steer,hb));
    const pre = car.state();
    o.scene.reset!();
    const sp: string[] = [];
    for (let i = 0; i < 240; i++) { o.scene.step(ctl(0,0,0)); if (i % 40 === 39) { const s = car.state(); sp.push(`${s.speed.toFixed(2)}|vy${s.velocity.y.toFixed(2)}|up${s.upright.toFixed(2)}`); } }
    const s = car.state(); const v = Math.hypot(s.velocity.x, s.velocity.z);
    console.log(label, 'pre speed', pre.speed.toFixed(1), 'after reset samples every 40 ticks:', sp.join(' '), 'groundspeed', v.toFixed(2));
  }
  o.close();
})();
