// P10-F7-T2 (card C14): a mountain is a silhouette from 30 km on and real terrain nearer, and its outline does not jump there.
import { describe, expect, it } from 'vitest';
import { ShaderLib, type BufferGeometry, type Material, type Mesh, type Object3D } from 'three';
import { createEnu } from '../../src/engine/geo';
import { buildFarMountains } from '../../src/engine/scenery/far';
import { BACKDROP_SWAP_M, createBackdropLayer, inOutline, tileOutline } from '../../src/engine/scenery/backdrop-layer';
import { createOpenDataScenery } from '../../src/engine/scenery/open-data';
import { BACKDROP_REGIONS, buildBackdropStrip, destination, type BackdropJson } from '../../src/engine/scenery/backdrop';
import { tileToLatLon } from '../../src/engine/scenery/tiles';
import { TELEPORTS } from '../../src/games/rainier-drive/roads';
import real from '../../data/backdrop.json';

const enu = createEnu({ lat: 47.6205, lon: -122.3493 });
const DEG = 180 / Math.PI;
const CENTRE = { lat: 47.6205, lon: -122.3493 };
const D = 96_000, AZ = 152.35; // where Rainier stands
const SUMMIT = destination(CENTRE.lat, CENTRE.lon, AZ / DEG, D), TOP = 4392, FOOT_R = 14_000;
const top = enu.toLocal(SUMMIT);
/** A cone 4,392 m high and 14 km wide at its foot's radius, on a plain at 400 m. */
const ground = (x: number, z: number): number => Math.max(400, TOP - ((TOP - 400) * Math.hypot(x - top.x, z - top.z)) / FOOT_R);

/** The ridge line of that cone as seen from the centre, every 0.2 degrees, as tools/fetch-backdrop.ts writes it. */
function cone(): BackdropJson {
  const band = [];
  for (let k = 0; k < 1800; k++) {
    const az = k / 5;
    let best = { d: D, h: 400, a: -1 };
    if (Math.abs(az - AZ) < 10) {
      for (let d = D - FOOT_R; d < D + FOOT_R; d += 100) {
        const p = enu.toLocal(destination(CENTRE.lat, CENTRE.lon, az / DEG, d)), h = ground(p.x, p.z), a = (h - d ** 2 / 2 / 6_371_000) / d;
        if (a > best.a) best = { d, h, a };
      }
    }
    band.push(Math.round(az * 100), Math.round(best.d / 100), Math.round(best.h));
  }
  return { meta: { source: 'test', fetchedAt: '', bandsKm: [30, 190] }, regions: { centre: { ...CENTRE, bands: [band] } } };
}

async function terrain(): Promise<Object3D[]> {
  const dem = async (z: number, x: number, y: number) => {
    const w = 128, heights = new Float32Array(w * w);
    for (let r = 0; r < w; r++) for (let c = 0; c < w; c++) { const p = enu.toLocal(tileToLatLon(x + c / (w - 1), y + r / (w - 1), z)); heights[r * w + c] = ground(p.x, p.z); }
    return { w, h: w, heights };
  };
  const { group } = await buildFarMountains(enu, [SUMMIT.lat - 0.25, SUMMIT.lon - 0.4, SUMMIT.lat + 0.25, SUMMIT.lon + 0.4], [0, 0, 0, 0], dem, async () => null, 10, () => 0);
  return group.children;
}

