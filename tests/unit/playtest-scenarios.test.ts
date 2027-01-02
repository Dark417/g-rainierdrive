import { describe, expect, it } from 'vitest';
import { createDebugApi, type ControlInput, type GameDefinition, type Scene } from '../../src/engine/core';
import { INVARIANTS, runHeadless } from '../../src/engine/testkit';
import { createPhysicsWorld } from '../../src/engine/sim';
import { createCar } from '../../src/engine/vehicle';
import { createFlatScenery } from '../../src/engine/scenery';
import { carPhysics, cityWorld, createCityScene, createCorridorScene, game, roadWorld } from '../../src/games/rainier-drive';
import { createArenaConstraint, SPAWN_POSE } from '../../src/games/rainier-drive/physics-scene';
import { CITY, CITY_SCENARIOS, CORRIDOR, CORRIDOR_SCENARIOS, SCENARIOS, SCENE, runScenario } from '../../tools/playtest/scenarios';

const TICKS = 2_100; // longer than every scenario's first pass through its script, so every assertion runs

/** The game with each tick's controls rewritten before the scene sees them: a car with a broken control. */
const broken = (f: (i: ControlInput) => ControlInput): GameDefinition => ({
  ...game,
  scenes: {
    [SCENE]: async (ctx): Promise<Scene> => {
      const scene = await game.scenes[SCENE](ctx);
      const step = scene.step.bind(scene);
      return Object.assign(scene, { step: (i: ControlInput) => step(f(i)) });
    },
  },
});

/** The arena and the car, but none of the three test walls. */
const noTestWalls: GameDefinition = {
  ...game,
  scenes: {
    [SCENE]: async ({ physics }): Promise<Scene> => {
      const constraint = createArenaConstraint();
      constraint.addColliders(physics);
      physics.step();
      const car = createCar(physics, carPhysics);
      car.spawn(SPAWN_POSE);
      const scene: Scene = {
        active: car, possess: (v) => { scene.active = v; }, constraint, scenery: createFlatScenery(),
        step(i) { scene.active.applyInput(i); physics.step(); scene.active.postStep(); },
        dispose() { car.dispose(); },
      };
      return scene;
    },
  },
};

const MUTANTS: Record<string, { game: GameDefinition; caughtBy: string[] }> = {
  'throttle ignored': { game: broken((i) => ({ ...i, throttle: 0 })), caughtBy: ['accelerate-brake', 'wall-hit', 'handbrake-coast', 'handbrake-throttle'] },
  'brake ignored': { game: broken((i) => ({ ...i, brake: 0 })), caughtBy: ['accelerate-brake'] },
  'steering ignored': { game: broken((i) => ({ ...i, steer: 0 })), caughtBy: ['full-lock-circle'] },
  'steering inverted': { game: broken((i) => ({ ...i, steer: -i.steer })), caughtBy: ['full-lock-circle'] },
  'handbrake ignored': { game: broken((i) => ({ ...i, handbrake: 0 })), caughtBy: ['handbrake-coast', 'handbrake-throttle'] },
  'no test walls': { game: noTestWalls, caughtBy: ['wall-hit'] },
};

const failing = async (g: GameDefinition): Promise<string[]> => {
  const names: string[] = [];
  for (const s of SCENARIOS) if (!(await runScenario(g, s, { ticks: TICKS })).ok) names.push(s.name);
  return names;
};

describe('playtest scenarios', () => {
  it('the healthy car passes every scenario', async () => {
    for (const s of SCENARIOS) {
      const r = await runScenario(game, s, { ticks: TICKS });
      expect(r.violations, s.name).toEqual([]);
    }
  }, 120_000);

  for (const [name, m] of Object.entries(MUTANTS)) {
    it(`catches the car with ${name}`, async () => {
      const caught = await failing(m.game);
      expect(caught.length, `no scenario caught "${name}"`).toBeGreaterThan(0);
      for (const c of m.caughtBy) expect(caught, `${c} should catch "${name}"`).toContain(c);
    }, 120_000);
  }

  it('reports a failed assertion as a violation with the scenario tick', async () => {
    const r = await runScenario(MUTANTS['steering inverted'].game, SCENARIOS.find((s) => s.name === 'full-lock-circle')!, { ticks: TICKS });
    expect(r.ok).toBe(false);
    expect(r.violations[0]).toMatchObject({ id: 'assertion' });
    expect(r.violations[0].detail).toMatch(/steer/);
  }, 60_000);
});

