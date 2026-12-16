import { describe, expect, it } from 'vitest';
import type { ControlInput } from '../../src/engine/core';
import { createEnu } from '../../src/engine/geo';
import type { Pose, Vec3 } from '../../src/engine/sim';
import { createParaglider, DEFAULT_PARAGLIDER, LANDING_HEIGHT, LIFT_CEILING, slopeLift, type Air } from '../../src/engine/vehicle';
import { createAboveGround } from '../../src/engine/world';
import { ABOVE_GROUND, INVARIANTS, soarBot } from '../../src/engine/testkit';
import { CAMP_MUIR, muirHeights } from '../../tools/playtest/muir-heights';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const DEG = Math.PI / 180;
const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
const groundAt = muirHeights(enu);
const muir = enu.toLocal(CAMP_MUIR);
const START: Vec3 = { x: muir.x, y: groundAt(muir.x, muir.z)! + 10, z: muir.z };
const pose = (position: Vec3, heading: number): Pose => ({ position, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } });
const STILL: Air = { groundAt: () => null };

/** Flies `seconds` with one input in still air over unknown ground. */
function fly(input: Partial<ControlInput>, seconds: number) {
  const wing = createParaglider(STILL);
  wing.spawn(pose({ x: 0, y: 1000, z: 0 }, 0));
  for (let t = 0; t < seconds * 60; t++) wing.applyInput({ ...NONE, ...input });
  return wing.state();
}

