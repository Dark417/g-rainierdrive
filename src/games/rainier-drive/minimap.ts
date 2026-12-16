// Task P2-M: the minimap (bottom left, follows the car, nose up) and the big map (M, north up, pan and zoom).
// Maths and road selection are pure (tested without a DOM); the canvas drawing is a thin layer on top.
// World axes: x = east, z = south; heading 0 = north (-z), clockwise positive.
import { intoCar, type LatLon, type Scene } from '../../engine/core';
import { createEnu } from '../../engine/geo';
import type { Vec3 } from '../../engine/sim';
import type { VehicleState } from '../../engine/vehicle';
import type { RoadEdge, RoadGraph } from '../../engine/world';
import { LABEL_DX, MAP_LANDMARKS, createLandmarkCard, layoutMarkers, markerAt, type MapLandmark, type MapMarker } from './map-landmarks';
import { searchPlaces, type PlaceEntry } from './places';
import { ORIGIN } from './roads';
import { sceneHasTeleport, teleportToTarget } from './teleport-menu';

/** A map window: the world point `(cx, cz)` sits in the middle of a `w` x `h` px area, `scale` px per metre, `heading` points up. */
export interface MapView { cx: number; cz: number; scale: number; heading: number; w: number; h: number }

/** World (x, z) to pixels of the map area. A point ahead of `heading` lands straight above the centre. */
export function worldToMap(v: MapView, x: number, z: number): { x: number; y: number } {
  const dx = x - v.cx, dz = z - v.cz;
  const s = Math.sin(v.heading), c = Math.cos(v.heading);
  return { x: v.w / 2 + (dx * c + dz * s) * v.scale, y: v.h / 2 - (dx * s - dz * c) * v.scale };
}

/** Pixels of the map area back to world (x, z); the inverse of `worldToMap`. */
export function mapToWorld(v: MapView, px: number, py: number): { x: number; z: number } {
  const a = (px - v.w / 2) / v.scale, b = -(py - v.h / 2) / v.scale;
  const s = Math.sin(v.heading), c = Math.cos(v.heading);
  return { x: v.cx + a * c + b * s, z: v.cz + a * s - b * c };
}

/** Width in metres of the minimap at each zoom level (0 = farthest, 4 = closest). */
export const ZOOM_WIDTHS = [5000, 2500, 1200, 600, 300];
export const MAX_ZOOM = ZOOM_WIDTHS.length - 1;

/** Road tiers: 0 motorway, 1 trunk and primary, 2 secondary and tertiary, 3 everything else. Links share their road's tier. */
export function roadTier(highway: string): number {
  switch (highway.replace(/_link$/, '')) {
    case 'motorway': return 0;
    case 'trunk': case 'primary': return 1;
    case 'secondary': case 'tertiary': return 2;
    default: return 3;
  }
}

/** The highest tier number (the dimmest road class) drawn when `widthM` metres fit across the view: wide views show main roads only. */
export function maxTier(widthM: number): number {
  return widthM > 2000 ? 1 : widthM > 800 ? 2 : 3;
}

/** Edges bucketed by tier with their bounding boxes. */
export interface MapIndex {
  tiers: { edge: RoadEdge; minX: number; maxX: number; minZ: number; maxZ: number }[][];
  /** Bounding box of every edge. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function buildMapIndex(graph: RoadGraph): MapIndex {
  const tiers: MapIndex['tiers'] = [[], [], [], []];
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const edge of graph.edges) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of edge.points) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    if (minX === Infinity) continue;
    tiers[roadTier(edge.highway)].push({ edge, minX, maxX, minZ, maxZ });
    bounds.minX = Math.min(bounds.minX, minX); bounds.maxX = Math.max(bounds.maxX, maxX);
    bounds.minZ = Math.min(bounds.minZ, minZ); bounds.maxZ = Math.max(bounds.maxZ, maxZ);
  }
  return { tiers, bounds };
}

/**
 * Edges of tier <= `tierLimit` whose bounding box meets the box `[minX, maxX] x [minZ, maxZ]`, dimmest tier first
 * (draw order). Judged by the box, so an edge that crosses the view with both ends outside is kept.
 */
export function edgesInView(index: MapIndex, box: { minX: number; maxX: number; minZ: number; maxZ: number }, tierLimit: number): RoadEdge[] {
  const out: RoadEdge[] = [];
  for (let t = Math.min(tierLimit, index.tiers.length - 1); t >= 0; t--) {
    for (const e of index.tiers[t]) if (e.maxX >= box.minX && e.minX <= box.maxX && e.maxZ >= box.minZ && e.minZ <= box.maxZ) out.push(e.edge);
  }
  return out;
}

/** The world box that surely covers a view (its circumscribed circle), for `edgesInView`. */
export function viewBox(v: MapView): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const r = Math.hypot(v.w, v.h) / 2 / v.scale;
  return { minX: v.cx - r, maxX: v.cx + r, minZ: v.cz - r, maxZ: v.cz + r };
}

