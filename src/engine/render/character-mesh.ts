// P11-F1-T2: a small low-poly person. No animation files: arms and legs swing with the metres walked.
import { BoxGeometry, Mesh, MeshLambertMaterial, Object3D } from 'three';
import type { Pose } from '../sim';

export interface CharacterMesh {
  root: Object3D;
  /** `speed` in m/s: how far the limbs swing. `walked`: metres walked so far, the phase of the swing. */
  setPose(pose: Pose, walked: number, speed: number): void;
  dispose(): void;
}

export interface CharacterMeshSpec {
  /** Height of the body's origin over the ground it stands on (m). */
  originHeight: number;
  jacket: number;
  trousers: number;
}

const SKIN = 0xe0b48c, HAIR = 0x3a2a20, SHOE = 0x24262b;
const HIP = 0.88, SHOULDER = 1.42; // m over the ground
/** Metres per full swing (two steps): walking, and running. */
const STRIDE = { walk: 1.4, run: 2.6 };
/** Widest swing of the legs in radians at walking and at running speed. */
const SWING = { walk: 0.45, run: 0.95 };
const WALK = 1.5, RUN = 5; // m/s the two are meant for

/** Angle of the left leg (radians, positive = forward); the right leg and the left arm have the opposite one. */
export function limbSwing(walked: number, speed: number): number {
  const v = Math.abs(speed), u = Math.max(0, Math.min(1, (v - WALK) / (RUN - WALK)));
  const wide = Math.min(1, v / WALK) * (SWING.walk + u * (SWING.run - SWING.walk));
  return wide * Math.sin((2 * Math.PI * walked) / (STRIDE.walk + u * (STRIDE.run - STRIDE.walk)));
}

/** Stands about 1.75 m tall on `-originHeight`, face to -z (north), as the cars do. */
export function createCharacterMesh(spec: CharacterMeshSpec): CharacterMesh {
  const root = new Object3D();
  const geos: BoxGeometry[] = [];
  const mats = Object.fromEntries(Object.entries({ jacket: spec.jacket, trousers: spec.trousers, skin: SKIN, hair: HAIR, shoe: SHOE })
    .map(([k, color]) => [k, new MeshLambertMaterial({ color })])) as Record<'jacket' | 'trousers' | 'skin' | 'hair' | 'shoe', MeshLambertMaterial>;
  const box = (to: Object3D, mat: MeshLambertMaterial, w: number, h: number, l: number, x: number, y: number, z: number): void => {
    const geo = new BoxGeometry(w, h, l), m = new Mesh(geo, mat);
    geos.push(geo);
    m.position.set(x, y, z);
    to.add(m);
  };
  const figure = new Object3D();
  figure.position.y = -spec.originHeight;
  root.add(figure);
  box(figure, mats.jacket, 0.42, 0.6, 0.24, 0, 1.17, 0);
  box(figure, mats.skin, 0.22, 0.24, 0.22, 0, 1.6, 0);
  box(figure, mats.hair, 0.24, 0.1, 0.24, 0, 1.7, 0.02);
  const limb = (name: string, x: number, y: number): Object3D => {
    const joint = new Object3D();
    joint.name = name;
    joint.position.set(x, y, 0);
    figure.add(joint);
    return joint;
  };
  const legs = [-0.11, 0.11].map((x, i) => {
    const j = limb(['left leg', 'right leg'][i], x, HIP);
    box(j, mats.trousers, 0.17, HIP - 0.08, 0.2, 0, -(HIP - 0.08) / 2, 0);
    box(j, mats.shoe, 0.17, 0.08, 0.3, 0, -HIP + 0.04, -0.05);
    return j;
  });
  const arms = [-0.275, 0.275].map((x, i) => {
    const j = limb(['left arm', 'right arm'][i], x, SHOULDER);
    box(j, mats.jacket, 0.12, 0.5, 0.15, 0, -0.22, 0);
    box(j, mats.skin, 0.1, 0.12, 0.12, 0, -0.53, 0);
    return j;
  });
  return {
    root,
    setPose(pose, walked, speed) {
      root.position.set(pose.position.x, pose.position.y, pose.position.z);
      root.quaternion.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, pose.rotation.w);
      const a = limbSwing(walked, speed);
      legs[0].rotation.x = a; // (a leg hangs down: turning it about +x by a positive angle brings the foot to -z)
      legs[1].rotation.x = -a;
      arms[0].rotation.x = -0.8 * a;
      arms[1].rotation.x = 0.8 * a;
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of Object.values(mats)) m.dispose();
    },
  };
}
