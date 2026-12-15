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

  describe('pitch', () => {
    const t = target(0, 0, 0);
    const dist = (p: { x: number; y: number; z: number }) => Math.hypot(p.x, p.y - 0.75, p.z);
    const e0 = Math.atan2(cfg.height, cfg.distance);
    const MAX = (80 * Math.PI) / 180;
    const MIN = (5 * Math.PI) / 180;

    it('dragging up raises the camera at an unchanged distance to the car', () => {
      const { cam, pos, settle } = make();
      settle(t, 10);
      const before = { ...pos() };
      cam.orbit(0, 0.2);
      settle(t, 1);
      expect(pos().y).toBeGreaterThan(before.y + 1);
      expect(dist(pos())).toBeCloseTo(dist(before), 3);
      cam.orbit(0, -0.4);
      settle(t, 1);
      expect(pos().y).toBeLessThan(before.y);
      expect(dist(pos())).toBeCloseTo(dist(before), 3);
    });

    it('clamps at the upper and lower limits and never goes below the ground', () => {
      const up = make();
      up.settle(t, 10);
      up.cam.orbit(0, 10);
      up.settle(t, 1);
      expect(Math.asin((up.pos().y - 0.75) / dist(up.pos()))).toBeCloseTo(MAX, 3);
      up.cam.orbit(0, 10);
      up.settle(t, 1);
      expect(Math.asin((up.pos().y - 0.75) / dist(up.pos()))).toBeCloseTo(MAX, 3);
      const down = make();
      down.settle(t, 10);
      down.cam.orbit(0, -10);
      down.settle(t, 1);
      expect(Math.asin((down.pos().y - 0.75) / dist(down.pos()))).toBeCloseTo(MIN, 3);
      expect(down.pos().y).toBeGreaterThan(0.75);
      expect(down.pos().z).toBeGreaterThan(0); // still behind the car, not flipped over
    });

    it('honours custom minPitch and maxPitch', () => {
      const s = createChaseState();
      applyOrbit(s, 0, 5, { ...cfg, maxPitch: 1 });
      expect(e0 + s.pitch).toBeCloseTo(1, 6);
      applyOrbit(s, 0, -5, { ...cfg, minPitch: 0.2 });
      expect(e0 + s.pitch).toBeCloseTo(0.2, 6);
    });

    it('returns to the default height after recentring, together with yaw', () => {
      const { cam, pos, settle } = make();
      settle(t, 10);
      const home = { ...pos() };
      cam.orbit(1, 0.4);
      settle(t, cfg.recenterDelay * 0.9);
      expect(pos().y).toBeGreaterThan(home.y + 1);
      settle(t, cfg.recenterDelay * 0.1 + cfg.recenterTime + 2);
      expect(pos().y).toBeCloseTo(home.y, 2);
      expect(pos().x).toBeCloseTo(home.x, 2);
      expect(pos().z).toBeCloseTo(home.z, 2);
    });

    it('orbit(0, 0) while held keeps the pitch', () => {
      const s = createChaseState();
      const tgt = { x: 0, y: 0, z: 0, heading: 0 };
      applyOrbit(s, 0, 0.3, cfg);
      for (let i = 0; i < 300; i++) {
        applyOrbit(s, 0, 0, cfg);
        stepChase(s, cfg, tgt, DT);
      }
      expect(s.pitch).toBe(0.3);
    });

    it('orbit(yaw) with one argument leaves the height alone', () => {
      const { cam, pos, settle } = make();
      settle(t, 10);
      const y = pos().y;
      cam.orbit(1);
      settle(t, 1);
      expect(pos().y).toBeCloseTo(y, 6);
    });
  });

  describe('wheel zoom (P3-1, F3.4)', () => {
    const t = target(0, 0, 0);
    it('scales distance and height from close-up (~4 m high) to overview (~30 m high), clamped and reversible', () => {
      const { cam, pos, settle } = make();
      settle(t, 5);
      const baseDist = Math.hypot(pos().x, pos().z);
      const baseDy = pos().y - t.pose.position.y;
      expect(cam.getZoom()).toBe(1);

      cam.zoom(0.3);
      cam.zoom(-0.3);
      expect(cam.getZoom()).toBeCloseTo(1, 6);

      cam.zoom(Number.NaN);
      expect(cam.getZoom()).toBeCloseTo(1, 6);

      for (let i = 0; i < 20; i++) cam.zoom(-0.3);
      settle(t, 1);
      expect(cam.getZoom()).toBeCloseTo(0.5, 6);
      expect(pos().y - t.pose.position.y).toBeCloseTo(baseDy * 0.5, 2);
      expect(Math.hypot(pos().x, pos().z)).toBeCloseTo(baseDist * 0.5, 2);

      for (let i = 0; i < 40; i++) cam.zoom(0.3);
      settle(t, 1);
      expect(cam.getZoom()).toBeCloseTo(3.75, 6);
      expect(pos().y - t.pose.position.y).toBeCloseTo(baseDy * 3.75, 1);
    });
  });
});
