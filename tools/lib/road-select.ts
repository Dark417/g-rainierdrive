// Road selection for tools/fetch-roads.ts, kept free of network and files so it can be tested on small made-up maps
// (review PR12 round 6): matching OSRM node routes to OSM ways, joining cut motorways, ids, the final network checks.
import { copyFileSync, existsSync, renameSync, rmSync, writeFileSync } from 'node:fs';

export interface OsmWay { id: number; refs: number[]; tags: Record<string, string> }
/** One way segment refs[i]..refs[i + 1], driven along the way (1) or against it (-1). */
export interface Step { w: OsmWay; i: number; dir: 1 | -1 }

export const fromOf = (s: Step): number => s.w.refs[s.dir === 1 ? s.i : s.i + 1];
export const toOf = (s: Step): number => s.w.refs[s.dir === 1 ? s.i + 1 : s.i];

/** 1 = one-way along the way, -1 = one-way against it, 0 = both ways. */
export function oneWayOf(t: Record<string, string>): 1 | -1 | 0 {
  if (t.oneway === '-1') return -1;
  if (t.oneway === 'yes' || t.oneway === '1' || t.oneway === 'true') return 1;
  return t.oneway === undefined && (t.highway === 'motorway' || t.junction === 'roundabout') ? 1 : 0;
}
export const legal = (s: Step): boolean => { const o = oneWayOf(s.w.tags); return o === 0 || o === s.dir; };

/** OSRM prints node ids with 10 significant digits: the printed values a real id may appear as. */
export function fuzzy(id: number): number[] {
  if (id < 1e10) return [id];
  const lo = Math.floor((id + 4) / 10) * 10, hi = Math.floor((id + 5) / 10) * 10;
  return lo === hi ? [lo] : [lo, hi];
}

/** The segments next to each node, both directions (one-way rules not applied). */
export function stepsByNode(ways: Iterable<OsmWay>): (n: number) => Step[] {
  const through = new Map<number, { w: OsmWay; idx: number }[]>();
  for (const w of ways) w.refs.forEach((n, idx) => { const l = through.get(n); if (l) l.push({ w, idx }); else through.set(n, [{ w, idx }]); });
  return (n) => (through.get(n) ?? []).flatMap(({ w, idx }) => {
    const out: Step[] = [];
    if (idx + 1 < w.refs.length) out.push({ w, i: idx, dir: 1 });
    if (idx > 0) out.push({ w, i: idx - 1, dir: -1 });
    return out;
  });
}

const LOOK = 64; // route nodes looked ahead to tell two nodes with the same printed id apart
const REPAIR = 8; // segments searched, and route nodes looked for, around a node that is gone or was added

export interface MatchResult { bridged: number; gaps: { k: number; at: number | null }[] }

/**
 * Walks an OSRM node sequence along the ways and reports every segment driven. OSRM never drives against a one-way way,
 * so neither does the walk, also where it searches around a gap (finding 7).
 */
