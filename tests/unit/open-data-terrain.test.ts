// Reviews PR #16 (findings 3, 5), #20 (3) and #21 (1, 2, 4): the terrain that is drawn, with a tile server in memory.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Mesh, Raycaster, Vector3, type Material, type Object3D } from 'three';
import { createEnu } from '../../src/engine/geo';
import { createOpenDataScenery, type OpenDataScenery } from '../../src/engine/scenery';
import { buildFarMountains } from '../../src/engine/scenery/far';
import { latLonToTile, tileToLatLon, type GeoBbox } from '../../src/engine/scenery/tiles';

const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
const RAINIER: GeoBbox = [46.67, -122.02, 47.0, -121.55];
const W = 65;
/** Height of the made-up land: a 60 % slope in folds. */
const land = (x: number, z: number): number => 1500 + 0.6 * (500 * Math.asin(Math.sin(x / 500)) + 300 * Math.asin(Math.sin(z / 300)));

let gone: (key: string) => boolean;
/** The elevation tiles that `slow` names arrive when this is done. */
let slow: { is: (key: string) => boolean; until: Promise<void> } | null;
let zooms: number[];
let scenery: OpenDataScenery;
beforeEach(() => {
  gone = () => false;
  slow = null;
  zooms = [8, 9, 10, 11, 12, 13, 14];
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('manifest.json')) {
      return { ok: true, status: 200, json: async () => ({ available: true, areas: { near: [47.4076, -122.3875, 47.653, -122.2384], far: [46.5, -122.3, 47.2, -121.4], sites: [{ box: RAINIER, terrainZoom: 12, imageryZoom: 13 }] }, terrain: { zooms }, imagery: { zooms: [11, 12, 13, 14, 15, 16] } }) };
    }
    const m = /terrain\/(.*)\.png$/.exec(url);
    if (m && slow?.is(m[1])) await slow.until;
    return m && !gone(m[1]) ? { ok: true, status: 200, blob: async () => m[1] } : { ok: false, status: 404 };
  });
  vi.stubGlobal('createImageBitmap', async (key: string) => ({ width: W, height: W, key, close() {} }));
  vi.stubGlobal('document', { createElement: () => {
    let key = '';
    return { getContext: () => ({ drawImage: (b: { key: string }) => { key = b.key; }, getImageData: () => {
      const [z, x, y] = key.split('/').map(Number), data = new Uint8ClampedArray(W * W * 4);
      for (let r = 0; r < W; r++) for (let c = 0; c < W; c++) {
        const p = enu.toLocal(tileToLatLon(x + c / (W - 1), y + r / (W - 1), z)), h = land(p.x, p.z) + 32768, i = (r * W + c) * 4;
        data[i] = Math.floor(h / 256); data[i + 1] = Math.floor(h) % 256; data[i + 2] = Math.floor((h % 1) * 256);
      }
      return { data };
    } }) };
  } });
});
afterEach(() => { scenery?.dispose(); vi.unstubAllGlobals(); });

