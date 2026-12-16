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
  /** Turns the tiles clockwise round the origin (degrees): in the map projection a tile's edges are not parallel to the axes. */
  turn?: number;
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
      const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, -3000, (z0 + z1) / 2).rotateY((-(s.turn ?? 0) * Math.PI) / 180);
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

test('a ridge from 27 to 35 km is cut at 30 km where terrain lies, and whole where none does (review PR15 round 3 finding 3)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot: Shot = { eye: { x: 0, z: 0 }, ridge: [[-10, 27, 3000], [10, 35, 3000], [180, 100, 0]], tiles: [[-30_000, -50_000, 30_000, -5_000]], bearings: [-8, -4, 6, 9] };
  expect(await silhouetteAt(page, shot)).toEqual([false, false, true, true]);
  expect(await silhouetteAt(page, { ...shot, tiles: [[-30_000, 5_000, 30_000, 50_000]] })).toEqual([true, true, true, true]);
  // a tile under the near end only (it ends at x = -2.5 km): the rest of the near part has no terrain and stays
  expect(await silhouetteAt(page, { ...shot, tiles: [[-30_000, -50_000, -2_500, -5_000]] })).toEqual([false, true, true, true]);
  // that tile turned by 3 degrees: its edge passes 1.1 degrees west of north there, its bounding box reaches to north
  expect(await silhouetteAt(page, { ...shot, tiles: [[-30_000, -50_000, -2_500, -5_000]], turn: 3, bearings: [-8, -4, -1, 6] })).toEqual([false, false, true, true]);
  expect(errors).toEqual([]);
});

test('rain and fog: the ground near the car stays where only coarse terrain lies, and fades out far off; clear: no fog on it (review PR15 round 3 finding 4)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  const look = (weather: string) => page.evaluate(async (w) => {
    const load = (url: string): Promise<any> => import(/* @vite-ignore */ url);
    const [{ createView }, { createOpenDataScenery }, { createEnu }, game, { chaseCameraConfig }] = await Promise.all(
      ['engine/render', 'engine/scenery', 'engine/geo', 'games/rainier-drive/environment.ts', 'games/rainier-drive/camera.ts'].map((m) => load(`/src/${m.endsWith('.ts') ? m : `${m}/index.ts`}`)));
    // a scenery cache that holds one thing: coarse terrain 500 m high all round Paradise
    const dem = document.createElement('canvas');
    dem.width = dem.height = 16;
    const g = dem.getContext('2d')!;
    g.fillStyle = 'rgb(129, 244, 0)';
    g.fillRect(0, 0, 16, 16);
    const png = await new Promise<Blob>((ok) => dem.toBlob((b) => ok(b!), 'image/png'));
    const real = window.fetch;
    window.fetch = (async (url: string) => (url.endsWith('manifest.json')
      ? Response.json({ available: true, areas: { near: [47.4, -122.4, 47.6, -122.2], far: [46.5, -122.1, 47, -121.4] }, terrain: { zooms: [10] }, imagery: { zooms: [10] } })
      : url.includes('/terrain/10/') ? new Response(png) : new Response(null, { status: 404 }))) as typeof fetch;
    const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
    const backdrop = await (await real('/data/backdrop.json')).json();
    const scenery = createOpenDataScenery(enu, { backdrop });
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:960px';
    const view = createView(canvas, chaseCameraConfig);
    view.resize(960, 960);
    view.attach(scenery.object3d);
    const p = enu.toLocal({ lat: 46.7865, lon: -121.7366 }), car = { x: p.x, y: 500.6, z: p.z };
    view.setOrigin({ x: p.x, y: 500, z: p.z });
    view.setEnvironment(game.lookFor({ elevation: 60, azimuth: 180 }, w));
    view.snapCamera();
    view.follow({ pose: { position: car, rotation: { x: 0, y: 0, z: 0, w: 1 } }, heading: 0, speed: 0 }, 0.1);
    view.orbit(0, -0.2); // look along the ground, so that the sky is in the picture
    view.follow({ pose: { position: car, rotation: { x: 0, y: 0, z: 0, w: 1 } }, heading: 0, speed: 0 }, 0.1);
    for (let k = 0; k < 100 && !scenery.ready(); k++) { scenery.update(view.cameraPos()); await new Promise((ok) => setTimeout(ok, 50)); }
    window.fetch = real;
    scenery.update(view.cameraPos());
    view.render();
    const copy = document.createElement('canvas');
    copy.width = canvas.width; copy.height = canvas.height;
    const c = copy.getContext('2d')!;
    c.drawImage(canvas, 0, 0);
    // the median of a row of pixels: raindrops in front of some do not count. (960 high: one row is a narrow range of distance)
    const row = (y: number): number[] => {
      const d = c.getImageData(canvas.width / 4, y, canvas.width / 2, 1).data;
      return [0, 1, 2].map((k) => [...d].filter((_, i) => i % 4 === k).sort((a, b) => a - b)[canvas.width / 4]);
    };
    const at = (z: number): number[] => {
      const q = view.project({ x: car.x + 2, y: 500, z: car.z + z });
      if (!q.visible) throw new Error(`the point ${z} m ahead is not in the picture`);
      return row(Math.floor((q.y * canvas.height) / 960));
    };
    return { near: at(-4), far: at(-3000), sky: row(2) };
  }, weather);
  const apart = (a: number[], b: number[]): number => Math.max(...a.map((v, k) => Math.abs(v - b[k])));
  for (const weather of ['rain', 'fog']) {
    const s = await look(weather);
    expect(apart(s.near, s.sky), `${weather}: ground beside the car ${s.near}, sky ${s.sky}`).toBeGreaterThan(15);
    expect(apart(s.far, s.sky), `${weather}: ground 3 km off ${s.far}, sky ${s.sky}`).toBeLessThan(6);
  }
  const s = await look('clear');
  expect(apart(s.near, s.far), `clear: ground beside the car ${s.near}, 3 km off ${s.far}`).toBeLessThan(6);
  expect(errors).toEqual([]);
});

