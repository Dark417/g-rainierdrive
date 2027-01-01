// P14-F5-T9: at night the game's own models are not dark: lit windows on the Pike Place corner and arcade, the SeaTac
// terminal and the Paradise buildings (the share of P14-F5-T4), a ring of light on each face of the Great Wheel. The
// lights are extra parts (`lights`), drawn unlit in a group shown with the street lights; the day model is untouched.
import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial } from 'three';
import { LIT_SHARE, buildLandmarkLights, buildLandmarksGroup, partsBounds, type CompoundModelSpec } from '../../src/engine/scenery';
import { cityWorld, createLandmarks, createP14Landmarks, createParadise, createSeatacTerminal } from '../../src/games/rainier-drive';

const { enu, corridor } = cityWorld();
const make = (): CompoundModelSpec[] => [
  ...createLandmarks(enu, corridor), ...createP14Landmarks(enu, corridor), ...createSeatacTerminal(enu, corridor), ...createParadise(enu, corridor),
];
const models = make();
const byId = (id: string): CompoundModelSpec => models.find((m) => m.id === id)!;
const WINDOWED = ['pike-place-corner', 'pike-place-arcade', 'seatac-terminal', 'paradise-inn', 'paradise-inn-annex', 'paradise-visitor-center', 'paradise-ranger-station', 'paradise-climbing-center'];

describe('lights on the own models (P14-F5-T9)', () => {
  it('every windowed model has lit panes: thin, within the model, above its base', () => {
    for (const id of WINDOWED) {
      const m = byId(id), lights = m.lights ?? [];
      expect(lights.length, id).toBeGreaterThan(0);
      const day = partsBounds(m.parts), night = partsBounds([...m.parts, ...lights]);
      // a pane lies on a wall: it adds at most a hand's width to the model
      expect(night.radius - day.radius, id).toBeLessThan(0.2);
      expect(night.max.y, id).toBeLessThanOrEqual(day.max.y);
      for (const p of lights) {
        expect(p.kind).toBe('box');
        if (p.kind === 'box') expect(Math.min(...p.size), id).toBeLessThanOrEqual(0.1);
        expect(p.pos[1], id).toBeGreaterThan(1); // no pane in the ground
      }
    }
  });

  it('the share of lit windows is that of the houses, and the same every time', () => {
    const again = make();
    let lit = 0, all = 0;
    for (const id of WINDOWED) {
      const m = byId(id);
      expect(again.find((a) => a.id === id)!.lights).toEqual(m.lights);
      lit += m.lights!.length;
      all += m.windows!;
      expect(m.lights!.length, id).toBeLessThan(m.windows!);
    }
    expect(all).toBeGreaterThan(150);
    expect(lit / all).toBeGreaterThan(LIT_SHARE - 0.08);
    expect(lit / all).toBeLessThan(LIT_SHARE + 0.08);
  });

  it('the Great Wheel carries a ring of light on each face of its rim', () => {
    const rings = (byId('great-wheel').lights ?? []).filter((p) => p.kind === 'torus');
    expect(rings).toHaveLength(2);
    for (const r of rings) if (r.kind === 'torus') expect(r.radius).toBeGreaterThan(26);
    expect(rings[0].pos[2]).toBe(-rings[1].pos[2]);
  });

  it('drawn unlit in one group that shows with the street lights; the day models stay as they are', () => {
    const built = buildLandmarkLights(models);
    expect(built.group.userData.shownWith).toBe('streetLights');
    let meshes = 0;
    built.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      meshes++;
      expect(o.material).toBeInstanceOf(MeshBasicMaterial);
    });
    // one mesh per model and colour, each model's lights at the model's place
    expect(meshes).toBe(models.reduce((a, m) => a + new Set((m.lights ?? []).map((p) => p.color)).size, 0));
    for (const g of built.group.children) {
      const m = byId(g.name);
      expect([g.position.x, g.position.y, g.position.z, g.rotation.y]).toEqual([m.position.x, m.position.y, m.position.z, m.rotationY ?? 0]);
    }
    built.dispose();
    // the day group holds no light
    const day = buildLandmarksGroup(models);
    day.group.traverse((o) => { if (o instanceof Mesh) expect(o.material).not.toBeInstanceOf(MeshBasicMaterial); });
    expect(day.group.children).toHaveLength(models.length);
    day.dispose();
  });
});