describe('speed-cap uses the car under test', () => {
  const fastGame: GameDefinition = {
    ...game,
    scenes: {
      [SCENE]: async ({ physics }): Promise<Scene> => {
        const constraint = createArenaConstraint();
        constraint.addColliders(physics);
        physics.step();
        const car = createCar(physics, { ...carPhysics, topSpeed: 60, engineForce: 9000 });
        car.spawn(SPAWN_POSE);
        const scene: Scene = {
          active: car, possess: (v) => { scene.active = v; }, constraint, scenery: createFlatScenery(),
          step(i) { scene.active.applyInput(i); physics.step(); scene.active.postStep(); },
          dispose() { car.dispose(); },
        };
        return scene;
      },
    },
  };
  // Circles at full throttle: reaches well over 36 m/s (1.2 x the default 30) but stays under 1.2 x 60. Half lock: this
  // car keeps 3x the default's steering at 20 m/s, and full lock there (about 65 m/s^2) rolls it over since P1-14.
  const circle = (_s: unknown, t: number): ControlInput => ({ throttle: 1, brake: 0, steer: 0.5 * Math.sin(t / 200), handbrake: 0 });

  it('a faster car under its own spec does not trip the cap', async () => {
    const r = await runHeadless({ game: fastGame, scene: SCENE, bot: circle, ticks: 3_000, seed: 1, invariants: INVARIANTS });
    expect(r.topSpeed).toBe(60);
    expect(r.violations.map((v) => v.id)).not.toContain('speed-cap');
  }, 60_000);

  it('RunOptions.topSpeed overrides the car, so a lower cap trips', async () => {
    const r = await runHeadless({ game: fastGame, scene: SCENE, bot: circle, ticks: 3_000, seed: 1, invariants: INVARIANTS, topSpeed: 30 });
    expect(r.violations.map((v) => v.id)).toContain('speed-cap');
  }, 60_000);
});

describe('corridor scenarios (P1-9)', () => {
  const steeringIgnored: GameDefinition = {
    ...game,
    scenes: {
      ...game.scenes,
      [CORRIDOR]: async (ctx): Promise<Scene> => {
        const scene = await game.scenes[CORRIDOR](ctx);
        const step = scene.step.bind(scene);
        return Object.assign(scene, { step: (i: ControlInput) => step({ ...i, steer: 0 }) });
      },
    },
  };
  // The real corridor geometry, but its walls are never added to the physics world.
  const noWalls: GameDefinition = {
    ...game,
    scenes: {
      ...game.scenes,
      [CORRIDOR]: (ctx) => createCorridorScene({ ...roadWorld(), corridor: { ...roadWorld().corridor, addColliders: () => {} } }, game.teleports, game.routes.loop)(ctx),
    },
  };
  const caughtBy = async (g: GameDefinition): Promise<string[]> => {
    const names: string[] = [];
    for (const s of CORRIDOR_SCENARIOS.filter((c) => !c.name.endsWith('monkey'))) if (!(await s.run(g)).ok) names.push(s.name);
    return names;
  };

  it('the healthy game passes every corridor scenario', async () => {
    for (const s of CORRIDOR_SCENARIOS) expect((await s.run(game)).violations, `${s.name} seed ${s.seed}`).toEqual([]);
  }, 300_000);

  it('a car that ignores steering is caught by a loop scenario', async () => {
    const caught = await caughtBy(steeringIgnored);
    expect(caught.some((n) => n.startsWith('loop-'))).toBe(true);
  }, 300_000);

  it('a world with no walls is caught by wall-hits', async () => {
    expect(await caughtBy(noWalls)).toContain('wall-hits');
  }, 300_000);

  it('the wall-hits recording starts at the hit it spawned: real pose and 25 m/s, not the scene start (review P2)', async () => {
    const r = await CORRIDOR_SCENARIOS.find((c) => c.name === 'wall-hits')!.run(game, { ticks: 360 });
    expect(r.recording.speed).toBe(25);
    expect(r.recording.inputs.length).toBe(180);
    expect(r.recording.spawn.position.y).toBe(1); // every hit spawns at y = 1; the scene start does not
  }, 120_000);
});

