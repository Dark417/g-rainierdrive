// Tasks P2-11: Seattle landmarks (Space Needle, Seattle Great Wheel, SeaTac ATC Tower).
// Game-layer position & shape definitions only (no three.js import); engine/scenery/parts builds the meshes.
import type { Enu, LatLon } from '../../engine/geo';
import { LIT_SHARE, LIT_WINDOW_COLOR, litRoll, type CompoundModelSpec, type PartSpec } from '../../engine/scenery';
import type { Corridor } from '../../engine/world';
import { ORIGIN } from './roads';

export interface LandmarkLocation {
  id: 'space-needle' | 'great-wheel' | 'seatac-tower';
  name: string;
  latLon: LatLon;
  /** Fixed base elevation (m) if on water/pier; omitted -> inferred from nearest road surface height. */
  fixedBaseY?: number;
  rotationY?: number;
  excludeRadius: number;
  /** One mesh per colour (P13-F5: the Space Needle has a few hundred parts). */
  mergeByColor?: boolean;
}

export const LANDMARK_LOCATIONS: readonly LandmarkLocation[] = [
  { id: 'space-needle', name: 'Space Needle', latLon: ORIGIN, excludeRadius: 32, mergeByColor: true },
  { id: 'great-wheel', name: 'Seattle Great Wheel', latLon: { lat: 47.6062, lon: -122.3425 }, fixedBaseY: 2, rotationY: -0.35, excludeRadius: 34, mergeByColor: true },
  { id: 'seatac-tower', name: 'SeaTac Control Tower', latLon: { lat: 47.449, lon: -122.305 }, excludeRadius: 24 },
];

/** Builds a cylindrical strut connecting point `a` to point `b` in local model space. */
function strut(
  a: [number, number, number],
  b: [number, number, number],
  rBottom: number,
  rTop: number,
  color: number,
  segments = 10,
): PartSpec {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const height = Math.hypot(dx, dy, dz);
  const uy = height > 1e-6 ? dy / height : 1;
  const rz = Math.acos(Math.max(-1, Math.min(1, uy)));
  const horiz = Math.hypot(dx, dz);
  const ry = horiz > 1e-6 ? Math.atan2(dz, -dx) : 0;
  return {
    kind: 'cylinder',
    rTop,
    rBottom,
    height,
    segments,
    pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    rot: [0, ry, rz],
    color,
  };
}

/** Space Needle: 3 inward-curving tripod legs, narrow waist, observation saucer, and spire; total height 184 m. */
export function spaceNeedleParts(): PartSpec[] {
  const parts: PartSpec[] = [
    // Base pavilion
    { kind: 'cylinder', rTop: 17, rBottom: 19, height: 8, segments: 32, pos: [0, 4, 0], color: 0xdcdad4 },
    // Central elevator core
    { kind: 'cylinder', rTop: 4.5, rBottom: 5.5, height: 152, segments: 24, pos: [0, 76, 0], color: 0xe6e4de },
    // Mid-height waist collar
    { kind: 'cylinder', rTop: 7.5, rBottom: 7.5, height: 4, segments: 24, pos: [0, 105, 0], color: 0xd4d1ca },
    // Lower saucer cone
    { kind: 'cylinder', rTop: 21, rBottom: 11, height: 4, segments: 48, pos: [0, 154, 0], color: 0xf4f3ef },
    // Observation deck glass ring
    { kind: 'cylinder', rTop: 20.5, rBottom: 20.5, height: 4.5, segments: 48, pos: [0, 158.25, 0], color: 0x567b96 },
    // Galaxy-gold / cream saucer roof
    { kind: 'cylinder', rTop: 13, rBottom: 21.5, height: 3.5, segments: 48, pos: [0, 162.25, 0], color: 0xe6c373 },
    // Upper crown
    { kind: 'cylinder', rTop: 5, rBottom: 8, height: 3.5, segments: 24, pos: [0, 165.75, 0], color: 0xf2f0eb },
    // Spire (top at exactly y = 184 m)
    { kind: 'cylinder', rTop: 0.25, rBottom: 1.6, height: 16.5, segments: 12, pos: [0, 175.75, 0], color: 0xfafafa },
    // Halo: the ring where the upper legs meet the saucer (P13-F5)
    { kind: 'torus', radius: 14.5, tube: 0.55, radialSegments: 6, tubularSegments: 48, pos: [0, 152.2, 0], rot: [Math.PI / 2, 0, 0], color: 0xf2f0eb },
  ];

  // Window ring: white mullions round the observation deck glass (P13-F5)
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    parts.push({ kind: 'box', size: [0.35, 4.5, 0.35], pos: [20.6 * Math.cos(a), 158.25, 20.6 * Math.sin(a)], rot: [0, -a, 0], color: 0xf2f0eb });
  }

  // Three paired legs, curved: in from the ground to the waist (y = 105), then out to the halo under the saucer (y = 152).
  // Each half is a quadratic curve in (radius, height) drawn as 8 struts; the two legs of a pair are tied every 12 m.
  const legColor = 0xf2f0eb;
  const curve = (p0: number[], c: number[], p1: number[], t: number): number[] => [
    (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
    (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1],
  ];
  const halves = [
    { p0: [18, 0], c: [8.5, 52], p1: [5.8, 105], r0: 1.5, r1: 1.1, steps: 8 },
    { p0: [5.8, 105], c: [7.2, 134], p1: [14.5, 152], r0: 1.1, r1: 1.3, steps: 8 },
  ];
  for (let i = 0; i < 3; i++) {
    const baseAngle = (i * 2 * Math.PI) / 3;
    const at = (side: number, rh: number[]): [number, number, number] => {
      // The pair is 0.18 rad apart at the ground and the saucer, half that at the waist.
      const a = baseAngle + side * (0.5 + 0.5 * Math.abs(rh[1] - 105) / 105);
      return [rh[0] * Math.cos(a), rh[1], rh[0] * Math.sin(a)];
    };
    for (const side of [-0.09, 0.09]) {
      for (const h of halves) {
        for (let k = 0; k < h.steps; k++) {
          const t0 = k / h.steps, t1 = (k + 1) / h.steps;
          const a = at(side, curve(h.p0, h.c, h.p1, t0));
          const b = at(side, curve(h.p0, h.c, h.p1, t1));
          const rA = h.r0 + (h.r1 - h.r0) * t0, rB = h.r0 + (h.r1 - h.r0) * t1;
          // A little longer at both ends, so the joints have no gap.
          const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]), e = Math.min(rA, rB) * 0.5 / L;
          parts.push(strut([a[0] - d[0] * e, a[1] - d[1] * e, a[2] - d[2] * e], [b[0] + d[0] * e, b[1] + d[1] * e, b[2] + d[2] * e], rA, rB, legColor, 8));
        }
      }
    }
    // Ties between the two legs of the pair
    for (const h of halves) {
      for (let k = 1; k < h.steps; k += 2) {
        const rh = curve(h.p0, h.c, h.p1, k / h.steps);
        parts.push(strut(at(-0.09, rh), at(0.09, rh), 0.45, 0.45, legColor, 6));
      }
    }
  }

  // Lifts: three gold cabins on rails up the core, between the leg pairs (P13-F5)
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + Math.PI / 3;
    const c = Math.cos(a), sn = Math.sin(a);
    parts.push({ kind: 'box', size: [0.5, 146, 0.5], pos: [6.1 * c, 77, 6.1 * sn], rot: [0, -a, 0], color: 0x9a9890 });
    parts.push({ kind: 'box', size: [1.8, 3.2, 2.4], pos: [7.1 * c, [34, 92, 128][i], 7.1 * sn], rot: [0, -a, 0], color: 0xd8a94a });
  }
  return parts;
}