export function createRouteMatcher(ways: OsmWay[], routeIds: ReadonlySet<number>): (nodes: number[], onStep: (s: Step) => void) => MatchResult {
  const pairIndex = new Map<string, Step[]>();
  const addPair = (s: Step): void => {
    if (!legal(s)) return;
    for (const fa of fuzzy(fromOf(s))) for (const fb of fuzzy(toOf(s))) {
      if (!routeIds.has(fa) || !routeIds.has(fb)) continue;
      const k = `${fa},${fb}`;
      const l = pairIndex.get(k);
      if (l) l.push(s); else pairIndex.set(k, [s]);
    }
  };
  for (const w of ways) for (let i = 0; i + 1 < w.refs.length; i++) { addPair({ w, i, dir: 1 }); addPair({ w, i, dir: -1 }); }
  const around = stepsByNode(ways);

  return (nodes, onStep) => {
    const pairs = (k: number): Step[] => (k + 1 < nodes.length ? pairIndex.get(`${nodes[k]},${nodes[k + 1]}`) ?? [] : []);
    /** How many route nodes can be followed on from real node `at` (reached from `prev`) standing at route index k. */
    const follow = (at: number, prev: number | null, k: number): number => {
      let states = [{ at, prev }];
      for (let m = k; ; m++) {
        if (m + 1 >= nodes.length || m - k >= LOOK) return LOOK; // the route's end counts as followed to the end
        const next = new Map<string, { at: number; prev: number | null }>();
        for (const s of pairs(m)) for (const st of states) {
          if (fromOf(s) === st.at && toOf(s) !== st.prev) next.set(`${toOf(s)},${st.at}`, { at: toOf(s), prev: st.at });
        }
        if (next.size === 0) return m - k;
        states = [...next.values()];
      }
    };
    /**
     * Two real nodes can share one printed id, at a motorway exit even for several nodes in a row: the candidate that
     * the rest of the route follows longest is the right one, one step ahead is not enough (finding 1).
     */
    const choose = (cands: Step[], k: number): Step | undefined => {
      if (cands.length < 2) return cands[0];
      let best = cands[0], far = -1;
      for (const c of cands) { const f = follow(toOf(c), fromOf(c), k + 1); if (f > far) { far = f; best = c; } }
      return best;
    };

    let at: number | null = null; // real id of the node the walk stands on
    let prev: number | null = null; // the real node before it
    const res: MatchResult = { bridged: 0, gaps: [] };
    for (let k = 0; k + 1 < nodes.length; k++) {
      const pick = choose(at === null ? pairs(k) : pairs(k).filter((c) => fromOf(c) === at && toOf(c) !== prev), k);
      if (pick) {
        prev = fromOf(pick);
        at = toOf(pick);
        onStep(pick);
        continue;
      }
      const path: { steps: Step[]; m: number } | null = at === null ? null : repair(at, k);
      if (path) {
        res.bridged++;
        for (const s of path.steps) onStep(s);
        const last: Step = path.steps[path.steps.length - 1];
        prev = fromOf(last);
        at = toOf(last);
        k += path.m - 1;
        continue;
      }
      res.gaps.push({ k, at });
      at = null;
      prev = null;
    }
    return res;

    /**
     * Steps over a gone or added node: breadth-first along the ways, in their legal direction, from the node the walk
     * stands on to one of the next route nodes; one the route continues from wins over one it does not.
     */
    function repair(start: number, k: number): { steps: Step[]; m: number } | null {
      const want = new Map<number, number>();
      for (let m = 1; m <= REPAIR && k + m < nodes.length; m++) if (!want.has(nodes[k + m])) want.set(nodes[k + m], m);
      const back = new Map<number, Step | null>([[start, null]]);
      const pathTo = (n: number): Step[] => {
        const steps: Step[] = [];
        for (let s = back.get(n); s; s = back.get(fromOf(s))) steps.unshift(s);
        return steps;
      };
      let frontier = [start];
      let fallback: { steps: Step[]; m: number } | null = null;
      for (let depth = 0; depth < REPAIR && frontier.length; depth++) {
        const nextF: number[] = [];
        for (const n of frontier) for (const s of around(n)) {
          const t = toOf(s);
          if (!legal(s) || back.has(t)) continue;
          back.set(t, s);
          nextF.push(t);
          const m = fuzzy(t).map((v) => want.get(v)).find((v) => v !== undefined);
          if (m === undefined) continue;
          const hit = { steps: pathTo(t), m };
          if (follow(t, n, k + m) > 0) return hit;
          fallback ??= hit;
        }
        frontier = nextF;
      }
      return fallback;
    }
  };
}

const MOTORWAY = /^motorway(_link)?$/;

export interface JoinNet {
  /** Segments next to a node, as `stepsByNode` gives them. */
  around(n: number): Step[];
  /** The segment is imported (by any route or area). */
  claimed(s: Step): boolean;
  /** Imports the segment; `from` = the area segment it extends. */
  claim(s: Step, from: Step): void;
  unclaim(s: Step): void;
  /** The segment may be imported at all. */
  usable(s: Step): boolean;
  /** The loop file has a road leading out of (1) or into (-1) this node. */
  loop(n: number, way: 1 | -1): boolean;
  metres(a: number, b: number): number;
}

