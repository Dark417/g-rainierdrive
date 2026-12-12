// Tasks P4-4: Single-draw-call InstancedMesh renderer for NPC vehicles and urban pedestrians (Design Doc 11 P4).
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D } from 'three';
import type { Vec3 } from '../sim';

export interface TrafficRenderItem {
  position: Vec3;
  heading: number;
  color: number;
}

export interface TrafficMeshHandle {
  readonly object3d: Group;
  sync(vehicles: readonly TrafficRenderItem[], pedestrians: readonly TrafficRenderItem[]): void;
  dispose(): void;
}

/**
 * Renders up to `maxVehicles` NPC cars (body + cabin) and `maxPedestrians` people (torso + head) using 4 InstancedMeshes.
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

  group.add(carBodies, carCabins, pedBodies, pedHeads);

  const dummy = new Object3D();
  const color = new Color();
  const zero = new Matrix4().makeScale(0, 0, 0);
  // Pre-seed instanceColor buffers so Three.js creates the color attribute once
  for (let i = 0; i < maxVehicles; i++) {
    carBodies.setMatrixAt(i, zero);
    carBodies.setColorAt(i, color.setHex(0xffffff));
    carCabins.setMatrixAt(i, zero);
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
      for (let i = 0; i < nv; i++) {
        const v = vehicles[i];
        dummy.rotation.set(0, -v.heading, 0);
        dummy.position.set(v.position.x, v.position.y + 0.56, v.position.z);
        dummy.updateMatrix();
        carBodies.setMatrixAt(i, dummy.matrix);
        carBodies.setColorAt(i, color.setHex(v.color));

        // Cabin slightly behind geometric center
        const bx = -Math.sin(v.heading) * 0.25;
        const bz = Math.cos(v.heading) * 0.25;
        dummy.position.set(v.position.x + bx, v.position.y + 1.14, v.position.z + bz);
        dummy.updateMatrix();
        carCabins.setMatrixAt(i, dummy.matrix);
      }
      carBodies.instanceMatrix.needsUpdate = true;
      if (carBodies.instanceColor) carBodies.instanceColor.needsUpdate = true;
      carCabins.instanceMatrix.needsUpdate = true;

      const np = Math.min(pedestrians.length, maxPedestrians);
      pedBodies.count = np;
      pedHeads.count = np;
      for (let i = 0; i < np; i++) {
        const p = pedestrians[i];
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
      pedBodyGeo.dispose();
      pedBodyMat.dispose();
      pedHeadGeo.dispose();
      pedHeadMat.dispose();
    },
  };
}
