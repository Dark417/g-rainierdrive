// P10-F9-T2: landmarks on the minimap and the big map, each with a short card. Data and layout are pure; the card is DOM.
import type { LatLon } from '../../engine/geo';
import { ORIGIN } from './roads';

export interface MapLandmark extends LatLon {
  id: string;
  name: string;
  kind: 'building' | 'culture' | 'stadium' | 'transport' | 'nature';
  /** Two or three short sentences for the card. */
  text: string;
}

/** Most important first: where icons or names would overlap, the earlier one stays. */
export const MAP_LANDMARKS: readonly MapLandmark[] = [
  { id: 'space-needle', name: 'Space Needle', kind: 'building', ...ORIGIN, text: 'The 184 m tower built for the 1962 World\'s Fair. Its saucer holds an observation deck with a rotating glass floor. This is where the game starts.' },
  { id: 'paradise', name: 'Paradise, Mount Rainier', kind: 'nature', lat: 46.7865, lon: -121.7366, text: 'The end of the mountain road, about 1,650 m up the south side of Rainier. Meadows full of flowers in summer, and some of the deepest snow in the country in winter.' },
  { id: 'multnomah-falls', name: 'Multnomah Falls', kind: 'nature', lat: 45.5762, lon: -122.1158, text: 'A waterfall in two steps, 189 m in all, right beside the road through the Columbia Gorge. A footbridge crosses between the two drops.' },
  { id: 'crater-lake', name: 'Crater Lake', kind: 'nature', lat: 42.9118, lon: -122.1422, text: 'The deepest lake in the United States, 592 m. It fills the hole left when the volcano Mazama collapsed about 7,700 years ago. Only rain and snow feed it.' },
  { id: 'pike-place', name: 'Pike Place Market', kind: 'culture', lat: 47.6095, lon: -122.3422, text: 'A public market above the waterfront, open since 1907. Farmers, fish stalls and small shops on several floors down the hillside.' },
  { id: 'seatac-airport', name: 'SeaTac Airport', kind: 'transport', lat: 47.448, lon: -122.303, text: 'Seattle\'s main airport, between Seattle and Tacoma, which gave it its name. The far end of the first loop in this game.' },
  { id: 'lumen-field', name: 'Lumen Field', kind: 'stadium', lat: 47.5952, lon: -122.3316, text: 'Home of the Seahawks (football) and the Sounders (soccer). Known for one of the loudest crowds in the league.' },
  { id: 'tmobile-park', name: 'T-Mobile Park', kind: 'stadium', lat: 47.5914, lon: -122.3325, text: 'The Mariners\' baseball park. The roof rolls over the field like an umbrella when it rains, but the sides stay open.' },
  { id: 'great-wheel', name: 'Seattle Great Wheel', kind: 'building', lat: 47.6062, lon: -122.3425, text: 'A 53 m Ferris wheel at the end of Pier 57, open since 2012. Its cabins swing out over Elliott Bay.' },
  { id: 'columbia-center', name: 'Columbia Center', kind: 'building', lat: 47.6046, lon: -122.3307, text: 'The tallest building in Washington: 76 floors, finished in 1985. The Sky View deck is on the 73rd floor.' },
  { id: 'smith-tower', name: 'Smith Tower', kind: 'building', lat: 47.6019, lon: -122.3318, text: 'Seattle\'s first skyscraper, finished in 1914. For almost half a century it was the tallest building on the West Coast.' },
  { id: 'mopop', name: 'Museum of Pop Culture', kind: 'culture', lat: 47.6215, lon: -122.3481, text: 'Music, film and games under a crumpled, shiny metal shell by Frank Gehry. The monorail runs straight through it.' },
  { id: 'climate-pledge', name: 'Climate Pledge Arena', kind: 'stadium', lat: 47.6221, lon: -122.354, text: 'The arena of the Kraken (ice hockey) and the Storm (basketball). The roof dates from 1962; everything below it was dug out and rebuilt.' },
  { id: 'kerry-park', name: 'Kerry Park', kind: 'nature', lat: 47.6295, lon: -122.3599, text: 'A small park on Queen Anne Hill with the postcard view: the Space Needle, downtown, and Rainier behind them on a clear day.' },
  { id: 'gas-works', name: 'Gas Works Park', kind: 'culture', lat: 47.6456, lon: -122.3344, text: 'An old gas plant turned into a park on Lake Union. The rusty towers were left standing.' },
  { id: 'museum-of-flight', name: 'Museum of Flight', kind: 'culture', lat: 47.518, lon: -122.2964, text: 'Aircraft from the first wooden planes to a Concorde, beside Boeing Field. Boeing\'s first factory, the Red Barn, stands here too.' },
  { id: 'tacoma-dome', name: 'Tacoma Dome', kind: 'stadium', lat: 47.2366, lon: -122.4268, text: 'A wooden dome 162 m across, opened in 1983. You see it from I-5 on the way south.' },
  { id: 'capitol-wa', name: 'Washington State Capitol', kind: 'building', lat: 47.0358, lon: -122.9049, text: 'The seat of the state government in Olympia, finished in 1928. Its stone dome is 87 m high.' },
  { id: 'snoqualmie-pass', name: 'Snoqualmie Pass', kind: 'nature', lat: 47.4245, lon: -121.4138, text: 'I-90 crosses the Cascades here at about 920 m. West of it is wet forest, east of it the land turns dry within an hour\'s drive.' },
  { id: 'leavenworth', name: 'Leavenworth', kind: 'culture', lat: 47.5962, lon: -120.6615, text: 'A former timber town that rebuilt itself in the 1960s as a Bavarian village to bring visitors.' },
  { id: 'deception-pass', name: 'Deception Pass Bridge', kind: 'transport', lat: 48.406, lon: -122.6445, text: 'Two steel spans from 1935, about 55 m above a narrow strait with very strong tides.' },
  { id: 'mount-baker', name: 'Mount Baker', kind: 'nature', lat: 48.8619, lon: -121.6789, text: 'The ski area below the volcano. In the winter of 1998 to 1999 almost 29 m of snow fell here, a world record.' },
  { id: 'spokane-riverfront', name: 'Riverfront Park, Spokane', kind: 'culture', lat: 47.6619, lon: -117.4192, text: 'The grounds of the 1974 World\'s Fair, around the falls in the middle of the city.' },
  { id: 'pioneer-square-pdx', name: 'Pioneer Courthouse Square', kind: 'culture', lat: 45.5189, lon: -122.6793, text: 'The square in the middle of Portland, which people there call its living room. Its brick floor carries the names of those who helped pay for it.' },
  { id: 'timberline', name: 'Timberline, Mount Hood', kind: 'nature', lat: 45.3311, lon: -121.7113, text: 'A lodge of stone and heavy timber from 1937, at about 1,800 m on Oregon\'s highest mountain.' },
  { id: 'vista-house', name: 'Vista House, Crown Point', kind: 'building', lat: 45.5396, lon: -122.2442, text: 'A small round stone house from 1918 on a cliff above the Columbia River, built as a rest stop for the first highway.' },
  { id: 'astoria-bridge', name: 'Astoria-Megler Bridge', kind: 'transport', lat: 46.1879, lon: -123.8313, text: 'The bridge over the mouth of the Columbia, about 6.5 km long, open since 1966. One end is in Oregon, the other in Washington.' },
  { id: 'haystack-rock', name: 'Haystack Rock', kind: 'nature', lat: 45.8841, lon: -123.9686, text: 'A 72 m sea stack on Cannon Beach. At low tide you can walk to it.' },
];

