// P12-F3-T1: launch, fly, land and drive on in the city scene.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mesh } from 'three';
import { intoCar, type ControlInput, type Scene } from '../../src/engine/core';
import { createParagliderMesh } from '../../src/engine/render';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { ABOVE_GROUND, INVARIANTS, INVARIANTS_P2 } from '../../src/engine/testkit';
import { LAUNCHES, cityWorld, game } from '../../src/games/rainier-drive';
import { hudText } from '../../src/games/rainier-drive/hud';
import { muirHeights } from '../../tools/playtest/muir-heights';

const IDLE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const groundAt = muirHeights(cityWorld().enu);
const muir = LAUNCHES[0];

let physics: PhysicsWorld | null = null;
let scene: Scene;
afterEach(() => { if (physics) { scene.dispose(); physics.dispose(); } physics = null; });

async function city(landHeight?: typeof groundAt): Promise<void> {
  physics = await createPhysicsWorld();
  scene = await game.scenes.city({ physics, view: null, tilesOff: true, landHeight });
}

/** Steps while `going()`, at most `max`, with every invariant of `list` checked after each step; returns the steps made. */
function go(max: number, input: () => Partial<ControlInput>, list: typeof INVARIANTS, going: () => boolean = () => true): number {
  const run = {};
  let tick = 0;
  for (; tick < max && going(); tick++) {
    const i = { ...IDLE, ...input() };
    scene.step(i);
    for (const inv of list) {
      expect(inv.check({ tick, state: scene.active.state(), constraint: scene.constraint, topSpeed: scene.active.topSpeed, input: i, run }), `${inv.id} at ${tick}`).toBeNull();
    }
  }
  return tick;
}
const AIR = [...INVARIANTS, ABOVE_GROUND];

