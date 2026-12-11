// F7 sweep: the same poses as the regression test (SEED, N, SPEEDS); prints flips per speed.
import { open, roadWorld, yaw, createRng } from './common';
(async () => {
  const o = await open(); const scene = o.scene; const car = scene.active; const { graph } = roadWorld();
  const deg = new Map<number, number>();
  for (const e of graph.edges) { deg.set(e.from, (deg.get(e.from) ?? 0) + 1); deg.set(e.to, (deg.get(e.to) ?? 0) + 1); }
  const junctions = [...graph.nodes.values()].filter((j) => (deg.get(j.id) ?? 0) >= 3);
  const N = Number(process.env.N ?? 300), SEED = Number(process.env.SEED ?? 16);
  const out: string[] = [];
  for (const speed of (process.env.SPEEDS ?? '25,30').split(',').map(Number)) {
    const rng = createRng(SEED); let flips = 0, maxLat = 0;
    for (let k = 0; k < N; k++) {
      const j = junctions[Math.floor(rng() * junctions.length)]; const heading = rng() * 2 * Math.PI; const steer = rng() < 0.5 ? 1 : -1;
      car.spawn({ position: { x: j.pos.x, y: 1, z: j.pos.z }, rotation: yaw(heading) }, speed);
      for (let i = 0; i < 400; i++) { scene.step({ throttle: 1, brake: 0, steer, handbrake: 0 }); if (car.state().upright < 0.3) { flips++; break; } }
    }
    out.push(`sp${speed}: ${flips}/${N}`);
  }
  console.log(`seed ${SEED}`, out.join('  '));
  o.close();
})();
