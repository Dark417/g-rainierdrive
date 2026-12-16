// Review PR #19, finding 5: on foot the keys follow the direction one sees, with the camera near and high too.
import { describe, expect, it } from 'vitest';
import { Vector3, type PerspectiveCamera } from 'three';
import { createChaseCamera } from '../../src/engine/render/chase-camera';
import type { VehicleState } from '../../src/engine/vehicle';
import { footCameraConfig } from '../../src/games/rainier-drive';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

describe('the camera on foot (P11 review)', () => {
  it.each([[0, 'far and low'], [1, 'near and high']])('running towards it or sideways never turns the picture away from the keys (%i: %s)', (near) => {
    const chase = createChaseCamera(footCameraConfig), v = new Vector3();
    const me: VehicleState = { pose: { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } }, velocity: { x: 0, y: 0, z: 0 }, speed: 0, heading: 0, onGround: true, upright: 1 };
    chase.update(me, 1 / 60);
    if (near) { chase.zoom(-10); chase.orbit(0, 10); }
    const seen = () => { (chase.camera as PerspectiveCamera).getWorldDirection(v); return Math.atan2(v.x, -v.z); };
    for (const turn of [0, Math.PI, Math.PI / 2]) { // W, S, D with Shift
      let last = seen();
      for (let t = 0; t < 120; t++) {
        const to = chase.heading() + turn;
        me.heading = to;
        me.speed = 5;
        me.pose.position = { x: me.pose.position.x + Math.sin(to) * (5 / 60), y: 1, z: me.pose.position.z - Math.cos(to) * (5 / 60) };
        chase.update(me, 1 / 60);
        expect(Math.abs(wrap(seen() - chase.heading())), `tick ${t}, turn ${turn}`).toBeLessThan(0.02);
        expect(Math.abs(wrap(seen() - last)), `jump at tick ${t}, turn ${turn}`).toBeLessThan(0.1);
        last = seen();
      }
    }
  });
});