/** Gondolas on the Great Wheel (the real wheel has 42). */
export const GREAT_WHEEL_GONDOLAS = 42;
export const GREAT_WHEEL_HUB_Y = 30.5;
export const GREAT_WHEEL_GONDOLA_R = 26; // m from the hub to a gondola's middle: they hang just inside the rim

/** Seattle Great Wheel on Pier 57 (P14-F1-T2): a double rim tied across, 42 paired spokes from the two hub ends, 42
 *  gondolas, a ring of lights on each face of the rim, A-frame legs. Merged by colour. */
export function greatWheelParts(): PartSpec[] {
  const radius = 26.5; // rim, 53 m across
  const hubY = GREAT_WHEEL_HUB_Y, n = GREAT_WHEEL_GONDOLAS;
  const RIM_Z = 0.9, HUB_Z = 3.0;
  const parts: PartSpec[] = [
    // Pier 57 deck platform
    { kind: 'box', size: [34, 3, 24], pos: [0, 1.5, 0], color: 0x8a7a6a },
    // boarding platform and its roof at the foot of the wheel
    { kind: 'box', size: [10, 0.4, 6], pos: [0, 3.2, 0], color: 0x6f6458 },
    { kind: 'box', size: [11, 0.3, 7], pos: [0, 7.6, 4.6], color: 0xd5dce3 },
    // the two rims, one on each face, and an inner ring
    { kind: 'torus', radius, tube: 0.55, radialSegments: 8, tubularSegments: 84, pos: [0, hubY, -RIM_Z], color: 0xf2f4f7 },
    { kind: 'torus', radius, tube: 0.55, radialSegments: 8, tubularSegments: 84, pos: [0, hubY, RIM_Z], color: 0xf2f4f7 },
    { kind: 'torus', radius: 23.2, tube: 0.35, radialSegments: 6, tubularSegments: 84, pos: [0, hubY, 0], color: 0xd5dce3 },
    // lights: a thin ring just outside each rim
    { kind: 'torus', radius: radius + 0.75, tube: 0.12, radialSegments: 4, tubularSegments: 84, pos: [0, hubY, -RIM_Z], color: 0x8fd8ff },
    { kind: 'torus', radius: radius + 0.75, tube: 0.12, radialSegments: 4, tubularSegments: 84, pos: [0, hubY, RIM_Z], color: 0x8fd8ff },
    // hub axle and its two end discs
    { kind: 'cylinder', rTop: 1.6, rBottom: 1.6, height: HUB_Z * 2 + 0.6, segments: 16, pos: [0, hubY, 0], rot: [Math.PI / 2, 0, 0], color: 0xe0e4e8 },
    { kind: 'cylinder', rTop: 2.6, rBottom: 2.6, height: 0.5, segments: 16, pos: [0, hubY, -HUB_Z], rot: [Math.PI / 2, 0, 0], color: 0xe0e4e8 },
    { kind: 'cylinder', rTop: 2.6, rBottom: 2.6, height: 0.5, segments: 16, pos: [0, hubY, HUB_Z], rot: [Math.PI / 2, 0, 0], color: 0xe0e4e8 },
  ];
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n, c = Math.cos(a), sn = Math.sin(a);
    const rim = (z: number): [number, number, number] => [radius * c, hubY + radius * sn, z];
    // paired spokes: from each hub end to the rim on the same face
    parts.push(strut([2.4 * c, hubY + 2.4 * sn, -HUB_Z], rim(-RIM_Z), 0.12, 0.12, 0xe4e8ec, 4));
    parts.push(strut([2.4 * c, hubY + 2.4 * sn, HUB_Z], rim(RIM_Z), 0.12, 0.12, 0xe4e8ec, 4));
    // a tie across the two rims
    parts.push(strut(rim(-RIM_Z), rim(RIM_Z), 0.18, 0.18, 0xf2f4f7, 4));
    // the gondola: a glass cabin with a white roof, hanging upright inside the rim
    const gx = GREAT_WHEEL_GONDOLA_R * c, gy = hubY + GREAT_WHEEL_GONDOLA_R * sn;
    parts.push({ kind: 'box', size: [1.9, 1.9, 2.6], pos: [gx, gy - 0.25, 0], color: 0x9cc3dd });
    parts.push({ kind: 'box', size: [2.1, 0.35, 2.8], pos: [gx, gy + 0.85, 0], color: 0xf7f8fa });
  }
  // A-frame support legs on both sides of the wheel
  for (const zSide of [-1, 1]) {
    const hubPt: [number, number, number] = [0, hubY, zSide * (HUB_Z + 0.6)];
    parts.push(strut([-12, 3, zSide * 6.2], hubPt, 1.1, 0.85, 0xb0b8c0, 8));
    parts.push(strut([12, 3, zSide * 6.2], hubPt, 1.1, 0.85, 0xb0b8c0, 8));
    parts.push(strut([-6.5, 16, zSide * 4.8], [6.5, 16, zSide * 4.8], 0.45, 0.45, 0xb0b8c0, 8)); // cross brace
  }
  return parts;
}