describe('flying in the city scene (P12-F3-T1)', () => {
  it('goes to Camp Muir, takes off, flies 60 s, lands, and drives away from the nearest road: no violation', async () => {
    await city(groundAt);
    go(60, () => ({}), INVARIANTS_P2);
    const stood = scene.car!.state().pose.position;
    scene.toLaunch!('campMuir');
    expect(scene.active.kind).toBe('paraglider');
    expect(scene.flight!()!.waiting).toBe(true);
    const p = scene.active.state().pose.position;
    expect(p.y - groundAt(p.x, p.z)!).toBeLessThan(1.5); // it stands on the land
    go(120, () => ({ throttle: 1, steer: 1 }), AIR); // nothing moves before E
    expect(scene.active.state().pose.position).toEqual(p);
    const c = scene.car!.state().pose.position;
    expect(Math.hypot(c.x - stood.x, c.y - stood.y, c.z - stood.z)).toBeLessThan(0.01); // the car waits where it was, 90 km away

    expect(scene.getInOut!()).toBeNull();
    go(3600, () => ({}), AIR);
    const s = scene.active.state();
    expect(scene.flight!()!.waiting).toBe(false);
    expect(Math.hypot(s.pose.position.x - p.x, s.pose.position.z - p.z)).toBeGreaterThan(600);
    expect(scene.getInOut!()).toBe('Land first');

    // back towards the mountain: the land comes up to meet the wing
    let lowest = { x: 0, z: 0 };
    const uphill = (): Partial<ControlInput> => {
      const st = scene.active.state();
      lowest = st.pose.position;
      const off = Math.atan2(Math.sin(muir.heading + Math.PI - st.heading), Math.cos(muir.heading + Math.PI - st.heading));
      return { steer: Math.max(-1, Math.min(1, off * 2)), throttle: 1 };
    };
    const steps = go(60 * 600, uphill, AIR.filter((i) => i.id !== 'no-tunnel'), () => scene.active.kind === 'paraglider');
    expect(steps).toBeLessThan(60 * 600);

    expect(scene.active).toBe(scene.car);
    expect(scene.flight!()).toBeNull();
    const road = cityWorld().corridor.nearestValidPose({ ...lowest, y: 0 }, { planar: true }).position;
    const car = scene.active.state().pose.position;
    expect(Math.hypot(car.x - road.x, car.z - road.z)).toBeLessThan(1);
    go(60, () => ({}), INVARIANTS_P2);
    const from = scene.active.state().pose.position;
    go(240, () => ({ throttle: 0.5 }), INVARIANTS);
    const to = scene.active.state().pose.position;
    expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeGreaterThan(5);
  }, 120_000);

  // P12-F6-T1: coarse terrain tiles lay up to 45 m below the fine ones that replaced them; the flight was over at once.
  it.each([['before E', 0], ['after E', 120]])('finer land that arrives %s does not end the flight', async (_when, ticksAfterE) => {
    let fine = false;
    await city((x, z) => { const h = groundAt(x, z); return h === null ? null : fine ? h : h - 40; });
    scene.toLaunch!('campMuir');
    go(10, () => ({}), AIR);
    if (ticksAfterE === 0) fine = true; // no step in between: the page draws tiles while the game is paused
    expect(scene.getInOut!()).toBeNull();
    go(ticksAfterE, () => ({}), AIR);
    fine = true;
    go(1200, () => ({}), AIR.filter((i) => i.id !== 'no-tunnel'));
    expect(scene.flight!()).not.toBeNull();
    const { x, y, z } = scene.active.state().pose.position;
    expect(y - groundAt(x, z)!).toBeGreaterThan(5);
  }, 120_000);

  // Review PR #20 finding 1: the tile came after E, before the first step in the air.
  it('finer land that arrives between E and the first step does not end the flight', async () => {
    let fine = false;
    await city((x, z) => { const h = groundAt(x, z); return h === null ? null : fine ? h : h - 45; });
    scene.toLaunch!('campMuir');
    go(10, () => ({}), AIR);
    expect(scene.getInOut!()).toBeNull();
    fine = true;
    go(600, () => ({}), AIR.filter((i) => i.id !== 'no-tunnel'));
    expect(scene.flight!()).not.toBeNull();
    expect(scene.active.state().onGround).toBe(false);
  }, 120_000);

  // ... and land that rises far below does not move the wing.
  it('finer land far below changes nothing', async () => {
    let more = 0;
    await city((x, z) => { const h = groundAt(x, z); return h === null ? null : h - 300 + more; });
    scene.toLaunch!('campMuir');
    scene.getInOut!();
    go(600, () => ({}), AIR);
    more = -300;
    go(60, () => ({}), AIR);
    const before = scene.active.state().pose.position.y;
    more = 0;
    go(1, () => ({}), AIR);
    expect(Math.abs(scene.active.state().pose.position.y - before)).toBeLessThan(0.1);
  }, 120_000);

  it('without known land the flight still ends, at the height of the nearest road', async () => {
    await city();
    scene.toLaunch!('tigerMountain');
    scene.getInOut!();
    expect(scene.flight!()!.height).toBeGreaterThan(50);
    const steps = go(60 * 1200, () => ({ throttle: 1, steer: 1 }), AIR, () => scene.active.kind === 'paraglider');
    expect(steps).toBeLessThan(60 * 1200);
    expect(scene.active).toBe(scene.car);
  }, 120_000);

  it('in the air roads are looked up in plan: by distance in space every road in the network would be searched from 3,000 m up', async () => {
    await city(groundAt);
    scene.toLaunch!('campMuir');
    const look = vi.spyOn(cityWorld().graph, 'nearestEdge');
    scene.getInOut!();
    go(120, () => ({}), AIR);
    const calls = look.mock.calls;
    look.mockRestore();
    expect(calls.length).toBeGreaterThan(5);
    for (const [, opts] of calls) expect(opts?.planar).toBe(true);
  }, 120_000);

  it('R goes back to the launch place, a teleport takes the player into the car, and on foot one can go flying too', async () => {
    await city(groundAt);
    go(60, () => ({}), INVARIANTS_P2);
    expect(scene.getInOut!()).toBeNull(); // gets out
    expect(scene.active).toBe(scene.person);
    scene.toLaunch!('campMuir');
    const start = scene.active.state().pose;
    scene.getInOut!();
    go(300, () => ({}), AIR);
    scene.reset!();
    expect(scene.flight!()!.waiting).toBe(true);
    expect(scene.active.state().pose).toEqual(start);
    intoCar(scene);
    expect(scene.active).toBe(scene.car);
    scene.active.spawn(scene.constraint!.nearestValidPose(scene.active.state().pose.position), 0);
    go(60, () => ({}), INVARIANTS_P2);
    expect(() => scene.toLaunch!('nowhere')).toThrow(/campMuir/);
  }, 120_000);

  /** Flies on from here: `up` metres over what counts as the ground. */
  const flyAt = (up: number): void => {
    const f = scene.flightState!()!, h = scene.flight!()!.height;
    scene.restoreFlight!({ ...f, waiting: false, wing: { ...f.wing, speed: 10.5, landed: false, position: { ...f.wing.position, y: f.wing.position.y - h + up } } });
  };

  it('where no land is known a higher floor under the wing is a landing on it, not below it', async () => {
    await city();
    scene.toLaunch!('tigerMountain');
    flyAt(-30); // as when the next square's nearest road lies 30 m higher
    go(1, () => ({}), [ABOVE_GROUND]);
    expect(scene.flight!()!.height).toBeGreaterThanOrEqual(0);
    go(200, () => ({}), [], () => scene.active.kind === 'paraglider');
    expect(scene.active).toBe(scene.car);
  }, 120_000);

  it('a landing stays one when the land loads lower a moment later', async () => {
    let land: number | null = null;
    await city(() => land);
    scene.toLaunch!('tigerMountain');
    flyAt(1);
    go(5, () => ({}), []);
    expect(scene.active.kind).toBe('paraglider');
    land = -500;
    const steps = go(200, () => ({}), [], () => scene.active.kind === 'paraglider');
    expect(steps).toBeLessThan(120);
    expect(scene.active).toBe(scene.car);
  }, 120_000);

  it('traffic stops at 300 m in the very step the wing passes them, so a replay stops it there too', async () => {
    let land = 800;
    await city(() => land);
    scene.toLaunch!('tigerMountain');
    flyAt(200);
    for (let k = 0; k < 4; k++) { // whatever the step counter says
      go(7, () => ({}), []);
      land = 100;
      const before = JSON.stringify(scene.trafficSnapshot!());
      go(1, () => ({}), []);
      expect(JSON.stringify(scene.trafficSnapshot!())).toBe(before);
      land = 800;
    }
  }, 120_000);
});