/** The highest angle (degrees) of what is drawn at a bearing from `eye`: each object only between its two distances (m), as the shaders clip it. */
function outline(objs: Object3D[], eye: { x: number; y: number; z: number }, within: (o: Object3D) => [number, number] = () => [0, Infinity]): (bearing: number) => number {
  const tris: { T: number[]; from: number; to: number }[] = [];
  for (const o of objs) {
    if (!o.visible) continue;
    const [from, to] = within(o), g = (o as Mesh).geometry as BufferGeometry, P = g.getAttribute('position').array, I = g.getIndex()!.array;
    for (let t = 0; t < I.length; t += 3) tris.push({ from, to, T: [0, 1, 2].flatMap((m) => [P[I[t + m] * 3] - eye.x, P[I[t + m] * 3 + 1] - eye.y, P[I[t + m] * 3 + 2] - eye.z]) });
  }
  return (bearing) => {
    const ux = Math.sin(bearing / DEG), uz = -Math.cos(bearing / DEG);
    let best = -90;
    for (const { T, from, to } of tris) {
      const cut: [number, number][] = []; // distance and height where the bearing enters and leaves the triangle
      for (let m = 0; m < 3; m++) {
        const a = m * 3, b = ((m + 1) % 3) * 3;
        const ca = ux * T[a + 2] - uz * T[a], cb = ux * T[b + 2] - uz * T[b];
        if (ca * cb > 0 || ca === cb) continue;
        const t = ca / (ca - cb), d = (T[a] + t * (T[b] - T[a])) * ux + (T[a + 2] + t * (T[b + 2] - T[a + 2])) * uz;
        cut.push([d, T[a + 1] + t * (T[b + 1] - T[a + 1])]);
      }
      if (cut.length < 2) continue;
      const [p, q] = cut.sort((m, n) => m[0] - n[0]).filter((_, k, all) => k === 0 || k === all.length - 1);
      const near = Math.max(p[0], from, 1), far = Math.min(q[0], to);
      if (near > far) continue;
      for (const d of [near, far]) best = Math.max(best, Math.atan2(q[0] - p[0] < 1e-6 ? Math.max(p[1], q[1]) : p[1] + ((q[1] - p[1]) * (d - p[0])) / (q[0] - p[0]), d) * DEG);
    }
    return best;
  };
}

