// Review PR12 round 6, findings 1, 2, 7, 8, 9: the logic of tools/fetch-roads.ts on small made-up maps (the Geofabrik
// extracts are only on the PC).
import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createRouteMatcher, duplicateIds, editedLoopPairs, fromOf, fuzzy, joinMotorways, motorwayDeadEnds, pieceId, stepsByNode, toOf, writeSet,
  type OsmWay, type Step,
} from '../../tools/lib/road-select';

const way = (id: number, refs: number[], highway = 'motorway', tags: Record<string, string> = {}): OsmWay => ({ id, refs, tags: { highway, ...tags } });
const driven = (ways: OsmWay[], nodes: number[]) => {
  const steps: string[] = [];
  const res = createRouteMatcher(ways, new Set(nodes))(nodes, (s) => steps.push(`${fromOf(s)}>${toOf(s)}`));
  return { steps, ...res };
};

describe('matching an OSRM node route to OSM ways', () => {
  // A motorway exit at node 100 whose main-line and ramp nodes were added in one edit: their ids share the 10 printed digits.
  const main = [12944206639, 12944206652], ramp = [12944206641, 12944206653];
  const printed = [12944206640, 12944206650];
  const ways = [way(2, [100, ...ramp, 300], 'motorway_link', { oneway: 'yes' }), way(1, [100, ...main, 200])];

  it('keeps to the main line when two nodes in a row share their printed id with a ramp node (finding 1)', () => {
    for (const [i, n] of main.entries()) expect([fuzzy(n), fuzzy(ramp[i])]).toEqual([[printed[i]], [printed[i]]]);
    expect(driven(ways, [100, ...printed, 200]).steps).toEqual([`100>${main[0]}`, `${main[0]}>${main[1]}`, `${main[1]}>200`]);
    expect(driven(ways, [100, ...printed, 300]).steps).toEqual([`100>${ramp[0]}`, `${ramp[0]}>${ramp[1]}`, `${ramp[1]}>300`]);
  });

  it('never repairs a gap against a one-way road (finding 7)', () => {
    // route 1 -> 2 (gone) -> 3; the only short link is a ramp running 3 -> 1
    const street = [way(10, [0, 1], 'primary'), way(11, [3, 1], 'motorway_link', { oneway: 'yes' }), way(12, [3, 4], 'primary')];
    const r = driven(street, [0, 1, 2, 3, 4]);
    expect(r.steps).toEqual(['0>1', '3>4']);
    expect(r.bridged).toBe(0);
    expect(r.gaps.length).toBeGreaterThan(0);
    // with a legal way round it takes that one
    const round = driven([...street, way(13, [1, 5, 3], 'primary')], [0, 1, 2, 3, 4]);
    expect(round.steps).toEqual(['0>1', '1>5', '5>3', '3>4']);
    expect(round.bridged).toBe(1);
  });
});

