import { open, roadWorld, ctl } from './common';
const { corridor, graph } = roadWorld();
const cases = [
  { name: 'handbrake-topspeed', pos: [-340.3616867107492, 312.4804144721614], q: { x: 0, y: -0.37969430844296537, z: 0, w: 0.925112010588998 }, sp: 28 },
  { name: 'handbrake-topspeed', pos: [1656.9959935610952, -875.0830424220467], q: { x: 0, y: -0.39095279846090986, z: 0, w: 0.9204107286291177 }, sp: 28 },
  { name: 'handbrake-topspeed', pos: [1605.2881789612904, 222.4346384991607], q: { x: 0, y: -0.8181294968030536, z: 0, w: 0.575034022002857 }, sp: 28 },
  { name: 'fulllock-circle', pos: [1147.2254456533894, 10519.543848445404], q: { x: 0, y: -0.8228063909172775, z: 0, w: -0.5683217777506722 }, sp: 20 },
  { name: 'reverse-hard', pos: [1147.2254456533894, 10519.543848445404], q: { x: 0, y: -0.8542424625573545, z: 0, w: -0.519874807202606 }, sp: 0 },
  { name: 'fulllock-circle', pos: [6496.267329256109, 18201.278054250284], q: { x: 0, y: -0.5414004169985546, z: 0, w: 0.8407648829927372 }, sp: 20 },
];
const f = (name: string, n: number) => name === 'handbrake-topspeed' ? (n < 300 ? ctl(1,0,0) : n < 420 ? ctl(1,0,0.5,1) : ctl(0,1,0)) : name === 'fulllock-circle' ? ctl(1,0,1) : ctl(0,1,1);
(async () => {
  const o = await open(); const car = o.scene.active;
  for (const c of cases) {
    car.spawn({ position: { x: c.pos[0], y: 1, z: c.pos[1] }, rotation: c.q }, c.sp);
    const ne = graph.nearestEdge({ x: c.pos[0], y: 0, z: c.pos[1] });
    console.log(c.name, 'at', c.pos.map(v => v.toFixed(0)).join(','), 'edge', ne.edge.id, ne.edge.highway, 'w', ne.edge.width, 'contains margin 2.5:', corridor.contains({ x: c.pos[0], y: 0, z: c.pos[1] }, 2.5));
    let prevUp = 1; const log: string[] = [];
    for (let i = 0; i < 700; i++) { o.scene.step(f(c.name, i)); const s = car.state();
      if (s.upright < 0.8 && prevUp >= 0.8 || (i % 20 === 0 && s.upright < 0.8 && log.length < 6)) log.push(`i${i} up${s.upright.toFixed(2)} y${s.pose.position.y.toFixed(2)} sp${s.speed.toFixed(1)} gnd${s.onGround} pos(${s.pose.position.x.toFixed(1)},${s.pose.position.z.toFixed(1)})`);
      prevUp = s.upright; if (s.upright < 0.3) { log.push(`FLIP i${i} up${s.upright.toFixed(2)} y${s.pose.position.y.toFixed(2)}`); break; } }
    console.log('  ', log.join(' | '));
  }
  o.close();
})();