// ---- drawing ----

const MINI_SIZE = 220;
const PANEL = 'rgba(11, 15, 21, 0.78)';
const BORDER = 'rgba(255, 255, 255, 0.38)';
const LOOP_COLOR = '#2fd3ff';
const POI_COLOR = '#ff5c7a';
const LANDMARK_COLOR = '#ffd166';
const LABEL_FONT = '600 13px system-ui, sans-serif';
const STYLE: { color: string; width: number }[] = [
  { color: '#ffb02e', width: 4.5 },
  { color: '#d9dde3', width: 3.2 },
  { color: '#8a929d', width: 2 },
  { color: '#4d5560', width: 1.2 },
];
const TELEPORT_NAMES: Record<string, string> = {
  spaceNeedle: 'Space Needle',
  pikePlace: 'Pike Place',
  stadiums: 'Stadiums',
  seatac: 'SeaTac',
  i5: 'I-5',
  paradise: 'Mt. Rainier Paradise',
  tacoma: 'Tacoma',
  bellevue: 'Bellevue',
  olympia: 'Olympia',
  spokane: 'Spokane',
  bellingham: 'Bellingham',
  leavenworth: 'Leavenworth',
  mtBaker: 'Mt. Baker',
  olympic: 'Olympic NP',
  portland: 'Portland',
  mtHood: 'Mt. Hood',
  columbiaGorge: 'Columbia Gorge',
  cannonBeach: 'Cannon Beach',
  bend: 'Bend',
  craterLake: 'Crater Lake',
  eugene: 'Eugene',
};
const ZOOM_KEY = 'rd.mapzoom';
const DEFAULT_ZOOM = 3;

/** A teleport destination, or a landmark with a card (P10-F9-T2). */
interface Poi { name: string; x: number; z: number; landmark?: MapLandmark }

function strokePolyline(ctx: CanvasRenderingContext2D, pts: Vec3[], v: MapView): void {
  ctx.beginPath();
  let lx = NaN, ly = NaN;
  for (let i = 0; i < pts.length; i++) {
    const p = worldToMap(v, pts[i].x, pts[i].z);
    if (i > 0 && i < pts.length - 1 && Math.abs(p.x - lx) + Math.abs(p.y - ly) < 1.5) continue; // sub-pixel steps add nothing
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    lx = p.x; ly = p.y;
  }
  ctx.stroke();
}

function drawRoads(ctx: CanvasRenderingContext2D, index: MapIndex, loop: Vec3[], v: MapView, widthM: number): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Lines thin out when the view is wide, so a whole-network map is not a smear.
  const k = Math.min(1.2, Math.max(0.6, Math.pow(600 / widthM, 0.35)));
  const edges = edgesInView(index, viewBox(v), maxTier(widthM));
  // Same colour and width in one run would save state changes; edges arrive grouped by tier, which is enough.
  for (const e of edges) {
    const st = STYLE[roadTier(e.highway)];
    ctx.strokeStyle = e.highway.startsWith('motorway') ? STYLE[0].color : st.color;
    ctx.lineWidth = st.width * k;
    strokePolyline(ctx, e.points, v);
  }
  if (loop.length > 1) {
    ctx.strokeStyle = LOOP_COLOR;
    ctx.lineWidth = 2.2 * k;
    strokePolyline(ctx, loop, v);
  }
}

/** A round dot for a destination, a diamond for a landmark. */
function drawPoi(ctx: CanvasRenderingContext2D, p: { x: number; y: number }, name: string | null, landmark: boolean): void {
  ctx.beginPath();
  if (landmark) {
    for (const [dx, dy] of [[0, -6.5], [6.5, 0], [0, 6.5], [-6.5, 0]]) ctx.lineTo(p.x + dx, p.y + dy);
    ctx.closePath();
  } else ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = landmark ? LANDMARK_COLOR : POI_COLOR;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  if (name) {
    ctx.font = LABEL_FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(11, 15, 21, 0.9)';
    ctx.strokeText(name, p.x + LABEL_DX, p.y);
    ctx.fillStyle = '#fff';
    ctx.fillText(name, p.x + LABEL_DX, p.y);
  }
}