/** SeaTac Airport ATC Control Tower: 71 m shaft, mechanical deck, flared glass cab, roof, and radar mast. */
export function seatacTowerParts(): PartSpec[] {
  return [
    // Base operations building
    { kind: 'box', size: [18, 8, 16], pos: [0, 4, 0], color: 0xc8ccd0 },
    // Tapered tower shaft
    { kind: 'cylinder', rTop: 4.2, rBottom: 5.5, height: 50, segments: 16, pos: [0, 33, 0], color: 0xdadce0 },
    // Sub-cab equipment deck
    { kind: 'cylinder', rTop: 6.5, rBottom: 5.2, height: 3.5, segments: 14, pos: [0, 59.75, 0], color: 0xb8bec4 },
    // Flared dark-glass control cab
    { kind: 'cylinder', rTop: 8.2, rBottom: 6.8, height: 5.0, segments: 12, pos: [0, 64.0, 0], color: 0x34495e },
    // Overhanging cab roof
    { kind: 'cylinder', rTop: 7.5, rBottom: 9.0, height: 2.0, segments: 12, pos: [0, 67.5, 0], color: 0xebedf0 },
    // Top radar / beacon mast (top at exactly y = 71 m)
    { kind: 'cylinder', rTop: 0.4, rBottom: 1.5, height: 2.5, segments: 12, pos: [0, 69.75, 0], color: 0xd9534f },
  ];
}

/**
 * P14-F5-T9: the lit ones of a model's windows at night, as `lights` of its spec: the share and the roll of the
 * houses' windows (P14-F5-T4), seeded by the model's id, so the same panes every time.
 */
function litPanes(id: string, panes: PartSpec[]): { lights: PartSpec[]; windows: number } {
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) | 0;
  return { lights: panes.filter((_, i) => litRoll(seed, i, 0) < LIT_SHARE), windows: panes.length };
}

/** A pane of light 0.02 m in front of each window box of `parts` (boxes of `color`, facing +z). */
function panesOnWindows(parts: PartSpec[], color: number): PartSpec[] {
  const out: PartSpec[] = [];
  for (const p of parts) {
    if (p.kind !== 'box' || p.color !== color) continue;
    out.push({ kind: 'box', size: [p.size[0] - 0.2, p.size[1] - 0.2, 0.04], pos: [p.pos[0], p.pos[1], p.pos[2] + p.size[2] / 2 + 0.02], color: LIT_WINDOW_COLOR });
  }
  return out;
}

/** The Great Wheel at night: a ring of light round each of the two thin rings outside the rim (P14-F5-T9). */
function greatWheelLights(): PartSpec[] {
  return [-0.9, 0.9].map((z) => ({ kind: 'torus', radius: 27.25, tube: 0.2, radialSegments: 4, tubularSegments: 84, pos: [0, GREAT_WHEEL_HUB_Y, z], color: 0x8fd8ff }));
}

function partsForId(id: LandmarkLocation['id']): PartSpec[] {
  switch (id) {
    case 'space-needle':
      return spaceNeedleParts();
    case 'great-wheel':
      return greatWheelParts();
    case 'seatac-tower':
      return seatacTowerParts();
  }
}

/** Resolves all Seattle landmarks into local world coordinates with terrain/road-aligned base elevations. */
export function createLandmarks(enu: Enu, corridor?: Corridor, spawnY = 1): CompoundModelSpec[] {
  return LANDMARK_LOCATIONS.map((loc) => {
    const p = enu.toLocal(loc.latLon);
    let baseY = loc.fixedBaseY;
    if (baseY === undefined) {
      baseY = corridor ? corridor.nearestValidPose(p).position.y - spawnY : 0;
    }
    return {
      id: loc.id,
      name: loc.name,
      position: { x: p.x, y: baseY, z: p.z },
      rotationY: loc.rotationY,
      excludeRadius: loc.excludeRadius,
      parts: partsForId(loc.id),
      ...(loc.mergeByColor ? { mergeByColor: true } : {}),
      ...(loc.id === 'great-wheel' ? { lights: greatWheelLights() } : {}),
    };
  });
}

/** True when horizontal point (x, z) falls inside any landmark's OSM-building exclusion disc. */
export function isInsideLandmark(landmarks: readonly CompoundModelSpec[], x: number, z: number): boolean {
  for (const lm of landmarks) {
    const dx = x - lm.position.x;
    const dz = z - lm.position.z;
    if (dx * dx + dz * dz <= lm.excludeRadius * lm.excludeRadius) return true;
  }
  return false;
}

export interface LandmarkLabelSpec {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Height (m) above local road/ground elevation where the overhead name sits. */
  labelHeightM: number;
  /** Horizontal distance (m) within which the overhead label is shown. */
  radiusM: number;
}

/** Overhead landmark names shown when driving near Seattle landmarks (Tasks P3-5, F6.5). */
export const LANDMARK_LABELS: readonly LandmarkLabelSpec[] = [
  { id: 'space-needle', name: 'Space Needle', lat: ORIGIN.lat, lon: ORIGIN.lon, labelHeightM: 196, radiusM: 900 },
  { id: 'great-wheel', name: 'Seattle Great Wheel', lat: 47.6062, lon: -122.3425, labelHeightM: 68, radiusM: 900 },
  { id: 'pike-place', name: 'Pike Place Market', lat: 47.6095, lon: -122.3422, labelHeightM: 28, radiusM: 800 },
  { id: 'lumen-field', name: 'Lumen Field', lat: 47.5952, lon: -122.3316, labelHeightM: 68, radiusM: 900 },
  { id: 'tmobile-park', name: 'T-Mobile Park', lat: 47.5914, lon: -122.3325, labelHeightM: 62, radiusM: 900 },
  { id: 'seatac-airport', name: 'SeaTac Airport', lat: 47.448, lon: -122.303, labelHeightM: 84, radiusM: 1000 },
];

export interface ResolvedLandmarkLabel {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radiusM: number;
}

