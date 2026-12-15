// P3 acceptance (headless): camera zoom, 4 teleport points on real roads, intersection & highway exit signs,
// landmark overhead labels, and help/hide-UI state (Roadmap P3; Requirements F1.5, F3.4, F4.5, F6.4-F6.6, F7.1-F7.2).
// Locked for implementers.
import { describe, expect, it } from 'vitest';
import { createChaseCamera } from '../../../src/engine/render';
import {
  LANDMARK_LABELS,
  TELEPORTS,
  cityWorld,
  createUiState,
  extractRoadSigns,
  nearbySigns,
  type TeleportId,
} from '../../../src/games/rainier-drive';

describe('P3 camera zoom (F3.4)', () => {
  it('zooms in closer and zooms out to city overview (~30 m high), clamped within bounds', () => {
    const cam = createChaseCamera({ distance: 12, height: 8, positionLag: 0, recenterDelay: 2, recenterTime: 1 });
    const target = {
      pose: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      speed: 0, heading: 0, upright: 1, onGround: true, wheelContacts: 4,
    };
    cam.update(target, 0.016);
    const baseY = (cam.camera as { position: { y: number } }).position.y;
    expect(baseY).toBeCloseTo(8, 1);

    // Zoom in
    for (let i = 0; i < 15; i++) cam.zoom(-0.2);
    cam.update(target, 0.016);
    const closeY = (cam.camera as { position: { y: number } }).position.y;
    expect(closeY).toBeLessThan(baseY * 0.65);
    expect(closeY).toBeGreaterThan(2.5);

    // Zoom out to city overview (~30 m high)
    for (let i = 0; i < 40; i++) cam.zoom(0.25);
    cam.update(target, 0.016);
    const farY = (cam.camera as { position: { y: number } }).position.y;
    expect(farY).toBeGreaterThanOrEqual(26);
    expect(farY).toBeLessThanOrEqual(36);
  });
});

describe('P3 teleport points & signs (F6.4, F7.1, F7.2)', () => {
  const REQUIRED_SPOTS: TeleportId[] = ['spaceNeedle', 'pikePlace', 'stadiums', 'seatac'];

  it('has all four launch teleport spots landing cleanly inside the city road corridor', () => {
    const { enu, corridor } = cityWorld();
    for (const id of REQUIRED_SPOTS) {
      const ll = TELEPORTS[id];
      expect(ll, `TELEPORTS.${id} missing`).toBeDefined();
      const pose = corridor.nearestValidPose(enu.toLocal(ll));
      expect(corridor.contains(pose.position, 0.5), `${id} pose outside corridor`).toBe(true);
    }
  });

  it('extracts readable intersection street signs and highway exit signs, with signs near every teleport spot', () => {
    const { enu, graph, corridor } = cityWorld();
    const signs = extractRoadSigns(graph);
    const streets = signs.filter((s) => s.kind === 'street');
    const exits = signs.filter((s) => s.kind === 'exit');
    expect(streets.length).toBeGreaterThan(50);
    expect(exits.length).toBeGreaterThan(10);

    for (const id of REQUIRED_SPOTS) {
      const pose = corridor.nearestValidPose(enu.toLocal(TELEPORTS[id]));
      const near = nearbySigns(signs, pose.position, 250);
      expect(near.length, `expected at least 1 readable sign within 250 m of ${id}`).toBeGreaterThanOrEqual(1);
      expect(near.some((s) => s.text.trim().length >= 3)).toBe(true);
    }
  });
});

describe('P3 landmark overhead labels & UI controls (F1.5, F4.5, F6.5, F6.6)', () => {
  it('defines overhead labels for key Seattle landmarks including Space Needle, Pike Place, Stadiums, SeaTac', () => {
    const names = LANDMARK_LABELS.map((l) => l.name);
    for (const expected of ['Space Needle', 'Seattle Great Wheel', 'Pike Place Market', 'Lumen Field', 'SeaTac Airport']) {
      expect(names).toContain(expected);
    }
    for (const l of LANDMARK_LABELS) {
      expect(l.labelHeightM).toBeGreaterThan(10);
      expect(Number.isFinite(l.lat + l.lon)).toBe(true);
    }
  });

  it('toggles help overlay, teleport menu, and hide-UI cleanly without conflicts', () => {
    const ui = createUiState();
    expect(ui.snapshot()).toEqual({ hidden: false, helpOpen: false, teleportOpen: false });
    ui.toggleHelp();
    expect(ui.snapshot().helpOpen).toBe(true);
    ui.toggleTeleport();
    expect(ui.snapshot().teleportOpen).toBe(true);
    expect(ui.snapshot().helpOpen).toBe(false);
    ui.toggleHidden();
    expect(ui.snapshot()).toEqual({ hidden: true, helpOpen: false, teleportOpen: false });
    ui.toggleHidden();
    expect(ui.snapshot().hidden).toBe(false);
  });
});
