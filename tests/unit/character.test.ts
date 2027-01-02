// P11-F1-T1: a person walks and runs on real streets, climbs curbs, is stopped by the corridor's walls, and does the same thing twice.
import { afterEach, describe, expect, it } from 'vitest';
import { createRng, SIM_DT, type ControlInput } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { INVARIANTS_P2 } from '../../src/engine/testkit';
import { createCharacter, DEFAULT_CHARACTER, type Vehicle } from '../../src/engine/vehicle';
import type { Corridor, RoadEdge } from '../../src/engine/world';
import { cityWorld } from '../../src/games/rainier-drive';
import { CURB_M, SIDEWALK, SIDEWALK_M } from '../../src/games/rainier-drive/sidewalk';
import { regionSquare } from './region-square';

const IDLE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const CENTRE = DEFAULT_CHARACTER.height / 2 + 0.02; // of the body over the ground
const yaw = (h: number) => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });
let physics: PhysicsWorld | null = null;
afterEach(() => { physics?.dispose(); physics = null; });

/** A person in a world with the city's colliders of the 2 km squares round these points; without points a flat floor at 0. */
async function person(...at: Vec3[]): Promise<{ who: Vehicle; go(ticks: number, input: Partial<ControlInput>, each?: () => void): void }> {
  physics?.dispose();
  const world = (physics = await createPhysicsWorld());
  if (at.length === 0) world.addStaticTrimesh(new Float32Array([-200, 0, -200, 200, 0, -200, -200, 0, 200, 200, 0, 200]), new Uint32Array([0, 2, 1, 1, 2, 3]));
  for (const key of new Set(at.map((p) => `${Math.floor(p.x / 2000)},${Math.floor(p.z / 2000)}`))) {
    const [ci, cj] = key.split(',').map(Number), r = regionSquare(cityWorld().corridor, ci * 2000, cj * 2000, (ci + 1) * 2000, (cj + 1) * 2000);
    world.addStaticTrimesh(r.positions, r.indices);
    world.addStaticBoxes(r.boxes, { friction: 0 });
  }
  world.step();
  const who = createCharacter(world);
  return {
    who,
    go(ticks, input, each) {
      for (let i = 0; i < ticks; i++) {
        who.applyInput({ ...IDLE, ...input });
        world.step();
        who.postStep();
        each?.();
      }
    },
  };
}

/** A straight soft street of 220 m or more with a free sidewalk on both sides, and the point `right` m right of its centre line. */
function street(): { e: RoadEdge; heading: number; at(right: number, along: number): Vec3 } {
  const { graph, corridor } = cityWorld();
  for (const e of graph.edges) {
    const a = e.points[0], b = e.points[e.points.length - 1];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (SIDEWALK.hard!(e) || L < 220 || e.length - L > 0.05) continue;
    const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    const at = (right: number, along: number): Vec3 => {
      const x = a.x + ux * along - uz * right, z = a.z + uz * along + ux * right;
      return { x, y: (corridor.surfaceHeight({ x, y: a.y + ((b.y - a.y) * along) / L + 0.5, z }) ?? NaN) + CENTRE, z };
    };
    const walk = e.width / 2 + SIDEWALK_M / 2;
    let free = true;
    for (let s = 5; s < L - 5 && free; s += 2) {
      for (const side of [1, -1]) free &&= corridor.contains(at(side * walk, s), 0.9) && Math.abs(corridor.curbRise!(at(side * walk, s)) - CURB_M) < 0.01;
    }
    if (free) return { e, heading: Math.atan2(ux, -uz), at };
  }
  throw new Error('no such street');
}

