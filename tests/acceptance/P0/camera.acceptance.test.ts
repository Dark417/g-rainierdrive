// P0 acceptance: chase camera (Requirements F3.1 to F3.3). Locked for implementers.
// Contract: docs/Design Doc.md 4.7. The camera object only needs a `position` with x, y, z.
import { describe, expect, it } from 'vitest';
import { createChaseCamera } from '../../../src/engine/render';
import type { VehicleState } from '../../../src/engine/vehicle';
import { chaseCameraConfig as cfg } from '../../../src/games/rainier-drive';

const DT = 1 / 30;

function target(x: number, z: number, heading: number, speed = 0): VehicleState {
  const half = heading / 2;   // heading is clockwise from north: a rotation of -heading about +y
  return {
    pose: { position: { x, y: 0.75, z }, rotation: { x: 0, y: -Math.sin(half), z: 0, w: Math.cos(half) } },
    velocity: { x: Math.sin(heading) * speed, y: 0, z: -Math.cos(heading) * speed },
    speed, heading, onGround: true, upright: 1,
  };
}

function make() {
  const cam = createChaseCamera(cfg);
  const pos = () => (cam.camera as { position: { x: number; y: number; z: number } }).position;
  const settle = (t: VehicleState, seconds: number) => {
    for (let i = 0; i < Math.ceil(seconds / DT); i++) cam.update(t, DT);
  };
  return { cam, pos, settle };
}

describe('P0 chase camera', () => {
  it('sits behind and above a car facing north (F3.1)', () => {
    const { pos, settle } = make();
    settle(target(0, 0, 0), 10);
    expect(pos().z).toBeGreaterThan(cfg.distance - 1);     // behind = south = +z
    expect(pos().z).toBeLessThan(cfg.distance + 1);
    expect(Math.abs(pos().x)).toBeLessThan(0.5);
    expect(pos().y).toBeGreaterThan(cfg.height - 1);
    expect(pos().y).toBeLessThan(cfg.height + 2);
  });

  it('sits behind a car facing east (F3.1)', () => {
    const { pos, settle } = make();
    settle(target(50, -20, Math.PI / 2), 10);
    expect(pos().x).toBeGreaterThan(50 - cfg.distance - 1); // behind = west = -x
    expect(pos().x).toBeLessThan(50 - cfg.distance + 1);
    expect(Math.abs(pos().z + 20)).toBeLessThan(0.5);
  });

  it('follows a moving car smoothly: no jumps, never left behind (F3.1)', () => {
    const { cam, pos, settle } = make();
    settle(target(0, 0, 0), 10);
    let prev = { ...pos() };
    for (let i = 1; i <= 300; i++) {
      const z = -30 * DT * i;
      cam.update(target(0, z, 0, 30), DT);
      const p = pos();
      const moved = Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
      expect(moved).toBeLessThan(30 * DT * 1.5 + 0.05);
      const gap = Math.hypot(p.x, p.z - z);
      expect(gap).toBeGreaterThan(cfg.distance * 0.5);
      expect(gap).toBeLessThan(cfg.distance * 2.5);
      prev = { ...p };
    }
  });

  it('does not snap when the car turns sharply (F3.1)', () => {
    const { cam, pos, settle } = make();
    settle(target(0, 0, 0), 10);
    const before = { ...pos() };
    cam.update(target(0, 0, 0.5), DT);
    const p = pos();
    expect(Math.hypot(p.x - before.x, p.y - before.y, p.z - before.z)).toBeLessThan(3);
  });

  it('orbits around the car when the mouse drags (F3.2)', () => {
    const { cam, pos, settle } = make();
    const t = target(0, 0, 0);
    settle(t, 10);
    cam.orbit(Math.PI / 2);
    settle(t, Math.min(1, cfg.recenterDelay * 0.5));
    expect(Math.abs(pos().x)).toBeGreaterThan(cfg.distance * 0.7);   // now at the side
    expect(Math.abs(pos().z)).toBeLessThan(cfg.distance * 0.5);
    expect(pos().y).toBeGreaterThan(cfg.height - 1);
  });

  it('can look behind: a half-turn orbit puts the camera in front of the car (F3.2)', () => {
    const { cam, pos, settle } = make();
    const t = target(0, 0, 0);
    settle(t, 10);
    cam.orbit(Math.PI);
    settle(t, Math.min(1, cfg.recenterDelay * 0.5));
    expect(pos().z).toBeLessThan(-cfg.distance * 0.7);
  });

  it('returns behind the car after the mouse is released (F3.3)', () => {
    const { cam, pos, settle } = make();
    const t = target(0, 0, 0);
    settle(t, 10);
    cam.orbit(Math.PI / 2);
    settle(t, cfg.recenterDelay + cfg.recenterTime + 2);
    expect(Math.abs(pos().x)).toBeLessThan(1);
    expect(pos().z).toBeGreaterThan(cfg.distance - 1);
  });

  it('keeps its parameters in config, not constants (design doc 3.3)', () => {
    const far = createChaseCamera({ ...cfg, distance: cfg.distance * 2, height: cfg.height * 2 });
    const p = () => (far.camera as { position: { x: number; y: number; z: number } }).position;
    for (let i = 0; i < 300; i++) far.update(target(0, 0, 0), DT);
    expect(p().z).toBeGreaterThan(cfg.distance * 2 - 1);
    expect(p().y).toBeGreaterThan(cfg.height * 2 - 1);
  });
});