/** Resolves `LANDMARK_LABELS` into local world coordinates above local road/ground elevation. */
export function resolveLandmarkLabels(enu: Enu, corridor?: Corridor, spawnY = 1): ResolvedLandmarkLabel[] {
  return LANDMARK_LABELS.map((l) => {
    const p = enu.toLocal({ lat: l.lat, lon: l.lon });
    const baseY = l.id === 'great-wheel' ? 2 : (corridor ? corridor.nearestValidPose(p).position.y - spawnY : 0);
    return { id: l.id, name: l.name, x: p.x, y: baseY + l.labelHeightM, z: p.z, radiusM: l.radiusM };
  });
}

/** Names of landmarks whose overhead label is visible from `pos`, sorted nearest first. */
export function nearbyLandmarkLabels(labels: readonly ResolvedLandmarkLabel[], pos: { x: number; z: number }): string[] {
  const hits: { name: string; d2: number }[] = [];
  for (const l of labels) {
    const dx = l.x - pos.x, dz = l.z - pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 <= l.radiusM * l.radiusM) hits.push({ name: l.name, d2 });
  }
  hits.sort((a, b) => a.d2 - b.d2);
  return hits.map((h) => h.name);
}

/** Pike Place Market iconic red clock & public market marquee + market hall roof (Tasks P3-5, F4.5). */
export function pikePlaceParts(): PartSpec[] {
  return [
    { kind: 'box', size: [26, 9, 14], pos: [0, 4.5, 0], color: 0xb99d82 },
    { kind: 'box', size: [28, 1.5, 16], pos: [0, 9.75, 0], color: 0x7c3e32 },
    // Iconic red "PUBLIC MARKET" sign board & clock mast
    { kind: 'box', size: [14, 2.8, 0.9], pos: [0, 12.6, 0], color: 0xc92a2a },
    { kind: 'cylinder', rTop: 1.5, rBottom: 1.5, height: 0.7, segments: 16, pos: [0, 15.6, 0], rot: [Math.PI / 2, 0, 0], color: 0xf5f5f0 },
  ];
}

/** Stadium bowl with twin roof canopies (Lumen Field / T-Mobile Park, Tasks P3-5, F4.5). */
export function stadiumParts(roofColor: number): PartSpec[] {
  return [
    // Field turf floor
    { kind: 'box', size: [74, 2, 110], pos: [0, 1, 0], color: 0x2e7d32 },
    // East & west grandstands
    { kind: 'box', size: [22, 26, 118], pos: [-46, 13, 0], color: 0xb0b8c2 },
    { kind: 'box', size: [22, 26, 118], pos: [46, 13, 0], color: 0xb0b8c2 },
    // North & south end bowls
    { kind: 'box', size: [92, 18, 18], pos: [0, 9, -62], color: 0xa2aab4 },
    { kind: 'box', size: [92, 18, 18], pos: [0, 9, 62], color: 0xa2aab4 },
    // Signature elevated roof canopies
    { kind: 'box', size: [28, 3, 122], pos: [-44, 34, 0], color: roofColor },
    { kind: 'box', size: [28, 3, 122], pos: [44, 34, 0], color: roofColor },
  ];
}

/** Additional P3 fine-zone landmarks (Pike Place Market, Lumen Field, T-Mobile Park; F4.5). */
export function createP3Landmarks(enu: Enu, corridor?: Corridor, spawnY = 1): CompoundModelSpec[] {
  const specs: { id: string; name: string; latLon: LatLon; excludeRadius: number; parts: PartSpec[] }[] = [
    // 28 m south-west of the street corner: at 47.6095, -122.3422 the hall stood across the open lane of Pike Place.
    { id: 'pike-place', name: 'Pike Place Market', latLon: { lat: 47.60928, lon: -122.34239 }, excludeRadius: 20, parts: pikePlaceParts() },
    { id: 'lumen-field', name: 'Lumen Field', latLon: { lat: 47.5952, lon: -122.3316 }, excludeRadius: 72, parts: stadiumParts(0xeef2f6) },
    { id: 'tmobile-park', name: 'T-Mobile Park', latLon: { lat: 47.5914, lon: -122.3325 }, excludeRadius: 70, parts: stadiumParts(0xdbe3ea) },
  ];
  return specs.map((s) => {
    const p = enu.toLocal(s.latLon);
    const baseY = corridor ? corridor.nearestValidPose(p).position.y - spawnY : 0;
    return {
      id: s.id,
      name: s.name,
      position: { x: p.x, y: baseY, z: p.z },
      excludeRadius: s.excludeRadius,
      parts: s.parts,
    };
  });
}

// P14-F1-T1: the corner of Pike Place and Pike Street. Places and angles from the road data (2026-12-29): Pike Street
// ends at PIKE_CORNER and comes in from yaw PIKE_STREET_YAW; Pike Place leaves it at yaw PIKE_PLACE_YAW (straight 130 m).
export const PIKE_CORNER: LatLon = { lat: 47.6086732, lon: -122.3405392 };
const PIKE_STREET_YAW = 2.0132; // from the corner up Pike Street (east-north-east)
const PIKE_PLACE_YAW = -2.2966; // from the corner along Pike Place (north-west)
const SIGN_BACK_M = 12; // the corner block's front stands this far beyond the end of Pike Street
const ARCADE_FROM_M = 18; // the arcade runs along Pike Place from here...
const ARCADE_TO_M = 84; // ...to here
const PIKE_WINDOW = 0x55606a; // the upper windows of the corner block and the arcade
const ARCADE_FRONT_M = 6.2; // its shop fronts, from the middle of Pike Place (the sidewalk ends at about 5.5 m)

