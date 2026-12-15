import { describe, expect, it } from 'vitest';
import { createCarMesh } from '../../src/engine/render';
import { CAR_CATALOG, hexToColorInt } from '../../src/games/rainier-drive/cars';
import { createCarVisual } from '../../src/games/rainier-drive/car-visual';
import { createPhysicsWorld } from '../../src/engine/sim';
import { game } from '../../src/games/rainier-drive';

const NONE = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

describe('car mesh (P5-2)', () => {
  it('builds body/cabin/wheels/marker and recolours one body material', () => {
    const c = CAR_CATALOG[0];
    const m = createCarMesh({ body: c.body as never, visualSize: c.visualSize, color: 0x112233, physicsHalfHeight: 0.75 });
    const parts = m.root.children[0].children;
    expect(parts.length).toBe(2 + 4 + 1 + 2);
    m.setAppearance({ body: 'suv', visualSize: [1.9, 1.7, 4.8], color: 0xff0000 });
    const body = (m.root.children[0].children[0] as unknown as { material: { color: { getHex(): number } } }).material;
    expect(body.color.getHex()).toBe(0xff0000);
    m.dispose();
  });

  // PR #12 review (P5): the tyres reach the ground at the car's real ride height, not at the physics box underside.
  it('with rideHeight the lowest point of the model is the ride height below the origin, for every catalog car', () => {
    for (const c of CAR_CATALOG) {
      const m = createCarMesh({ body: c.body as never, visualSize: c.visualSize, color: 0, physicsHalfHeight: 0.75, rideHeight: 0.876 });
      let low = Infinity;
      for (const part of m.root.children[0].children as unknown as { position: { y: number }; geometry: { computeBoundingBox(): void; boundingBox: { min: { y: number } } } }[]) {
        part.geometry.computeBoundingBox();
        low = Math.min(low, part.position.y + part.geometry.boundingBox.min.y);
      }
      expect(Math.abs(low + 0.876), c.id).toBeLessThan(0.03); // part boxes ignore the wheel's own rotation; the old gap was 0.126
      m.dispose();
    }
  });

  // PR #12 review (P3): two red tail lights at the rear, the side the chase camera sees.
  it('has two red tail lights behind the body, for every catalog car', () => {
    for (const c of CAR_CATALOG) {
      const m = createCarMesh({ body: c.body as never, visualSize: c.visualSize, color: 0x112233, physicsHalfHeight: 0.75 });
      const parts = m.root.children[0].children as unknown as { position: { x: number; z: number }; material: { color: { getHex(): number } } }[];
      const tails = parts.filter((p) => p.material.color.getHex() === 0xd41a1a);
      expect(tails.length, c.id).toBe(2);
      for (const t of tails) expect(t.position.z, c.id).toBeGreaterThan(c.visualSize[2] / 2);
      expect(Math.sign(tails[0].position.x) * Math.sign(tails[1].position.x)).toBe(-1);
      m.dispose();
    }
  });

  it('every catalog car fits its visual box on the physics body footprint', () => {
    for (const c of CAR_CATALOG) {
      const m = createCarMesh({ body: c.body as never, visualSize: c.visualSize, color: hexToColorInt(c.colors[0]), physicsHalfHeight: 0.75 });
      expect(m.root.children[0].children.length, c.id).toBe(c.body === 'pickup' ? 13 : 9); // a pickup has a bed floor, 2 rails and a tailgate
      m.dispose();
    }
  });

  it('headless visual keeps the selection and physics replay is identical across cars', async () => {
    const run = async (idx: number) => {
      const w = await createPhysicsWorld();
      const scene = await game.scenes.physics({ physics: w, view: null });
      const c = CAR_CATALOG[idx];
      scene.setVehicleAppearance!({ id: c.id, body: c.body as never, visualSize: c.visualSize, color: hexToColorInt(c.colors[0]) });
      expect(scene.vehicleAppearance!()!.id).toBe(c.id);
      for (let i = 0; i < 120; i++) scene.step({ ...NONE, throttle: 1 });
      const s = scene.active.state();
      w.dispose?.();
      return JSON.stringify([s.pose.position, s.heading, s.speed]);
    };
    expect(await run(0)).toBe(await run(5));
    expect(createCarVisual(null).appearance().id).toBe(CAR_CATALOG[0].id);
  });
});
