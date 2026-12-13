// Tasks P3-4: Pure street intersection & highway exit sign extraction from RoadGraph (F6.4, no three.js).
import type { Vec3 } from '../../engine/sim';
import type { RoadEdge, RoadGraph } from '../../engine/world';
import { roadLabel } from './hud';

export interface RoadSignSpec {
  id: string;
  kind: 'street' | 'exit';
  text: string;
  subtext?: string;
  x: number;
  y: number;
  z: number;
  heading: number;
}

const HIGHWAY_MAIN = new Set(['motorway', 'trunk']);
const HIGHWAY_LINK = new Set(['motorway_link', 'trunk_link']);

function cleanLabel(edge: RoadEdge): string | null {
  const lbl = roadLabel(edge);
  return lbl === '—' ? null : lbl;
}

function edgeTangentAtNode(edge: RoadEdge, nodeId: number): { dx: number; dz: number } {
  const pts = edge.points;
  if (pts.length < 2) return { dx: 0, dz: -1 };
  const [a, b] = edge.from === nodeId ? [pts[0], pts[1]] : [pts[pts.length - 1], pts[pts.length - 2]];
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  return len > 1e-4 ? { dx: (b.x - a.x) / len, dz: (b.z - a.z) / len } : { dx: 0, dz: -1 };
}

/**
 * Extracts readable intersection street signs (nodes where >= 2 differently named roads meet) and
 * highway exit signs (nodes where motorway/trunk meets a *_link ramp) from `graph`.
 * Deduplicates nearby signs of the same kind within 28 m to avoid clutter at dual carriageways.
 */
export function extractRoadSigns(graph: RoadGraph): RoadSignSpec[] {
  const incident = new Map<number, RoadEdge[]>();
  for (const e of graph.edges) {
    let a = incident.get(e.from);
    if (!a) { a = []; incident.set(e.from, a); }
    a.push(e);
    if (e.to !== e.from) {
      let b = incident.get(e.to);
      if (!b) { b = []; incident.set(e.to, b); }
      b.push(e);
    }
  }

  const out: RoadSignSpec[] = [];
  const placedStreet = new Map<string, Vec3[]>();
  const placedExit = new Map<string, Vec3[]>();
  const CELL = 28;
  const MIN_SPACING_SQ = 24 * 24;

  const isTooClose = (grid: Map<string, Vec3[]>, p: Vec3): boolean => {
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        for (const q of grid.get(`${cx + dx},${cz + dz}`) ?? []) {
          const ex = p.x - q.x, ez = p.z - q.z;
          if (ex * ex + ez * ez < MIN_SPACING_SQ && Math.abs(p.y - q.y) < 4) return true;
        }
      }
    }
    return false;
  };
  const recordPos = (grid: Map<string, Vec3[]>, p: Vec3): void => {
    const key = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`;
    const list = grid.get(key);
    if (list) list.push(p); else grid.set(key, [p]);
  };

  for (const [nodeId, node] of graph.nodes) {
    const edges = incident.get(nodeId);
    if (!edges || edges.length < 2) continue;

    const mainHw = edges.filter((e) => HIGHWAY_MAIN.has(e.highway));
    const linkHw = edges.filter((e) => HIGHWAY_LINK.has(e.highway));

    if (mainHw.length > 0 && linkHw.length > 0) {
      // An exit is a ramp a car on the mainline can drive INTO here; a one-way ramp that only merges in is not one.
      const arrives = mainHw.some((e) => !e.oneway || e.to === nodeId);
      const exitLinks = linkHw.filter((e) => !e.oneway || e.from === nodeId);
      if (!arrives || exitLinks.length === 0) continue;
      if (isTooClose(placedExit, node.pos)) continue;
      const hwName = mainHw.map(cleanLabel).find((l): l is string => l !== null) ?? 'HWY';
      const destName = exitLinks.map(cleanLabel).find((l): l is string => l !== null && l !== hwName);
      const refEdge = mainHw[0];
      const tan = edgeTangentAtNode(refEdge, nodeId);
      const offset = refEdge.width / 2 + 1.8;
      const nx = -tan.dz, nz = tan.dx;
      out.push({
        id: `exit-${nodeId}`,
        kind: 'exit',
        text: destName ? `EXIT · ${destName}` : `EXIT · ${hwName}`,
        subtext: destName ? hwName : 'RAMP',
        x: node.pos.x + nx * offset,
        y: node.pos.y,
        z: node.pos.z + nz * offset,
        heading: Math.atan2(tan.dx, -tan.dz),
      });
      recordPos(placedExit, node.pos);
      continue;
    }

    // Street intersection sign: >= 2 distinct readable street labels (skip pure motorway mainline splits)
    if (edges.every((e) => HIGHWAY_MAIN.has(e.highway))) continue;
    const names: string[] = [];
    let maxHalfW = 3.5;
    for (const e of edges) {
      if (e.width / 2 > maxHalfW) maxHalfW = e.width / 2;
      const lbl = cleanLabel(e);
      if (lbl && !names.includes(lbl)) names.push(lbl);
    }
    if (names.length < 2) continue;
    if (isTooClose(placedStreet, node.pos)) continue;

    const tan = edgeTangentAtNode(edges[0], nodeId);
    const offset = maxHalfW + 1.4;
    const nx = -tan.dz, nz = tan.dx;
    out.push({
      id: `street-${nodeId}`,
      kind: 'street',
      text: names[0],
      subtext: names[1],
      x: node.pos.x + nx * offset,
      y: node.pos.y,
      z: node.pos.z + nz * offset,
      heading: Math.atan2(tan.dx, -tan.dz),
    });
    recordPos(placedStreet, node.pos);
  }

  return out;
}

/** Returns signs within horizontal `radius` metres of `pos`, sorted nearest first. */
export function nearbySigns(signs: readonly RoadSignSpec[], pos: Vec3, radius = 200): RoadSignSpec[] {
  const r2 = radius * radius;
  const hits: { sign: RoadSignSpec; d2: number }[] = [];
  for (const sign of signs) {
    const dx = sign.x - pos.x, dz = sign.z - pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 <= r2) hits.push({ sign, d2 });
  }
  hits.sort((a, b) => a.d2 - b.d2);
  return hits.map((h) => h.sign);
}
