// P10-F10-T1: carriageway width and shoulders from OSM tags, for tools/fetch-roads.ts and fetch-osm.ts. Pure.

/** Metres of an OSM length: `7`, `7.3 m`, `24 ft`, `24'`, `24'6"`; null when it is none of these. */
export function metres(v: string | undefined): number | null {
  if (!v) return null;
  const ft = /^\s*(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in))?\s*$/.exec(v);
  if (ft) return Math.round((Number(ft[1]) + Number(ft[2] ?? 0) / 12) * 30.48) / 100;
  const m = /^\s*(\d+(?:\.\d+)?)\s*m?\s*$/.exec(v);
  return m ? Number(m[1]) : null;
}

export type ShoulderSide = 'both' | 'left' | 'right' | 'no';

/** The optional fields of a way in the road data: `width` (m, the carriageway) and `shoulder`; only what OSM says. */
export function roadSideTags(t: Record<string, string>, reversed = false): { width?: number; shoulder?: ShoulderSide } {
  const out: { width?: number; shoulder?: ShoulderSide } = {};
  const w = metres(t.width);
  if (w !== null && w > 0) out.width = w;
  const turn = (s: ShoulderSide): ShoulderSide => (!reversed ? s : s === 'left' ? 'right' : s === 'right' ? 'left' : s);
  const has = (v: string | undefined): boolean => v !== undefined && v !== 'no';
  if (t.shoulder === 'both' || t.shoulder === 'yes' || has(t['shoulder:both'])) out.shoulder = 'both';
  else if (t.shoulder === 'left' || t.shoulder === 'right') out.shoulder = turn(t.shoulder);
  else if (has(t['shoulder:left']) || has(t['shoulder:right'])) {
    out.shoulder = has(t['shoulder:left']) && has(t['shoulder:right']) ? 'both' : turn(has(t['shoulder:left']) ? 'left' : 'right');
  } else if (t.shoulder === 'no' || t['shoulder:both'] === 'no') out.shoulder = 'no';
  return out;
}
