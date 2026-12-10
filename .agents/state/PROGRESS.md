# Progress

> Handoff file for agents. Read this first in every session; update it before you stop. Keep it under 60 lines.

## READY: P0 (physics sandbox), 2026-12-10

- **Start**: double-click `start.cmd` (or `npm run dev -- --open`), then `http://localhost:5173/?tiles=off`; press a key. Keys: README section 3.2.
- **This phase added**: a 500 m arena with one car (W/S/A/D, Space handbrake, S reverses at standstill); chase camera with mouse
  drag for yaw and pitch; 30 fps cap with 60 Hz physics (`?fps=`); F9 bug report to `debug/`; `window.__rd`; `npm run playtest`.
- **Evidence**: `npm run verify:phase` green at P0 close (95 unit, 22 e2e, 33 + 7 acceptance); evaluator round 2 PASS WITH CONDITIONS
  (`reports/eval/P0.md`); final Playtester round PASS, 0 S1 / 0 S2 (`reports/playtest/261210-0011/Playtester.md`).
- **Questions for the user (yes / no)**:
  1. Does a double-click of `start.cmd` open the game with no server already running?
  2. Does the default 30 fps look smooth on your screen (it was about 22 fps when you first played)?
  3. Is the car feel acceptable: no rollover, no body roll, handbrake slows without drifting, sharp steering at mid speed?
  4. Is the camera right: distance, drag speed, up/down direction, 2 s recentre?
  5. Did F9 save a report you could open?

## Now

- **Phase**: P1 (road corridor). Planned 2026-12-10 (Dev Loop step 1 done); waiting for the user's OK on the task list. P0 is closed and merged to `main`; its READY questions above are still open.
- **Last task**: P1-6 (corridor) code done, status `blocked`: `src/engine/world/corridor.ts` exports `buildCorridor`, `Corridor`, `WorldConstraint`; `roadWorld().corridor` is wired (lazy getter). One acceptance case still fails, also on 3cae9ad and unrelated to the corridor: `nearestEdge names the road at a known place` (nearest edge to 47.55,-122.3205 is edge 2632, an unnamed motorway_link without ref). Needs a decision: name/ref for unnamed links, or a different test point.
- **Next task**: resolve the P1-6 blocker above, then P1-7 (colliders, real `corridor` scene replacing the placeholder in `game.scenes`), P1-8, P1-9 (group P1-a), playtest, P1-10 .. P1-13 (group P1-b).
- **Branch**: `phase/P1`.
- **Specs**: `docs/Tasks.md` section 3 (P1, design v2) and its "P1 通用约定". Acceptance tests: `tests/acceptance/P1/` (locked; not part of `npm run verify`).

## Decisions made by agents (newest first)

- 2026-12-10 (P1-6): polygon-clipping throws on the one-shot union of the real network (with any rounding), so the union runs per 500 m cell in cell-local coordinates, each result clipped to its cell, and a cell that throws is split in 4 (down to 31.25 m; 12 splits on real data). Grid lines sit at 0.005 + k * 31.25 so no 1 cm-rounded vertex is on one. `polygons` are therefore per-cell pieces (883 on real data); cut edges are dropped from `walls` (30002 segments) and `contains` tests only the rings of the point's own cell, so cuts never flip inside/outside. A 12-gon (radius = largest half-width) patches every node with degree >= 2, not only >= 3, because flat ribbon caps leave a wedge gap at any bend; dead ends keep their flat cap as a wall. Self-intersecting ribbons are replaced by per-segment quads + 12-gons at inner vertices. `nearestValidPose` stays >= 3 m from edge ends (dead-end caps are walls), y = 1. `Corridor.addColliders` throws and `game.scenes.corridor` rejects until P1-7. `roadWorld().corridor` is built on first access (~1 s).

- 2026-12-10 (P1-5): "left" of travel (dx, dz) is (dz, -dx) (east -> north). `offsetPolyline` returns `[]` for < 2 distinct points; ribbon rings have positive shoelace area in (x, z). For P1-6: 5 of 5220 real ribbons self-intersect (4 closed cul-de-sac edges with from === to: 261, 435, 3389, 3390; 1 kinked short edge 4145) and 3 have a short inner fold (3390, 4145, 2888); polygon-clipping should absorb these in the union, but test it. 224 edges are shorter than their width (junction stubs).

- 2026-12-10 (P1-4): `roadWorld()` returns `{ enu, graph }` for now; P1-6 adds `corridor`. The 1st Ave S Bridge via point is replaced by an SR 99 northbound point at 47.5670,-122.3393 (the bridge point sat on an off-ramp). `game.routes.loop` is built at module import.

- 2026-12-10 (P1-3): `engine/world` exports `buildRoadGraph` and the types `RoadGraph`, `RoadEdge`, `LoopRoadsJson`. Edges split at way ends and nodes used by 2+ way slots; a two-way edge is one `RoadEdge` walked both ways; `route` returns `[]` when unreachable, `[node]` when from = to. `nearestEdge`/`nearestNode` use a 200 m grid with ring search and are slow only for points very far from any road.