/** The market's corner block: shop fronts and the market sign with its clock on the roof, facing +z (P14-F1-T1, card Z4 = A). */
export function pikePlaceCornerParts(): PartSpec[] {
  const W = 22, D = 14, H = 9;
  const parts: PartSpec[] = [
    { kind: 'box', size: [W, H + 1.5, D], pos: [0, (H - 1.5) / 2, -D / 2], color: 0xc9b79c }, // brick-cream walls, 1.5 m into the slope
    { kind: 'box', size: [W + 0.6, 0.6, D + 0.6], pos: [0, H + 0.3, -D / 2], color: 0x8c4a3a }, // roof edge
    { kind: 'box', size: [W - 1, 3.2, 0.3], pos: [0, 1.7, 0.15], color: 0x2d3436 }, // open shop front
    { kind: 'box', size: [W + 1, 0.25, 2.4], pos: [0, 3.7, 1.2], color: 0x7a2a22 }, // awning
  ];
  for (let i = 0; i < 6; i++) parts.push({ kind: 'box', size: [1.6, 2.2, 0.12], pos: [-W / 2 + 2 + i * 3.6, 6.2, 0.06], color: PIKE_WINDOW }); // upper windows
  for (const x of [-6.5, 6.5]) parts.push({ kind: 'box', size: [0.35, 3.6, 0.35], pos: [x, H + 1.8, -1.2], color: 0x3b3b3b }); // sign posts
  // the sign: own plain lettering of the words (no logo), red on cream, a dark frame; the clock stands on it
  parts.push({ kind: 'box', size: [15.4, 3.8, 0.5], pos: [0, H + 3.9, -1.2], color: 0x2b2b2b });
  parts.push({ kind: 'box', size: [14.6, 3.2, 0.3], pos: [0, H + 3.9, -0.9], color: 0xf3ead8, text: { lines: ['PUBLIC MARKET', 'CENTER'], color: 0xc0262d } });
  parts.push({ kind: 'box', size: [0.4, 1.4, 0.4], pos: [0, H + 6.5, -1.2], color: 0x3b3b3b });
  parts.push({ kind: 'cylinder', rTop: 1.5, rBottom: 1.5, height: 0.5, segments: 24, pos: [0, H + 8.6, -1.2], rot: [Math.PI / 2, 0, 0], color: 0xf5f5f0 });
  parts.push({ kind: 'torus', radius: 1.55, tube: 0.14, radialSegments: 6, tubularSegments: 24, pos: [0, H + 8.6, -0.95], color: 0xc0262d });
  parts.push({ kind: 'box', size: [0.12, 1.0, 0.06], pos: [0, H + 8.95, -0.9], color: 0x1e1e1e }); // hands at about ten to two
  parts.push({ kind: 'box', size: [0.12, 0.75, 0.06], pos: [-0.3, H + 8.4, -0.9], rot: [0, 0, -0.9], color: 0x1e1e1e });
  return parts;
}

/** The arcade along Pike Place: a long low hall, open shop fronts under an awning held by posts; front at z = 0; only the awning (3.5 m up) reaches over the sidewalk (P14-F1-T1). */
export function pikePlaceArcadeParts(length = ARCADE_TO_M - ARCADE_FROM_M): PartSpec[] {
  const D = 9, H = 7.5;
  const parts: PartSpec[] = [
    { kind: 'box', size: [length, H + 1.5, D], pos: [0, (H - 1.5) / 2, -D / 2], color: 0xc9b79c }, // 1.5 m into the slope of Pike Place
    { kind: 'box', size: [length + 0.4, 0.5, D + 0.4], pos: [0, H + 0.25, -D / 2], color: 0x8c4a3a },
    { kind: 'box', size: [length - 0.6, 3.0, 0.3], pos: [0, 1.6, 0.15], color: 0x2d3436 },
    { kind: 'box', size: [length, 0.25, 2.2], pos: [0, 3.5, 1.1], color: 0x2f5d3a }, // green awning
    { kind: 'box', size: [length, 0.9, 0.12], pos: [0, 4.9, 0.06], color: 0x3a6b46 }, // name band
  ];
  const posts = Math.round(length / 6);
  for (let i = 0; i <= posts; i++) {
    const x = -length / 2 + (i * length) / posts;
    parts.push({ kind: 'box', size: [0.22, 3.4, 0.22], pos: [x, 1.7, 0.5], color: 0x2f5d3a });
    if (i < posts) parts.push({ kind: 'box', size: [2.4, 1.6, 0.1], pos: [x + length / posts / 2, 6.1, 0.05], color: PIKE_WINDOW }); // upper windows
  }
  // produce stalls in the open front: crates of colour (off the sidewalk, which is drivable)
  for (let i = 0; i < posts; i++) {
    const x = -length / 2 + ((i + 0.5) * length) / posts;
    parts.push({ kind: 'box', size: [3.6, 0.9, 0.6], pos: [x, 0.45, 0.35], color: [0xc0392b, 0xe67e22, 0x27ae60, 0xf1c40f][i % 4] });
  }
  return parts;
}

/** P14 landmarks (Downtown and Pike Place first), as `createP3Landmarks`: base on the nearest road. */
export function createP14Landmarks(enu: Enu, corridor?: Corridor, spawnY = 1): CompoundModelSpec[] {
  const j = enu.toLocal(PIKE_CORNER);
  const at = (yaw: number, m: number, side = 0): { x: number; z: number } => ({
    x: j.x + Math.sin(yaw) * m + Math.sin(yaw + Math.PI / 2) * side,
    z: j.z + Math.cos(yaw) * m + Math.cos(yaw + Math.PI / 2) * side,
  });
  const base = (p: { x: number; z: number }): number => (corridor ? corridor.nearestValidPose({ x: p.x, y: 0, z: p.z }).position.y - spawnY : 0);
  const corner = at(PIKE_STREET_YAW, -SIGN_BACK_M);
  // the arcade on the south-west side of Pike Place, its front towards the street (local +z = yaw PIKE_PLACE_YAW - 90 deg)
  const arcade = at(PIKE_PLACE_YAW, (ARCADE_FROM_M + ARCADE_TO_M) / 2, ARCADE_FRONT_M);
  const cornerParts = pikePlaceCornerParts(), arcadeParts = pikePlaceArcadeParts();
  return [
    {
      id: 'pike-place-corner', name: 'Pike Place Market', position: { x: corner.x, y: base(j), z: corner.z },
      rotationY: PIKE_STREET_YAW, excludeRadius: 12, parts: cornerParts, mergeByColor: true,
      ...litPanes('pike-place-corner', panesOnWindows(cornerParts, PIKE_WINDOW)),
    },
    {
      id: 'pike-place-arcade', name: 'Pike Place Market', position: { x: arcade.x, y: base(arcade), z: arcade.z },
      rotationY: PIKE_PLACE_YAW - Math.PI / 2, excludeRadius: 0, parts: arcadeParts, mergeByColor: true,
      ...litPanes('pike-place-arcade', panesOnWindows(arcadeParts, PIKE_WINDOW)),
    },
  ];
}