/** The car as an arrow at `at`, turned by `angle` radians clockwise from up. */
function drawArrow(ctx: CanvasRenderingContext2D, at: { x: number; y: number }, angle: number, r: number): void {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.72, r * 0.85);
  ctx.lineTo(0, r * 0.42);
  ctx.lineTo(-r * 0.72, r * 0.85);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#0b0f14';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
}

function roundedPath(ctx: CanvasRenderingContext2D, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, w - 1, h - 1, r);
}

/** Sizes a canvas for `w` x `h` CSS px at the device pixel ratio and returns its context in CSS px units. */
function fitCanvas(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
  return ctx;
}

export interface MapWidget {
  /** Once per rendered frame. */
  update(state: VehicleState): void;
  /** `view`, only while the big map is open: the place in its middle and metres per px (north up). */
  state(): { open: boolean; zoom: number; view?: { lat: number; lon: number; mPerPx: number } };
  /** Keys the widget handles; they must not take the autopilot's wheel. */
  ownsKey(code: string): boolean;
  searchPlaces?(query: string): PlaceEntry[];
  teleportToPlace?(query: string): boolean;
}

/** A press on the big map that moved at most this many px is a click, not a drag. */
const CLICK_PX = 4;

const KEYS_IN = new Set(['Equal', 'NumpadAdd']);
const KEYS_OUT = new Set(['Minus', 'NumpadSubtract']);
const OWNED = new Set([...KEYS_IN, ...KEYS_OUT, 'KeyM', 'Escape']);

