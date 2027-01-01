// P13-F3-T2: NPC traffic beside parked cars. An NPC pulls over for an oncoming player only as far as it stays
// KERB_CLEAR_M from the parked cars, and stops where its own box would touch one; NPCs still pass a row of taken
// places; a recording from before P13 (no `parked` in its traffic) replays with no parked car, and they are back when
// it ends (review PR26 round 2). Real data, headless.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebugApi, createStepRecorder, type ControlInput, type DebugRecording, type Scene } from '../../src/engine/core';
import { createPhysicsWorld, type PhysicsWorld, type Vec3 } from '../../src/engine/sim';
import { carCorners, createParkedCarFinder, createTrafficSystem, type NpcVehicle, type TrafficSnapshot } from '../../src/engine/traffic';
import { TELEPORTS, TRAFFIC_MODELS, cityWorld, game } from '../../src/games/rainier-drive';
import { SIDEWALK, createCurbed } from '../../src/games/rainier-drive/sidewalk';

const { graph, enu } = cityWorld();
const needle = enu.toLocal(TELEPORTS.spaceNeedle);
const curbed = createCurbed(graph, enu);
/** The city scene's parked cars (town streets). */
const finder = createParkedCarFinder(graph, { street: (e) => curbed(e) && !SIDEWALK.hard!(e), models: TRAFFIC_MODELS });
const DT = 1 / 60;
const KERB_CLEAR_M = 0.4;

type Pt = { x: number; z: number };
const segDist = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
};
/** Whether convex polygon `q` contains `p` (corners in order). */
const inside = (p: Pt, q: Pt[]): boolean => {
  let sign = 0;
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length], c = (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    if (c !== 0) { if (sign !== 0 && Math.sign(c) !== sign) return false; sign = Math.sign(c); }
  }
  return true;
};
/** Plan distance between two car boxes; 0 when they overlap. */
const boxDist = (a: NpcVehicle, b: NpcVehicle): number => {
  const pa = carCorners(a.position.x, a.position.z, a.heading, a.visualSize[0] / 2, a.visualSize[2] / 2);
  const pb = carCorners(b.position.x, b.position.z, b.heading, b.visualSize[0] / 2, b.visualSize[2] / 2);
  if (pa.some((p) => inside(p, pb)) || pb.some((p) => inside(p, pa))) return 0;
  let best = Infinity;
  for (const [ps, qs] of [[pa, pb], [pb, pa]]) for (const p of ps) for (let i = 0; i < 4; i++) best = Math.min(best, segDist(p, qs[i], qs[(i + 1) % 4]));
  return best;
};

/** A two-way 14 m parking street of the slice with the most parked cars, and its middle. */
function busiestStreet() {
  const cars = finder.near(needle, 500);
  const count = new Map<number, number>();
  for (const v of cars) count.set(v.edgeId, (count.get(v.edgeId) ?? 0) + 1);
  const edge = graph.edges
    .filter((e) => count.has(e.id) && !e.oneway && e.width < 15)
    .sort((a, b) => count.get(b.id)! - count.get(a.id)! || a.id - b.id)[0];
  const k = Math.floor(edge.points.length / 2), a = edge.points[k - 1] ?? edge.points[0], b = edge.points[k];
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
  return { edge, mid, heading: Math.atan2(b.x - a.x, -(b.z - a.z)), rows: new Set(count.keys()) };
}

/** Ten minutes of traffic round a player standing still at `at`; the closest an NPC came to a parked car, and how many NPCs left a street with parked cars. */
function run(at: Vec3, heading: number, kerbOn: boolean, rows: Set<number>) {
  const traffic = createTrafficSystem(graph, { maxVehicles: 36, maxPedestrians: 0, models: TRAFFIC_MODELS });
  const kerb = finder.near(at, 120);
  let closest = Infinity, passes = 0;
  const lastEdge = new Map<number, number>();
  for (let t = 0; t < 36_000; t++) {
    traffic.step(DT, at, heading, 0, kerbOn ? { kerb } : undefined);
    for (const v of traffic.vehicles()) {
      const before = lastEdge.get(v.id);
      if (before !== undefined && before !== v.edgeId && rows.has(before)) passes++;
      lastEdge.set(v.id, v.edgeId);
      if (!kerbOn) continue;
      for (const k of kerb) {
        if (Math.abs(k.position.x - v.position.x) > 7 || Math.abs(k.position.z - v.position.z) > 7) continue;
        closest = Math.min(closest, boxDist(v, k));
      }
    }
  }
  return { closest, passes };
}

