export interface LatLon { lat: number; lon: number }
export interface MultiMember { role: string; geometry?: LatLon[] }
export interface MultiPolygon { outer: LatLon[]; holes: LatLon[][] }

const same = (a: LatLon, b: LatLon) => a.lat === b.lat && a.lon === b.lon;

/** Join open ways end-to-end (reversing when needed) into closed rings; rings that cannot be closed are dropped. */
function joinRings(ways: LatLon[][]): LatLon[][] {
  const rings: LatLon[][] = [];
  const open = ways.filter((w) => w.length >= 2);
  while (open.length) {
    let cur = open.shift()!.slice();
    let grew = true;
    while (grew && !(cur.length > 2 && same(cur[0], cur[cur.length - 1]))) {
      grew = false;
      for (let i = 0; i < open.length; i++) {
        const w = open[i];
        const end = cur[cur.length - 1];
        let add: LatLon[] | null = null;
        if (same(w[0], end)) add = w;
        else if (same(w[w.length - 1], end)) add = w.slice().reverse();
        if (add) {
          cur = cur.concat(add.slice(1));
          open.splice(i, 1);
          grew = true;
          break;
        }
      }
    }
    if (cur.length > 3 && same(cur[0], cur[cur.length - 1])) rings.push(cur);
  }
  return rings;
}

function contains(ring: LatLon[], p: LatLon): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.lat > p.lat) !== (b.lat > p.lat) && p.lon < ((b.lon - a.lon) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lon) inside = !inside;
  }
  return inside;
}

/** Stitch relation members into closed rings; each inner goes to the outer that contains it; every outer is kept. */
export function buildMultipolygons(members: MultiMember[]): MultiPolygon[] {
  const ways = (inner: boolean) => members.filter((m) => (m.role === 'inner') === inner && m.geometry).map((m) => m.geometry!);
  const outers = joinRings(ways(false)).map((outer) => ({ outer, holes: [] as LatLon[][] }));
  for (const hole of joinRings(ways(true))) {
    const owner = outers.find((o) => contains(o.outer, hole[0]));
    if (owner) owner.holes.push(hole);
  }
  return outers;
}
