// A compound low-poly car (or motorcycle with its rider) (body + cabin + wheels + nose marker + two tail lights) whose look can be swapped at run time (P5-2).
// Visual only: the physics box is not touched; the car's bottom sits at `-halfHeight` of the physics box.
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  GreaterDepth,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
} from 'three';
import type { Pose } from '../sim';

export type CarBody = 'sedan' | 'suv' | 'wagon' | 'pickup' | 'motorcycle';

export interface CarAppearance {
  body: CarBody;
  /** Real-world-scaled width, height, length in metres. */
  visualSize: [number, number, number];
  color: number;
}

export interface CarMeshSpec extends CarAppearance {
  /** Half height of the physics box: the car's wheels touch the ground at -this. */
  physicsHalfHeight: number;
  /**
   * Height of the body origin over the road when the car stands on its suspension. The tyres touch the ground at
   * -this; without it the model hangs from the physics box, whose underside floats by the suspension travel.
   */
  rideHeight?: number;
  silhouette?: { color: number; opacity?: number };
}

export interface CarMesh {
  root: Object3D;
  setAppearance(a: CarAppearance): void;
  setPose(pose: Pose): void;
  /** Head and tail lamps glow (night, rain, fog). */
  setLamps(on: boolean): void;
  dispose(): void;
}

const WHEEL_R = 0.33;
const TAIL_COLOR = 0xd41a1a;
const TAIL_GLOW = { off: 0x500000, on: 0xff1a10 };
const HEAD_GLOW = { off: 0x000000, on: 0xfff0c8 };
const CLEARANCE = 0.28;
/** The boxes of a motorcycle and its rider: material, size (w, h, l), centre x, height over the road, z. The tyres are drawn apart. */
type Part = ['paint' | 'dark' | 'rider', number, number, number, number, number, number];
const MOTORCYCLE: readonly Part[] = [
  ['dark', 0.3, 0.36, 0.55, 0, 0.5, 0.02], // engine
  ['paint', 0.28, 0.26, 0.6, 0, 0.8, -0.18], // tank
  ['dark', 0.26, 0.1, 0.6, 0, 0.84, 0.4], // seat
  ['paint', 0.2, 0.12, 0.34, 0, 0.86, 0.82], // tail
  ['dark', 0.1, 0.7, 0.1, 0, 0.66, -0.66], // fork
  ['dark', 0.76, 0.05, 0.05, 0, 1.02, -0.5], // handlebar
  ['rider', 0.42, 0.55, 0.28, 0, 1.14, 0.22], // back
  ['paint', 0.25, 0.27, 0.28, 0, 1.5, 0.12], // helmet
  ['rider', 0.1, 0.1, 0.62, -0.28, 1.12, -0.16], ['rider', 0.1, 0.1, 0.62, 0.28, 1.12, -0.16], // arms
  ['rider', 0.14, 0.16, 0.5, -0.21, 0.86, 0.1], ['rider', 0.14, 0.16, 0.5, 0.21, 0.86, 0.1], // thighs
  ['rider', 0.12, 0.5, 0.14, -0.23, 0.58, 0.12], ['rider', 0.12, 0.5, 0.14, 0.23, 0.58, 0.12], // shins
];
const RIDER_COLOR = 0x2b3350;
/** Pickup bed: height of the side rails over the bed floor, and their thickness (m). */
const BED_RAIL_H = 0.2;
const BED_RAIL_W = 0.1;
const SHAPE = {
  sedan: { cabinLen: 0.48, cabinZ: 0.08, bodyFrac: 0.5 },
  suv: { cabinLen: 0.68, cabinZ: 0.1, bodyFrac: 0.48 },
  wagon: { cabinLen: 0.76, cabinZ: 0.12, bodyFrac: 0.5 },
  pickup: { cabinLen: 0.36, cabinZ: -0.07, bodyFrac: 0.44 },
} as const;

