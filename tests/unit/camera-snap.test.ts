// P1-15 F4: after snap() the camera is behind the car on the next frame, not flying over from the old place.
import { describe, expect, it } from 'vitest';
import { createChaseCamera } from '../../src/engine/render';
import type { VehicleState } from '../../src/engine/vehicle';
import { chaseCameraConfig as cfg } from '../../src/games/rainier-drive';

const at = (x: number, z: number): VehicleState => ({
  pose: { position: { x, y: 0.75, z }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  velocity: { x: 0, y: 0, z: 0 }, speed: 0, heading: 0, onGround: true, upright: 1,
});

describe('chase camera snap', () => {
  it('without snap the camera is still far away one frame after a 9 km jump; with snap it is behind the car', () => {
    const cam = createChaseCamera(cfg);
    const pos = () => (cam.camera as { position: { x: number; y: number; z: number } }).position;
    for (let i = 0; i < 100; i++) cam.update(at(0, 0), 1 / 30);
    cam.update(at(9000, 0), 1 / 30);
    expect(Math.hypot(pos().x - 9000, pos().z)).toBeGreaterThan(1000);
    cam.snap();
    cam.update(at(9000, 0), 1 / 30);
    expect(Math.hypot(pos().x - 9000, pos().z - cfg.distance)).toBeLessThan(1);
    expect(pos().y).toBeCloseTo(0.75 + cfg.height, 1);
  });
});