/**
 * A street-network box cuts motorways and ramps at its edge (finding 2). Each cut end is extended along the motorway,
 * forwards or backwards, to an imported motorway within `maxM`, else to the nearest exit within it; an area piece that
 * reaches neither is dropped. An exit is an imported road that may be driven on from there: a street that is only in
 * OSM leaves the end open (review P10 round 1 finding 2). An extension is dropped by the same rule when the piece it was
 * made for goes (finding 3); so all boxes are joined in one call, as one's extension may rest on another's piece. `area` = the motorway segments the boxes claimed.
 */
export function joinMotorways(net: JoinNet, area: Step[], maxM: number): { extended: number; dropped: number } {
  // way = 1: leaving a node forwards; -1: arriving at it. `far` is the other end of a step seen that way.
  const steps = (n: number, way: 1 | -1): Step[] =>
    net.around(n).map((s): Step => (way === 1 ? s : { ...s, dir: s.dir === 1 ? -1 : 1 })).filter(legal);
  const far = (s: Step, way: 1 | -1): number => (way === 1 ? toOf(s) : fromOf(s));
  const goesOn = (n: number, way: 1 | -1, besides: number, roads?: RegExp): boolean =>
    net.loop(n, way) || steps(n, way).some((s) => far(s, way) !== besides && net.claimed(s) && (!roads || roads.test(s.w.tags.highway)));
  const open = (s: Step, way: 1 | -1): boolean => {
    const n = far(s, way), other = far(s, way === 1 ? -1 : 1);
    if (goesOn(n, way, other)) return false;
    return steps(n, way).some((t) => far(t, way) !== other && net.usable(t)); // none in OSM: a real end
  };
  const bothWays = (s: Step): Step[] => ([1, -1] as const).map((dir): Step => ({ ...s, dir })).filter(legal);
  const directions = area.flatMap(bothWays);
  const mine = [...directions]; // what may be dropped again: the area's segments and the extensions
  let extended = 0;
  for (const s of directions) for (const way of [1, -1] as const) {
    if (!open(s, way)) continue;
    const start = far(s, way);
    const dist = new Map<number, number>([[start, 0]]);
    const back = new Map<number, Step>();
    const queue = [start];
    const done = new Set<number>([far(s, way === 1 ? -1 : 1)]);
    let exit: number | null = null, hit: number | null = null;
    while (queue.length && hit === null) {
      queue.sort((a, b) => dist.get(b)! - dist.get(a)!);
      const n = queue.pop()!;
      if (done.has(n)) continue;
      done.add(n);
      if (n !== start) {
        if (goesOn(n, way, NaN, MOTORWAY)) { hit = n; break; }
        if (goesOn(n, way, NaN)) exit ??= n; // the nearest one; a motorway further on still wins
      }
      for (const t of steps(n, way)) {
        const m = far(t, way);
        const d = dist.get(n)! + net.metres(n, m);
        if (done.has(m) || !MOTORWAY.test(t.w.tags.highway) || !net.usable(t) || d > maxM || d >= (dist.get(m) ?? Infinity)) continue;
        dist.set(m, d);
        back.set(m, t);
        queue.push(m);
      }
    }
    const end = hit ?? exit;
    if (end === null) continue;
    extended++;
    for (let n = end; n !== start;) {
      const t = back.get(n)!;
      if (!net.claimed(t)) { net.claim(t, s); mine.push(...bothWays(t)); }
      n = far(t, way === 1 ? -1 : 1);
    }
  }
  let dropped = 0;
  for (let again = true; again;) {
    again = false;
    for (const s of mine) if (net.claimed(s) && (open(s, 1) || open(s, -1))) { net.unclaim(s); dropped++; again = true; }
  }
  return { extended, dropped };
}

export interface OutWay { id: number; highway: string; oneway: boolean; nodes: number[] }