describe('a person on foot', () => {
  it('walks at 1.5 m/s and runs at 5 m/s, the same backwards, sideways and slantwise to where the camera looks', async () => {
    const { who, go } = await person();
    for (const [input, v, dir] of [
      [{ throttle: 1 }, 1.5, 0], [{ throttle: 1, run: 1 }, 5, 0], [{ brake: 1 }, 1.5, Math.PI], [{ steer: 1, run: 1 }, 5, Math.PI / 2], [{ throttle: 1, steer: -1, run: 1 }, 5, -Math.PI / 4],
    ] as [Partial<ControlInput>, number, number][]) {
      for (const look of [0, 2]) {
        who.spawn({ position: { x: 0, y: CENTRE, z: 0 }, rotation: yaw(0) });
        go(60, { ...input, look });
        const p = who.state().pose.position;
        go(120, { ...input, look });
        const q = who.state().pose.position, s = who.state();
        const dx = q.x - p.x, dz = q.z - p.z;
        expect(Math.hypot(dx, dz) / (120 * SIM_DT)).toBeCloseTo(v, 1);
        expect(s.speed).toBeCloseTo(v, 1);
        expect(Math.cos(Math.atan2(dx, -dz) - look - dir)).toBeGreaterThan(0.999);
        expect(Math.cos(s.heading - look - dir), 'it faces where it goes').toBeGreaterThan(0.999);
        expect(s.onGround).toBe(true);
        expect(q.y).toBeCloseTo(CENTRE, 1);
      }
    }
    go(30, {});
    expect(Math.abs(who.state().speed)).toBeLessThan(0.01);
  });

  it('falls, lands, and takes broken input as none', async () => {
    const { who, go } = await person();
    who.spawn({ position: { x: 0, y: 5, z: 0 }, rotation: yaw(1) });
    go(30, {});
    expect(who.state().pose.position.y).toBeCloseTo(5 - 9.81 * 0.5 * 0.25, 0);
    expect(who.state().onGround).toBe(false);
    go(90, { throttle: NaN, look: NaN, run: Infinity });
    const s = who.state();
    expect(s.onGround).toBe(true);
    expect(s.pose.position.y).toBeCloseTo(CENTRE, 1);
    expect(Math.hypot(s.pose.position.x, s.pose.position.z)).toBeLessThan(0.01);
    expect(s.heading).toBeCloseTo(1, 5);
  });

  it('200 m along a sidewalk, over the street and back: both curbs climbed, no violation, the same twice to the bit', async () => {
    const { e, heading, at } = street();
    const { corridor } = cityWorld();
    const side = e.width / 2 + SIDEWALK_M / 2;
    const trip = async (): Promise<string> => {
      const { who, go } = await person(at(0, 5), at(0, 215));
      who.spawn({ position: at(side, 8), rotation: yaw(heading) });
      const run = {};
      let tick = 0;
      const check = (input: Partial<ControlInput>) => () => {
        for (const inv of INVARIANTS_P2) expect(inv.check({ tick, state: who.state(), constraint: corridor, topSpeed: who.topSpeed, input: { ...IDLE, ...input }, run }), inv.id).toBeNull();
        tick++;
      };
      const leg = (seconds: number, input: Partial<ControlInput>) => go(seconds * 60, input, check(input));
      const rise = () => corridor.curbRise!(who.state().pose.position);
      const start = who.state().pose.position;
      leg(134, { throttle: 1, look: heading });
      const end = who.state().pose.position;
      expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeGreaterThan(200);
      for (const turn of [-1, 1]) {
        expect(rise()).toBeCloseTo(CURB_M, 2);
        leg(2, { throttle: 1, look: heading + (turn * Math.PI) / 2 }); // off the curb, onto the street
        expect(rise()).toBe(0);
        expect(corridor.onRoad!(who.state().pose.position)).toBe(true);
        leg((2 * side) / 1.5 - 2, { throttle: 1, look: heading + (turn * Math.PI) / 2 });
        expect(rise(), 'on the far sidewalk').toBeCloseTo(CURB_M, 2);
        expect(who.state().pose.position.y - corridor.surfaceHeight(who.state().pose.position)!).toBeCloseTo(CENTRE, 1);
      }
      console.log(`${e.name || e.highway}: ${tick} ticks`);
      return JSON.stringify(who.state());
    };
    expect(await trip()).toBe(await trip());
  }, 120_000);

  it('100 runs into the walls of downtown: never outside the corridor', async () => {
    const corridor: Corridor = cityWorld().corridor;
    const { who, go } = await person({ x: 1, y: 0, z: 1 });
    const r = regionSquare(corridor), W = r.walls, rng = createRng(5);
    let hits = 0, stopped = 0;
    while (hits < 100) {
      const q = Math.floor((rng() * W.length) / 4), k = q * 4;
      const [x1, z1, x2, z2] = [W[k], W[k + 1], W[k + 2], W[k + 3]], y = (r.wallY[q * 2] + r.wallY[q * 2 + 1]) / 2;
      const len = Math.hypot(x2 - x1, z2 - z1), mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      if (len < 3 || Math.min(mx, mz) < 40 || Math.max(mx, mz) > 1960) continue;
      let nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
      const room = (): boolean => corridor.contains({ x: mx + nx * 2.5, y: y + 0.8, z: mz + nz * 2.5 }, 1);
      if (!room()) { nx = -nx; nz = -nz; }
      if (!room()) continue;
      const from = { x: mx + nx * 2.5, y: y + 0.8, z: mz + nz * 2.5 }, h = corridor.surfaceHeight(from);
      if (h === null || Math.abs(h - y) > 1) continue;
      const look = Math.atan2(-nx, nz) + (rng() - 0.5) * 2;
      who.spawn({ position: { ...from, y: h + CENTRE }, rotation: yaw(look) }, 5);
      go(180, { throttle: 1, run: 1, look }, () => {
        const p = who.state().pose.position;
        if (!corridor.contains(p)) expect.fail(`hit ${hits}: outside at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`);
      });
      hits++;
      if (Math.abs(who.state().speed) < 4.5) stopped++;
    }
    console.log(`${stopped} of ${hits} runs were slowed or stopped by the wall at the end`);
    expect(stopped).toBeGreaterThan(50);
  }, 120_000);
});