test('from the air: land without a gap from below the pilot to the horizon, where the terrain ends too; after the flight the curtains are back (P12-F4-T3)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const seen = await page.evaluate(async () => {
    const load = (url: string): Promise<any> => import(/* @vite-ignore */ url);
    const src = await (await fetch('/src/engine/scenery/backdrop-layer.ts')).text();
    const THREE = await load(/from "([^"]*three\.js[^"]*)"/.exec(src)![1]);
    const [{ createBackdropLayer }, { createEnu }, { HIGH_BINS, HIGH_RINGS_KM }] = await Promise.all(['scenery/backdrop-layer.ts', 'geo/index.ts', 'scenery/high-horizon.ts'].map((m) => load(`/src/engine/${m}`)));
    const at = { lat: 47.6205, lon: -122.3493 };
    // ridges 900 m over the terrain's plain in every ring, each at the ring's far side
    const rings = HIGH_RINGS_KM.slice(1).map((end: number, r: number) => Array.from({ length: 360 * HIGH_BINS }, () => [(end - HIGH_RINGS_KM[r]) * 10 - 1, 130]).flat());
    const layer = createBackdropLayer({ meta: {}, regions: { here: { ...at, bands: [[0, 400, 3000, 9000, 400, 3000, 18000, 400, 3000, 27000, 400, 3000]] } } }, createEnu(at), { meta: {}, places: { here: { ...at, alt: 3000, rings } } });
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(1, 0, 1);
    scene.add(layer.group);
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(90_000, 90_000).rotateX(-Math.PI / 2).translate(0, 400, 0), new THREE.MeshBasicMaterial({ color: 0x00ff00 }));
    scene.add(tile);
    layer.setTerrain([tile]);
    const canvas = document.createElement('canvas'), H = 600;
    const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
    renderer.setSize(64, H, false);
    const camera = new THREE.PerspectiveCamera(40, 64 / H, 10, 300_000);
    /** From the bottom of the picture (40 degrees down) up: how many pixels are sky up to the last one that is not, and the angle of that one. */
    const column = (x: number): { gaps: number; top: number } => {
      camera.position.set(x, 3000, 0);
      camera.rotation.set((-20 * Math.PI) / 180, 0, 0);
      layer.update({ x, y: 3000, z: 0 });
      renderer.render(scene, camera);
      const px = new Uint8Array(4 * H), gl = renderer.getContext();
      gl.readPixels(32, 0, 1, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const sky = Array.from({ length: H }, (_, k) => px[k * 4] === 255 && px[k * 4 + 1] === 0 && px[k * 4 + 2] === 255);
      const last = sky.lastIndexOf(false);
      return { gaps: sky.slice(0, last).filter(Boolean).length, top: -20 + (Math.atan((((last + 0.5) / H) * 2 - 1) * Math.tan((20 * Math.PI) / 180)) * 180) / Math.PI };
    };
    const ground = column(0);
    layer.fromAbove(true);
    const air = [column(0), column(12_000)];
    // the same picture without the sheet: every pixel of terrain in it must look the same with the sheet
    const pixels = (): Uint8Array => {
      renderer.render(scene, camera);
      const px = new Uint8Array(4 * H), gl = renderer.getContext();
      gl.readPixels(32, 0, 1, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    column(0);
    const both = pixels();
    layer.group.visible = false;
    const alone = pixels();
    layer.group.visible = true;
    let terrain = 0, covered = 0;
    for (let k = 0; k < H * 4; k += 4) {
      if (alone[k] === 255 && alone[k + 1] === 0) continue; // sky
      terrain++;
      if ([0, 1, 2].some((c) => alone[k + c] !== both[k + c])) covered++;
    }
    layer.fromAbove(false);
    const after = column(0);
    renderer.dispose();
    return { ground, air, terrain, covered, after };
  });
  for (const a of seen.air) {
    expect(a.gaps).toBe(0);
    expect(a.top).toBeGreaterThan(-2); // the true horizon from 3,000 m lies 1.8 degrees down
    expect(a.top).toBeLessThan(-0.5);
  }
  expect(seen.terrain).toBeGreaterThan(100);
  expect(seen.covered, 'the sheet must not cover terrain: hilltops were left as dark pieces').toBe(0);
  expect(seen.after).toEqual(seen.ground);
  expect(errors).toEqual([]);
});