export interface MapMarker<T> { item: T; x: number; y: number; label: boolean }

/** Icons nearer than this to an earlier icon are not drawn: zooming in shows them. */
export const ICON_GAP_PX = 13;
/** Names start this far right of the icon. */
export const LABEL_DX = 15;
const LABEL_H = 16;

/**
 * Which markers of a map get an icon, and which of those a name: in list order, dropping icons that would sit on an
 * earlier icon and names that would cross an earlier name or icon, or leave the area on the right. Cost: markers squared (tens).
 */
export function layoutMarkers<T extends { name: string }>(
  items: readonly { item: T; x: number; y: number }[],
  area: { w: number; h: number },
  labelWidth: ((name: string) => number) | null,
): MapMarker<T>[] {
  const shown: MapMarker<T>[] = [];
  for (const p of items) {
    if (p.x < 0 || p.y < 0 || p.x > area.w || p.y > area.h) continue;
    if (shown.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < ICON_GAP_PX)) continue;
    shown.push({ ...p, label: false });
  }
  if (!labelWidth) return shown;
  const names: { x0: number; x1: number; y: number }[] = [];
  for (const m of shown) {
    const x0 = m.x + LABEL_DX, x1 = x0 + labelWidth(m.item.name);
    if (x1 > area.w) continue;
    if (names.some((n) => x0 < n.x1 && x1 > n.x0 && Math.abs(n.y - m.y) < LABEL_H)) continue;
    if (shown.some((s) => s !== m && s.x > x0 - 6 && s.x < x1 + 6 && Math.abs(s.y - m.y) < LABEL_H / 2 + 5)) continue;
    m.label = true;
    names.push({ x0, x1, y: m.y });
  }
  return shown;
}