- 2026-12-10 (P1-2): fetch-osm keeps I 5 tunnel ways (downtown lid) and drops only SR 99 tunnel ways; adds airport-area motorway..secondary + links and a 4th query (roads within 150 m of the highways). BFS over the data: Space Needle <-> SeaTac and <-> Pike Place routable both ways, all four highways and Alaskan Way in one strongly connected component. Reversible lanes are excluded.

- 2026-12-10 (user): the agent fetches the road network from Overpass itself; the new dependency `polygon-clipping` is approved.
- 2026-12-10 (planner): the OSM fetch tool is TypeScript (`tools/fetch-osm.ts`, `npm run fetch:osm`), not Python.
- 2026-12-10 (planner): additive P1 contracts: `Vehicle.spawn(pose, forwardSpeed = 0)`, `Scene.reset?()`, `RoadGraph.nearestNode`, `followRoute(...)` returns `Bot & { progress() }`, game exports `ORIGIN` and `roadWorld()`.
- 2026-12-10 (planner): `WorldConstraint` moves to `engine/world`, `LatLon` to `engine/geo`; core re-exports them type-only.
- 2026-12-09 (planner): `GameDefinition`, `Scene`, `EngineContext` types live in `engine/core`, because the engine may not import the game.
- 2026-12-09 (planner): `EngineContext = { physics, view | null }`; `view: null` means headless. `SceneView` is defined in `engine/render`.
- 2026-12-09 (planner): `runHeadless` takes an extra required `game: GameDefinition` (additive to design doc 4.9).
- 2026-12-09 (planner): reverse = brake held with throttle 0 and forward speed below 0.5 m/s; reverse top speed about 8 m/s.
- 2026-12-09 (planner): the game exports `game`, `carPhysics`, `chaseCameraConfig` from `src/games/rainier-drive/index.ts`.
- 2026-12-09 (planner): the physics scene has an arena `WorldConstraint`; the `no-tunnel` invariant uses it.
- 2026-12-09 (planner): in P0 `__rd.teleport` takes scene-provided names only (`center`); lat/lon and `autopilot` arrive with P1.
- 2026-12-09 (planner): `tsconfig.json` excludes `tests/acceptance` so typecheck does not fail on modules that do not exist yet.
- 2026-12-09 (planner): the uncommitted design v2 and loop setup were committed to `main` as a baseline (235dec1) so step 0 could start clean.
- 2026-12-09: physics step fixed at 60 Hz while render is capped at 30 fps (design doc 5).
- 2026-12-09: `reports/` is git-ignored; evidence worth keeping is promoted to `tests/fixtures/`.

## Known issues

- 2026-12-10 (playtest 261210-0011, not scheduled): G1 with the camera pitched low next to the perimeter wall the car is hidden (camera has no collision); G2 `?fps=0x10` is accepted as 16; `replay` with an out-of-arena spawn lets the car fall out of the world.
- 2026-12-10 (eval round 2, not scheduled): N9 fps cap overshoots up to 10% on displays that are not a multiple of it (32.8 fps at 165 Hz); the drawn pose is not interpolated with alpha; N4 W+S together ignores the brake; N3 see F9 replay above.
- 2026-12-09 (playtest 261209-2334, not scheduled): F3 chase camera has no collision, near the perimeter wall it sits outside the wall; F6 holding throttle into a wall at a shallow angle crawls at 3.7 m/s; F10 production build is one 4.9 MB chunk.
- 2026-12-09: F9 replay.json has no start velocity; a report taken mid-motion (buffer full, 600 steps) replays from rest at the start pose, not bit-exact.
- 2026-12-09 (playtest 261209-2257, not scheduled): F5 monkey bot hugs the perimeter and rarely exceeds 25 m/s; F6 wall hits penetrate up to 0.45 m for one tick (no tunnelling); F8 spawn() accepts bad poses (below ground, inside walls, upside down) - P0-10 teleport must only use safe named poses; F9 any brake at standstill reverses.
- 2026-12-09: vitest fails with "Cannot read properties of undefined (reading 'config')" when the shell cwd has a lowercase drive letter (Git Bash `cd /d/...`). Use `cd /D/...` or PowerShell.
- Open question for the user: Jarvis round 3 (doc language, rule layers, 0base).
- `docs/Tasks.md` was aligned with design v2 on 2026-12-10 (sections 0, 1, 4); if anything still disagrees, section 3 wins.

## How to resume

- **From another machine or a cloud session** (the user plans to continue P1 from the phone): `git switch phase/P1`, `npm install`, `npx playwright install chromium`. Saying `开工 P1` there counts as the OK on the P1 task list.
  - P1-2 needs to reach `overpass-api.de`; if the sandbox blocks it, mark P1-2 `blocked` and say so: it can be run on the PC.
  - `.claude/hooks/guard-shell.mjs` denies every `git push` (project rule). A cloud session cannot hand work back without a push: ask the user before changing that rule.
  - No GPU there: frame-rate numbers mean nothing; `tests/e2e/fps.spec.ts` may fail if the page cannot reach 55 fps uncapped.

1. `git status`, `git log --oneline -5`.
2. Read your task in `.agents/state/tasks.json`.
3. Read the design doc sections the task names.
