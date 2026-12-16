// P12-F4-T2 (and the drawing side of P12-F3-T1): what is drawn and simulated in the air, and what comes back on the ground.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Object3D } from 'three';
import { intoCar, type ControlInput, type Scene } from '../../src/engine/core';
import type { SceneView } from '../../src/engine/render';
import { createValleyHaze, HAZE_HEIGHTS } from '../../src/engine/scenery';
import { createPhysicsWorld, type PhysicsWorld } from '../../src/engine/sim';
import { game } from '../../src/games/rainier-drive';

const IDLE: ControlInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
let physics: PhysicsWorld | null = null;
let scene: Scene;
afterEach(() => { if (physics) { scene.dispose(); physics.dispose(); } physics = null; vi.unstubAllGlobals(); });

/** The city scene with a view that only keeps what is attached to it. `land`: height of the ground everywhere. */
async function city(land: () => number): Promise<{ named(name: string): Object3D | undefined; attached: Object3D[]; go(n: number, i?: Partial<ControlInput>): void }> {
  physics = await createPhysicsWorld();
  const nothing = { setPose() {}, remove() {}, setAppearance() {} };
  const pen = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) }); // the road signs paint their text
  const attached: Object3D[] = [];
  const view = {
    addCar: () => ({ ...nothing, setSilhouette() {} }), addRemovableMesh: () => nothing, addRemovableLines3d: () => nothing,
    addBox: () => nothing, addMesh() {}, addPolygons() {}, addLines() {}, addLines3d() {}, setFog() {}, setOrigin() {},
    attach(o: unknown) { attached.push(o as Object3D); },
  } satisfies SceneView;
  scene = await game.scenes.city({ physics, view, tilesOff: true, landHeight: land });
  return {
    attached,
    named: (name) => attached.find((o) => o.name === name || o.getObjectByName(name)),
    go: (n, i = {}) => { for (let k = 0; k < n; k++) scene.step({ ...IDLE, ...i }); },
  };
}

describe('high up (P12-F4-T2)', () => {
  it('above 300 m no traffic, no pedestrians, no signs; lower down they are back; on the ground everything is as before', async () => {
    let land = 800;
    const { attached, named, go } = await city(() => land);
    go(120);
    const before = attached.map((o) => o.visible);
    expect(scene.trafficStats!().vehicles + scene.trafficStats!().pedestrians).toBeGreaterThan(0);
    expect(named('valley haze')).toBeUndefined(); // made for the first flight only

    scene.toLaunch!('tigerMountain'); // 897 m or the land there: on the ground, traffic as for a person on foot
    scene.getInOut!();
    go(12);
    const trees = named('trees')!, haze = named('valley haze')!;
    expect(haze.visible).toBe(true);
    expect(trees.visible).toBe(false); // the rows beside the road; the forest of the air is a layer of its own
    expect(attached.filter((o) => o.name === 'trees' && o.visible)).toHaveLength(1);

    land = 100; // now the wing is 700 m up
    go(12);
    expect(scene.flight!()!.height).toBeGreaterThan(300);
    expect(scene.trafficStats!()).toEqual({ vehicles: 0, pedestrians: 0 });
    const hidden = attached.filter((o, i) => i < before.length && before[i] && !o.visible);
    expect(hidden).toHaveLength(3); // roadside trees, signs, traffic

    land = 700;
    go(12);
    expect(attached.filter((o, i) => i < before.length && before[i] && !o.visible)).toHaveLength(1);
    land = 100;
    go(12);
    intoCar(scene);
    expect(attached.slice(0, before.length).map((o) => o.visible)).toEqual(before);
    expect(haze.visible).toBe(false);
  }, 120_000);

  it('the pilot and the wing are drawn where the wing is', async () => {
    const { named, go } = await city(() => 500);
    scene.toLaunch!('mountSi');
    scene.getInOut!();
    go(200, { steer: 1 });
    const at = scene.active.state().pose.position;
    const person = named('left leg')!;
    expect(person.visible).toBe(true);
    expect(person.position.distanceTo(at as never)).toBeLessThan(1e-6);
    expect(scene.car!.state().pose.position).not.toEqual(at);
  }, 120_000);

  it('more haze lies over a valley than over a ridge, and none of it is seen from below', () => {
    const h = createValleyHaze();
    h.update({ x: 5, y: 900, z: -7 });
    expect([h.mesh.position.x, h.mesh.position.y, h.mesh.position.z]).toEqual([5, 0, -7]);
    expect(h.mesh.count).toBe(HAZE_HEIGHTS.length);
    const over = (y: number) => HAZE_HEIGHTS.filter((s) => s > y).length;
    expect(over(50)).toBeGreaterThan(over(1250) + 5);
    const normal = h.mesh.geometry.getAttribute('normal');
    expect(normal.getY(0)).toBeCloseTo(1, 6); // faces up, back faces are not drawn
    h.dispose();
  });
});
