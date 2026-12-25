// Tasks P4-4: Single-draw-call InstancedMesh renderer for NPC vehicles and urban pedestrians (Design Doc 11 P4).
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D } from 'three';
import type { Vec3 } from '../sim';
import { motorcycleGeometry } from './car-mesh';

export interface TrafficRenderItem {
  position: Vec3;
  heading: number;
  color: number;
  /** Cars only: width, height, length (m); absent = 1.85 x 1.45 x 4.5. */
  visualSize?: [number, number, number];
  body?: 'sedan' | 'suv' | 'wagon' | 'pickup' | 'motorcycle';
  /** Cars only: the pose to draw when it differs from `position` / `heading` (NPC junction easing, Fix #12). */
  drawPose?: { position: Vec3; heading: number };
  /** Cars only: false = no head and tail lamps (a parked car, P13-F3); absent = lamps. */
  lamps?: boolean;
}

export interface TrafficMeshHandle {
  readonly object3d: Group;
  sync(vehicles: readonly TrafficRenderItem[], pedestrians: readonly TrafficRenderItem[]): void;
  dispose(): void;
}

const DEFAULT_SIZE: [number, number, number] = [1.85, 1.45, 4.5];
const SHAPES = {
  sedan: { cabinH: 0.38, cabinLen: 0.52, cabinZ: 0.055 },
  suv: { cabinH: 0.42, cabinLen: 0.68, cabinZ: 0.09 },
  wagon: { cabinH: 0.38, cabinLen: 0.76, cabinZ: 0.1 },
  pickup: { cabinH: 0.38, cabinLen: 0.36, cabinZ: -0.07 },
} as const;

/** Two boxes at the left and right end of a 1 m wide car, as one geometry. */
function lampPair(): BufferGeometry {
  const pos: number[] = [];
  const index: number[] = [];
  for (const x of [-0.36, 0.36]) {
    const box = new BoxGeometry(0.2, 0.16, 0.06);
    const p = box.getAttribute('position');
    const base = pos.length / 3;
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i) + x, p.getY(i), p.getZ(i));
    for (const i of box.getIndex()!.array) index.push(base + i);
    box.dispose();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(index);
  return geo;
}

/**
 * Renders up to `maxVehicles` NPC cars (body + cabin, and a dark bed on pickups) and `maxPedestrians` people (torso + head)
 * using 5 InstancedMeshes, and motorcycles with their riders using 2; 2 more for head and tail lamps, which the view shows only while lamps are on.
 */
