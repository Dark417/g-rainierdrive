// Tasks P2-11: Seattle landmarks (Space Needle, Seattle Great Wheel, SeaTac ATC Tower).
// Game-layer position & shape definitions only (no three.js import); engine/scenery/parts builds the meshes.
import type { Enu, LatLon } from '../../engine/geo';
import type { CompoundModelSpec, PartSpec } from '../../engine/scenery';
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
  { id: 'great-wheel', name: 'Seattle Great Wheel', latLon: { lat: 47.6062, lon: -122.3425 }, fixedBaseY: 2, rotationY: -0.35, excludeRadius: 34 },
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

/** Seattle Great Wheel: 53 m diameter rim, spokes, gondolas, and A-frame supports on Pier 57. */
export function greatWheelParts(): PartSpec[] {
  const radius = 26.5; // 53 m diameter
  const hubY = 30.5;
  const parts: PartSpec[] = [
    // Pier 57 deck platform
    { kind: 'box', size: [34, 3, 24], pos: [0, 1.5, 0], color: 0x8a7a6a },
    // Outer & inner structural wheel rims
    { kind: 'torus', radius, tube: 1.1, radialSegments: 10, tubularSegments: 36, pos: [0, hubY, 0], color: 0xf2f4f7 },
    { kind: 'torus', radius: 21.5, tube: 0.6, radialSegments: 8, tubularSegments: 36, pos: [0, hubY, 0], color: 0xd5dce3 },
    // Central hub axle
    { kind: 'cylinder', rTop: 2.3, rBottom: 2.3, height: 6.5, segments: 16, pos: [0, hubY, 0], rot: [Math.PI / 2, 0, 0], color: 0xe0e4e8 },
  ];

  // 6 diameter spokes (12 radii)
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 6;
    parts.push({
      kind: 'cylinder',
      rTop: 0.35,
      rBottom: 0.35,
      height: radius * 2 - 1,
      segments: 8,
      pos: [0, hubY, 0],
      rot: [0, 0, angle],
      color: 0xe4e8ec,
    });
  }

  // 12 passenger gondolas spaced around the 53 m rim
  for (let i = 0; i < 12; i++) {
    const angle = (i * 2 * Math.PI) / 12;
    parts.push({
      kind: 'box',
      size: [2.2, 2.4, 2.2],
      pos: [radius * Math.cos(angle), hubY + radius * Math.sin(angle), 0],
      color: 0xd8e8f5,
    });
  }

  // A-frame support legs on both sides of the wheel
  for (const zSide of [-1, 1]) {
    const hubPt: [number, number, number] = [0, hubY, zSide * 3.0];
    parts.push(strut([-12, 3, zSide * 5.2], hubPt, 1.1, 0.85, 0xb0b8c0, 8));
    parts.push(strut([12, 3, zSide * 5.2], hubPt, 1.1, 0.85, 0xb0b8c0, 8));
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
