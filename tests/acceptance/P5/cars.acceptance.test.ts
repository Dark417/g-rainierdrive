// P5 acceptance (headless): 6 real-dimension models (Toyota/Subaru/Tesla), color palettes, identical physics replay
// across every car (F9.1-F9.3), and NPC traffic spawning varied models from the catalog (F9.4). Locked for implementers.
import { describe, expect, it } from 'vitest';
import { createPhysicsWorld } from '../../../src/engine/sim';
import { createVehicleTraffic } from '../../../src/engine/traffic';
import { cityWorld, game } from '../../../src/games/rainier-drive';

const REQUIRED_IDS = [
  'toyota-camry',
  'toyota-rav4',
  'toyota-4runner',
  'toyota-highlander',
  'toyota-tacoma',
  'toyota-tundra',
  'subaru-ascent',
  'tesla-model-y',
  'tesla-cybertruck',
];

describe('P5 car catalog, identical physics, and NPC model variety (F9.1-F9.4)', () => {
  it('exposes all 6 Toyota/Subaru/Tesla models with distinct visual sizes and multiple selectable colors (F9.1, F9.2)', () => {
    const ids = game.vehicles.map((v) => v.id);
    for (const req of REQUIRED_IDS) {
      expect(ids, `missing catalog entry ${req}`).toContain(req);
    }
    expect(game.vehicles.length).toBeGreaterThanOrEqual(6);

    const bodies = new Set(game.vehicles.map((v) => v.body));
    expect(bodies.has('sedan')).toBe(true);
    expect(bodies.has('suv')).toBe(true);
    expect(bodies.has('pickup')).toBe(true);

    for (const v of game.vehicles) {
      expect(v.visualSize[0]).toBeGreaterThan(1.5);
      expect(v.visualSize[1]).toBeGreaterThan(1.2);
      expect(v.visualSize[2]).toBeGreaterThan(4.0);
      expect(v.colors.length, `${v.id} should offer multiple paint colors`).toBeGreaterThanOrEqual(3);
      for (const hex of v.colors) {
        expect(hex).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });

  it('produces the exact same driving trajectory for the same input replay regardless of chosen car or color (F9.3)', async () => {
    const runWith = async (vehicleId: string, color: string) => {
      const physics = await createPhysicsWorld();
      const scene = await game.scenes.physics({ physics, view: null });
      try {
        const entry = game.vehicles.find((v) => v.id === vehicleId)!;
        scene.setVehicleAppearance?.({ id: entry.id, body: entry.body, visualSize: entry.visualSize, color });
        for (let i = 0; i < 240; i++) {
          const steer = i < 80 ? 0 : i < 160 ? 0.45 : -0.35;
          scene.step({ throttle: 1, brake: 0, steer, handbrake: 0 });
        }
        const st = scene.active.state();
        return { p: st.pose.position, heading: st.heading, speed: st.speed };
      } finally {
        scene.dispose();
        physics.dispose();
      }
    };

    const baseline = await runWith(REQUIRED_IDS[0], game.vehicles.find((v) => v.id === REQUIRED_IDS[0])!.colors[0]);
    for (const id of REQUIRED_IDS.slice(1)) {
      const entry = game.vehicles.find((v) => v.id === id)!;
      const other = await runWith(id, entry.colors[entry.colors.length - 1]);
      expect(other.p.x).toBe(baseline.p.x);
      expect(other.p.y).toBe(baseline.p.y);
      expect(other.p.z).toBe(baseline.p.z);
      expect(other.heading).toBe(baseline.heading);
      expect(other.speed).toBe(baseline.speed);
    }
  });

  it('spawns NPC vehicles using multiple models and colors from the 6-car catalog (F9.4)', () => {
    const { graph } = cityWorld();
    const traffic = createVehicleTraffic(graph, {
      seed: 123,
      maxVehicles: 36,
      models: game.vehicles.map((v) => ({
        id: v.id,
        body: v.body,
        visualSize: v.visualSize,
        colors: v.colors,
      })),
    });
    for (let i = 0; i < 600; i++) traffic.step(1 / 60, { x: 0, y: 40, z: 0 }, 0);
    const list = traffic.vehicles();
    expect(list.length).toBeGreaterThan(8);
    const seenModels = new Set(list.map((v) => v.modelId));
    expect(seenModels.size, 'NPC traffic should show multiple catalog models').toBeGreaterThanOrEqual(4);
    for (const v of list) {
      expect(REQUIRED_IDS).toContain(v.modelId);
    }
  });
});