export function createTrafficMesh(maxVehicles = 44, maxPedestrians = 56): TrafficMeshHandle {
  const group = new Group();

  const bodyGeo = new BoxGeometry(1.85, 0.72, 4.5);
  const bodyMat = new MeshLambertMaterial({ color: 0xffffff });
  const carBodies = new InstancedMesh(bodyGeo, bodyMat, maxVehicles);
  carBodies.frustumCulled = false;
  carBodies.count = 0;

  const cabinGeo = new BoxGeometry(1.55, 0.56, 2.35);
  const cabinMat = new MeshLambertMaterial({ color: 0x26323d });
  const carCabins = new InstancedMesh(cabinGeo, cabinMat, maxVehicles);
  carCabins.frustumCulled = false;
  carCabins.count = 0;

  // pickups only: the open bed behind the cabin, a thin dark slab on the body
  const bedGeo = new BoxGeometry(1, 0.03, 1);
  const bedMat = new MeshLambertMaterial({ color: 0x1a1a1a });
  const carBeds = new InstancedMesh(bedGeo, bedMat, maxVehicles);
  carBeds.name = 'beds';
  carBeds.frustumCulled = false;
  carBeds.count = 0;

  // motorcycles only, in place of body and cabin: what is painted, and the rest with the rider
  const bikeGeo = { paint: motorcycleGeometry(['paint']), rest: motorcycleGeometry(['dark', 'rider']) };
  const bikeMat = { paint: new MeshLambertMaterial({ color: 0xffffff }), rest: new MeshLambertMaterial({ vertexColors: true }) };
  const bikes = new InstancedMesh(bikeGeo.paint, bikeMat.paint, maxVehicles), riders = new InstancedMesh(bikeGeo.rest, bikeMat.rest, maxVehicles);
  bikes.name = 'motorcycles';
  riders.name = 'riders';
  for (const m of [bikes, riders]) { m.frustumCulled = false; m.count = 0; }

  // unlit patches, two per car, seen only while lamps are on: no light of their own on the road
  const headGeo = lampPair();
  const headMat = new MeshBasicMaterial({ color: 0xfff3d0 });
  const tailMat = new MeshBasicMaterial({ color: 0xff2a1c });
  const carHeads = new InstancedMesh(headGeo, headMat, maxVehicles);
  const carTails = new InstancedMesh(headGeo, tailMat, maxVehicles);
  carHeads.name = 'headlamps';
  carTails.name = 'taillamps';
  for (const m of [carHeads, carTails]) {
    m.userData = { shownWith: 'lamps' };
    m.frustumCulled = false;
    m.count = 0;
  }

  const pedBodyGeo = new BoxGeometry(0.46, 1.15, 0.34);
  const pedBodyMat = new MeshLambertMaterial({ color: 0xffffff });
  const pedBodies = new InstancedMesh(pedBodyGeo, pedBodyMat, maxPedestrians);
  pedBodies.frustumCulled = false;
  pedBodies.count = 0;

  const pedHeadGeo = new BoxGeometry(0.32, 0.32, 0.32);
  const pedHeadMat = new MeshLambertMaterial({ color: 0xe6c19e });
  const pedHeads = new InstancedMesh(pedHeadGeo, pedHeadMat, maxPedestrians);
  pedHeads.frustumCulled = false;
  pedHeads.count = 0;

  group.add(carBodies, carCabins, carBeds, bikes, riders, carHeads, carTails, pedBodies, pedHeads);

  const dummy = new Object3D();
  const color = new Color();
  const zero = new Matrix4().makeScale(0, 0, 0);
  // Pre-seed instanceColor buffers so Three.js creates the color attribute once
  for (let i = 0; i < maxVehicles; i++) {
    carBodies.setMatrixAt(i, zero);
    carBodies.setColorAt(i, color.setHex(0xffffff));
    carCabins.setMatrixAt(i, zero);
    bikes.setColorAt(i, color);
  }
  for (let i = 0; i < maxPedestrians; i++) {
    pedBodies.setMatrixAt(i, zero);
    pedBodies.setColorAt(i, color.setHex(0xffffff));
    pedHeads.setMatrixAt(i, zero);
  }

  return {
    object3d: group,
    sync(vehicles, pedestrians) {
      const nv = Math.min(vehicles.length, maxVehicles);
      carBodies.count = nv;
      carCabins.count = nv;
      carHeads.count = nv;
      carTails.count = nv;
      let beds = 0, rides = 0;
      for (let i = 0; i < nv; i++) {
        const v = vehicles[i];
        const pos = v.drawPose?.position ?? v.position;
        const heading = v.drawPose?.heading ?? v.heading;
        const [w, h, l] = v.visualSize ?? DEFAULT_SIZE;
        const bike = v.body === 'motorcycle';
        const sh = SHAPES[!v.body || v.body === 'motorcycle' ? 'sedan' : v.body];
        const bodyH = h * 0.5;
        const cabinH = h * sh.cabinH;
        dummy.rotation.set(0, -heading, 0);
        dummy.scale.set(w / 1.85, bodyH / 0.72, l / 4.5);
        dummy.position.set(pos.x, pos.y + 0.2 + bodyH / 2, pos.z);
        dummy.updateMatrix();
        carBodies.setMatrixAt(i, bike ? zero : dummy.matrix);
        carBodies.setColorAt(i, color.setHex(v.color));

        // Cabin slightly behind geometric center
        const off = l * sh.cabinZ;
        dummy.scale.set((w * 0.84) / 1.55, cabinH / 0.56, (l * sh.cabinLen) / 2.35);
        dummy.position.set(
          pos.x - Math.sin(heading) * off,
          pos.y + 0.2 + bodyH + cabinH / 2,
          pos.z + Math.cos(heading) * off,
        );
        dummy.updateMatrix();
        carCabins.setMatrixAt(i, bike ? zero : dummy.matrix);

        if (bike) {
          dummy.scale.set(1, 1, 1);
          dummy.position.set(pos.x, pos.y, pos.z);
          dummy.updateMatrix();
          bikes.setMatrixAt(rides, dummy.matrix);
          bikes.setColorAt(rides, color.setHex(v.color));
          riders.setMatrixAt(rides++, dummy.matrix);
        }
        for (const [m, end] of [[carHeads, -1], [carTails, 1]] as const) {
          const z = end * (bike ? 0.8 : l / 2 + 0.02);
          dummy.scale.set(bike ? 0.16 : w, 1, 1); // (on a motorcycle the two run into one)
          dummy.position.set(pos.x - Math.sin(heading) * z, pos.y + 0.2 + bodyH * 0.62, pos.z + Math.cos(heading) * z);
          dummy.updateMatrix();
          m.setMatrixAt(i, v.lamps === false ? zero : dummy.matrix);
        }

        if (v.body === 'pickup') {
          const front = l * (sh.cabinZ + sh.cabinLen / 2);
          const bedOff = (front + l / 2) / 2;
          dummy.scale.set(w * 0.86, 1, (l / 2 - front) * 0.88);
          dummy.position.set(pos.x - Math.sin(heading) * bedOff, pos.y + 0.2 + bodyH, pos.z + Math.cos(heading) * bedOff);
          dummy.updateMatrix();
          carBeds.setMatrixAt(beds++, dummy.matrix);
        }
      }
      carBeds.count = beds;
      for (const m of [bikes, riders]) { m.count = rides; m.instanceMatrix.needsUpdate = true; }
      if (bikes.instanceColor) bikes.instanceColor.needsUpdate = true;
      carBeds.instanceMatrix.needsUpdate = true;
      carHeads.instanceMatrix.needsUpdate = true;
      carTails.instanceMatrix.needsUpdate = true;
      carBodies.instanceMatrix.needsUpdate = true;
      if (carBodies.instanceColor) carBodies.instanceColor.needsUpdate = true;
      carCabins.instanceMatrix.needsUpdate = true;

      const np = Math.min(pedestrians.length, maxPedestrians);
      pedBodies.count = np;
      pedHeads.count = np;
      for (let i = 0; i < np; i++) {
        const p = pedestrians[i];
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, -p.heading, 0);
        dummy.position.set(p.position.x, p.position.y + 0.68, p.position.z);
        dummy.updateMatrix();
        pedBodies.setMatrixAt(i, dummy.matrix);
        pedBodies.setColorAt(i, color.setHex(p.color));

        dummy.position.set(p.position.x, p.position.y + 1.44, p.position.z);
        dummy.updateMatrix();
        pedHeads.setMatrixAt(i, dummy.matrix);
      }
      pedBodies.instanceMatrix.needsUpdate = true;
      if (pedBodies.instanceColor) pedBodies.instanceColor.needsUpdate = true;
      pedHeads.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      bodyGeo.dispose();
      bodyMat.dispose();
      cabinGeo.dispose();
      cabinMat.dispose();
      for (const d of [bikeGeo.paint, bikeGeo.rest, bikeMat.paint, bikeMat.rest]) d.dispose();
      bedGeo.dispose();
      bedMat.dispose();
      headGeo.dispose();
      headMat.dispose();
      tailMat.dispose();
      pedBodyGeo.dispose();
      pedBodyMat.dispose();
      pedHeadGeo.dispose();
      pedHeadMat.dispose();
    },
  };
}
