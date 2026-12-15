// P10-F7-T2: what the far backdrop's shaders really draw, on made-up ridges and tiles (the test machines have no scenery cache).
import { expect, test, type Page } from '@playwright/test';

interface Shot {
  /** Local metres. */
  eye: { x: number; z: number };
  /** Ridge points of one band: bearing (degrees), distance (km), height (m). */
  ridge: [number, number, number][];
  /** The terrain tiles: minX, minZ, maxX, maxZ; they lie far below the horizon, so only the ridge is in the picture. */
  tiles: [number, number, number, number][];
  bearings: number[];
}

/** Whether the silhouette is drawn at each bearing, a little above the horizon. */
const silhouetteAt = (page: Page, shot: Shot): Promise<boolean[]> =>
  page.evaluate(async (s) => {
    const load = (url: string): Promise<any> => import(/* @vite-ignore */ url);
    const src = await (await fetch('/src/engine/scenery/backdrop-layer.ts')).text();
    const THREE = await load(/from "([^"]*three\.js[^"]*)"/.exec(src)![1]); // the same copy of three.js
    const { createBackdropLayer } = await load('/src/engine/scenery/backdrop-layer.ts');
    const { createEnu } = await load('/src/engine/geo/index.ts');
    const at = { lat: 47.6205, lon: -122.3493 };
    const band = s.ridge.flatMap(([az, km, h]) => [Math.round(((az + 360) % 360) * 100), km * 10, h]);
    const layer = createBackdropLayer({ meta: {}, regions: { here: { ...at, bands: [band] } } }, createEnu(at));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(1, 0, 1);
    scene.add(layer.group);
    const tiles = s.tiles.map(([x0, z0, x1, z1]) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, -3000, (z0 + z1) / 2);
      return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x00ff00 }));
    });
    scene.add(...tiles);
    layer.setTerrain(tiles);
    layer.update(s.eye);
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
    renderer.setSize(64, 64, false);
    const camera = new THREE.PerspectiveCamera(1, 1, 10, 300_000);
    camera.position.set(s.eye.x, 0, s.eye.z);
    const out: boolean[] = [];
    for (const b of s.bearings) {
      const a = (b * Math.PI) / 180;
      camera.lookAt(s.eye.x + 1000 * Math.sin(a), 20, s.eye.z - 1000 * Math.cos(a));
      renderer.render(scene, camera);
      const px = new Uint8Array(4), gl = renderer.getContext();
      gl.readPixels(32, 32, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      out.push(!(px[0] === 255 && px[1] === 0 && px[2] === 255));
    }
    renderer.dispose();
    return out;
  }, shot);

test.beforeEach(async ({ page }) => {
  await page.goto('/?scene=physics&tiles=off');
});

test('a ridge from 20 to 40 km is cut at 30 km where terrain lies, and whole where none does (review PR15 round 3 finding 3)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot: Shot = { eye: { x: 0, z: 0 }, ridge: [[-10, 20, 3000], [10, 40, 3000], [180, 100, 0]], tiles: [[-30_000, -50_000, 30_000, -5_000]], bearings: [-8, -4, 6, 9] };
  expect(await silhouetteAt(page, shot)).toEqual([false, false, true, true]);
  expect(await silhouetteAt(page, { ...shot, tiles: [[-30_000, 5_000, 30_000, 50_000]] })).toEqual([true, true, true, true]);
  // a tile under the near end only (it ends at x = -2 km): the rest of the near part has no terrain and stays
  expect(await silhouetteAt(page, { ...shot, tiles: [[-30_000, -50_000, -2_000, -5_000]] })).toEqual([false, true, true, true]);
  expect(errors).toEqual([]);
});