async function open(): Promise<OpenDataScenery> {
  scenery = createOpenDataScenery(enu, { toLatLon: (p) => enu.toLatLon(p), roadDistance: () => 0 });
  await scenery.manifestPromise;
  return scenery;
}
/** Draws frames with the camera over a place until nothing changes any more. */
async function look(at: { lat: number; lon: number }, frames = 400): Promise<void> {
  const p = enu.toLocal(at);
  for (let i = 0, still = 0, last = ''; i < frames && still < 12; i++) {
    scenery.update({ ...p, y: 0 });
    await new Promise((r) => setTimeout(r, 1));
    const now = tiles().join();
    still = now === last && scenery.ready() ? still + 1 : 0;
    last = now;
  }
}
const meshes = (): Mesh[] => { const out: Mesh[] = []; (scenery.object3d as Object3D).traverseVisible((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };
/** The near terrain tiles that are drawn (33 x 33 points and their skirts), by a corner. */
const near = () => meshes().filter((m) => m.geometry.getAttribute('position').count === 33 * 33 + 4 * 33);
const tiles = () => near().map((m) => { const P = m.geometry.getAttribute('position'); return `${Math.round(P.getX(0))},${Math.round(P.getZ(0))},${Math.round(P.getX(32) - P.getX(0))}`; }).sort();
const drawn = (list: Mesh[], x: number, z: number): number | null => {
  const ray = new Raycaster(new Vector3(x, 10_000, z), new Vector3(0, -1, 0));
  return ray.intersectObjects(list, false)[0]?.point.y ?? null;
};
const terrain = () => meshes().filter((m) => m.geometry.getAttribute('uv') && m.geometry.getIndex() && m.geometry.getAttribute('position').count > 1000 && m.geometry.getAttribute('position').count < 5000);

const PARADISE = { lat: 46.786, lon: -121.735 };

describe('terrain of the open data (reviews of P10 and P12)', () => {
  it('heightAt is the height of the drawn triangles, on a 60 % slope over Paradise', async () => {
    await open();
    await look(PARADISE);
    const c = enu.toLocal(PARADISE), list = near();
    let worst = 0, n = 0;
    for (let i = 0; i < 400; i++) {
      const x = c.x + ((i * 37) % 800) - 400, z = c.z + ((i * 61) % 800) - 400;
      const seen = drawn(list, x, z);
      if (seen === null) continue;
      n++;
      worst = Math.max(worst, Math.abs(scenery.heightAt(x, z)! - seen));
    }
    expect(n).toBeGreaterThan(300);
    expect(worst).toBeLessThan(0.05);
  }, 60_000);

  it('a missing elevation tile is filled from a coarser one, not with sea level', async () => {
    const t = latLonToTile(PARADISE.lat, PARADISE.lon, 12);
    gone = (key) => key === `12/${Math.floor(t.x)}/${Math.floor(t.y)}`;
    await open();
    await look(PARADISE);
    const c = enu.toLocal(PARADISE);
    expect(Math.abs(scenery.heightAt(c.x, c.z)! - land(c.x, c.z))).toBeLessThan(400);
    expect(drawn(near(), c.x, c.z)).toBeGreaterThan(900);
  }, 60_000);

  it('without any elevation for a tile the coarse terrain stays, and the scenery still gets ready', async () => {
    const t = latLonToTile(PARADISE.lat, PARADISE.lon, 12), [x, y] = [Math.floor(t.x), Math.floor(t.y)];
    gone = (key) => { const [z, a, b] = key.split('/').map(Number); return z > 10 && a >> (z - 11) === x >> 1 && b >> (z - 11) === y >> 1; };
    zooms = [11, 12, 13, 14, 10];
    const fallback = gone;
    gone = (key) => fallback(key) || key === `10/${x >> 2}/${y >> 2}`; // not even in the coarse one
    await open();
    await look(PARADISE);
    expect(scenery.ready()).toBe(true);
    const c = enu.toLocal(PARADISE);
    expect(drawn(near(), c.x, c.z)).toBeNull();
    const beside = enu.toLocal({ lat: 46.9, lon: -121.75 });
    expect(drawn(terrain(), beside.x, beside.z)).toBeGreaterThan(900);
  }, 60_000);

  // Review PR #23, round 3, finding 2.
  it('where part of a site has no elevation at all, the coarse terrain still goes where the fine one is drawn', async () => {
    const c = enu.toLocal(PARADISE), at = latLonToTile(PARADISE.lat, PARADISE.lon, 10), [x, y] = [Math.floor(at.x), Math.floor(at.y)];
    zooms = [11, 12, 13, 14, 10];
    // the tile of zoom 10 at the east end of the site is missing, with everything finer in it
    const end = Math.floor(latLonToTile(PARADISE.lat, RAINIER[3], 10).x);
    expect(end).not.toBe(x);
    gone = (key) => { const [z, a, b] = key.split('/').map(Number); return z >= 10 && a >> (z - 10) === end && b >> (z - 10) === y; };
    await open();
    await look(PARADISE);
    expect(scenery.ready()).toBe(true);
    expect(scenery.heightAt(c.x, c.z)).not.toBeNull();
    const coarse = () => meshes().filter((m) => m.userData.site !== undefined);
    expect(drawn(coarse(), c.x, c.z), 'the coarse terrain at Paradise').toBeNull();
    const ll = tileToLatLon(end + 0.2, at.y, 10), hole = enu.toLocal(ll);
    expect(ll.lon).toBeLessThan(RAINIER[3]);
    expect(scenery.heightAt(hole.x, hole.z), 'no land at the missing tile').toBeNull();
    expect(drawn(terrain(), hole.x, hole.z), 'and no coarse land that could be shown there').toBeNull();
  }, 60_000);

  it('a tile beside the box gives way to its finer tiles, also when only half of it needs them', async () => {
    await open();
    const summit = { lat: 46.8523, lon: -121.7603 };
    const west = (km: number) => ({ lat: summit.lat, lon: RAINIER[1] - km / 76 });
    const edge = tileToLatLon(329, 721.5, 11), parent = Math.round(enu.toLocal(tileToLatLon(330, 721, 11)).x - enu.toLocal(tileToLatLon(329, 721, 11)).x);
    const big = () => tiles().filter((k) => k.startsWith(`${Math.round(enu.toLocal(tileToLatLon(329, 721, 11)).x)},`) && Math.abs(Number(k.split(',')[2]) - parent) < 5);
    await look(west(30));
    expect(big().length, 'the whole tile from afar').toBe(1);
    await look(west(9));
    expect(big().length, 'and not any more near by').toBe(0);
    // what nothing finer covers shows the coarse terrain
    const p = enu.toLocal({ lat: edge.lat, lon: tileToLatLon(329.25, 721.5, 11).lon });
    expect(drawn(terrain(), p.x, p.z)).toBeGreaterThan(900);
  }, 60_000);

  it('coarseHeightAt: the far terrain one sees, and nothing where the site has its own', async () => {
    await open();
    await look(PARADISE);
    const out = enu.toLocal({ lat: 46.6, lon: -121.5 }), c = enu.toLocal(PARADISE);
    expect(scenery.heightAt(out.x, out.z)).toBeNull();
    expect(scenery.coarseHeightAt!(out.x, out.z)).toBeCloseTo(drawn(terrain(), out.x, out.z)!, 1);
    expect(scenery.coarseHeightAt!(c.x, c.z)).toBeNull();
    const far = enu.toLocal({ lat: 44, lon: -120 });
    expect(scenery.coarseHeightAt!(far.x, far.z)).toBeNull();
  }, 60_000);

  // Review PR #23 finding 1.
  it('coarseHeightAt: the coarse terrain counts for as long as one sees it, also while the fine tiles are on their way', async () => {
    let arrive!: () => void;
    slow = { is: (key) => Number(key.split('/')[0]) > 10, until: new Promise((r) => { arrive = r; }) };
    await open();
    await look(PARADISE, 40);
    const c = enu.toLocal(PARADISE);
    expect(near().length).toBe(0);
    const seen = drawn(terrain(), c.x, c.z)!;
    expect(seen).toBeGreaterThan(900);
    expect(scenery.coarseHeightAt!(c.x, c.z)).toBeCloseTo(seen, 1);
    arrive();
    await look(PARADISE);
    expect(scenery.heightAt(c.x, c.z)).not.toBeNull();
    expect(scenery.coarseHeightAt!(c.x, c.z)).toBeNull();
  }, 60_000);

  // Review PR #23, round 4, finding 1.
  it('coarseHeightAt: the coarse terrain counts over fine tiles too, for as long as one sees it there', async () => {
    let arrive!: () => void;
    const c = enu.toLocal(PARADISE), at = latLonToTile(PARADISE.lat, PARADISE.lon, 12), [x, y] = [Math.floor(at.x), Math.floor(at.y)];
    // only the elevation of Paradise itself is there, the rest of the site is on its way
    slow = { is: (key) => { const [z, a, b] = key.split('/').map(Number); return z > 10 && !(z >= 12 && a >> (z - 12) === x && b >> (z - 12) === y); }, until: new Promise((r) => { arrive = r; }) };
    await open();
    await look(PARADISE, 120);
    const coarse = () => meshes().filter((m) => m.userData.site !== undefined);
    expect(scenery.heightAt(c.x, c.z), 'the fine land at Paradise').not.toBeNull();
    const seen = drawn(coarse(), c.x, c.z);
    expect(seen, 'and the coarse one, still drawn').not.toBeNull();
    expect(scenery.coarseHeightAt!(c.x, c.z)).toBeCloseTo(seen!, 1);
    arrive();
    await look(PARADISE);
    expect(drawn(coarse(), c.x, c.z)).toBeNull();
    expect(scenery.coarseHeightAt!(c.x, c.z)).toBeNull();
  }, 60_000);

  // Review PR #23, round 2: beside the plain ground the shader presses the coarse points down.
  it('coarseHeightAt: beside plain ground the coarse terrain as the shader sinks it, not as it was made', async () => {
    await open();
    await look(PARADISE);
    const c = enu.toLocal({ lat: 46.6, lon: -121.5 });
    const box = { minX: c.x - 500, maxX: c.x + 500, minZ: c.z - 500, maxZ: c.z + 500 };
    const whole = scenery.coarseHeightAt!(c.x, c.z)!;
    scenery.setPlainGround([box]);
    // what the shader does to a point, by its own numbers
    const under = terrain().find((m) => drawn([m], c.x, c.z) !== null)!;
    const shader = { uniforms: {} as Record<string, { value: { x: number; y: number; z: number; w: number }[] }>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '' };
    (under.material as Material).onBeforeCompile(shader as never, null as never);
    const rim = Number(/cuts\[i\]\.xy - ([\d.]+)/.exec(shader.vertexShader)![1]), sink = Number(/transformed\.y -= ([\d.]+)/.exec(shader.vertexShader)![1]);
    const cut = shader.uniforms.cuts.value[0];
    expect([cut.x, cut.y, cut.z, cut.w]).toEqual([box.minX, box.minZ, box.maxX, box.maxZ]);
    const seen = new Mesh(under.geometry.clone()), P = seen.geometry.getAttribute('position');
    for (let i = 0; i < P.count; i++) {
      if (P.getX(i) >= cut.x - rim && P.getX(i) <= cut.z + rim && P.getZ(i) >= cut.y - rim && P.getZ(i) <= cut.w + rim) P.setY(i, P.getY(i) - sink);
    }
    let part = 0;
    for (let d = 0; d <= 2400; d += 100) {
      const y = drawn([seen], c.x - d, c.z), raw = drawn([under], c.x - d, c.z);
      if (y === null || raw === null) continue;
      if (raw - y > 1 && raw - y < sink - 1) part++;
      expect(Math.abs(scenery.coarseHeightAt!(c.x - d, c.z)! - y), `${d} m west`).toBeLessThan(0.1);
    }
    expect(part, 'points on the slope between sunk and not').toBeGreaterThan(0);
    expect(whole - scenery.coarseHeightAt!(c.x, c.z)!).toBeCloseTo(sink, 1);
    scenery.setPlainGround([]);
    expect(scenery.coarseHeightAt!(c.x, c.z)).toBeCloseTo(whole, 3);
  }, 60_000);

  it('the coarse terrain splits along the tiles of zoom 12, made from zoom 8 too', async () => {
    const dem = async () => ({ w: 2, h: 2, heights: new Float32Array(4).fill(500) });
    for (const zoom of [8, 10]) {
      const { group } = await buildFarMountains(enu, [46.8, -121.8, 46.81, -121.79], [0, 0, 0, 0], dem, async () => null, zoom, () => 0, undefined, [RAINIER]);
      const child = group.children[0].children.find((m) => m.userData.site === 0 && !m.userData.tile) as Mesh, P = child.geometry.getAttribute('position'), I = child.geometry.getIndex()!;
      let west = Infinity;
      for (let i = 0; i < I.count; i++) {
        const ll = enu.toLatLon({ x: P.getX(I.getX(i)), y: 0, z: P.getZ(I.getX(i)) });
        west = Math.min(west, latLonToTile(ll.lat, ll.lon, 12).x);
      }
      expect(Math.abs(west - Math.round(west)), `zoom ${zoom}`).toBeLessThan(1e-3);
    }
  });
});