describe('paraglider (P12-F2)', () => {
  it('flies straight from Camp Muir on 150 degrees as the computed line says: height and time within 5 %', () => {
    // The computed line, on its own: 1.17 m down for every 10.5 m forward, until it meets the land or leaves the known tiles.
    const hd = 150 * DEG, { speed, sink } = DEFAULT_PARAGLIDER.trim;
    let d = 0;
    const lineY = (m: number): number => START.y - (m * sink) / speed;
    const landUnder = (m: number): number | null => groundAt(START.x + Math.sin(hd) * m, START.z - Math.cos(hd) * m);
    for (; ; d++) {
      const h = landUnder(d);
      if (h === null || lineY(d) <= h + LANDING_HEIGHT) break;
    }
    expect(d).toBeGreaterThan(10_000); // it does fly far: the plan's 23 km reach beyond the three tiles

    const wing = createParaglider({ groundAt });
    wing.spawn(pose(START, hd));
    let ticks = 0;
    while (!wing.state().onGround && groundAt(wing.state().pose.position.x, wing.state().pose.position.z) !== null) {
      wing.applyInput(NONE);
      if (++ticks > 60 * 3600) break;
    }
    const p = wing.state().pose.position;
    const want = d / speed, lost = START.y - lineY(d);
    expect(Math.abs(ticks / 60 - want) / want).toBeLessThan(0.05);
    expect(Math.abs(START.y - p.y - lost) / lost).toBeLessThan(0.05);
    expect(Math.abs(Math.hypot(p.x - START.x, p.z - START.z) - d) / d).toBeLessThan(0.05);
  });

  it('stays up 10 minutes in the lift of the ridge and never goes below the ground', () => {
    const air: Air = { groundAt, wind: { from: 225 * DEG, speed: 7 } };
    const constraint = createAboveGround(groundAt, 10);
    const wing = createParaglider(air), bot = soarBot(air, DEFAULT_PARAGLIDER), run = {};
    wing.spawn(pose(START, 150 * DEG));
    const bad: string[] = [];
    for (let tick = 0; tick < 36_000 && bad.length === 0; tick++) {
      const input = bot(wing.state(), tick);
      wing.applyInput(input);
      const state = wing.state();
      expect(state.onGround, `landed at tick ${tick}`).toBe(false);
      for (const inv of [...INVARIANTS, ABOVE_GROUND]) {
        const v = inv.check({ tick, state, constraint, topSpeed: wing.topSpeed, input, run });
        if (v) bad.push(`${inv.id} at ${tick}: ${v}`);
      }
    }
    expect(bad).toEqual([]);
    // without lift it would be 700 m lower by now; it has gained height instead, over ground it knows
    const p = wing.state().pose.position;
    expect(p.y).toBeGreaterThan(START.y);
    expect(groundAt(p.x, p.z)).not.toBeNull();
  });

  it('the same inputs twice give the same flight to the bit', () => {
    const run = (): unknown[] => {
      const air: Air = { groundAt, wind: { from: 225 * DEG, speed: 7 } };
      const wing = createParaglider(air);
      wing.spawn(pose(START, 150 * DEG));
      const out: unknown[] = [];
      for (let t = 0; t < 6000; t++) {
        wing.applyInput({ ...NONE, steer: Math.sin(t / 200), throttle: t % 900 < 300 ? 1 : 0, brake: t % 700 < 100 ? 1 : 0 });
        if (t % 100 === 0) out.push(wing.state());
      }
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('throttle flies faster and sinks faster, the brake flies slower', () => {
    const [slow, trim, fast] = [fly({ brake: 1 }, 30), fly({}, 30), fly({ throttle: 1 }, 30)];
    expect(slow.speed).toBeCloseTo(8, 6);
    expect(trim.speed).toBeCloseTo(10.5, 6);
    expect(fast.speed).toBeCloseTo(13, 6);
    expect(fast.velocity.y).toBeLessThan(trim.velocity.y);
  });

  it('steers right with a lean to the right, level again when the key is let go, and a turn costs height', () => {
    const wing = createParaglider(STILL);
    wing.spawn(pose({ x: 0, y: 1000, z: 0 }, 0));
    for (let t = 0; t < 120; t++) wing.applyInput({ ...NONE, steer: 1 });
    expect(wing.state().heading).toBeGreaterThan(0.3);
    expect(wing.state().pose.position.x).toBeGreaterThan(0); // north is -z, so right is +x
    expect(wing.state().lean).toBeCloseTo(DEFAULT_PARAGLIDER.maxBank, 6);
    expect(fly({ steer: 1 }, 30).pose.position.y).toBeLessThan(fly({}, 30).pose.position.y - 3);
    for (let t = 0; t < 120; t++) wing.applyInput(NONE);
    expect(wing.state().lean).toBeCloseTo(0, 9);
  });

  it('lands 2 m above the land (the middle of the pilot), stays there, and flies again after a spawn', () => {
    const wing = createParaglider({ groundAt: () => 100 });
    wing.spawn(pose({ x: 0, y: 110, z: 0 }, 0));
    for (let t = 0; t < 60 * 20; t++) wing.applyInput(NONE);
    const s = wing.state();
    expect(s.onGround).toBe(true);
    expect(s.pose.position.y).toBe(100 + LANDING_HEIGHT);
    expect(s.velocity).toEqual({ x: 0, y: 0, z: -0 });
    wing.applyInput({ ...NONE, throttle: 1 });
    expect(wing.state().pose).toEqual(s.pose);
    wing.spawn(pose({ x: 0, y: 150, z: 0 }, 0));
    wing.applyInput(NONE);
    expect(wing.state().onGround).toBe(false);
  });

  it('lift: wind against a slope, fading to nothing 200 m up, none behind the ridge and never more than the wind', () => {
    const slope = (k: number): Air => ({ groundAt: (x) => x * k, wind: { from: 270 * DEG, speed: 6 } }); // land rises to the east, wind from the west
    expect(slopeLift(slope(0.5), { x: 0, y: 0, z: 0 })).toBeCloseTo(3, 6);
    expect(slopeLift(slope(0.5), { x: 0, y: LIFT_CEILING / 2, z: 0 })).toBeCloseTo(1.5, 6);
    expect(slopeLift(slope(0.5), { x: 0, y: LIFT_CEILING, z: 0 })).toBe(0);
    expect(slopeLift(slope(-0.5), { x: 0, y: 0, z: 0 })).toBe(0);
    expect(slopeLift(slope(4), { x: 0, y: 0, z: 0 })).toBeCloseTo(6, 6);
    expect(slopeLift({ groundAt: () => null, wind: { from: 0, speed: 6 } }, { x: 0, y: 0, z: 0 })).toBe(0);
  });

  it('a broken input does not break the flight', () => {
    const s = fly({ steer: NaN, throttle: Infinity, brake: NaN }, 2);
    expect(Object.values(s.pose.position).every(Number.isFinite)).toBe(true);
  });

  it('above-ground constraint: contains and nearestValidPose follow the land', () => {
    const c = createAboveGround((x) => (x > 0 ? 50 : null), 10);
    expect(c.contains({ x: 1, y: 49, z: 0 })).toBe(false);
    expect(c.contains({ x: 1, y: 51, z: 0 })).toBe(true);
    expect(c.contains({ x: 1, y: 51, z: 0 }, 2)).toBe(false);
    expect(c.contains({ x: -1, y: -500, z: 0 })).toBe(true);
    expect(c.nearestValidPose({ x: 1, y: 0, z: 3 }).position).toEqual({ x: 1, y: 60, z: 3 });
    expect(c.nearestValidPose({ x: 1, y: 90, z: 3 }).position.y).toBe(90);
  });
});