// P14-F2-T1: SeaTac terminal. From the road data (2026-12-29): Air Cargo Road runs along the terminal's front, Departures
// Drive (the drop-off) just east of it; both bend round the parking garage, which stands inside the bend.
const SEATAC_FRONT: readonly [number, number][] = [
  [47.444792, -122.300512], [47.444559, -122.300888], [47.444341, -122.30122], [47.444152, -122.30151], [47.443989, -122.301755], [47.443729, -122.301942],
  [47.443441, -122.301933], [47.443188, -122.30173], [47.442954, -122.301376], [47.442721, -122.301021], [47.442487, -122.300667], [47.442254, -122.300313],
];
const SEATAC_DROPOFF: readonly [number, number][] = [
  [47.444684, -122.300486], [47.44444, -122.300855], [47.444248, -122.301146], [47.444086, -122.301394], [47.443906, -122.301633], [47.443646, -122.30175],
  [47.443372, -122.301672], [47.443126, -122.301383], [47.442926, -122.301097], [47.442761, -122.300859], [47.442545, -122.300547], [47.442438, -122.300392],
];
const SEATAC_GARAGE: LatLon = { lat: 47.4435, lon: -122.299 }; // the middle of the garage, inside the bend
/** Height of the canopy's underside over the road below it (m); the plan asks for at least 5. */
export const SEATAC_CANOPY_CLEAR_M = 6.5;
const SEATAC_FRONT_OFF_M = 6.5; // glass front, from the middle of Air Cargo Road (half width 3.5 + 3 m of curb)

/** The SeaTac terminal (glass front, hall, canopy over the drop-off) and its parking garage, as `createP3Landmarks`. */
export function createSeatacTerminal(enu: Enu, corridor?: Corridor, spawnY = 1): CompoundModelSpec[] {
  const front = SEATAC_FRONT.map(([lat, lon]) => enu.toLocal({ lat, lon }));
  const drop = SEATAC_DROPOFF.map(([lat, lon]) => enu.toLocal({ lat, lon }));
  const garage = enu.toLocal(SEATAC_GARAGE);
  const ground = (x: number, z: number): number => (corridor ? corridor.nearestValidPose({ x, y: 0, z }).position.y - spawnY : 0);
  const mid = front[Math.floor(front.length / 2)];
  const baseY = ground(mid.x, mid.z);
  const toDrop = (x: number, z: number): number => Math.min(...drop.slice(1).map((b, k) => {
    const a = drop[k], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
  }));
  // the terminal model's origin: 30 m behind the middle of its front
  const segs = front.slice(1).map((b, k) => {
    const a = front[k], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    let nx = dz, nz = -dx; // away from the garage
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (nx * (mx - garage.x) + nz * (mz - garage.z) < 0) { nx = -nx; nz = -nz; }
    return { mx, mz, L, nx, nz, yaw: Math.atan2(-dz, dx), y: (a.y + b.y) / 2 };
  });
  const s0 = segs[Math.floor(segs.length / 2)];
  const origin = { x: s0.mx + s0.nx * 36, z: s0.mz + s0.nz * 36 };
  const parts: PartSpec[] = [];
  const panes: PartSpec[] = []; // P14-F5-T9: the windows of the glass front, bays of 4 m on 4 floors over the doors
  const at = (s: (typeof segs)[number], off: number): [number, number] => [s.mx + s.nx * off - origin.x, s.mz + s.nz * off - origin.z];
  for (const s of segs) {
    const L = s.L + 1.2;
    const road = ground(s.mx, s.mz) - baseY; // the road at the front, relative to the base
    const [gx, gz] = at(s, SEATAC_FRONT_OFF_M + 0.6);
    parts.push({ kind: 'box', size: [L, 17, 1.2], pos: [gx, road + 8.5, gz], rot: [0, s.yaw, 0], color: 0x5f7f96 }); // glass front
    parts.push({ kind: 'box', size: [L, 0.5, 1.6], pos: [gx, road + 3.2, gz], rot: [0, s.yaw, 0], color: 0xdfe3e8 }); // door head
    const bays = Math.floor(s.L / 4), [fx, fz] = at(s, SEATAC_FRONT_OFF_M - 0.03);
    for (let b = 0; b < bays; b++) for (let f = 0; f < 4; f++) {
      const along = (b + 0.5 - bays / 2) * 4;
      panes.push({ kind: 'box', size: [3, 2, 0.04], pos: [fx + Math.cos(s.yaw) * along, road + 5.4 + f * 3.2, fz - Math.sin(s.yaw) * along], rot: [0, s.yaw, 0], color: LIT_WINDOW_COLOR });
    }
    const [hx, hz] = at(s, SEATAC_FRONT_OFF_M + 1.2 + 22);
    parts.push({ kind: 'box', size: [L, 16, 44], pos: [hx, road + 7, hz], rot: [0, s.yaw, 0], color: 0xd9dde2 }); // hall, 1 m into the ground
    const [rx, rz] = at(s, SEATAC_FRONT_OFF_M + 1.2 + 20);
    parts.push({ kind: 'box', size: [L + 0.4, 1.2, 50], pos: [rx, road + 17.6, rz], rot: [0, s.yaw, 0], color: 0xf0f2f4 }); // roof, overhanging the glass
    // the canopy: from the glass front over Air Cargo Road and the drop-off lanes, SEATAC_CANOPY_CLEAR_M over the road
    const reach = toDrop(s.mx, s.mz) + 5.5; // past the far edge of Departures Drive (half width 3.5, 2 m more)
    const w = SEATAC_FRONT_OFF_M + reach;
    // the highest road under the canopy (Arrivals Drive next to it lies 2 m higher)
    let top = road;
    if (corridor) {
      for (let off = SEATAC_FRONT_OFF_M + 1; off >= SEATAC_FRONT_OFF_M - w - 2; off -= 1) for (const along of [-0.6, 0, 0.6]) {
        const x = s.mx + s.nx * off + Math.cos(s.yaw) * along * L, z = s.mz + s.nz * off - Math.sin(s.yaw) * along * L;
        const h = corridor.surfaceHeight({ x, y: baseY + road + 40, z });
        if (h !== null) top = Math.max(top, h - baseY);
      }
    }
    const [cx, cz] = at(s, SEATAC_FRONT_OFF_M - w / 2);
    parts.push({ kind: 'box', size: [L, 0.7, w], pos: [cx, top + SEATAC_CANOPY_CLEAR_M + 0.35, cz], rot: [0, s.yaw, 0], color: 0xe8ecef });
    const [ex, ez] = at(s, SEATAC_FRONT_OFF_M - w + 0.3);
    parts.push({ kind: 'box', size: [L, 1.2, 0.6], pos: [ex, top + SEATAC_CANOPY_CLEAR_M + 0.6, ez], rot: [0, s.yaw, 0], color: 0x3f6f9a }); // edge band
    for (let i = -1; i <= 1; i += 2) { // mullions of the glass front
      const [mx, mz] = [gx + Math.cos(s.yaw) * i * (s.L / 4) + s.nx * -0.7, gz - Math.sin(s.yaw) * i * (s.L / 4) + s.nz * -0.7];
      parts.push({ kind: 'box', size: [0.3, 17, 0.3], pos: [mx, road + 8.5, mz], rot: [0, s.yaw, 0], color: 0xdfe3e8 });
    }
  }
  // garage: 8 levels inside the bend, bands of concrete and dark openings
  const gParts: PartSpec[] = [{ kind: 'box', size: [190, 1, 150], pos: [0, 24.5, 0], color: 0xb9bcbf }];
  for (let lv = 0; lv < 8; lv++) {
    gParts.push({ kind: 'box', size: [190, 1.6, 150], pos: [0, lv * 3 + 0.8 - 1, 0], color: 0xc4c7ca });
    gParts.push({ kind: 'box', size: [189, 1.4, 149], pos: [0, lv * 3 + 2.3 - 1, 0], color: 0x3a3d40 });
  }
  return [
    { id: 'seatac-terminal', name: 'SeaTac Airport', position: { x: origin.x, y: baseY, z: origin.z }, excludeRadius: 70, parts, mergeByColor: true, ...litPanes('seatac-terminal', panes) },
    { id: 'seatac-garage', name: 'SeaTac Airport', position: { x: garage.x, y: ground(garage.x, garage.z), z: garage.z }, excludeRadius: 85, parts: gParts, mergeByColor: true },
  ];
}