test('from the air: mist behind a far ridge does not shine through it, mist in front of it and over the terrain stays (review PR21 finding 3)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const seen = await page.evaluate(async () => {
    const load = (url: string): Promise<any> => import(/* @vite-ignore */ url);
    const src = await (await fetch('/src/engine/scenery/backdrop-layer.ts')).text();
    const THREE = await load(/from "([^"]*three\.js[^"]*)"/.exec(src)![1]);
    const [{ createBackdropLayer }, { createEnu }, { HIGH_BINS, HIGH_RINGS_KM }] = await Promise.all(['scenery/backdrop-layer.ts', 'geo/index.ts', 'scenery/high-horizon.ts'].map((m) => load(`/src/engine/${m}`)));
    const at = { lat: 47.6205, lon: -122.3493 };
    // flat land at 100 m, and one ridge 2,600 m high 43.9 km away
    const rings = HIGH_RINGS_KM.slice(1).map((end: number, r: number) => Array.from({ length: 360 * HIGH_BINS }, () => [(end - HIGH_RINGS_KM[r]) * 10 - 1, end === 44 ? 260 : 10]).flat());
    const layer = createBackdropLayer({ meta: {}, regions: { here: { ...at, bands: [[0, 400, 3000, 9000, 400, 3000, 18000, 400, 3000, 27000, 400, 3000]] } } }, createEnu(at), { meta: {}, places: { here: { ...at, alt: 3000, rings } } });
    const scene = new THREE.Scene();
    scene.add(layer.group);
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(90_000, 90_000).rotateX(-Math.PI / 2).translate(0, 300, 0), new THREE.MeshBasicMaterial({ color: 0x00ff00 }));
    scene.add(tile);
    layer.setTerrain([tile]);
    layer.fromAbove(true);
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
    renderer.setSize(8, 8, false);
    const camera = new THREE.PerspectiveCamera(0.1, 1, 10, 300_000);
    camera.position.set(0, 3000, 0);
    layer.update({ x: 0, y: 3000, z: 0 });
    /** Whether a faint wall of mist `km` north shows in the picture towards a point `to` km north at height `y`. */
    const shows = (km: number, to: number, y: number): boolean => {
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(40_000, 20_000).translate(0, 0, -km * 1000), new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.5, depthWrite: false }));
      camera.lookAt(0, y, -to * 1000);
      const pixel = (): number[] => { renderer.render(scene, camera); const px = new Uint8Array(4), gl = renderer.getContext(); gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [...px]; };
      const without = pixel();
      scene.add(mist);
      const withMist = pixel();
      scene.remove(mist);
      return without.some((v, k) => Math.abs(v - withMist[k]) > 8);
    };
    const out = { behind: shows(55, 43.9, 2200), before: shows(38, 43.9, 2200), overTerrain: shows(15, 20, 300), behindTerrain: shows(25, 20, 300) };
    renderer.dispose();
    return out;
  });
  expect(seen).toEqual({ behind: false, before: true, overTerrain: true, behindTerrain: false });
  expect(errors).toEqual([]);
});
