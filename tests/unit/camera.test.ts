// Unit coverage for the chase camera: the acceptance scenarios (tests/acceptance/P0/camera.acceptance.test.ts) plus
// the pure maths pieces they do not isolate.
import { describe, expect, it } from 'vitest';
import { createChaseCamera } from '../../src/engine/render';
import { applyOrbit, createChaseState, stepChase, wrapAngle } from '../../src/engine/render/chase-math';
import type { VehicleState } from '../../src/engine/vehicle';
import { chaseCameraConfig as cfg } from '../../src/games/rainier-drive';

const DT = 1 / 30;

function target(x: number, z: number, heading: number, speed = 0): VehicleState {
  const half = heading / 2;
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

describe('chase camera', () => {
  it('sits behind and above a car facing north, and behind one facing east', () => {
    const a = make();
    a.settle(target(0, 0, 0), 10);
    expect(a.pos().z).toBeCloseTo(cfg.distance, 1);
    expect(Math.abs(a.pos().x)).toBeLessThan(0.1);
    expect(a.pos().y).toBeCloseTo(0.75 + cfg.height, 1);
    const b = make();
    b.settle(target(50, -20, Math.PI / 2), 10);
    expect(b.pos().x).toBeCloseTo(50 - cfg.distance, 1);
    expect(b.pos().z).toBeCloseTo(-20, 1);
  });

  it('follows a moving car without jumps and never falls far behind', () => {
    const { cam, pos, settle } = make();
    settle(target(0, 0, 0), 10);
    let prev = { ...pos() };
    for (let i = 1; i <= 300; i++) {
      const z = -30 * DT * i;
      cam.update(target(0, z, 0, 30), DT);
      const p = pos();
      expect(Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)).toBeLessThan(30 * DT * 1.5 + 0.05);
      const gap = Math.hypot(p.x, p.z - z);
      expect(gap).toBeGreaterThan(cfg.distance * 0.5);
      expect(gap).toBeLessThan(cfg.distance * 2.5);
      prev = { ...p };
    }
  });

  it('does not snap on a sharp turn', () => {
    const { cam, pos, settle } = make();
    settle(target(0, 0, 0), 10);
    const before = { ...pos() };
    cam.update(target(0, 0, 0.5), DT);
    const p = pos();
    expect(Math.hypot(p.x - before.x, p.y - before.y, p.z - before.z)).toBeLessThan(3);
  });

  it('orbits to the side and can look from the front', () => {
    const a = make();
    const t = target(0, 0, 0);
    a.settle(t, 10);
    a.cam.orbit(Math.PI / 2);
    a.settle(t, 1);
    expect(Math.abs(a.pos().x)).toBeGreaterThan(cfg.distance * 0.7);
    expect(Math.abs(a.pos().z)).toBeLessThan(cfg.distance * 0.5);
    const b = make();
    b.settle(t, 10);
    b.cam.orbit(Math.PI);
    b.settle(t, 1);
    expect(b.pos().z).toBeLessThan(-cfg.distance * 0.7);
  });

  it('returns behind the car after release, but not before recenterDelay', () => {
    const { cam, pos, settle } = make();
    const t = target(0, 0, 0);
    settle(t, 10);
    cam.orbit(Math.PI / 2);
    settle(t, cfg.recenterDelay * 0.9);
    expect(Math.abs(pos().x)).toBeGreaterThan(cfg.distance * 0.7);
    settle(t, cfg.recenterDelay * 0.1 + cfg.recenterTime + 2);
    expect(Math.abs(pos().x)).toBeLessThan(1);
    expect(pos().z).toBeGreaterThan(cfg.distance - 1);
  });

  it('orbit(0) while held keeps resetting the recenter timer', () => {
    const s = createChaseState();
    const tgt = { x: 0, y: 0, z: 0, heading: 0 };
    applyOrbit(s, 1);
    for (let i = 0; i < 300; i++) {
      applyOrbit(s, 0);
      stepChase(s, cfg, tgt, DT);
    }
    expect(s.yaw).toBe(1);
  });

  it('recentres the short way round', () => {
    const s = createChaseState();
    const tgt = { x: 0, y: 0, z: 0, heading: 0 };
    stepChase(s, cfg, tgt, DT);
    applyOrbit(s, 2 * Math.PI - 0.5); // same as -0.5
    for (let i = 0; i < 30 * (cfg.recenterDelay + 0.3); i++) stepChase(s, cfg, tgt, DT);
    expect(Math.abs(s.yaw)).toBeLessThan(0.5);
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
  });

  it('keeps its parameters in config', () => {
    const far = createChaseCamera({ ...cfg, distance: cfg.distance * 2, height: cfg.height * 2 });
    const p = () => (far.camera as { position: { x: number; y: number; z: number } }).position;
    for (let i = 0; i < 300; i++) far.update(target(0, 0, 0), DT);
    expect(p().z).toBeGreaterThan(cfg.distance * 2 - 1);
    expect(p().y).toBeGreaterThan(cfg.height * 2 - 1);
  });
});