describe('motorways cut by a street-network box (finding 2)', () => {
  /** Nodes lie on a line, 100 m apart by number; `box` = segments the box claimed, `routes` = claimed by a corridor. */
  const run = (ways: OsmWay[], box: [number, number][], routes: [number, number][], maxM = 5000) => {
    const owner = new Set<string>(routes.map(([w, i]) => `${w},${i}`));
    const area: Step[] = box.map(([w, i]) => { owner.add(`${w},${i}`); return { w: ways.find((x) => x.id === w)!, i, dir: 1 }; });
    const key = (s: Step) => `${s.w.id},${s.i}`;
    const r = joinMotorways({
      around: stepsByNode(ways), claimed: (s) => owner.has(key(s)), claim: (s) => { owner.add(key(s)); }, unclaim: (s) => { owner.delete(key(s)); },
      usable: () => true, loop: () => false, metres: (a, b) => Math.abs(a - b) * 100,
    }, area, maxM);
    return { ...r, owner: [...owner].sort() };
  };

  it('extends a cut main line forwards and backwards to the imported corridor, past an exit', () => {
    // 1 -> 9 one way; the box has 4-5, the corridor 1-2 and 8-9; a street exit at 6
    const ways = [way(1, [1, 2, 3, 4, 5, 6, 7, 8, 9]), way(2, [6, 60], 'primary')];
    const r = run(ways, [[1, 3]], [[1, 0], [1, 7]]);
    expect(r.owner).toEqual(['1,0', '1,1', '1,2', '1,3', '1,4', '1,5', '1,6', '1,7']);
    expect(r).toMatchObject({ extended: 2, dropped: 0 });
  });

  it('extends to the nearest exit when no corridor is in reach', () => {
    const ways = [way(1, [3, 4, 5, 6, 7, 8]), way(2, [6, 61, 62], 'motorway_link', { oneway: 'yes' }), way(3, [62, 63], 'primary'), way(4, [2, 3], 'primary')];
    const r = run(ways, [[1, 0], [1, 1]], [[3, 0], [4, 0]], 9000); // the ramp 6 -> 62 ends at an imported street
    expect(r.owner).toEqual(['1,0', '1,1', '1,2', '2,0', '2,1', '3,0', '4,0']);
    expect(r.dropped).toBe(0);
  });

  it('drops a piece that reaches neither, back to where the traffic can leave', () => {
    const ways = [way(4, [1, 2], 'primary'), way(1, [2, 3, 4, 5, 6, 90, 91]), way(2, [3, 30], 'motorway_link', { oneway: 'yes' }), way(3, [30, 31], 'primary')];
    const r = run(ways, [[1, 0], [1, 1], [1, 2], [2, 0]], [[3, 0], [4, 0]], 250);
    expect(r.owner).toEqual(['1,0', '2,0', '3,0', '4,0']); // 2 -> 3 -> ramp stays, 3 -> 4 -> 5 led nowhere
    expect(r.dropped).toBe(2);
  });

  it('leaves a motorway alone where it ends in OSM too', () => {
    const r = run([way(4, [1, 2], 'primary'), way(1, [2, 3, 4])], [[1, 0], [1, 1]], [[4, 0]]);
    expect(r).toMatchObject({ extended: 0, dropped: 0, owner: ['1,0', '1,1', '4,0'] });
  });

  it('an extension goes with the piece it was made for (review P10 round 1 finding 3)', () => {
    // The box has 5 -> 6; the corridor starts at 8 (300 m on). Backwards nothing is in reach: the piece is cut, and 6 -> 8 with it.
    const ways = [way(1, [1, 2, 3, 4, 5, 6, 7, 8, 9])];
    const r = run(ways, [[1, 4]], [[1, 7]], 300);
    expect(r).toMatchObject({ extended: 1, dropped: 3, owner: ['1,7'] });
    // and of a two-ended piece with a ramp in the middle of the extension only the part after the way in stays
    const ramp = [...ways, way(2, [60, 7], 'motorway_link', { oneway: 'yes' }), way(3, [61, 60], 'primary')];
    expect(run(ramp, [[1, 4], [2, 0]], [[1, 7], [3, 0]], 300).owner).toEqual(['1,6', '1,7', '2,0', '3,0']);
  });

  it('a street counts as an exit only when it is imported and may be driven that way (review P10 round 1 finding 2)', () => {
    // 2 -> 3 -> 4 -> ramp -> 40; main line on to 6 (no import there); streets 40-41 and 40-42 in OSM
    const ways = (oneway: string) => [way(4, [1, 2], 'primary'), way(1, [2, 3, 4, 5, 6]), way(2, [4, 40], 'motorway_link', { oneway: 'yes' }), way(3, [40, 41], 'primary', { oneway }), way(5, [40, 42], 'primary')];
    const box: [number, number][] = [[1, 0], [1, 1], [2, 0]];
    expect(run(ways('no'), box, [[4, 0], [3, 0]], 50).owner).toEqual(['1,0', '1,1', '2,0', '3,0', '4,0']);
    expect(run(ways('no'), box, [[4, 0]], 50).owner).toEqual(['4,0']); // the street is not exported: the ramp leads nowhere
    expect(run(ways('-1'), box, [[4, 0], [3, 0]], 50).owner).toEqual(['3,0', '4,0']); // exported, but one way toward the ramp
  });
});