/** Ends of the written motorways and ramps that lead nowhere or start from nothing; `realEnd` = the road ends there in OSM too. */
export function motorwayDeadEnds(ways: OutWay[], loop: OutWay[], realEnd: (node: number, way: 1 | -1) => boolean): string[] {
  const starts = new Set<number>(), ends = new Set<number>(); // nodes some segment leaves / arrives at
  for (const w of [...ways, ...loop]) for (let i = 1; i < w.nodes.length; i++) {
    starts.add(w.nodes[i - 1]); ends.add(w.nodes[i]);
    if (!w.oneway) { starts.add(w.nodes[i]); ends.add(w.nodes[i - 1]); }
  }
  const out: string[] = [];
  for (const w of ways) {
    if (!MOTORWAY.test(w.highway) || !w.oneway) continue;
    const a = w.nodes[0], b = w.nodes[w.nodes.length - 1];
    if (!starts.has(b) && !realEnd(b, 1)) out.push(`way ${w.id} ends at node ${b} with no way on`);
    if (!ends.has(a) && !realEnd(a, -1)) out.push(`way ${w.id} starts at node ${a} with no way in`);
  }
  return out;
}

/**
 * The id of piece `n` of `count` of an OSM way. The OSM id itself only when the way is written whole and the loop file
 * has no way of that id: heights are merged by id, so a shared one would overwrite the loop's (finding 8).
 */
export const pieceId = (wayId: number, n: number, count: number, loopIds: ReadonlySet<number>): number =>
  (count === 1 && !loopIds.has(wayId) ? wayId : 1e11 + wayId * 100 + n);

/** Loop ways whose node pair A-B now has nodes between them in OSM (the way was split or redrawn since the loop file). */
export function editedLoopPairs(loop: { id: number; nodes: number[] }[], ways: Iterable<OsmWay>): { loopWay: number; way: number; added: number[] }[] {
  const pairs = new Map<string, number>();
  const nodes = new Set<number>();
  for (const w of loop) w.nodes.forEach((n, i) => {
    nodes.add(n);
    if (i > 0) { pairs.set(`${w.nodes[i - 1]},${n}`, w.id); pairs.set(`${n},${w.nodes[i - 1]}`, w.id); }
  });
  const out: { loopWay: number; way: number; added: number[] }[] = [];
  for (const w of ways) {
    let last = -1;
    w.refs.forEach((n, i) => {
      if (!nodes.has(n)) return;
      const loopWay = last >= 0 && i - last > 1 ? pairs.get(`${w.refs[last]},${n}`) : undefined;
      if (loopWay !== undefined) out.push({ loopWay, way: w.id, added: w.refs.slice(last + 1, i) });
      last = i;
    });
  }
  return out;
}

/** Ids used twice across the written files and the loop file. */
export function duplicateIds(ids: number[]): number[] {
  const seen = new Set<number>();
  return [...new Set(ids.filter((id) => seen.has(id) || !seen.add(id)))];
}

/**
 * Replaces all files or none (finding 9; review P10 round 1 finding 4): every new file is written beside its target and
 * every old one copied before the first rename, and a rename that fails (EPERM on Windows while a program has the file
 * open) puts the old files back. `rename` is for tests.
 */
export function writeSet(files: { path: string; text: string }[], rename: (from: string, to: string) => void = renameSync): void {
  const old = files.map((f) => existsSync(f.path));
  let keepOld = false;
  let replaced = 0;
  try {
    for (const f of files) writeFileSync(`${f.path}.tmp`, f.text);
    files.forEach((f, i) => { if (old[i]) copyFileSync(f.path, `${f.path}.old`); });
    for (const f of files) { rename(`${f.path}.tmp`, f.path); replaced++; }
  } catch (e) {
    const stuck: string[] = [];
    files.slice(0, replaced).forEach((f, i) => {
      try { if (old[i]) copyFileSync(`${f.path}.old`, f.path); else rmSync(f.path); } catch { stuck.push(f.path); }
    });
    if (stuck.length) {
      keepOld = true;
      throw new Error(`${(e as Error).message}; these files are new and the rest old, copy their .old files back by hand: ${stuck.join(', ')}`, { cause: e });
    }
    throw e;
  } finally {
    for (const f of files) {
      rmSync(`${f.path}.tmp`, { force: true });
      if (!keepOld) rmSync(`${f.path}.old`, { force: true });
    }
  }
}