// P14-F3-T1: Paradise. Outlines from OSM (Washington extract, read on the PC 2026-12-29; inbox 2026-12-31): lat, lon.
const PARADISE_PLACES: readonly { id: string; name: string; levels: number; wall: number; ring: readonly [number, number][] }[] = [
  {
    id: 'paradise-inn', name: 'Paradise Inn', levels: 3, wall: 0x6e4b2f, // way 122743040
    ring: [
      [46.7869275, -121.7339988], [46.7869556, -121.7340555], [46.7866529, -121.7343751], [46.7865321, -121.734131], [46.7867276, -121.7339247], [46.7865671, -121.7336005],
      [46.786596, -121.73357], [46.7866296, -121.7335346], [46.786682, -121.7334792], [46.7868347, -121.7337876], [46.7871361, -121.7334693], [46.7872366, -121.7336724],
    ],
  },
  {
    id: 'paradise-inn-annex', name: 'Paradise Inn', levels: 6, wall: 0x74523a, // way 122743038
    ring: [[46.786551, -121.7335845], [46.7865059, -121.733497], [46.7865396, -121.73346], [46.7864884, -121.7333607], [46.7861706, -121.7337101], [46.7862669, -121.7338968]],
  },
  {
    id: 'paradise-visitor-center', name: 'Jackson Visitor Center', levels: 2, wall: 0x7a6a58, // way 180649580
    ring: [[46.7858975, -121.7371237], [46.7860163, -121.7364535], [46.7859933, -121.7364448], [46.7859384, -121.7364241], [46.785848, -121.7363899], [46.7857516, -121.7369338], [46.7857292, -121.7370601]],
  },
  {
    id: 'paradise-ranger-station', name: 'Paradise Ranger Station', levels: 2, wall: 0x6a5a48, // way 301305099
    ring: [[46.7862152, -121.7353229], [46.7861353, -121.7353608], [46.786143, -121.7353955], [46.7861521, -121.7354365], [46.786232, -121.7353986], [46.7862238, -121.7353618]],
  },
  {
    id: 'paradise-climbing-center', name: 'Climbing Information Center', levels: 2, wall: 0x5d4a3a, // way 100309379
    ring: [[46.7864354, -121.7355788], [46.7864421, -121.7355201], [46.7864711, -121.7352629], [46.7865643, -121.7352853], [46.7865286, -121.7356012]],
  },
];
/** The snow on the roofs at Paradise: the snow colour of the terrain (`engine/scenery/far.ts`). */
export const PARADISE_SNOW = 0xf4f7fc;
const PARADISE_CELL_M = 1.5; // the outlines are filled with cells of this size, a small building with smaller ones
const PARADISE_FLOOR_M = 3.2;
const PARADISE_ROOF_PITCH = 0.73; // a steep roof (36 degrees): this much up per metre in from the eaves...
const PARADISE_ROOF_STEPS = 4; // ...for at most this many cells
const PARADISE_FOOT_M = 8; // walls go this far under the base: the ground falls away from the road

/**
 * Paradise Inn, its annex, the Jackson Visitor Center, the ranger station and the climbing centre on their OSM
 * outlines, as `createP3Landmarks` (base on the nearest road). An outline is filled with cells along its longest
 * side; the roof steps up from the eaves inwards, in the colour of snow.
 */
