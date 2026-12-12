import { afterEach, describe, expect, it } from 'vitest';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { FERRY_ROUTES, cityWorld, game, nearbyFerry, takeFerry } from '../../src/games/rainier-drive';

let world: PhysicsWorld | null = null;
afterEach(() => { world?.dispose(); world = null; });

describe('Puget Sound ferries (P7-3)', () => {
  it('detects nearby ferry dock and teleports cleanly across Puget Sound onto Bainbridge Island road', async () => {
    const { enu } = cityWorld();
    const seattleDock = FERRY_ROUTES.find((r) => r.id === 'seattle-bainbridge')!;
    expect(nearbyFerry(enu.toLocal(seattleDock.fromPos), enu.toLocal)?.id).toBe('seattle-bainbridge');
    expect(nearbyFerry({ x: 300_000, y: 0, z: 0 }, enu.toLocal)).toBeNull();

    world = await createPhysicsWorld();
    const scene = await game.scenes.city({ physics: world, view: null });
    const res = takeFerry(scene, 'seattle-bainbridge');
    expect(res).toEqual({ from: 'seattleDock', to: 'bainbridge' });
    const pos = scene.active.state().pose.position;
    expect(scene.constraint!.contains(pos, 1)).toBe(true);
    const back = takeFerry(scene, 'bainbridge-seattle');
    expect(back).toEqual({ from: 'bainbridge', to: 'seattleDock' });
    expect(() => takeFerry(scene, 'nope')).toThrow();
  }, 90_000);
});
