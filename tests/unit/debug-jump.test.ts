// P1-15: what __rd.autopilot / __rd.teleport do to the car, the camera and the picture. Fake scene, no physics, no DOM.
import { describe, expect, it, vi } from 'vitest';
import { createDebugApi, type ControlInput, type Scene } from '../../src/engine/core';
import type { Pose, Vec3 } from '../../src/engine/sim';
import { placeOnRoute } from '../../src/engine/core/debug';

const NONE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const yawQ = (h: number) => ({ x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) });
const ROUTE: Vec3[] = [0, 100, 200, 300].map((z) => ({ x: 0, y: 0, z: -z })); // 300 m due north along x = 0

function make(start: { x: number; z: number; heading: number }) {
  let pos = { x: start.x, y: 0.9, z: start.z };
  let heading = start.heading;
  const spawned: { pose: Pose; speed: number | undefined }[] = [];
  const calls: string[] = [];
  const scene = {
    active: {
      state: () => ({ pose: { position: pos, rotation: yawQ(heading) }, heading, speed: 0, velocity: { x: 0, y: 0, z: 0 }, onGround: true, upright: 1 }),
      spawn: (pose: Pose, speed?: number) => {
        spawned.push({ pose, speed });
        pos = { ...pose.position };
        heading = -2 * Math.atan2(pose.rotation.y, pose.rotation.w); // yaw about +y from the quaternion
      },
    },
    toLocal: (p: { lat: number; lon: number }) => ({ x: p.lon, y: 0, z: -p.lat }),
    constraint: { nearestValidPose: (p: Vec3): Pose => ({ position: { x: p.x, y: 1, z: p.z }, rotation: yawQ(0) }), contains: () => true },
    safePoses: { here: { position: { x: 5, y: 1, z: -50 }, rotation: yawQ(0) } },
    roadName: () => '',
    refresh: () => calls.push('refresh'),
  } as unknown as Scene;
  const keyboard = { setOverride: vi.fn() };
  const loop = { stepManually: vi.fn(), setPaused: vi.fn() };
  const followRoute = vi.fn(() => () => NONE);
  const api = createDebugApi({
    sceneName: 'corridor', scene, keyboard: keyboard as never, keyTarget: { addEventListener: () => {} } as never, loop,
    frameStats: { read: () => ({ fps: 0, frameMsP95: 0 }) }, recorder: { recording: () => ({ seed: 0, scene: 'corridor', spawn: scene.active.state().pose, inputs: [] }) },
    canvas: null as never, drawFrame: () => calls.push('draw'), snapCamera: () => calls.push('snap'),
    routes: { loop: ROUTE.map((p) => ({ lat: -p.z, lon: p.x })) }, followRoute: followRoute as never,
  });
  return { api, spawned, calls, followRoute };
}

describe('F3 autopilot placement', () => {
  it('car facing against the route: placed on the nearest route point, nose along it, speed 0, then follows', () => {
    const { api, spawned, followRoute } = make({ x: 2, z: -150, heading: Math.PI }); // facing south, route runs north
    api.autopilot('loop');
    expect(spawned).toHaveLength(1);
    const p = spawned[0].pose.position;
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.z).toBeCloseTo(-150, 6);
    expect(spawned[0].speed).toBe(0);
    expect(api.state().heading).toBeCloseTo(0, 6);
    expect(followRoute).toHaveBeenCalledTimes(1);
    expect((followRoute.mock.calls[0] as unknown[])[1]).toEqual({ start: expect.objectContaining({ z: -150 }) });
  });

  it('car more than 15 m from the route, facing along it: placed on the route', () => {
    const { api, spawned } = make({ x: 40, z: -100, heading: 0 });
    api.autopilot('loop');
    expect(spawned).toHaveLength(1);
    expect(spawned[0].pose.position.x).toBeCloseTo(0, 6);
    expect(spawned[0].pose.position.z).toBeCloseTo(-100, 6);
  });

  it('car near the route and within 90 degrees of it: left where it is', () => {
    const { api, spawned } = make({ x: 5, z: -100, heading: 1.2 });
    api.autopilot('loop');
    expect(spawned).toHaveLength(0);
  });

  // P1-16 F8: a car on the other carriageway, behind a wall, is close to the route but cannot reach it.
  it('car near the route and facing along it, but a wall between: placed on the route', () => {
    const wall = (p: Vec3) => !(p.x > 3 && p.x < 4); // a wall along x = 3..4
    expect(placeOnRoute(ROUTE, { x: 10, y: 0, z: -100 }, 0, wall)).toMatchObject({ position: { x: 0, z: -100 } });
    expect(placeOnRoute(ROUTE, { x: 2, y: 0, z: -100 }, 0, wall)).toBeNull();
  });
});

describe('F4 / F5 teleport', () => {
  it('a teleport (name or lat/lon) refreshes the scene, snaps the camera and redraws at once', () => {
    for (const to of ['here', { lat: 60, lon: 3 }] as const) {
      const { api, calls, spawned } = make({ x: 0, z: 0, heading: 0 });
      api.teleport(to);
      expect(spawned).toHaveLength(1);
      expect(calls).toEqual(['refresh', 'snap', 'draw']);
    }
  });

  it('autopilot placement also snaps the camera and redraws', () => {
    const { api, calls } = make({ x: 2, z: -150, heading: Math.PI });
    api.autopilot('loop');
    expect(calls).toEqual(['refresh', 'snap', 'draw']);
  });
});