const opened: { scene: Scene; physics: PhysicsWorld }[] = [];
afterEach(() => {
  for (const o of opened.splice(0)) { o.scene.dispose(); o.physics.dispose(); }
});
async function freshCity(trafficOff = false): Promise<Scene> {
  const physics = await createPhysicsWorld();
  const scene = await game.scenes.city({ physics, view: null, trafficOff } as never);
  opened.push({ scene, physics });
  return scene;
}
function apiOf(scene: Scene) {
  return createDebugApi({
    sceneName: 'city', scene, keyboard: { setOverride: vi.fn() } as never, keyTarget: { addEventListener: () => {} } as never,
    loop: { stepManually: vi.fn(), setPaused: vi.fn() }, frameStats: { read: () => ({ fps: 0, frameMsP95: 0 }) },
    recorder: { recording: () => { throw new Error('unused'); } }, canvas: null as never,
  });
}

describe('traffic beside parked cars (P13-F3-T2)', () => {
  it(`no NPC comes within ${KERB_CLEAR_M} m of a parked car in 10 minutes, with the player on the middle line of a 14 m street; as many pass as with no cars`, () => {
    const { mid, heading, rows } = busiestStreet();
    const withCars = run(mid, heading, true, rows);
    const without = run(mid, heading, false, rows);
    // and 2 m left of the middle line, in the oncoming lane: the NPCs coming towards the player pull over to their right
    const left = { x: mid.x - Math.cos(heading) * 2, y: mid.y, z: mid.z - Math.sin(heading) * 2 };
    const wrongSide = run(left, heading, true, rows);
    console.log(`closest ${withCars.closest.toFixed(3)} m (${wrongSide.closest.toFixed(3)} m from the oncoming lane); passes ${withCars.passes} with parked cars, ${without.passes} without`);
    expect(withCars.closest).toBeGreaterThanOrEqual(KERB_CLEAR_M);
    expect(wrongSide.closest).toBeGreaterThanOrEqual(KERB_CLEAR_M);
    expect(without.passes).toBeGreaterThan(20);
    expect(withCars.passes).toBeGreaterThanOrEqual(0.9 * without.passes);
  }, 300_000);

  it('no NPC appears inside or within 0.4 m of a parked car: cars in the places where NPCs would appear (review PR26 round 4 finding 2)', () => {
    const fill = (kerb: NpcVehicle[]) => {
      const traffic = createTrafficSystem(graph, { maxVehicles: 36, maxPedestrians: 0, models: TRAFFIC_MODELS });
      const first = new Map<number, NpcVehicle>();
      for (let t = 0; t < 600; t++) {
        traffic.step(DT, needle, 0, 0, kerb.length > 0 ? { kerb } : undefined);
        for (const v of traffic.vehicles()) if (!first.has(v.id)) first.set(v.id, { ...v, position: { ...v.position } });
      }
      return [...first.values()];
    };
    // where NPCs appear with no parked cars; then a car 0.8 m to the right of each of those places, as one parked on a bend
    const plain = fill([]);
    expect(plain.length).toBeGreaterThan(20);
    const kerb = plain.map((v, i): NpcVehicle => ({
      ...v, id: (1 << 24) + i, speed: 0, lane: -1,
      position: { x: v.position.x + Math.cos(v.heading) * 0.8, y: v.position.y, z: v.position.z + Math.sin(v.heading) * 0.8 },
    }));
    let closest = Infinity;
    for (const v of fill(kerb)) for (const k of kerb) {
      if (Math.abs(k.position.x - v.position.x) > 7 || Math.abs(k.position.z - v.position.z) > 7 || Math.abs(k.position.y - v.position.y) >= 3) continue;
      closest = Math.min(closest, boxDist(v, k));
    }
    expect(closest).toBeGreaterThanOrEqual(KERB_CLEAR_M);
  }, 60_000);

  it('a recording from before P13 that drives through a place now taken ends where it ended; with parked cars the car stops there', async () => {
    // a taken place near the Space Needle, and a start 25 m behind it in its strip, facing it
    const v = finder.near(needle, 400).sort((a, b) => a.id - b.id)[0];
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const start = { x: v.position.x - fx * 25, y: v.position.y + 0.6, z: v.position.z - fz * 25 };
    const pose = { position: start, rotation: { x: 0, y: Math.sin(-v.heading / 2), z: 0, w: Math.cos(-v.heading / 2) } };
    const drive = (): ControlInput => ({ throttle: 0.6, brake: 0, steer: 0, handbrake: 0 });
    const TICKS = 480;
    const along = (p: Vec3): number => (p.x - v.position.x) * fx + (p.z - v.position.z) * fz;

    // "before P13": the scene's traffic restored from a snapshot without `parked`, then recorded
    const a = await freshCity();
    const snap = a.trafficSnapshot!() as TrafficSnapshot;
    expect(snap.parked).toBeDefined();
    delete snap.parked;
    a.restoreTraffic!(JSON.parse(JSON.stringify(snap)));
    expect((a.trafficSnapshot!() as TrafficSnapshot).parked).toBeUndefined();
    const recorder = createStepRecorder(a, TICKS);
    a.active.spawn(pose, 0);
    for (let t = 0; t < TICKS; t++) recorder.step(drive());
    const end = a.active.state().pose.position;
    expect(along(end)).toBeGreaterThan(10); // drove through the place
    const rec: DebugRecording = JSON.parse(JSON.stringify(recorder.recording('city', 0)));
    expect((rec.traffic as TrafficSnapshot).parked).toBeUndefined();

    // replayed in a fresh scene (parked cars on): the same end
    const b = await freshCity();
    expect((b.trafficSnapshot!() as TrafficSnapshot).parked).toBeDefined();
    apiOf(b).replay(rec);
    const endB = b.active.state().pose.position;
    expect(Math.hypot(end.x - endB.x, end.z - endB.z)).toBeLessThan(0.01);

    // review PR26 round 2 finding 1: after the replay the parked cars are back; the same drive now stops at the car,
    // and a recording made after it has them too
    expect((b.trafficSnapshot!() as TrafficSnapshot).parked).toBeDefined();
    b.active.spawn(pose, 0);
    b.refresh!();
    const after = createStepRecorder(b, TICKS);
    for (let t = 0; t < TICKS; t++) after.step(drive());
    expect(along(b.active.state().pose.position)).toBeLessThan(-3);
    expect((after.recording('city', 0).traffic as TrafficSnapshot).parked).toBeDefined();

    // the same drive with parked cars: stopped at the car
    const c = await freshCity();
    c.active.spawn(pose, 0);
    c.refresh!();
    for (let t = 0; t < TICKS; t++) c.step(drive());
    expect(along(c.active.state().pose.position)).toBeLessThan(-3);
  }, 300_000);

  it('a recording without `traffic` plays without parked cars too, and they are back after it (review PR26 round 6 finding 1)', async () => {
    const v = finder.near(needle, 400).sort((a, b) => a.id - b.id)[0];
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const start = { x: v.position.x - fx * 25, y: v.position.y + 0.6, z: v.position.z - fz * 25 };
    const pose = { position: start, rotation: { x: 0, y: Math.sin(-v.heading / 2), z: 0, w: Math.cos(-v.heading / 2) } };
    const drive = (): ControlInput => ({ throttle: 0.6, brake: 0, steer: 0, handbrake: 0 });
    const TICKS = 480;
    const along = (p: Vec3): number => (p.x - v.position.x) * fx + (p.z - v.position.z) * fz;

    // recorded in a world without parked cars; the file then loses its `traffic`, as one from before traffic was recorded
    const a = await freshCity();
    const snap = a.trafficSnapshot!() as TrafficSnapshot;
    delete snap.parked;
    a.restoreTraffic!(JSON.parse(JSON.stringify(snap)));
    const recorder = createStepRecorder(a, TICKS);
    a.active.spawn(pose, 0);
    for (let t = 0; t < TICKS; t++) recorder.step(drive());
    const end = a.active.state().pose.position;
    expect(along(end)).toBeGreaterThan(10); // drove through the place
    const rec: DebugRecording = JSON.parse(JSON.stringify(recorder.recording('city', 0)));
    delete rec.traffic;

    // during the replay: no parked car in the way, in a scene that has them
    const b = await freshCity();
    expect((b.trafficSnapshot!() as TrafficSnapshot).parked).toBeDefined();
    apiOf(b).replay(rec);
    expect(along(b.active.state().pose.position)).toBeGreaterThan(10);

    // after it: the parked cars are back, the same drive stops at the car
    expect((b.trafficSnapshot!() as TrafficSnapshot).parked).toBeDefined();
    b.active.spawn(pose, 0);
    b.refresh!();
    for (let t = 0; t < TICKS; t++) b.step(drive());
    expect(along(b.active.state().pose.position)).toBeLessThan(-3);

    // `traffic: null` is the same file
    const c = await freshCity();
    apiOf(c).replay({ ...rec, traffic: null });
    expect(along(c.active.state().pose.position)).toBeGreaterThan(10);
  }, 300_000);

  it('a recording carries the place of the last parked car lookup, and a replay starts from it (review PR26 round 4 finding 1)', async () => {
    const a = await freshCity();
    a.active.spawn(a.active.state().pose, 0);
    a.refresh!(); // looked up here
    for (let t = 0; t < 240; t++) a.step({ throttle: 0.6, brake: 0, steer: 0, handbrake: 0 });
    const p = a.active.state().pose.position;
    const snap: TrafficSnapshot = JSON.parse(JSON.stringify(a.trafficSnapshot!()));
    const at = snap.parked!.at!;
    const moved = Math.hypot(p.x - at.x, p.z - at.z);
    expect(moved).toBeGreaterThan(3); // the lookup is behind the player
    expect(moved).toBeLessThan(15);
    // restored with the player where the recording starts: the lookup is the recording's, not the player's place
    a.restoreTraffic!(snap);
    expect((a.trafficSnapshot!() as TrafficSnapshot).parked!.at).toEqual(at);
    // a recording without it (made before this fix): looked up at the player
    delete snap.parked!.at;
    a.restoreTraffic!(snap);
    const now = (a.trafficSnapshot!() as TrafficSnapshot).parked!.at!;
    expect(Math.hypot(p.x - now.x, p.z - now.z)).toBeLessThan(0.01);
  }, 120_000);

  it('with `trafficOff` the parked cars stay: the same drive stops at the car, and no NPC is there (review PR26 round 5 finding 1)', async () => {
    const v = finder.near(needle, 400).sort((a, b) => a.id - b.id)[0];
    const fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
    const start = { x: v.position.x - fx * 25, y: v.position.y + 0.6, z: v.position.z - fz * 25 };
    const pose = { position: start, rotation: { x: 0, y: Math.sin(-v.heading / 2), z: 0, w: Math.cos(-v.heading / 2) } };
    const along = (p: Vec3): number => (p.x - v.position.x) * fx + (p.z - v.position.z) * fz;
    const s = await freshCity(true);
    s.active.spawn(pose, 0);
    s.refresh!();
    for (let t = 0; t < 480; t++) s.step({ throttle: 0.6, brake: 0, steer: 0, handbrake: 0 });
    expect(along(s.active.state().pose.position)).toBeLessThan(-3); // stopped at the parked car
    expect(s.trafficStats!()).toEqual({ vehicles: 0, pedestrians: 0 }); // no moving NPC
  }, 120_000);

  it('a plain `refresh()` (as at the end of a replay) keeps the parked car lookup under 15 m from it (review PR26 round 5 finding 2)', async () => {
    const a = await freshCity();
    for (let t = 0; t < 240; t++) a.step({ throttle: 0.6, brake: 0, steer: 0, handbrake: 0 });
    const p = a.active.state().pose.position;
    const at = (a.trafficSnapshot!() as TrafficSnapshot).parked!.at!;
    const moved = Math.hypot(p.x - at.x, p.z - at.z);
    expect(moved).toBeGreaterThan(3);
    expect(moved).toBeLessThan(15);
    a.refresh!(); // the recording went on from here with the lookup at `at`; so must the game after its replay
    expect((a.trafficSnapshot!() as TrafficSnapshot).parked!.at).toEqual(at);
    // moved further than the threshold without a step (a teleport): looked up at the new place
    const pose = a.active.state().pose;
    a.active.spawn({ ...pose, position: { ...pose.position, x: pose.position.x + 40 } }, 0);
    a.refresh!();
    const now = (a.trafficSnapshot!() as TrafficSnapshot).parked!.at!;
    expect(Math.hypot(now.x - (pose.position.x + 40), now.z - pose.position.z)).toBeLessThan(0.01);
  }, 120_000);
});