describe('city scenarios (P2-6)', () => {
  it('a missing bridge surface strip is caught by at least one city scenario', async () => {
    const world = cityWorld();
    const { enu, graph, corridor } = world;
    const route = game.routes.loop.map((p) => enu.toLocal(p));
    const start = enu.toLocal(game.teleports.i5);
    // Find the nearest route index to the i5 teleport and pick the first long bridge edge driven over within 5 km.
    let startIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < route.length; i++) {
      const d = Math.hypot(route[i].x - start.x, route[i].z - start.z);
      if (d < bestD) { bestD = d; startIdx = i; }
    }
    let bridge = graph.edges.find((e) => e.bridge && e.length >= 40 && Math.hypot(e.points[0].x - start.x, e.points[0].z - start.z) < 5000);
    let walked = 0;
    for (let step = 0; step < route.length && walked < 5_000; step++) {
      const p = route[(startIdx + step) % route.length];
      if (step > 0) {
        const prev = route[(startIdx + step - 1) % route.length];
        walked += Math.hypot(p.x - prev.x, p.z - prev.z);
      }
      const { edge, dist } = graph.nearestEdge({ x: p.x, y: corridor.surfaceHeight(p) ?? 0, z: p.z });
      if (edge.bridge && edge.length >= 40 && dist < 5) { bridge = edge; break; }
    }
    expect(bridge, 'could not find a bridge edge on the loop ahead of i5').toBeDefined();

    // Remove every surface triangle whose centroid sits on that bridge edge's strip.
    const stripBridge = (positions: Float32Array, indices: Uint32Array): { out: Uint32Array; removed: number } => {
      const kept: number[] = [];
      let removed = 0;
      const pts = bridge!.points;
      const half = bridge!.width / 2 + 1;
      for (let t = 0; t < indices.length; t += 3) {
        const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
        const cx = (positions[a] + positions[b] + positions[c]) / 3;
        const cy = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3;
        const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
        let onBridge = false;
        for (let k = 1; k < pts.length; k++) {
          const p0 = pts[k - 1], p1 = pts[k];
          const dx = p1.x - p0.x, dz = p1.z - p0.z, l2 = dx * dx + dz * dz;
          const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((cx - p0.x) * dx + (cz - p0.z) * dz) / l2));
          if (Math.hypot(cx - p0.x - u * dx, cz - p0.z - u * dz) <= half && Math.abs(cy - (p0.y + u * (p1.y - p0.y))) < 2) {
            onBridge = true;
            break;
          }
        }
        if (onBridge) removed++; else kept.push(indices[t], indices[t + 1], indices[t + 2]);
      }
      return { out: new Uint32Array(kept), removed };
    };

    let removedCount = 0;
    const holey = new Map<string, ReturnType<NonNullable<typeof corridor.region>>>();
    const holeyCorridor = {
      ...corridor,
      surface() {
        const s = corridor.surface();
        const { out, removed } = stripBridge(s.positions, s.indices);
        removedCount = removed;
        return { ...s, indices: out };
      },
      // the city loads its road per region (chunks), so the strip goes from those meshes too
      // once per square, as the corridor itself builds each once (1 km squares are asked for more often)
      region: corridor.region
        ? (ci: number, cj: number) => {
          const key = `${ci},${cj}`;
          if (holey.has(key)) return holey.get(key)!;
          const r = corridor.region!(ci, cj);
          let out = r;
          if (r) {
            const { out: kept, removed } = stripBridge(r.positions, r.indices);
            removedCount += removed;
            out = { ...r, indices: kept };
          }
          holey.set(key, out);
          return out;
        }
        : undefined,
    };
    const brokenCity: GameDefinition = {
      ...game,
      scenes: {
        ...game.scenes,
        [CITY]: (ctx) => createCityScene({ ...world, corridor: holeyCorridor }, game.teleports, game.routes.loop)(ctx),
      },
    };
    const i5Loop = CITY_SCENARIOS.find((s) => s.name === 'city-loop-i5')!;
    const r = await i5Loop.run(brokenCity);
    expect(removedCount).toBeGreaterThan(0);
    expect(r.ok).toBe(false);
    expect(r.violations.length).toBeGreaterThan(0);
  }, 120_000);
});

// Review PR #20, finding 6: the recording of a failed flight starts in the air, not with the car.
it('a failed flight of the bot is recorded from its take-off on', async () => {
  const sinking: GameDefinition = {
    ...game,
    scenes: {
      [CITY]: async (ctx): Promise<Scene> => {
        const scene = await game.scenes[CITY](ctx), step = scene.step.bind(scene);
        let n = 0;
        return Object.assign(scene, {
          step(i: ControlInput) {
            step(i);
            if (++n !== 200) return;
            const f = scene.flightState!()!, p = f.wing.position;
            scene.trackFlight!({ ...f.wing, position: { ...p, y: p.y - 400 } }, 0); // into the ground
          },
        });
      },
    },
  };
  const { ok, recording, violations } = await CITY_SCENARIOS.find((s) => s.name === 'soar-camp-muir')!.run(sinking, { ticks: 400 });
  expect(ok).toBe(false);
  expect(recording.flight!.start).toMatchObject({ launch: 'campMuir', waiting: false });
  expect(recording.spawn.position).toEqual(recording.flight!.start.wing.position);
  expect(recording.inputs.length).toBeGreaterThan(199);
  // Review PR #23, round 4, finding 3: the failure comes back where the land of Camp Muir is not known.
  const physics = await createPhysicsWorld(), scene = await game.scenes[CITY]({ physics, view: null });
  try {
    createDebugApi({ scene, loop: { setPaused() {} }, keyTarget: { addEventListener() {} } } as unknown as Parameters<typeof createDebugApi>[0]).replay(JSON.parse(JSON.stringify(recording)));
    const there = violations[0].state.pose.position, here = scene.active.state();
    expect(scene.active.kind).toBe('paraglider');
    expect(Math.hypot(here.pose.position.x - there.x, here.pose.position.y - there.y, here.pose.position.z - there.z)).toBeLessThan(0.01);
    expect(here.onGround).toBe(violations[0].state.onGround);
  } finally {
    scene.dispose();
    physics.dispose();
  }
}, 60_000);
