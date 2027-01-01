// Fix #27 (round 3 P2): shadow flags are tagged when meshes are added (including streamed scenery), not walked every frame in render().
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Texture,
  type Object3D,
} from 'three';
import { createEnu } from '../../src/engine/geo';
import { tagShadows } from '../../src/engine/render';
import { createOpenDataScenery, createSignLayer, createTreeLayer, type Tree } from '../../src/engine/scenery';

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubCanvas2d(): void {
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
    clearRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    fillText: () => {},
    beginPath: () => {},
    roundRect: () => {},
    fill: () => {},
    stroke: () => {},
    measureText: () => ({ width: 50 }),
    drawImage: () => {},
    getImageData: () => ({ data: new Uint8ClampedArray(65 * 65 * 4) }),
  };
  vi.stubGlobal('document', {
    createElement: () => ({ width: 512, height: 128, getContext: () => ctx }),
  });
}

describe('tagShadows', () => {
  it('tags opaque lit meshes, skips unlit/transparent, and respects __noCastShadow and terrain rules', () => {
    const root = new Group();
    const solid = new Mesh(new BoxGeometry(2, 2, 2), new MeshLambertMaterial({ color: 0xffffff }));
    const road = new Mesh(new PlaneGeometry(10, 10), new MeshLambertMaterial({ color: 0x6e6e6e }));
    road.userData.__noCastShadow = true;
    const unlit = new Mesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial({ color: 0xffffff }));
    const glass = new Mesh(new BoxGeometry(2, 2, 2), new MeshLambertMaterial({ color: 0x88ccff, transparent: true, opacity: 0.5 }));
    const inst = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshLambertMaterial({ color: 0x00ff00 }), 4);
    const bigTerrain = new Mesh(new PlaneGeometry(200, 200), new MeshLambertMaterial({ map: new Texture() }));
    const smallTextured = new Mesh(new BoxGeometry(4, 4, 4), new MeshLambertMaterial({ map: new Texture() }));
    root.add(solid, road, unlit, glass, inst, bigTerrain, smallTextured);

    tagShadows(root);

    expect(solid).toMatchObject({ receiveShadow: true, castShadow: true });
    expect(road).toMatchObject({ receiveShadow: true, castShadow: false });
    expect(unlit).toMatchObject({ receiveShadow: false, castShadow: false });
    expect(glass).toMatchObject({ receiveShadow: false, castShadow: false });
    expect(inst).toMatchObject({ receiveShadow: true, castShadow: true });
    expect(bigTerrain).toMatchObject({ receiveShadow: true, castShadow: false });
    expect(smallTextured).toMatchObject({ receiveShadow: true, castShadow: true });

    // Already-tagged meshes are not re-evaluated when tagShadows runs on a parent again.
    solid.castShadow = false;
    tagShadows(root);
    expect(solid.castShadow).toBe(false);
  });
});

describe('streamed scenery shadow tagging on add', () => {
  it('createTreeLayer tags newly allocated InstancedMeshes immediately on update', () => {
    const trees: Tree[] = [
      { kind: 'fir', x: 10, z: 10, roadY: 0, height: 12, radius: 3, turn: 0, shade: 0.5 },
      { kind: 'cedar', x: -10, z: 12, roadY: 0, height: 14, radius: 3.5, turn: 1, shade: 0.5 },
    ];
    const layer = createTreeLayer({ near: () => trees }, () => 0);
    layer.update({ x: 0, y: 0, z: 0 }, true);
    const meshes: Mesh[] = [];
    layer.group.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
    expect(meshes.length).toBeGreaterThanOrEqual(2);
    for (const m of meshes) {
      expect(m.receiveShadow).toBe(true);
      expect(m.castShadow).toBe(true);
    }
    layer.dispose();
  });

  it('createSignLayer tags newly spawned sign posts immediately on update', () => {
    stubCanvas2d();
    const layer = createSignLayer(
      [{ id: 's1', kind: 'street', text: 'Pike St', x: 10, y: 0, z: 10, heading: 0 }],
      200,
    );
    layer.update({ x: 0, y: 0, z: 0 }, 0);
    const meshes: Mesh[] = [];
    layer.group.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
    expect(meshes.length).toBe(1);
    expect(meshes[0].receiveShadow).toBe(true);
    expect(meshes[0].castShadow).toBe(true);
    layer.dispose();
  });

  it('createOpenDataScenery tags addLayer, terrain tiles, and building chunks when added', async () => {
    stubCanvas2d();
    const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
    vi.stubGlobal('createImageBitmap', async () => ({ width: 65, height: 65, close() {} }));
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('manifest.json')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            available: true,
            areas: { near: [47.61, -122.36, 47.63, -122.34] },
            terrain: { zooms: [14] },
            imagery: { zooms: [14] },
            buildings: {
              files: [{ file: 'buildings/cell-0.json', count: 1, bounds: [-500, -500, 500, 500] }],
            },
          }),
        };
      }
      if (url.endsWith('buildings/cell-0.json')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ id: 1, h: 20, minH: 0, ring: [20, 20, 40, 20, 40, 40, 20, 40] }],
        };
      }
      if (/terrain\/.*\.png$/.test(url)) {
        return { ok: true, status: 200, blob: async () => ({}) };
      }
      return { ok: false, status: 404 };
    });

    const scenery = createOpenDataScenery(enu, { toLatLon: (p) => enu.toLatLon(p) });
    await scenery.manifestPromise;

    const landmark = new Group();
    const lmMesh = new Mesh(new BoxGeometry(5, 20, 5), new MeshLambertMaterial({ color: 0xdddddd }));
    landmark.add(lmMesh);
    scenery.addLayer(landmark, { landmarks: 1 });
    expect(lmMesh.receiveShadow).toBe(true);
    expect(lmMesh.castShadow).toBe(true);

    for (let i = 0; i < 40; i++) {
      scenery.update({ x: 0, y: 0, z: 0 });
      await new Promise((r) => setTimeout(r, 5));
    }
    const root = scenery.object3d as Object3D;
    const terrainMeshes: Mesh[] = [];
    const buildingMeshes: Mesh[] = [];
    root.traverse((o) => {
      if (!(o as Mesh).isMesh || o === lmMesh) return;
      const m = o as Mesh;
      const mat = m.material as MeshLambertMaterial & { isMeshBasicMaterial?: boolean };
      if (mat.isMeshBasicMaterial) return;
      if (m.userData.__noCastShadow) terrainMeshes.push(m);
      else buildingMeshes.push(m);
    });
    expect(terrainMeshes.length).toBeGreaterThan(0);
    for (const m of terrainMeshes) {
      expect(m.receiveShadow).toBe(true);
      expect(m.castShadow).toBe(false);
    }
    expect(buildingMeshes.length).toBeGreaterThan(0);
    for (const m of buildingMeshes) {
      expect(m.receiveShadow).toBe(true);
      expect(m.castShadow).toBe(true);
    }
    scenery.dispose();
  });
});