export function createCarMesh(spec: CarMeshSpec): CarMesh {
  const root = new Object3D();
  const bodyMat = new MeshLambertMaterial({ color: spec.color });
  const wheelMat = new MeshLambertMaterial({ color: 0x1a1a1a });
  const markMat = new MeshLambertMaterial(
    spec.silhouette ? { color: 0xf2e6b0, transparent: true, opacity: 1, depthWrite: false } : { color: 0xf2e6b0 },
  );
  const tailMat = new MeshLambertMaterial(
    spec.silhouette
      ? { color: TAIL_COLOR, emissive: TAIL_GLOW.off, transparent: true, opacity: 1, depthWrite: false }
      : { color: TAIL_COLOR, emissive: TAIL_GLOW.off },
  );
  const silMat = spec.silhouette
    ? new MeshBasicMaterial({
        color: spec.silhouette.color,
        transparent: true,
        opacity: spec.silhouette.opacity ?? 0.75,
        depthFunc: GreaterDepth,
        depthWrite: false,
      })
    : null;
  let parts: Object3D | null = null;
  let geos: BufferGeometry[] = [];
  const riderMat = new MeshLambertMaterial({ color: RIDER_COLOR });
  const mats: Material[] = [bodyMat, wheelMat, markMat, tailMat, riderMat];
  if (silMat) mats.push(silMat);

  const build = (a: CarAppearance): void => {
    if (parts) root.remove(parts);
    for (const g of geos) g.dispose();
    geos = [];
    parts = new Object3D();
    const [w, h, l] = a.visualSize;
    const bottom = -(spec.rideHeight ?? spec.physicsHalfHeight);
    const s = SHAPE[a.body === 'motorcycle' ? 'sedan' : a.body];
    const bodyH = Math.max(0.3, h * s.bodyFrac);
    const bodyY = bottom + CLEARANCE + bodyH / 2;
    const cabinH = Math.max(0.2, bottom + h - (bodyY + bodyH / 2));
    const add = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number, order = 0): void => {
      geos.push(geo);
      const m = new Mesh(geo, mat);
      m.position.set(x, y, z);
      m.renderOrder = order;
      parts!.add(m);
    };
    // One hull for the see-through pass: per-part shells would show the body's hidden top through the cabin.
    const hull = (): void => {
      if (!silMat) return;
      const top = bottom + h;
      const hullH = top - (bottom + CLEARANCE);
      const hg = new BoxGeometry(w, hullH, l);
      geos.push(hg);
      const sm = new Mesh(hg, silMat);
      sm.position.set(0, bottom + CLEARANCE + hullH / 2, 0);
      sm.scale.setScalar(1.02);
      sm.renderOrder = 20;
      parts!.add(sm);
    };
    if (a.body === 'motorcycle') {
      for (const [mat, pw, ph, pl, x, y, z] of MOTORCYCLE) add(new BoxGeometry(pw, ph, pl), { paint: bodyMat, dark: wheelMat, rider: riderMat }[mat], x, bottom + y, z);
      hull();
      for (const z of [-l / 2 + WHEEL_R, l / 2 - WHEEL_R]) add(new CylinderGeometry(WHEEL_R, WHEEL_R, 0.13, 14).rotateZ(Math.PI / 2), wheelMat, 0, bottom + WHEEL_R, z);
      add(new BoxGeometry(0.22, 0.18, 0.1), markMat, 0, bottom + 0.92, -0.74, 21);
      add(new BoxGeometry(0.18, 0.08, 0.06), tailMat, 0, bottom + 0.86, 1.01, 21);
      root.add(parts);
      return;
    }
    add(new BoxGeometry(w, bodyH, l), bodyMat, 0, bodyY, 0);
    add(new BoxGeometry(w * 0.9, cabinH, l * s.cabinLen), bodyMat, 0, bodyY + bodyH / 2 + cabinH / 2, l * s.cabinZ);
    if (a.body === 'pickup') {
      // open bed behind the cabin: a dark floor, two side rails and the tailgate
      const front = l * (s.cabinZ + s.cabinLen / 2);
      const rear = l / 2;
      const top = bodyY + bodyH / 2;
      const mid = (front + rear) / 2;
      add(new BoxGeometry(w - 2 * BED_RAIL_W, 0.02, rear - front - BED_RAIL_W), wheelMat, 0, top + 0.01, mid - BED_RAIL_W / 2);
      parts.children[parts.children.length - 1].name = 'bed';
      for (const sx of [-1, 1]) {
        add(new BoxGeometry(BED_RAIL_W, BED_RAIL_H, rear - front), bodyMat, sx * (w / 2 - BED_RAIL_W / 2), top + BED_RAIL_H / 2, mid);
      }
      add(new BoxGeometry(w - 2 * BED_RAIL_W, BED_RAIL_H, BED_RAIL_W), bodyMat, 0, top + BED_RAIL_H / 2, rear - BED_RAIL_W / 2);
    }
    hull();
    const wheelGeo = new CylinderGeometry(WHEEL_R, WHEEL_R, 0.22, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    geos.push(wheelGeo);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wm = new Mesh(wheelGeo, wheelMat);
        wm.position.set(sx * (w / 2 - 0.05), bottom + WHEEL_R, sz * l * 0.32);
        parts.add(wm);
      }
    }
    add(new BoxGeometry(w * 0.8, bodyH * 0.35, 0.12), markMat, 0, bodyY + bodyH * 0.1, -l / 2 - 0.02, 21);
    // tail lights at the rear (+z), seen from the default chase view
    for (const sx of [-1, 1]) add(new BoxGeometry(w * 0.22, bodyH * 0.25, 0.1), tailMat, sx * w * 0.33, bodyY + bodyH * 0.15, l / 2 + 0.02, 21);
    root.add(parts);
  };
  build(spec);

  return {
    root,
    setAppearance(a) {
      bodyMat.color.setHex(a.color);
      build(a);
    },
    setPose(pose) {
      root.position.set(pose.position.x, pose.position.y, pose.position.z);
      root.quaternion.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, pose.rotation.w);
    },
    setLamps(on) {
      tailMat.emissive.setHex(on ? TAIL_GLOW.on : TAIL_GLOW.off);
      markMat.emissive.setHex(on ? HEAD_GLOW.on : HEAD_GLOW.off);
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