describe('checks on the written network', () => {
  const w = (id: number, nodes: number[], highway = 'motorway', oneway = true) => ({ id, nodes, highway, oneway });

  it('reports motorway ends with no way on and starts with no way in, ramps too, except real ends (findings 1 and 2)', () => {
    const ways = [w(1, [1, 2, 3]), w(2, [3, 4]), w(3, [10, 11]), w(4, [20, 21], 'primary'), w(5, [2, 30], 'motorway_link'), w(6, [2, 20], 'motorway_link')];
    expect(motorwayDeadEnds(ways, [w(9, [11, 12])], (n) => n === 1)).toEqual([
      'way 2 ends at node 4 with no way on', 'way 3 starts at node 10 with no way in', 'way 5 ends at node 30 with no way on',
    ]);
    expect(motorwayDeadEnds(ways, [w(9, [11, 12])], (n) => n === 1 || n === 4 || n === 10 || n === 30)).toEqual([]);
  });

  it('gives a piece of a loop way its own id, and finds loop ways edited since (finding 8)', () => {
    const loop = [{ id: 70, nodes: [1, 2, 3] }];
    const now = [way(70, [1, 2, 25, 3]), way(71, [3, 4])];
    expect(editedLoopPairs(loop, now)).toEqual([{ loopWay: 70, way: 70, added: [25] }]);
    const ids = new Set([70]);
    expect(pieceId(71, 0, 1, ids)).toBe(71);
    expect(pieceId(70, 0, 1, ids)).not.toBe(70); // written whole, but the loop file has way 70 with its own heights
    expect(duplicateIds([70, pieceId(70, 0, 2, ids), pieceId(70, 1, 2, ids), pieceId(71, 0, 1, ids)])).toEqual([]);
    expect(duplicateIds([70, 71, 70, 70])).toEqual([70]);
  });
});

describe('writing the files (finding 9)', () => {
  let dir = '';
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('replaces all files, or none when one cannot be written', () => {
    dir = mkdtempSync(join(tmpdir(), 'roads-'));
    const a = join(dir, 'a.json'), b = join(dir, 'b.json');
    writeFileSync(a, 'old a');
    writeFileSync(b, 'old b');
    expect(() => writeSet([{ path: a, text: 'new a' }, { path: join(dir, 'missing', 'b.json'), text: 'new b' }])).toThrow();
    expect(readFileSync(a, 'utf8')).toBe('old a');
    writeSet([{ path: a, text: 'new a' }, { path: b, text: 'new b' }]);
    expect([readFileSync(a, 'utf8'), readFileSync(b, 'utf8')]).toEqual(['new a', 'new b']);
    expect(readdirSync(dir).sort()).toEqual(['a.json', 'b.json']);
    expect(existsSync(`${a}.tmp`)).toBe(false);
  });

  it('puts every file back when a later rename fails, as on Windows with a file that is open (review P10 round 1 finding 4)', () => {
    dir = mkdtempSync(join(tmpdir(), 'roads-'));
    const [a, b, c] = ['a.json', 'b.json', 'c.json'].map((f) => join(dir, f));
    writeFileSync(a, 'old a');
    writeFileSync(c, 'old c'); // b is new
    const set = [{ path: a, text: 'new a' }, { path: b, text: 'new b' }, { path: c, text: 'new c' }];
    expect(() => writeSet(set, (from, to) => {
      if (to === c) throw Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' });
      renameSync(from, to);
    })).toThrow('EPERM');
    expect(readdirSync(dir).sort()).toEqual(['a.json', 'c.json']);
    expect([readFileSync(a, 'utf8'), readFileSync(c, 'utf8')]).toEqual(['old a', 'old c']);
  });
});
