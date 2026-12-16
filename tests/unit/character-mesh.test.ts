// P11-F1-T2: the drawn person stands on the ground, looks where the body looks, and its legs swing with the way walked.
import { describe, expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import { createCharacterMesh, limbSwing } from '../../src/engine/render';
import { DEFAULT_CHARACTER } from '../../src/engine/vehicle';

const originHeight = DEFAULT_CHARACTER.height / 2 + 0.02;
const person = () => createCharacterMesh({ originHeight, jacket: 0x2f6f9f, trousers: 0x3a3f47 });
const flat = (x: number, z: number, heading = 0) => ({ position: { x, y: originHeight, z }, rotation: { x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) } });
const foot = (m: ReturnType<typeof person>, name: string): Vector3 => {
  m.root.updateMatrixWorld(true);
  return m.root.getObjectByName(name)!.localToWorld(new Vector3(0, -0.88, 0));
};

describe('the drawn person', () => {
  it('stands on the ground and is as tall and as wide as the body that collides', () => {
    const m = person();
    m.setPose(flat(3, 4), 0, 0);
    const b = new Box3().setFromObject(m.root), size = b.getSize(new Vector3());
    expect(b.min.y).toBeCloseTo(0, 2);
    expect(size.y).toBeCloseTo(DEFAULT_CHARACTER.height, 1);
    expect(size.x).toBeLessThan(2 * DEFAULT_CHARACTER.radius + 0.1);
    expect((b.min.x + b.max.x) / 2).toBeCloseTo(3, 2);
    m.dispose();
  });

  it('legs and arms swing against each other, forward along the heading, wider when running, and hang when it stands', () => {
    const m = person();
    for (const heading of [0, 1, -2.5]) {
      m.setPose(flat(0, 0, heading), 0.35, 1.5); // a quarter of a stride: the left leg is farthest forward
      const ahead = (p: Vector3): number => p.x * Math.sin(heading) - p.z * Math.cos(heading);
      expect(ahead(foot(m, 'left leg'))).toBeGreaterThan(0.3);
      expect(ahead(foot(m, 'right leg'))).toBeLessThan(-0.3);
      expect(m.root.getObjectByName('left arm')!.rotation.x).toBeLessThan(-0.2);
    }
    expect(Math.abs(limbSwing(0.65, 5))).toBeGreaterThan(2 * Math.abs(limbSwing(0.35, 1.5)));
    for (const s of [0, 0.2, 7.3]) expect(limbSwing(s, 0)).toBeCloseTo(0, 9);
    m.dispose();
  });
});
