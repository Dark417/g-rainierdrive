// P10-F6-T2: the city has sidewalks: the car may drive on them, at 70 % of its top speed (card C11), and speeds up again on the road.
import { afterEach, describe, expect, it } from 'vitest';
import type { Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { ON_ROAD } from '../../src/engine/testkit';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { onSidewalk, SIDEWALK, SIDEWALK_M } from '../../src/games/rainier-drive/sidewalk';
import { isHardEdge, type RoadEdge } from '../../src/engine/world';

const GAS = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };
let open: { scene: Scene; physics: PhysicsWorld } | null = null;
afterEach(() => { open?.scene.dispose(); open?.physics.dispose(); open = null; });
const city = async (): Promise<Scene> => {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes.city({ physics, view: null } as never);
  open = { scene, physics };
  return scene;
};

/** A straight level soft street of 170 m or more, free on its right side, and the pose `right` m right of its centre line. */
function street(): { e: RoadEdge; at(right: number, along: number): { position: { x: number; y: number; z: number }; rotation: { x: number; y: number; z: number; w: number } } } {
  const { graph, corridor } = cityWorld();
  for (const e of graph.edges) {
    const a = e.points[0], b = e.points[e.points.length - 1];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (SIDEWALK.hard!(e) || L < 170 || e.length - L > 0.05 || Math.abs(b.y - a.y) > 2) continue;
    const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, h = Math.atan2(ux, -uz);
    const at = (right: number, along: number) => {
      const x = a.x + ux * along - uz * right, z = a.z + uz * along + ux * right;
      const y = corridor.surfaceHeight({ x, y: a.y + ((b.y - a.y) * along) / L + 0.5, z });
      return { position: { x, y: (y ?? NaN) + 0.6, z }, rotation: { x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) } };
    };
    let free = true;
    for (let s = 5; s < L - 5 && free; s += 2) {
      const p = at(e.width / 2 + SIDEWALK_M - 1.2, s).position;
      free = corridor.contains(p, 0.9) && !corridor.onRoad!(p) && corridor.onRoad!(at(e.width / 2 - 0.2, s).position);
    }
    if (free) return { e, at };
  }
  throw new Error('no such street');
}

describe('sidewalk', () => {
  it('slows to 70 % of the top speed within 2 s, and the car is fast again on the road', async () => {
    const scene = await city();
    const { e, at } = street();
    const car = scene.active, top = car.topSpeed;
    const drive = (right: number): number => {
      car.spawn(at(right, 8), top * 0.97);
      for (let t = 0; t < 120; t++) scene.step(GAS);
      const s = car.state();
      expect(s.upright).toBeGreaterThan(0.95);
      expect(scene.constraint!.contains(s.pose.position)).toBe(true);
      return s.speed / top;
    };
    const walk = drive(e.width / 2 + SIDEWALK_M - 1.2);
    console.log(`${e.name || e.highway}: ${(walk * 100).toFixed(0)} % of top speed after 2 s on the sidewalk`);
    expect(walk).toBeGreaterThan(0.62);
    expect(walk).toBeLessThan(0.75);
    expect(drive(0)).toBeGreaterThan(0.9);
  }, 60_000);

  it('changes nothing below the limit, and never takes away a brake or the steering', () => {
    const i = { throttle: 1, brake: 0, steer: 0.4, handbrake: 0 };
    expect(onSidewalk(i, 15, 30)).toBe(i);
    expect(onSidewalk(i, -5, 30)).toBe(i);
    expect(onSidewalk(i, 25, 30)).toEqual({ throttle: 0, brake: 0.7, steer: 0.4, handbrake: 0 });
    expect(onSidewalk({ ...i, brake: 1 }, 25, 30).brake).toBe(1);
  });

  it('roads at the shore keep their wall, as do bridges and motorways', () => {
    const { graph } = cityWorld();
    const shore = graph.edges.filter((e) => e.points.some((p) => p.y < 2) && !isHardEdge(e));
    expect(shore.length).toBeGreaterThan(0);
    for (const e of shore) expect(SIDEWALK.hard!(e)).toBe(true);
  });

  it('on-road: a second on the sidewalk is a violation, a short cut over a corner is not', async () => {
    const scene = await city();
    const { e, at } = street();
    const run = (ticks: number): string | null => {
      const token = {};
      let bad: string | null = null;
      for (let tick = 0; tick < 200; tick++) {
        scene.active.spawn(at(tick < ticks ? e.width / 2 + 1 : 0, 50));
        bad ??= ON_ROAD.check({ tick, state: scene.active.state(), constraint: scene.constraint, topSpeed: 30, run: token });
      }
      return bad;
    };
    expect(run(50)).toBeNull();
    expect(run(70)).toMatch(/beside the road/);
  }, 60_000);
});
