// Tasks P9-3: Two-state WA & OR place & street-name directory for search & teleport (F10.7).
import type { Enu, LatLon } from '../../engine/geo';
import type { RoadGraph } from '../../engine/world';
import { TELEPORTS } from './teleports';

export interface PlaceEntry {
  id: string;
  name: string;
  state: 'WA' | 'OR';
  kind: 'city' | 'landmark' | 'nature' | 'street';
  lat: number;
  lon: number;
}

export const PLACES: readonly PlaceEntry[] = [
  // Preset Seattle & WA teleports
  { id: 'spaceNeedle', name: 'Space Needle (Seattle)', state: 'WA', kind: 'landmark', ...TELEPORTS.spaceNeedle },
  { id: 'pikePlace', name: 'Pike Place Market (Seattle)', state: 'WA', kind: 'landmark', ...TELEPORTS.pikePlace },
  { id: 'stadiums', name: 'Seattle Stadiums (SoDo)', state: 'WA', kind: 'landmark', ...TELEPORTS.stadiums },
  { id: 'seatac', name: 'SeaTac Airport', state: 'WA', kind: 'landmark', ...TELEPORTS.seatac },
  { id: 'i5', name: 'I-5 Boeing Field (Seattle)', state: 'WA', kind: 'landmark', ...TELEPORTS.i5 },
  { id: 'paradise', name: 'Mt. Rainier Paradise', state: 'WA', kind: 'nature', ...TELEPORTS.paradise },
  { id: 'tacoma', name: 'Tacoma', state: 'WA', kind: 'city', ...TELEPORTS.tacoma },
  { id: 'bellevue', name: 'Bellevue', state: 'WA', kind: 'city', ...TELEPORTS.bellevue },
  { id: 'olympia', name: 'Olympia', state: 'WA', kind: 'city', ...TELEPORTS.olympia },
  { id: 'spokane', name: 'Spokane', state: 'WA', kind: 'city', ...TELEPORTS.spokane },
  { id: 'bellingham', name: 'Bellingham', state: 'WA', kind: 'city', ...TELEPORTS.bellingham },
  { id: 'leavenworth', name: 'Leavenworth', state: 'WA', kind: 'city', ...TELEPORTS.leavenworth },
  { id: 'mtBaker', name: 'Mt. Baker', state: 'WA', kind: 'nature', ...TELEPORTS.mtBaker },
  { id: 'olympic', name: 'Olympic National Park (Port Angeles)', state: 'WA', kind: 'nature', ...TELEPORTS.olympic },
  // Preset OR teleports
  { id: 'portland', name: 'Portland', state: 'OR', kind: 'city', ...TELEPORTS.portland },
  { id: 'mtHood', name: 'Mt. Hood', state: 'OR', kind: 'nature', ...TELEPORTS.mtHood },
  { id: 'columbiaGorge', name: 'Columbia River Gorge (Multnomah Falls)', state: 'OR', kind: 'nature', ...TELEPORTS.columbiaGorge },
  { id: 'cannonBeach', name: 'Cannon Beach', state: 'OR', kind: 'nature', ...TELEPORTS.cannonBeach },
  { id: 'bend', name: 'Bend', state: 'OR', kind: 'city', ...TELEPORTS.bend },
  { id: 'craterLake', name: 'Crater Lake National Park', state: 'OR', kind: 'nature', ...TELEPORTS.craterLake },
  { id: 'eugene', name: 'Eugene', state: 'OR', kind: 'city', ...TELEPORTS.eugene },

  // Additional WA cities, landmarks & scenic roads
  { id: 'everett', name: 'Everett', state: 'WA', kind: 'city', lat: 47.979, lon: -122.2021 },
  { id: 'burlington', name: 'Burlington', state: 'WA', kind: 'city', lat: 48.4779, lon: -122.3256 },
  { id: 'chuckanut', name: 'Chuckanut Drive (Larrabee SP)', state: 'WA', kind: 'nature', lat: 48.653, lon: -122.495 },
  { id: 'deceptionPass', name: 'Deception Pass Bridge', state: 'WA', kind: 'landmark', lat: 48.406, lon: -122.6445 },
  { id: 'oakHarbor', name: 'Oak Harbor (Whidbey Island)', state: 'WA', kind: 'city', lat: 48.2932, lon: -122.6432 },
  { id: 'bainbridge', name: 'Bainbridge Island', state: 'WA', kind: 'city', lat: 47.6262, lon: -122.5212 },
  { id: 'forks', name: 'Forks (Olympic Peninsula)', state: 'WA', kind: 'city', lat: 47.9504, lon: -124.3855 },
  { id: 'aberdeen', name: 'Aberdeen', state: 'WA', kind: 'city', lat: 46.9754, lon: -123.8157 },
  { id: 'centralia', name: 'Centralia', state: 'WA', kind: 'city', lat: 46.7162, lon: -122.9543 },
  { id: 'vancouverWa', name: 'Vancouver (WA)', state: 'WA', kind: 'city', lat: 45.6387, lon: -122.6615 },
  { id: 'snoqualmiePass', name: 'Snoqualmie Pass', state: 'WA', kind: 'nature', lat: 47.4245, lon: -121.4138 },
  { id: 'ellensburg', name: 'Ellensburg', state: 'WA', kind: 'city', lat: 46.9965, lon: -120.5478 },
  { id: 'yakima', name: 'Yakima', state: 'WA', kind: 'city', lat: 46.6021, lon: -120.5059 },
  { id: 'yakimaCanyon', name: 'Yakima River Canyon', state: 'WA', kind: 'nature', lat: 46.818, lon: -120.459 },
  { id: 'mosesLake', name: 'Moses Lake', state: 'WA', kind: 'city', lat: 47.1301, lon: -119.2781 },
  { id: 'stevensPass', name: 'Stevens Pass', state: 'WA', kind: 'nature', lat: 47.7448, lon: -121.089 },
  { id: 'rustonWay', name: 'Ruston Way Waterfront (Tacoma)', state: 'WA', kind: 'landmark', lat: 47.265, lon: -122.446 },
  { id: 'riverfrontSpokane', name: 'Riverfront Park (Spokane)', state: 'WA', kind: 'landmark', lat: 47.6619, lon: -117.4192 },

  // Additional OR cities, landmarks & scenic roads
  { id: 'astoria', name: 'Astoria (Astoria-Megler Bridge)', state: 'OR', kind: 'city', lat: 46.1879, lon: -123.8313 },
  { id: 'seaside', name: 'Seaside', state: 'OR', kind: 'city', lat: 45.9932, lon: -123.9226 },
  { id: 'tillamook', name: 'Tillamook', state: 'OR', kind: 'city', lat: 45.4562, lon: -123.8426 },
  { id: 'newport', name: 'Newport (Oregon Coast)', state: 'OR', kind: 'city', lat: 44.6368, lon: -124.0535 },
  { id: 'florence', name: 'Florence (Oregon Dunes)', state: 'OR', kind: 'city', lat: 43.9826, lon: -124.0998 },
  { id: 'coosBay', name: 'Coos Bay', state: 'OR', kind: 'city', lat: 43.3665, lon: -124.2179 },
  { id: 'brookings', name: 'Brookings (CA Border US-101)', state: 'OR', kind: 'city', lat: 42.0526, lon: -124.284 },
  { id: 'hoodRiver', name: 'Hood River', state: 'OR', kind: 'city', lat: 45.7054, lon: -121.5215 },
  { id: 'crownPoint', name: 'Crown Point Vista House', state: 'OR', kind: 'landmark', lat: 45.5396, lon: -122.2442 },
  { id: 'salem', name: 'Salem', state: 'OR', kind: 'city', lat: 44.9429, lon: -123.0351 },
  { id: 'madras', name: 'Madras', state: 'OR', kind: 'city', lat: 44.6335, lon: -121.1295 },
  { id: 'pioneerSq', name: 'Pioneer Courthouse Square (Portland)', state: 'OR', kind: 'landmark', lat: 45.5189, lon: -122.6793 },
  { id: 'hawthorne', name: 'Hawthorne Boulevard (Portland)', state: 'OR', kind: 'landmark', lat: 45.5122, lon: -122.65 },
];

