import { describe, expect, it } from 'vitest';
import type { ControlInput, GameDefinition, Scene } from '../../src/engine/core';
import { INVARIANTS, runHeadless } from '../../src/engine/testkit';
import { createCar } from '../../src/engine/vehicle';
import { createFlatScenery } from '../../src/engine/scenery';
import { carPhysics, createCorridorScene, game, roadWorld } from '../../src/games/rainier-drive';
import { createArenaConstraint, SPAWN_POSE } from '../../src/games/rainier-drive/physics-scene';
import { CORRIDOR, CORRIDOR_SCENARIOS, SCENARIOS, SCENE, runScenario } from '../../tools/playtest/scenarios';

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
});