/** The map widgets of a scene, or null when the scene has no road network (the physics scene). */
export function createMap(
  scene: Scene,
  game: { routes: Record<string, LatLon[]>; teleports: Record<string, LatLon> },
  onAfterTeleport?: () => void,
): MapWidget | null {
  const { roads, toLocal } = scene;
  if (!roads || !toLocal) return null;
  const index = buildMapIndex(roads);
  const loop = (game.routes.loop ?? []).map((p) => toLocal(p));
  const destinations: Poi[] = Object.entries(game.teleports).filter(([k]) => sceneHasTeleport(scene, k)).map(([k, ll]) => {
    const p = toLocal(ll);
    return { name: TELEPORT_NAMES[k] ?? k, x: p.x, z: p.z };
  });

  let zoom = DEFAULT_ZOOM;
  try {
    const z = Number(localStorage.getItem(ZOOM_KEY));
    if (localStorage.getItem(ZOOM_KEY) !== null && Number.isInteger(z) && z >= 0 && z <= MAX_ZOOM) zoom = z;
  } catch { /* storage may be blocked */ }

  // Each map is a host <div id=...> with its canvas in a closed shadow root: the page keeps exactly one <canvas> (the 3D view) for scripts and tests that look for it.
  // A <slot> lets light-DOM city teleport buttons render over the bigmap canvas.
  const layer = (id: string, css: string, withSlot = false): { host: HTMLElement; canvas: HTMLCanvasElement } => {
    const host = document.createElement('div');
    host.id = id;
    host.style.cssText = css;
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    const root = host.attachShadow({ mode: 'closed' });
    root.appendChild(canvas);
    if (withSlot) root.appendChild(document.createElement('slot'));
    document.body.appendChild(host);
    return { host, canvas };
  };
  const { host: miniHost, canvas: mini } = layer('minimap', `position:fixed;left:12px;bottom:12px;width:${MINI_SIZE}px;height:${MINI_SIZE}px;z-index:5;pointer-events:none`);
  const { host: bigHost, canvas: big } = layer('bigmap', 'position:fixed;left:4vw;top:56px;width:92vw;height:calc(100vh - 76px);z-index:8;display:none;cursor:grab;touch-action:none', true);

  let open = false;
  // Big map view; north up. Opened fitted to the whole network.
  const bigView: MapView = { cx: 0, cz: 0, scale: 1, heading: 0, w: 1, h: 1 };
  let fitScale = 1;
  const bigSize = () => ({ w: Math.max(200, Math.round(window.innerWidth * 0.92)), h: Math.max(200, window.innerHeight - 76) });
  const fitBig = () => {
    const { w, h } = bigSize();
    const b = index.bounds;
    const bw = Math.max(1, b.maxX - b.minX), bh = Math.max(1, b.maxZ - b.minZ);
    fitScale = Math.min(w / bw, h / bh) * 0.9;
    Object.assign(bigView, { cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2, scale: fitScale, w, h });
  };
  const zoomBig = (factor: number, px = bigView.w / 2, py = bigView.h / 2) => {
    const before = mapToWorld(bigView, px, py);
    bigView.scale = Math.min(3, Math.max(fitScale * 0.5, bigView.scale * factor));
    const after = mapToWorld(bigView, px, py);
    bigView.cx += before.x - after.x;
    bigView.cz += before.z - after.z;
  };
  const setOpen = (on: boolean) => {
    if (on === open) return;
    open = on;
    card.hide();
    if (on) fitBig();
    bigHost.style.display = on ? 'block' : 'none';
    miniHost.style.display = on ? 'none' : 'block';
  };

  const enu = createEnu(ORIGIN);
  // A place is offered only when it lies inside this scene's road network (corridor = Seattle loop only).
  const COVER_MARGIN = 2000;
  const covered = (place: LatLon): boolean => {
    const p = toLocal({ lat: place.lat, lon: place.lon });
    const b = index.bounds;
    return p.x >= b.minX - COVER_MARGIN && p.x <= b.maxX + COVER_MARGIN && p.z >= b.minZ - COVER_MARGIN && p.z <= b.maxZ + COVER_MARGIN;
  };
  const runSearch = (query: string) => searchPlaces(query, roads, enu, 40).filter(covered).slice(0, 10);
  /** To the road nearest to `place`, however far that is, as `__rd.teleport(lat, lon)`. */
  const jumpToPlace = (place: LatLon): boolean => {
    if (!scene.constraint) return false;
    const pose = scene.constraint.nearestValidPose(toLocal({ lat: place.lat, lon: place.lon }), { planar: true });
    intoCar(scene);
    scene.active.spawn(pose);
    scene.refresh?.(); // car mesh, road name and signs follow at once, also while paused
    onAfterTeleport?.();
    setOpen(false);
    return true;
  };
  const teleportByQuery = (query: string): boolean => {
    const hits = runSearch(query);
    if (hits.length === 0) return false;
    return jumpToPlace(hits[0]);
  };

  // Landmarks with a card; a destination at the same place gives way. Order = who stays when the map is crowded.
  const landmarks: Poi[] = MAP_LANDMARKS.filter(covered).map((l) => {
    const p = toLocal(l);
    return { name: l.name, x: p.x, z: p.z, landmark: l };
  });
  const alone = destinations.filter((d) => !landmarks.some((l) => Math.hypot(l.x - d.x, l.z - d.z) < 700));
  const pois: Poi[] = [...landmarks.slice(0, 4), ...alone, ...landmarks.slice(4)];
  const card = createLandmarkCard((l) => jumpToPlace(l));
  let markers: MapMarker<Poi>[] = []; // of the map on screen, as last drawn
  const nameWidths = new Map<string, number>();
  const drawMarkers = (ctx: CanvasRenderingContext2D, v: MapView, names: boolean) => {
    const width = (name: string): number => {
      let w = nameWidths.get(name);
      if (w === undefined) {
        ctx.font = LABEL_FONT;
        nameWidths.set(name, (w = ctx.measureText(name).width));
      }
      return w;
    };
    markers = layoutMarkers(pois.map((item) => ({ item, ...worldToMap(v, item.x, item.z) })), v, names ? width : null);
    for (const m of markers) drawPoi(ctx, m, m.label ? m.item.name : null, !!m.item.landmark);
  };

  // Top overlay inside #bigmap: place-name search bar (P9-3, F10.7) + quick city buttons (P7-4)
  const topBar = document.createElement('div');
  topBar.style.cssText = 'position:absolute;left:14px;top:14px;right:64px;display:flex;flex-direction:column;gap:8px;z-index:2;pointer-events:none';

  const searchWrap = document.createElement('div');
  searchWrap.style.cssText = 'position:relative;max-width:340px;pointer-events:auto';
  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.dataset.mapSearch = '1';
  searchInput.placeholder = 'Search WA/OR city, landmark, or street…';
  searchInput.style.cssText =
    'width:100%;box-sizing:border-box;padding:6px 10px;background:rgba(14,19,28,0.94);color:#f2f5f8;' +
    'border:1px solid rgba(128,216,255,0.65);border-radius:6px;font:500 13px system-ui,sans-serif;outline:none';
  const resultsBox = document.createElement('div');
  resultsBox.dataset.mapResults = '1';
  resultsBox.style.cssText =
    'display:none;position:absolute;left:0;right:0;top:100%;margin-top:4px;max-height:220px;overflow-y:auto;' +
    'background:rgba(11,15,21,0.96);border:1px solid rgba(128,216,255,0.45);border-radius:6px;z-index:4';

  const renderResults = () => {
    const q = searchInput.value.trim();
    resultsBox.innerHTML = '';
    if (!q) {
      resultsBox.style.display = 'none';
      return;
    }
    const hits = runSearch(q);
    if (hits.length === 0) {
      resultsBox.style.display = 'none';
      return;
    }
    for (const h of hits) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.mapResult = h.id;
      btn.textContent = `${h.name} · ${h.state} (${h.kind})`;
      btn.style.cssText =
        'display:block;width:100%;text-align:left;padding:6px 10px;background:transparent;color:#f2f5f8;' +
        'border:0;border-bottom:1px solid rgba(255,255,255,0.08);cursor:pointer;font:500 12px system-ui,sans-serif';
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        searchInput.value = '';
        resultsBox.style.display = 'none';
        jumpToPlace(h);
      });
      resultsBox.appendChild(btn);
    }
    resultsBox.style.display = 'block';
  };
  searchInput.addEventListener('input', renderResults);
  searchInput.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter') {
      const q = searchInput.value.trim();
      if (q && teleportByQuery(q)) {
        searchInput.value = '';
        resultsBox.style.display = 'none';
      }
    } else if (ev.key === 'Escape') {
      searchInput.blur();
      setOpen(false);
    }
  });
  searchInput.addEventListener('mousedown', (ev) => ev.stopPropagation());
  searchWrap.appendChild(searchInput);
  searchWrap.appendChild(resultsBox);
  topBar.appendChild(searchWrap);

  const cityBar = document.createElement('div');
  cityBar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;pointer-events:auto';
  for (const id of Object.keys(game.teleports)) {
    if (id === 'i5' || !sceneHasTeleport(scene, id)) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.mapCity = id;
    btn.textContent = TELEPORT_NAMES[id] ?? id;
    btn.style.cssText =
      'padding:4px 9px;background:rgba(14,19,28,0.88);color:#f2f5f8;border:1px solid rgba(128,216,255,0.45);' +
      'border-radius:5px;cursor:pointer;font:600 12px system-ui,sans-serif';
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (teleportToTarget(scene, id, game.teleports)) {
        onAfterTeleport?.();
      }
      setOpen(false);
    });
    cityBar.appendChild(btn);
  }
  topBar.appendChild(cityBar);
  bigHost.appendChild(topBar);

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.code !== 'Escape') return;
    if (e.ctrlKey || e.altKey || e.metaKey || !OWNED.has(e.code)) return;
    if (e.code === 'KeyM') { if (!e.repeat) setOpen(!open); return; }
    if (e.code === 'Escape') { if (card.open()) card.hide(); else setOpen(false); return; }
    const dir = KEYS_IN.has(e.code) ? 1 : -1;
    if (open) { zoomBig(dir > 0 ? 1.5 : 1 / 1.5); return; }
    const next = Math.min(MAX_ZOOM, Math.max(0, zoom + dir));
    if (next === zoom) return;
    zoom = next;
    try { localStorage.setItem(ZOOM_KEY, String(zoom)); } catch { /* storage may be blocked */ }
  });
  big.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = big.getBoundingClientRect();
    zoomBig(Math.exp(-Math.sign(e.deltaY) * 0.2), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  let panning = false;
  let dragged = 0; // px moved since the button went down
  big.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    panning = true;
    dragged = 0;
    bigHost.style.cursor = 'grabbing';
    e.stopPropagation();
  });
  const endPan = () => { panning = false; bigHost.style.cursor = 'grab'; };
  // Cheat teleport (P10-F9-T1): a click, not a drag, puts the car on the road nearest to that point.
  big.addEventListener('mouseup', (e) => {
    if (e.button !== 0 || !panning || dragged > CLICK_PX) return;
    const r = big.getBoundingClientRect();
    const hit = markerAt(markers, e.clientX - r.left, e.clientY - r.top);
    if (hit?.landmark) { card.show(hit.landmark, true); return; }
    if (card.open()) { card.hide(); return; } // the first click beside an open card only closes it
    const p = mapToWorld(bigView, e.clientX - r.left, e.clientY - r.top);
    jumpToPlace(enu.toLatLon({ x: p.x, y: 0, z: p.z }));
  });
  window.addEventListener('mouseup', endPan);
  window.addEventListener('blur', endPan);
  window.addEventListener('mousemove', (e) => {
    if (!panning) return;
    dragged += Math.abs(e.movementX) + Math.abs(e.movementY);
    bigView.cx -= e.movementX / bigView.scale;
    bigView.cz -= e.movementY / bigView.scale;
  });

  // The minimap lets the mouse through to the 3D view, so its clicks are read from the window.
  let miniPress: { x: number; y: number } | null = null;
  window.addEventListener('mousedown', (e) => { miniPress = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; }, true);
  window.addEventListener('mouseup', (e) => {
    const moved = miniPress ? Math.abs(e.clientX - miniPress.x) + Math.abs(e.clientY - miniPress.y) : Infinity;
    miniPress = null;
    if (open || moved > CLICK_PX || document.body.classList.contains('ui-hidden')) return;
    const r = mini.getBoundingClientRect();
    const hit = markerAt(markers, e.clientX - r.left, e.clientY - r.top);
    if (hit?.landmark) card.show(hit.landmark, false);
  }, true);

  const drawMini = (s: VehicleState) => {
    const ctx = fitCanvas(mini, MINI_SIZE, MINI_SIZE);
    const width = ZOOM_WIDTHS[zoom];
    const v: MapView = { cx: s.pose.position.x, cz: s.pose.position.z, scale: MINI_SIZE / width, heading: s.heading, w: MINI_SIZE, h: MINI_SIZE };
    ctx.clearRect(0, 0, MINI_SIZE, MINI_SIZE);
    ctx.save();
    roundedPath(ctx, MINI_SIZE, MINI_SIZE, 16);
    ctx.fillStyle = PANEL;
    ctx.fill();
    ctx.clip();
    drawRoads(ctx, index, loop, v, width);
    drawMarkers(ctx, v, false);
    ctx.restore();
    drawArrow(ctx, { x: MINI_SIZE / 2, y: MINI_SIZE / 2 }, 0, 9);
    // North marker on a circle inside the panel, turning with the map.
    const nr = MINI_SIZE / 2 - 15;
    const nx = MINI_SIZE / 2 - Math.sin(s.heading) * nr, ny = MINI_SIZE / 2 - Math.cos(s.heading) * nr;
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(11, 15, 21, 0.9)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = BORDER;
    ctx.stroke();
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('N', nx, ny + 0.5);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText(width >= 1000 ? `${width / 1000} km` : `${width} m`, MINI_SIZE - 11, MINI_SIZE - 9);
    roundedPath(ctx, MINI_SIZE, MINI_SIZE, 16);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = BORDER;
    ctx.stroke();
  };

  const drawBig = (s: VehicleState) => {
    const { w, h } = bigSize();
    bigView.w = w;
    bigView.h = h;
    const ctx = fitCanvas(big, w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    roundedPath(ctx, w, h, 18);
    ctx.fillStyle = 'rgba(11, 15, 21, 0.94)';
    ctx.fill();
    ctx.clip();
    drawRoads(ctx, index, loop, bigView, w / bigView.scale);
    drawMarkers(ctx, bigView, true);
    drawArrow(ctx, worldToMap(bigView, s.pose.position.x, s.pose.position.z), s.heading, 10);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillText('Click a diamond for its card, anywhere else to teleport  ·  wheel zoom  ·  drag to pan  ·  M or Esc to close', 18, h - 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('N ↑', w - 18, 28);
    ctx.restore();
    roundedPath(ctx, w, h, 18);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = BORDER;
    ctx.stroke();
  };

  return {
    update(s) {
      if (open) drawBig(s); else drawMini(s);
    },
    state() {
      if (!open) return { open, zoom };
      const { lat, lon } = enu.toLatLon({ x: bigView.cx, y: 0, z: bigView.cz });
      return { open, zoom, view: { lat, lon, mPerPx: 1 / bigView.scale } };
    },
    ownsKey: (code) => OWNED.has(code),
    searchPlaces: runSearch,
    teleportToPlace: teleportByQuery,
  };
}