/**
 * The WA / OR border as [lon, lat] from the Pacific eastwards: the Columbia River up to Wallula, then the 46th
 * parallel. Hand-placed mid-river points, good to about 2 km: enough to label a street, not a survey line.
 */
const WA_OR_BORDER: readonly [number, number][] = [
  [-124.1, 46.25], [-123.5, 46.25], [-123.2, 46.16], [-122.95, 46.1], [-122.86, 46.0], [-122.79, 45.86],
  [-122.76, 45.65], [-122.67, 45.62], [-122.4, 45.57], [-122.1, 45.58], [-121.9, 45.67], [-121.52, 45.72],
  [-121.18, 45.61], [-120.83, 45.67], [-120.2, 45.72], [-119.6, 45.9], [-119.34, 45.93], [-118.99, 46.0],
  [-116.9, 46.0],
];

/** 'WA' north of the border at the point's longitude, else 'OR'. */
export function stateOf(ll: LatLon): 'WA' | 'OR' {
  const b = WA_OR_BORDER;
  if (ll.lon <= b[0][0]) return ll.lat >= b[0][1] ? 'WA' : 'OR';
  for (let i = 1; i < b.length; i++) {
    if (ll.lon <= b[i][0]) {
      const t = (ll.lon - b[i - 1][0]) / (b[i][0] - b[i - 1][0]);
      return ll.lat >= b[i - 1][1] + t * (b[i][1] - b[i - 1][1]) ? 'WA' : 'OR';
    }
  }
  return ll.lat >= b[b.length - 1][1] ? 'WA' : 'OR';
}

/** Search WA & OR places and (optionally) named roads in the road graph. Prefix matches rank first. */
export function searchPlaces(query: string, graph?: RoadGraph, enu?: Enu, limit = 12): PlaceEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return PLACES.slice(0, limit);

  const prefix: PlaceEntry[] = [];
  const contains: PlaceEntry[] = [];
  for (const p of PLACES) {
    const nameL = p.name.toLowerCase();
    const idL = p.id.toLowerCase();
    if (nameL.startsWith(q) || idL.startsWith(q)) prefix.push(p);
    else if (nameL.includes(q) || idL.includes(q) || p.state.toLowerCase() === q) contains.push(p);
  }

  const out: PlaceEntry[] = [...prefix, ...contains];
  if (out.length < limit && graph && enu && q.length >= 2) {
    const seen = new Set(out.map((p) => p.name.toLowerCase()));
    for (const e of graph.edges) {
      if (!e.name || e.points.length === 0) continue;
      const nL = e.name.toLowerCase();
      if (!nL.includes(q) || seen.has(nL)) continue;
      seen.add(nL);
      const mid = e.points[Math.floor(e.points.length / 2)];
      const ll: LatLon = enu.toLatLon(mid);
      out.push({
        id: `street:${e.id}`,
        name: e.name,
        state: stateOf(ll),
        kind: 'street',
        lat: ll.lat,
        lon: ll.lon,
      });
      if (out.length >= limit) break;
    }
  }
  return out.slice(0, limit);
}