describe('the HUD and the wing', () => {
  it('shows height and climb in the air', () => {
    expect(hudText(10.5, 'I-5', 1, { height: 123.4, climb: -1.17 })).toBe('23 mph · 123 m up · ↓1.2 m/s');
    expect(hudText(10.5, 'I-5', 4, { height: 80, climb: 2 })).toBe('23 mph · 80 m up · ↑2.0 m/s · 4×');
    expect(hudText(0, 'I-5', 1, { height: 0.9, climb: -0.01 })).toBe('0 mph · 1 m up · 0.0 m/s');
    expect(hudText(10.5, 'I-5', 1, null)).toBe('23 mph · I-5');
  });

  it('the canopy is above the pilot and leans to the side of the turn', () => {
    const m = createParagliderMesh();
    const middle = (lean: number): number => {
      m.setPose({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, lean);
      m.root.updateMatrixWorld(true);
      const cloth = m.root.children[0].children[0] as Mesh, p = cloth.geometry.getAttribute('position');
      let x = 0, low = Infinity;
      const v = cloth.position.clone();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as never, i).applyMatrix4(cloth.matrixWorld); x += v.x / p.count; low = Math.min(low, v.y); }
      if (lean === 0) expect(low).toBeGreaterThan(5);
      return x;
    };
    expect(middle(0)).toBeCloseTo(0, 3);
    expect(middle(0.5)).toBeGreaterThan(2); // facing north, right is east (+x)
    m.dispose();
  });
});
