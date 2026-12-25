// P10-F6-T5 follow-up: downtown streets jump by up to 25 % where they cross another one. A car that leaves the ground
// there at speed must come down on its wheels (the P2 lap rolled over on 5th Avenue, 2026-12-15).
import { afterEach, expect, it } from 'vitest';
import type { PhysicsWorld } from '../../src/engine/sim';
import { createPhysicsWorld } from '../../src/engine/sim';
import { followRoute } from '../../src/engine/testkit';
import { createCar } from '../../src/engine/vehicle';
import { buildCorridor } from '../../src/engine/world';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { carPhysics } from '../../src/games/rainier-drive/car-physics';
import { regionSquare } from './region-square';

let physics: PhysicsWorld | null = null;
afterEach(() => { physics?.dispose(); physics = null; });

it('5th Avenue downhill over its crossings, 21 runs from slightly different places and speeds: never near rolling over', async () => {
  const { enu, graph } = cityWorld();
  const corridor = buildCorridor(graph, { spawnY: 0.6, layered: true }); // the road alone
  const r = regionSquare(corridor);
  physics = await createPhysicsWorld();
  physics.addStaticTrimesh(r.positions, r.indices);
  physics.addStaticBoxes(r.boxes, { friction: 0 });
  physics.step();
  const car = createCar(physics, carPhysics);
  const loop = game.routes.loop.map((p) => enu.toLocal(p));
  const near = (x: number, z: number): number => loop.reduce((b, p, k) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(loop[b].x - x, loop[b].z - z) ? k : b), 0);
  const route = loop.slice(near(1135, 1265), near(1330, 1590) + 1);
  expect(route.length).toBeGreaterThan(5);
  const a = route[0], b = route[1], h = Math.atan2(b.x - a.x, -(b.z - a.z));
  let low = 1, air = 0;
  for (let k = 0; k < 21; k++) {
    const side = ((k % 7) - 3) * 0.4, speed = 18 + Math.floor(k / 7) * 2;
    const x = a.x + Math.cos(h) * side, z = a.z + Math.sin(h) * side;
    car.spawn({ position: { x, y: corridor.surfaceHeight({ x, y: graph.nearestEdge(a, { planar: true }).edge.points[0].y, z })! + 0.9, z }, rotation: { x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) } }, speed);
    const bot = followRoute(route);
    for (let t = 0; t < 1500 && bot.progress() < 0.99; t++) {
      car.applyInput(bot(car.state(), t));
      physics.step();
      car.postStep();
      low = Math.min(low, car.state().upright);
      if (!car.state().onGround) air++;
    }
    expect(bot.progress(), `run ${k}`).toBeGreaterThan(0.98);
  }
  console.log(`lowest upright ${low.toFixed(2)}, ${(air / 60).toFixed(1)} s in the air`);
  expect(air).toBeGreaterThan(60);
  expect(low).toBeGreaterThan(0.6);
}, 120_000);
