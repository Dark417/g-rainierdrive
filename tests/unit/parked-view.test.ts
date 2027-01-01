// Review PR26 round 3 finding 2: the drawn parked cars were picked where the cars were last looked up, the colliders
// where the player is now. On a ramp beside a street with more than 40 parked cars, a car on the deck got a collider
// before it was drawn: the player hit an invisible car. Every car that can get a collider must be drawn.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../src/engine/sim';
import { PARKED_ID0, createParkedView, drawOrder, onLevel, type NpcVehicle } from '../../src/engine/traffic';

const parked = (i: number, position: Vec3): NpcVehicle => ({
  id: PARKED_ID0 + i, edgeId: 0, dir: 1, lane: -1, position, heading: 0, speed: 0,
  color: 0x777777, modelId: 'generic', body: 'sedan', visualSize: [1.85, 1.45, 4.5],
});
// 45 cars on a cross street at ground level, and 6 on a deck 5 m up that the ramp ahead leads to
const street = Array.from({ length: 45 }, (_, i) => parked(i, { x: (i - 22) * 2.5, y: 0, z: 5 }));
const deck = Array.from({ length: 6 }, (_, i) => parked(100 + i, { x: i % 2 ? 2.6 : -2.6, y: 5, z: -14 - 3 * Math.floor(i / 2) }));
const all = [...street, ...deck];
const SLOTS = 12, DRAWN = 40, ACTIVE_M = 90;

/** The cars the collider pool picks at `p`: the nearest SLOTS on the player's level within ACTIVE_M (the rule of `colliders.ts`). */
const solid = (around: readonly NpcVehicle[], p: Vec3): number[] => {
  const d2 = (v: NpcVehicle) => (v.position.x - p.x) ** 2 + (v.position.z - p.z) ** 2;
  return onLevel(around, p).filter((v) => d2(v) <= ACTIVE_M ** 2).sort((a, b) => d2(a) - d2(b)).slice(0, SLOTS).map((v) => v.id);
};

describe('parked cars drawn and solid from one position (review PR26 round 3 finding 2)', () => {
  it('up a ramp, under 15 m and under 2 m of climb from the last lookup: the deck cars that get colliders are drawn', () => {
    let lookups = 0;
    const view = createParkedView({ near: () => (lookups++, [...all]) }, { range: 120, moveM: 15, max: DRAWN });
    const a = { x: 0, y: 0.6, z: 0 };
    view.update(a);
    expect(view.drawn().map((v) => v.id)).toEqual(drawOrder(all, a).slice(0, DRAWN).map((v) => v.id));
    expect(view.drawn().some((v) => v.position.y === 5)).toBe(false); // from the street the deck is another level
    // every tick up the ramp, as the scene does it: update, then colliders from the same position
    for (let t = 1; t <= 10; t++) {
      const p = { x: 0, y: 0.6 + 0.18 * t, z: -t };
      view.update(p);
      const drawn = new Set(view.drawn().map((v) => v.id));
      for (const id of solid(view.around(), p)) if (!drawn.has(id)) expect.fail(`tick ${t}: car ${id - PARKED_ID0} has a collider and is not drawn`);
    }
    expect(solid(view.around(), { x: 0, y: 2.4, z: -10 }).filter((id) => id >= PARKED_ID0 + 100)).toHaveLength(6); // the deck cars are solid there
    expect(lookups).toBe(1); // the range query is still kept
    expect(view.drawn().every((v) => v.lamps === false)).toBe(true);
  });

  it('looks the cars up again after 15 m or 2 m of climb, and forgets them on clear', () => {
    let lookups = 0;
    const view = createParkedView({ near: () => (lookups++, [...all]) }, { range: 120, moveM: 15, max: DRAWN });
    view.update({ x: 0, y: 0, z: 0 });
    view.update({ x: 14, y: 1.9, z: 0 });
    expect(lookups).toBe(1);
    view.update({ x: 15, y: 0, z: 0 });
    view.update({ x: 15, y: 2, z: 0 });
    view.update({ x: 15, y: 2, z: 0 }, true);
    expect(lookups).toBe(4);
    view.clear();
    expect([view.around(), view.drawn()]).toEqual([[], []]);
  });
});

describe('a replay starts from the recorded lookup (review PR26 round 4 finding 1)', () => {
  it('the cars NPCs keep clear of are those of the recording, also with the last lookup 14 m behind the player', () => {
    // one car 110 m behind the place of the last lookup, one 110 m ahead of where the recording starts
    const far = [parked(0, { x: -110, y: 0, z: 0 }), parked(1, { x: 124, y: 0, z: 0 }), parked(2, { x: 30, y: 0, z: 0 })];
    const finder = { near: (p: { x: number; z: number }, r: number) => far.filter((v) => Math.hypot(v.position.x - p.x, v.position.z - p.z) <= r) };
    const opts = { range: 120, moveM: 15, max: DRAWN };
    const recorded = createParkedView(finder, opts);
    recorded.update({ x: 0, y: 0, z: 0 });
    const start = { x: 14, y: 0, z: 0 }; // the recording starts here
    recorded.update(start);
    const ids = (v: { around(): NpcVehicle[] }) => v.around().map((c) => c.id - PARKED_ID0);
    expect(ids(recorded)).toEqual([2, 0]);
    // the replay: the lookup of the recording first, then the player's place
    const replay = createParkedView(finder, opts);
    replay.update(recorded.centre()!, true);
    replay.update(start);
    expect(ids(replay)).toEqual(ids(recorded));
    expect(replay.drawn().map((c) => c.id)).toEqual(recorded.drawn().map((c) => c.id));
    expect(replay.centre()).toEqual({ x: 0, y: 0, z: 0 });
    // a lookup at the player's place alone gives other cars: what the replay did before
    const naive = createParkedView(finder, opts);
    naive.update(start, true);
    expect(ids(naive)).toEqual([2, 1]);
    recorded.clear();
    expect(recorded.centre()).toBeNull();
  });
});
