import { open, ctl, roadWorld } from './common';
(async () => {
  const o = await open(); const car = o.scene.active; const { corridor } = roadWorld();
  for (const [x, z] of [[1558.59, 12479.16], [450.04, 257.06]]) {
    for (const sp of [0, 10, 20]) {
      car.spawn({ position: { x, y: 3, z }, rotation: { x:0,y:0,z:0,w:1 } }, sp);
      for (let i = 0; i < 90; i++) o.scene.step(ctl(0.5,0,0.3));
      o.scene.reset!();
      const log: string[] = [];
      for (let i = 0; i < 300; i++) { o.scene.step(ctl(0,0,0)); if (i % 60 === 59) { const s = car.state(); log.push(`${s.speed.toFixed(2)}@${s.pose.position.x.toFixed(1)},${s.pose.position.z.toFixed(1)}`); } }
      console.log(x, z, 'sp', sp, log.join(' '));
    }
  }
  o.close();
})();