describe('backdrop and real terrain', () => {
  it('a silhouette at 31 km, terrain at 29 km, and the outline differs by less than 0.2 degrees', async () => {
    const layer = createBackdropLayer(cone(), enu), tiles = await terrain();
    layer.setTerrain(tiles);
    const curtain = layer.group.children[0] as Mesh;
    const u = { x: -top.x / Math.hypot(top.x, top.z), z: -top.z / Math.hypot(top.x, top.z) };
    const from = (d: number) => ({ x: top.x + u.x * d, y: 400, z: top.z + u.z * d });
    const bearing = Math.atan2(-u.x, u.z) * DEG;
    const bearings = Array.from({ length: 21 }, (_, k) => bearing - 10 + k);
    /** As drawn: the terrain within the switch, the silhouette outside it (terrain lies all round here). */
    const clipped = (o: Object3D): [number, number] => {
      const clip = ((o as Mesh).material as Material).userData.clip as { radius: number } | undefined;
      return clip ? [0, clip.radius] : [BACKDROP_SWAP_M, Infinity];
    };
    const seen = (d: number) => {
      layer.update(from(d));
      const I = [...curtain.geometry.getIndex()!.array], P = curtain.geometry.getAttribute('position').array;
      return {
        terrain: tiles.some((t) => t.visible),
        summit: I.some((v) => Math.hypot(P[v * 3] - top.x, P[v * 3 + 2] - top.z) < 500),
        angle: outline([curtain, ...tiles], from(d), clipped),
      };
    };
    const town = seen(90_000);
    expect(town).toMatchObject({ terrain: false, summit: true });
    expect(town.angle(bearing)).toBeCloseTo(Math.atan2(TOP - 400 - 90_000 ** 2 / 2 / 6_371_000, 90_000) * DEG, 0);
    expect(seen(BACKDROP_SWAP_M + 1000).summit).toBe(true);
    expect(seen(BACKDROP_SWAP_M - 1000)).toMatchObject({ terrain: true, summit: false });
    // on the way there the mountain always looks as high as it is, whichever of the two draws it ...
    for (let d = 36_000; d >= 24_000; d -= 1500) {
      const drawn = seen(d).angle;
      const shown = tiles.map((t) => t.visible);
      for (const t of tiles) t.visible = true;
      const whole = outline(tiles, from(d));
      for (const b of bearings) expect(Math.abs(drawn(b) - whole(b)), `${d} m, ${(b - bearing).toFixed(0)} degrees beside the summit`).toBeLessThan(0.2);
      tiles.forEach((t, k) => { t.visible = shown[k]; });
    }
    // ... and 100 m further on it has not jumped
    for (let d = 34_000; d > 26_000; d -= 1000) {
      const before = seen(d + 50).angle, after = seen(d - 50).angle;
      for (const b of bearings) expect(Math.abs(before(b) - after(b)), `at ${d} m, ${(b - bearing).toFixed(0)} degrees beside the summit`).toBeLessThan(0.2);
    }
  }, 60_000);

  it('the summit 40 km away stays a silhouette alone, also when its terrain tile reaches within 30 km (review PR15 round 2 finding 3)', async () => {
    const layer = createBackdropLayer(cone(), enu), tiles = await terrain();
    layer.setTerrain(tiles);
    const curtain = layer.group.children[0] as Mesh;
    const L = Math.hypot(top.x, top.z);
    /** Whether the summit is drawn: as terrain (a visible tile's point there that its material does not clip), as silhouette. */
    const summit = (d: number): { tile: boolean; terrain: boolean; silhouette: boolean } => {
      const eye = { x: top.x * (1 - d / L), z: top.z * (1 - d / L) };
      layer.update(eye);
      let tile = false, terrain = false;
      for (const t of tiles as Mesh[]) {
        const P = t.geometry.getAttribute('position').array;
        const clip = (t.material as Material).userData.clip as { eye: { x: number; y: number }; radius: number } | undefined;
        for (let v = 0; v < P.length; v += 3) {
          if (!t.visible || Math.hypot(P[v] - top.x, P[v + 2] - top.z) > 1000) continue;
          tile = true;
          if (!clip || Math.hypot(P[v] - clip.eye.x, P[v + 2] - clip.eye.y) < clip.radius) terrain = true;
        }
      }
      const I = [...curtain.geometry.getIndex()!.array], Q = curtain.geometry.getAttribute('position').array;
      return { tile, terrain, silhouette: I.some((v) => Math.hypot(Q[v * 3] - top.x, Q[v * 3 + 2] - top.z) < 500) };
    };
    expect(summit(35_000)).toEqual({ tile: true, terrain: false, silhouette: true });
    for (let km = 60; km >= 20; km -= 2.5) {
      if (Math.abs(km - 30) < 2) continue; // the summit's points lie a kilometre apart
      const s = summit(km * 1000);
      expect([s.terrain, s.silhouette], `${km} km`).toEqual(km < 30 ? [true, false] : [false, true]);
    }
    // the clip is in the shader, with the same eye
    const mat = (tiles[0] as Mesh).material as Material;
    const sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
    mat.onBeforeCompile(sh as never, null as never);
    expect(sh.fragmentShader).toContain('discard');
    expect(Object.values(sh.uniforms).some((u) => u.value === mat.userData.clip.eye)).toBe(true);
  }, 60_000);

  it('the switch follows the camera itself every frame, not the place the car is heading for (review PR15 round 3 finding 5)', async () => {
    const eyeOf = (m: Mesh): { x: number; y: number } => {
      const sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader };
      (m.material as Material).onBeforeCompile(sh as never, null as never);
      return sh.uniforms.clipEye.value as { x: number; y: number };
    };
    const layer = createBackdropLayer(cone(), enu), tiles = await terrain();
    layer.setTerrain(tiles);
    layer.update({ x: 0, z: 0 });
    layer.update({ x: 300, z: 260 }); // less than the 500 m after which the silhouettes are looked at again
    for (const m of [layer.group.children[0], tiles[0]] as Mesh[]) expect(eyeOf(m)).toMatchObject({ x: 300, y: 260 });

    const open = createOpenDataScenery(enu, { backdrop: cone() });
    open.update({ x: 120, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }); // 30 m/s: the tiles to load are 120 m ahead
    const curtains: Mesh[] = [];
    (open.object3d as Object3D).traverse((o) => { if ((o as Mesh).isMesh && (o as Mesh).geometry.getAttribute('alt')) curtains.push(o as Mesh); });
    expect(curtains.length).toBe(1);
    expect(eyeOf(curtains[0])).toMatchObject({ x: 0, y: 0 });
    await open.manifestPromise;
    expect(eyeOf(curtains[0])).toMatchObject({ x: 0, y: 0 });
    open.dispose();
  }, 60_000);

  it('where there is no terrain the silhouette stays until 2 km, and the next region takes over on the way', () => {
    const layer = createBackdropLayer(real as unknown as BackdropJson, enu);
    const curtain = layer.group.children[0] as Mesh;
    const at = (lat: number, lon: number): number => { const p = enu.toLocal({ lat, lon }); layer.update(p); return curtain.geometry.getIndex()!.count / 3; };
    const all = at(45.5152, -122.6784);
    expect(layer.region()).toBe('portland');
    expect(all).toBeGreaterThan(1000);
    const hood = enu.toLocal({ lat: 45.3735, lon: -121.6959 });
    at(45.33, -121.71); // Timberline Lodge, 5 km from the summit
    expect(layer.region()).toBe('hoodRiver');
    const I = curtain.geometry.getIndex()!.array, P = curtain.geometry.getAttribute('position').array;
    expect(I.some((v) => P[v * 3 + 1] > 3200 && Math.hypot(P[v * 3] - hood.x, P[v * 3 + 2] - hood.z) < 1500)).toBe(true);
    at(44.0582, -121.3153);
    expect(layer.region()).toBe('bend');
  });

  it('no curtain runs past the car: none looks higher along its length than at its ends (play-test 261215-2158, Tacoma)', () => {
    const data = real as unknown as BackdropJson;
    const walls: string[] = [];
    // on roads where a ridge's own curtain crosses: US-101 at Crescent Lake, I-90 at Moses Lake, US-101 south of Tillamook
    const crossings = { crescentLake: { lat: 48.076, lon: -123.687 }, mosesLake: { lat: 47.087, lon: -119.096 }, nestucca: { lat: 45.12, lon: -123.968 } };
    for (const [place, at] of Object.entries({ ...TELEPORTS, ...crossings })) {
      const eye = enu.toLocal(at);
      const away = (id: string): number => { const r = data.regions[id], c = enu.toLocal({ lat: r.lat, lon: r.lon }); return Math.hypot(c.x - eye.x, c.z - eye.z); };
      const ids = Object.keys(data.regions), nearest = Math.min(...ids.map(away));
      for (const id of ids.filter((r) => away(r) <= nearest + 5000)) { // the region the car came from stays for 5 km
        const layer = createBackdropLayer({ meta: data.meta, regions: { [id]: data.regions[id] } }, enu);
        layer.update(eye);
        const g = (layer.group.children[0] as Mesh).geometry, P = g.getAttribute('position').array, I = g.getIndex()!.array;
        for (let t = 0; t < I.length; t += 6) {
          const a = I[t] * 3, b = I[t + 2] * 3;
          const look = (s: number): { deg: number; d: number } => {
            const d = Math.hypot(P[a] + s * (P[b] - P[a]) - eye.x, P[a + 2] + s * (P[b + 2] - P[a + 2]) - eye.z);
            return { d, deg: Math.atan2(P[a + 1] + s * (P[b + 1] - P[a + 1]), d) * DEG };
          };
          const ends = Math.max(look(0).deg, look(1).deg);
          let top = look(0);
          for (let k = 1; k <= 200; k++) { const l = look(k / 200); if (l.deg > top.deg) top = l; }
          if (top.deg > ends + 1) walls.push(`${place} (${id}): ${top.deg.toFixed(0)} degrees high, ${(top.d / 1000).toFixed(1)} km away, ends ${ends.toFixed(0)} degrees`);
        }
        layer.dispose();
      }
    }
    expect(walls).toEqual([]);
  });

  it('a curtain steps only where it would be a wall: seen from afar the ridge stays in one piece (screenshots at Paradise and SeaTac, 2026-12-15)', () => {
    const at = { lat: 47.6205, lon: -122.3493 };
    // one ridge point 20 km off, the next 40 km off, 20 degrees further: from the centre a slope, from beside the join a wall
    const layer = createBackdropLayer({ meta: {} as BackdropJson['meta'], regions: { seattle: { ...at, bands: [[35000, 200, 3000, 1000, 400, 3000, 18000, 1000, 0]] } } }, enu);
    /** Distances (km) at which the curtains cross the bearing (degrees) from the eye. */
    const crossings = (eye: { x: number; z: number }, bearing: number): number[] => {
      layer.update(eye);
      const g = (layer.group.children[0] as Mesh).geometry, P = g.getAttribute('position').array, I = g.getIndex()!.array, out: number[] = [];
      const dx = Math.sin(bearing / DEG), dz = -Math.cos(bearing / DEG);
      for (let t = 0; t < I.length; t += 6) {
        const a = I[t] * 3, b = I[t + 2] * 3, ax = P[a] - eye.x, az = P[a + 2] - eye.z, ex = P[b] - P[a], ez = P[b + 2] - P[a + 2], det = dx * ez - dz * ex;
        const r = (ax * ez - az * ex) / det, s = (ax * dz - az * dx) / det;
        if (r > 0 && s >= 0 && s <= 1) out.push(Math.round(r / 1000));
      }
      return out;
    };
    const joined = crossings({ x: 0, z: 0 }, 5);
    expect(joined).toHaveLength(1);
    expect(joined[0]).toBeGreaterThan(22); // on the straight line between the two, not at 20 km
    // 3 km beside the middle of the join: looking across it there is no curtain near
    expect(crossings({ x: 4600, z: -29500 }, 270).filter((km) => km < 10)).toEqual([]);
    layer.dispose();
  });

  /** One ridge point 20 km off, the next 40 km off, 20 degrees further; and that join's triangles as drawn from an eye. */
  const jump = () => {
    const layer = createBackdropLayer({ meta: {} as BackdropJson['meta'], regions: { seattle: { ...CENTRE, bands: [[35000, 200, 3000, 1000, 400, 3000, 18000, 1000, 0]] } } }, enu);
    return (eye: { x: number; y?: number; z: number }): number[] => { layer.update(eye); return [...(layer.group.children[0] as Mesh).geometry.getIndex()!.array.slice(0, 6)]; };
  };
  const STRAIGHT = jump()({ x: 0, z: 0 });

  it('the angle of a join counts from the camera\'s height, not from the sea (review PR17 finding 1)', () => {
    // seen from 1,300 m the middle of the join is 0.40 degrees above its ends, from the sea 0.70
    expect(jump()({ x: 21_300, y: 1300, z: -18_400 })).toEqual(STRAIGHT);
    expect(jump()({ x: 21_300, y: 0, z: -18_400 })).not.toEqual(STRAIGHT);
  });

  it('whether a ridge is joined depends on where the camera is, not on the way there (review PR17 finding 2)', () => {
    const there = jump()({ x: 4600, z: -40_000 });
    expect(there).not.toEqual(STRAIGHT);
    const drive = jump();
    expect(drive({ x: 5000, z: -40_000 })).toEqual(STRAIGHT);
    expect(drive({ x: 4600, z: -40_000 })).toEqual(there); // 400 m on: less than the 500 m of the other looks
    expect(drive({ x: 5000, z: -40_000 })).toEqual(STRAIGHT);
    const climb = jump(); // the same place, only higher
    climb({ x: 21_300, y: 0, z: -18_400 });
    expect(climb({ x: 21_300, y: 1300, z: -18_400 })).toEqual(STRAIGHT);
  });

  it('whether a ridge at 4,500 m is joined counts from the camera, its curvature too (review PR17, 2026-12-16, finding 1)', () => {
    const high = () => {
      const layer = createBackdropLayer({ meta: {} as BackdropJson['meta'], regions: { seattle: { ...CENTRE, bands: [[35000, 200, 4500, 1000, 400, 4500, 18000, 1000, 0]] } } }, enu);
      return (eye: { x: number; y?: number; z: number }): string => { layer.update(eye); return [...(layer.group.children[0] as Mesh).geometry.getIndex()!.array.slice(0, 6)].join(); };
    };
    let both = 0;
    const seen = new Set<string>();
    for (let x = -26_000; x <= -24_500; x += 50) {
      const straight = high()({ x, z: -43_800 }), drive = high();
      drive({ x: x + 400, z: -43_800 });
      expect(drive({ x, z: -43_800 }), `at ${x}`).toBe(straight);
      if (!seen.has(straight)) { seen.add(straight); both++; }
    }
    expect(both, 'joined at one end of the line, cut at the other').toBe(2);
  });

  it('a tile\'s outline follows its bent sides (review PR17, 2026-12-16, finding 2)', async () => {
    const [tx, ty] = [164, 358], mid = tileToLatLon(tx + 0.5, ty + 0.5, 10);
    const dem = async (z: number, x: number, y: number) => (z === 10 && x === tx && y === ty ? { w: 2, h: 2, heights: new Float32Array(4).fill(500) } : null);
    const { group } = await buildFarMountains(enu, [mid.lat, mid.lon, mid.lat, mid.lon], [0, 0, 0, 0], dem, async () => null, 10, () => 0);
    const o = tileOutline((group.children[0] as Mesh).geometry.getAttribute('position').array);
    expect(Math.max(...o.bulge)).toBeGreaterThan(14);
    expect(Math.max(...o.bulge)).toBeLessThan(16);
    for (let k = 1; k < 100; k++) {
      for (const [x, y, dx, dz] of [[k / 100, 0, 0, -1], [k / 100, 1, 0, 1], [0, k / 100, -1, 0], [1, k / 100, 1, 0]]) {
        const p = enu.toLocal(tileToLatLon(tx + x, ty + y, 10));
        expect(inOutline(o, p.x - dx * 0.5, p.z - dz * 0.5), `inside at ${x}, ${y}`).toBe(true);
        expect(inOutline(o, p.x + dx * 0.5, p.z + dz * 0.5), `outside at ${x}, ${y}`).toBe(false);
      }
    }
  });

  it('beside a terrain tile, but inside its bounding box, the silhouette stays (review PR15 round 4 finding 3)', async () => {
    const [tx, ty] = [178, 358], mid = tileToLatLon(tx + 1, ty + 0.5, 10), edge = enu.toLocal(mid);
    const dem = async (z: number, x: number, y: number) => (z === 10 && x === tx && y === ty ? { w: 2, h: 2, heights: new Float32Array(4).fill(500) } : null);
    const { group } = await buildFarMountains(enu, [mid.lat, mid.lon - 0.1, mid.lat, mid.lon - 0.1], [0, 0, 0, 0], dem, async () => null, 10, () => 0);
    expect(group.children).toHaveLength(1);
    const eye = { x: edge.x - 20_000, z: edge.z };
    /** Whether a short ridge, `east` m east of the middle of the tile's east edge, is drawn. */
    const drawn = (east: number): boolean => {
      const at = (dz: number): number[] => { // as ridge points seen from the eye
        const p = enu.toLatLon({ x: eye.x, y: 0, z: eye.z }), q = enu.toLatLon({ x: edge.x + east, y: 0, z: edge.z + dz });
        const dx = (q.lon - p.lon) * Math.cos(((p.lat + q.lat) / 2) / DEG), dy = q.lat - p.lat;
        return [Math.round(((Math.atan2(dx, dy) * DEG + 360) % 360) * 100), Math.round((Math.hypot(dx, dy) * (Math.PI / 180) * 6_371_000) / 100), 3000];
      };
      const p = enu.toLatLon({ x: eye.x, y: 0, z: eye.z });
      const layer = createBackdropLayer({ meta: {} as BackdropJson['meta'], regions: { seattle: { lat: p.lat, lon: p.lon, bands: [[...at(-50), ...at(50), 27000, 1000, 0]] } } }, enu);
      layer.setTerrain(group.children);
      layer.update(eye);
      const g = (layer.group.children[0] as Mesh).geometry, P = g.getAttribute('position').array, I = [...g.getIndex()!.array];
      return I.some((_, t) => t % 6 === 0 && [I[t], I[t + 2]].every((v) => Math.hypot(P[v * 3] - edge.x - east, P[v * 3 + 2] - edge.z) < 200));
    };
    expect(drawn(-1000)).toBe(false);
    const b = (group.children[0] as Mesh).geometry.boundingBox!;
    expect(b.max.x - edge.x).toBeGreaterThan(400); // the box reaches that far past the edge's middle
    expect(drawn(300)).toBe(true);
  });

  it('a step in a curtain leaves the outline from the centre as it was: both ends look as high as their ridge points', () => {
    for (const r of BACKDROP_REGIONS) {
      const c = enu.toLocal(r);
      let steps = 0;
      for (const band of (real as unknown as BackdropJson).regions[r.id].bands) {
        const { positions: P, steps: I } = buildBackdropStrip({ lat: r.lat, lon: r.lon, bands: [band] }, enu, r.alt), n = band.length / 3;
        const look = (v: number): number => Math.atan2(P[v * 3 + 1] - r.alt, Math.hypot(P[v * 3] - c.x, P[v * 3 + 2] - c.z)) * DEG;
        for (let k = 0; k < n; k++) { // vertex 2k = ridge point k
          for (const [v, own] of [[I[k * 6], 2 * k], [I[k * 6 + 2], 2 * ((k + 1) % n)]]) {
            if (v !== own) steps++;
            expect(Math.abs(look(v) - look(own)), `${r.id}, point ${k}`).toBeLessThan(0.05);
          }
        }
      }
      expect(steps, r.id).toBeGreaterThan(0);
    }
  });

  it('starts in well under 0.2 s', () => {
    const t0 = performance.now();
    const layer = createBackdropLayer(real as unknown as BackdropJson, enu);
    layer.update({ x: 0, z: 0 });
    expect(performance.now() - t0).toBeLessThan(200);
  });
});
