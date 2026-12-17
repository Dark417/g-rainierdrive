// Review PR #19, findings 6 to 8: getting out of a sliding car, `R` beside the parked car, and the 3 m of getting in.
import { afterEach, describe, expect, it } from 'vitest';
import type { ControlInput, Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { DEFAULT_CAR_PHYSICS, DEFAULT_CHARACTER } from '../../src/engine/vehicle';
import { cityWorld, game } from '../../src/games/rainier-drive';
import { canGetIn } from '../../src/games/rainier-drive/on-foot';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const yaw = (h: number) => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });
let physics: PhysicsWorld | null = null, scene: Scene | null = null;
afterEach(() => { scene?.dispose(); physics?.dispose(); scene = physics = null; });
async function city(): Promise<Scene> {
  physics = await createPhysicsWorld();
  scene = await game.scenes.city({ physics, view: null });
  for (let i = 0; i < 120; i++) scene.step(NONE);
  return scene;
}

describe('the rules on foot (P11 review)', () => {
  it('nobody gets out of a car that slides sideways', async () => {
    const s = await city();
    // a wide street, so that a handbrake turn has room
    const e = cityWorld().graph.edges.filter((x) => !x.bridge && !x.tunnel && Math.hypot(x.points[0].x, x.points[0].z) < 4000).sort((a, b) => b.width - a.width)[0];
    const a = e.points[0], b = e.points[1], h = Math.atan2(b.x - a.x, -(b.z - a.z));
    s.car!.spawn({ position: { x: a.x, y: a.y + 0.9, z: a.z }, rotation: yaw(h) }, 18);
    let slides = 0;
    for (let t = 0; t < 400; t++) {
      s.step({ ...NONE, steer: 1, handbrake: 1 });
      const c = s.car!.state(), sideways = Math.hypot(c.velocity.x, c.velocity.z);
      if (Math.abs(c.speed) >= 2 || sideways <= 2.2 || !c.onGround) continue;
      slides++;
      expect(s.getInOut!(), `forward ${c.speed.toFixed(2)} m/s, in all ${sideways.toFixed(2)} m/s`).toBe('Stop the car first');
    }
    expect(slides).toBeGreaterThan(0);
  }, 60_000);

  it('R on foot never puts the person into the parked car, also where there is no sidewalk', async () => {
    const s = await city(), { graph, corridor } = cityWorld(), half = DEFAULT_CAR_PHYSICS.halfExtents, R = DEFAULT_CHARACTER.radius;
    const roads = graph.edges.filter((e) => (e.bridge || /motorway/.test(e.highway)) && e.length > 60 && Math.hypot(e.points[0].x, e.points[0].z) < 4000);
    let n = 0;
    for (const e of roads.slice(0, 40)) {
      const k = Math.floor(e.points.length / 2), a = e.points[k - 1], b = e.points[k], h = Math.atan2(b.x - a.x, -(b.z - a.z));
      s.possess(s.car!);
      s.car!.spawn(corridor.nearestValidPose({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }), 0);
      for (let i = 0; i < 30; i++) s.step(NONE);
      const c = s.car!.state();
      if (s.getInOut!() !== null) continue;
      n++;
      s.reset!();
      const p = s.person!.state().pose.position, q = c.pose.position, dx = p.x - q.x, dz = p.z - q.z, sn = Math.sin(c.heading), cs = Math.cos(c.heading);
      const gap = Math.max(Math.abs(dx * cs + dz * sn) - half.x, Math.abs(dx * sn - dz * cs) - half.z);
      expect(gap, `${e.name || e.highway}, heading ${h.toFixed(1)}`).toBeGreaterThan(R);
      expect(corridor.contains(p, R)).toBe(true);
    }
    expect(n).toBeGreaterThan(5);
  }, 120_000);

  it('3 m to the car are 3 m in all directions together', () => {
    const at = (p: Vec3) => ({ state: () => ({ pose: { position: p } }) });
    const near = (x: number, y: number) => {
      const person = at({ x, y, z: 0 });
      return canGetIn({ car: at({ x: 0, y: 0, z: 0 }), person, active: person } as unknown as Scene);
    };
    expect(near(2.9, 0.2)).toBe(true);
    expect(near(2.9, 1.9)).toBe(false);
  });
});
