// What the city does at its start with scenery on (review PR15 round 3 finding 6).
import { expect, it, vi } from 'vitest';
import type { EngineContext } from '../../src/engine/core';
import type { OpenDataSceneryOptions } from '../../src/engine/scenery';
import { createPhysicsWorld } from '../../src/engine/sim';
import { cityWorld } from '../../src/games/rainier-drive/roads';
import { createCityScene } from '../../src/games/rainier-drive/city-scene';

const seen = vi.hoisted(() => ({ roadDistance: 0, opts: null as unknown }));
vi.mock('../../src/engine/scenery', async (original) => {
  const real = await original<typeof import('../../src/engine/scenery')>();
  return {
    ...real,
    createRoadDistance: (...a: Parameters<typeof real.createRoadDistance>) => { seen.roadDistance++; return real.createRoadDistance(...a); },
    createOpenDataScenery: (_enu: unknown, opts: unknown) => { seen.opts = opts; throw new Error('far enough'); },
  };
});

it('with the far backdrop it builds no road distance index: 0.1 to 0.2 s over every road of two states, for nothing', async () => {
  const physics = await createPhysicsWorld();
  const view = new Proxy({}, { get: () => () => new Proxy({}, { get: () => () => undefined }) });
  await expect(createCityScene(cityWorld(), {})({ physics, view, tilesOff: false } as unknown as EngineContext)).rejects.toThrow('far enough');
  expect((seen.opts as OpenDataSceneryOptions).backdrop).toBeTruthy();
  expect(seen.roadDistance).toBe(0);
  physics.dispose();
}, 120_000);