export function createParadise(enu: Enu, corridor?: Corridor, spawnY = 1): CompoundModelSpec[] {
  return PARADISE_PLACES.map((place) => {
    const pts = place.ring.map(([lat, lon]) => enu.toLocal({ lat, lon }));
    const cx = pts.reduce((a, q) => a + q.x, 0) / pts.length, cz = pts.reduce((a, q) => a + q.z, 0) / pts.length;
    // u along the longest side, v across
    let ux = 1, uz = 0, longest = 0;
    pts.forEach((a, k) => {
      const b = pts[(k + 1) % pts.length], L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L > longest) { longest = L; ux = (b.x - a.x) / L; uz = (b.z - a.z) / L; }
    });
    const yaw = Math.atan2(-uz, ux);
    const ring = pts.map((q) => [(q.x - cx) * ux + (q.z - cz) * uz, -(q.x - cx) * uz + (q.z - cz) * ux]);
    const inside = (u: number, v: number): boolean => {
      let odd = false;
      for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
        const [au, av] = ring[k], [bu, bv] = ring[j];
        if ((av > v) !== (bv > v) && u < au + ((v - av) / (bv - av)) * (bu - au)) odd = !odd;
      }
      return odd;
    };
    const toEdge = (u: number, v: number): number => Math.min(...ring.map(([au, av], k) => {
      const [bu, bv] = ring[(k + 1) % ring.length], du = bu - au, dv = bv - av;
      const t = Math.max(0, Math.min(1, ((u - au) * du + (v - av) * dv) / (du * du + dv * dv)));
      return Math.hypot(u - au - t * du, v - av - t * dv);
    }));
    const us = ring.map((q) => q[0]), vs = ring.map((q) => q[1]);
    const C = Math.min(PARADISE_CELL_M, Math.max(0.7, (Math.max(...vs) - Math.min(...vs)) / 8));
    const u0 = Math.floor(Math.min(...us) / C), u1 = Math.ceil(Math.max(...us) / C), v0 = Math.floor(Math.min(...vs) / C), v1 = Math.ceil(Math.max(...vs) / C);
    const H = place.levels * PARADISE_FLOOR_M;
    const parts: PartSpec[] = [];
    const box = (ua: number, ub: number, v: number, yLow: number, yHigh: number, color: number): void => {
      const u = ((ua + ub) / 2) * C, w = (v + 0.5) * C; // model space: the world's axes, the part turned by yaw
      parts.push({ kind: 'box', size: [(ub - ua) * C, yHigh - yLow, C], pos: [u * ux - w * uz, (yLow + yHigh) / 2, u * uz + w * ux], rot: [0, yaw, 0], color });
    };
    for (let v = v0; v < v1; v++) {
      // per cell of the row: -1 outside, else how many roof steps it carries
      const row: number[] = [];
      for (let u = u0; u < u1; u++) {
        const mu = (u + 0.5) * C, mv = (v + 0.5) * C;
        row.push(inside(mu, mv) ? Math.min(PARADISE_ROOF_STEPS, Math.floor(toEdge(mu, mv) / C)) : -1);
      }
      for (let a = 0; a < row.length; a++) {
        if (row[a] < 0) continue;
        let b = a;
        while (b < row.length && row[b] >= 0) b++;
        box(u0 + a, u0 + b, v, -PARADISE_FOOT_M, H, place.wall);
        for (let k = a; k < b;) { // the roof: runs of cells of one height
          let e = k;
          while (e < b && row[e] === row[k]) e++;
          box(u0 + k, u0 + e, v, H, H + 0.5 + row[k] * C * PARADISE_ROOF_PITCH, PARADISE_SNOW);
          k = e;
        }
        a = b;
      }
    }
    // P14-F5-T9: windows on the outer faces of the cells, every second cell, on every floor
    const panes: PartSpec[] = [];
    const filled = (u: number, v: number): boolean => inside((u + 0.5) * C, (v + 0.5) * C);
    const pane = (u: number, w: number, y: number, alongU: boolean): void => {
      panes.push({ kind: 'box', size: alongU ? [C * 0.7, 1.3, 0.04] : [0.04, 1.3, C * 0.7], pos: [u * ux - w * uz, y, u * uz + w * ux], rot: [0, yaw, 0], color: LIT_WINDOW_COLOR });
    };
    for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) {
      if (!filled(u, v)) continue;
      for (let f = 0; f < place.levels; f++) {
        const y = f * PARADISE_FLOOR_M + 1.8;
        if ((u - u0) % 2 === 0) {
          if (!filled(u, v - 1)) pane((u + 0.5) * C, v * C - 0.03, y, true);
          if (!filled(u, v + 1)) pane((u + 0.5) * C, (v + 1) * C + 0.03, y, true);
        }
        if ((v - v0) % 2 === 0) {
          if (!filled(u - 1, v)) pane(u * C - 0.03, (v + 0.5) * C, y, false);
          if (!filled(u + 1, v)) pane((u + 1) * C + 0.03, (v + 0.5) * C, y, false);
        }
      }
    }
    const base = corridor ? corridor.nearestValidPose({ x: cx, y: 0, z: cz }).position.y - spawnY : 0;
    const reach = Math.max(...pts.map((q) => Math.hypot(q.x - cx, q.z - cz)));
    return { id: place.id, name: place.name, position: { x: cx, y: base, z: cz }, excludeRadius: Math.ceil(reach) + 2, parts, mergeByColor: true, ...litPanes(place.id, panes) };
  });
}

/** Half the width (m) of the strip kept free of trees between the nearest road and a Paradise building, at least. */
const PARADISE_SIGHT_M = 12;

/**
 * P14-F5-T8: where no tree may stand, so that the Paradise buildings can be seen from the road: for each model the
 * strip from the nearest road to its middle, as wide as the building. `models` are those of `createParadise`.
 */
export function paradiseSight(models: readonly CompoundModelSpec[], corridor: Corridor): (x: number, z: number) => boolean {
  const lines = models.map((m) => {
    const a = corridor.nearestValidPose({ x: m.position.x, y: 0, z: m.position.z }).position;
    const dx = m.position.x - a.x, dz = m.position.z - a.z;
    return { ax: a.x, az: a.z, dx, dz, len2: dx * dx + dz * dz, half: Math.max(PARADISE_SIGHT_M, m.excludeRadius) };
  });
  return (x, z) => lines.some((l) => {
    const k = l.len2 > 0 ? Math.max(0, Math.min(1, ((x - l.ax) * l.dx + (z - l.az) * l.dz) / l.len2)) : 0;
    return Math.hypot(x - l.ax - k * l.dx, z - l.az - k * l.dz) <= l.half;
  });
}