/** The marker under the pointer (nearest within `r` px), or null. */
export function markerAt<T>(markers: readonly MapMarker<T>[], x: number, y: number, r = 11): T | null {
  let best: T | null = null, d = r;
  for (const m of markers) {
    const k = Math.hypot(m.x - x, m.y - y);
    if (k <= d) { d = k; best = m.item; }
  }
  return best;
}

/** The card `#landmark-card`: name, text and a button that drives there. */
export function createLandmarkCard(onGo: (l: MapLandmark) => void): { show(l: MapLandmark, big: boolean): void; hide(): void; open(): boolean } {
  const el = document.createElement('div');
  el.id = 'landmark-card';
  el.hidden = true;
  el.style.cssText =
    'position:fixed;width:280px;box-sizing:border-box;padding:12px 14px;background:rgba(14,19,28,0.96);color:#f2f5f8;' +
    'border:1px solid rgba(255,209,102,0.6);border-radius:10px;font:13px/1.45 system-ui,sans-serif;z-index:12;box-shadow:0 8px 24px rgba(0,0,0,0.45)';
  const title = document.createElement('div');
  title.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:4px;padding-right:20px';
  const text = document.createElement('div');
  const button = (label: string, css: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = `cursor:pointer;color:#f2f5f8;font:600 12px system-ui,sans-serif;${css}`;
    b.addEventListener('click', () => {
      b.blur(); // Space is the handbrake, not a second click
      onClick();
    });
    return b;
  };
  let current: MapLandmark | null = null;
  const hide = (): void => { el.hidden = true; current = null; };
  const go = button('Go there', 'margin-top:10px;padding:5px 12px;background:rgba(128,216,255,0.18);border:1px solid rgba(128,216,255,0.65);border-radius:5px', () => {
    const l = current;
    hide();
    if (l) onGo(l);
  });
  go.dataset.landmarkGo = '1';
  const close = button('✕', 'position:absolute;right:8px;top:8px;background:none;border:0;padding:4px', hide);
  close.setAttribute('aria-label', 'Close');
  el.append(title, close, text, go);
  document.body.appendChild(el);
  return {
    show(l, big) {
      current = l;
      title.textContent = l.name;
      text.textContent = l.text;
      el.style.left = big ? 'calc(4vw + 16px)' : '12px';
      el.style.bottom = big ? '60px' : '244px'; // above the hint line of the big map, or above the minimap
      el.hidden = false;
    },
    hide,
    open: () => !el.hidden,
  };
}
