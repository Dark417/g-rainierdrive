# Progress

> Handoff file for agents. Read this first in every session; update it before you stop. Keep it under 60 lines.

## READY: P0 (physics sandbox), 2026-12-10

- **Start**: double-click `start.cmd` (or `npm run dev -- --open`), then `http://localhost:5173/?tiles=off`; press a key. Keys: README section 3.2.
- **This phase added**: a 500 m arena with one car (W/S/A/D, Space handbrake, S reverses at standstill); chase camera with mouse
  drag for yaw and pitch; 30 fps cap with 60 Hz physics (`?fps=`); F9 bug report to `debug/`; `window.__rd`; `npm run playtest`.
- **Evidence**: `npm run verify:phase` green (95 unit, 22 e2e, 33 + 7 acceptance); evaluator round 2 PASS WITH CONDITIONS
  (`reports/eval/P0.md`); final Playtester round PASS, 0 S1 / 0 S2 (`reports/playtest/261210-0011/Playtester.md`).
- **Questions for the user (yes / no)**:
  1. Does a double-click of `start.cmd` open the game with no server already running?
  2. Does the default 30 fps look smooth on your screen (it was about 22 fps when you first played)?
  3. Is the car feel acceptable: no rollover, no body roll, handbrake slows without drifting, sharp steering at mid speed?
  4. Is the camera right: distance, drag speed, up/down direction, 2 s recentre?
  5. Did F9 save a report you could open?

## Now

- **Phase**: P1 (road corridor). Planned 2026-12-10 (Dev Loop step 1 done); waiting for the user's OK on the task list. P0 is closed and merged to `main`; its READY questions above are still open.
- **Last task**: P1-6 engine part (corridor, `src/engine/world/corridor.ts`), 2026-12-10, cloud session on branch `claude/keen-newton-nvmaa6`; checked with `npm run verify:logic` + `tests/unit/corridor.test.ts` only. P1-1, P1-5 done before it.
- **P1-2 blocked** (2026-12-10): `tools/fetch-osm.ts` + `fetch:osm` written and unit-tested, but Overpass resets TLS from the cloud sandbox, so `data/loop-roads.json` and `tests/unit/loopdata.test.ts` are missing. Run `npm run fetch:osm` on the PC, then add the test (see task notes). P1-3 and P1-7 need the data.
- **P1-3 partial** (2026-12-10): `src/engine/world/roadgraph.ts` (`buildRoadGraph`, `RoadGraph`, `LoopRoadsJson`) and synthetic `tests/unit/roadgraph.test.ts` done and green; still `passes: false` because the two real-data cases (Space Needle <-> SeaTac route both ways, real build < 500 ms) need `data/loop-roads.json` from P1-2. Add them once the data exists.
- **P1-6 partial** (2026-12-10): `buildCorridor` + synthetic tests green; still `passes: false`: real-data cases, `roadWorld().corridor` wiring and `world.acceptance` need `data/loop-roads.json`. `addColliders` throws until P1-7.
- **Next task**: P1-2 .. P1-4 (road data; P1-2 needs Overpass), then P1-6 .. P1-9 (group P1-a, headless), playtest, P1-10 .. P1-13 (group P1-b, browser).
- **Branch**: `phase/P1`.
- **Specs**: `docs/Tasks.md` section 3 (P1, design v2) and its "P1 通用约定". Acceptance tests: `tests/acceptance/P1/` (locked; not part of `npm run verify`).

## Decisions made by agents (newest first)

- 2026-12-10 (P1-6): `buildCorridor(graph, { spawnY = 1 })`; `WorldConstraint` and `Corridor` live in `engine/world/corridor.ts`. Union = per 100 m tile (pieces grouped by first vertex, no clipping), then one exact union of the tile results (0.4 s vs 1.1 s for one big union; no tile-border walls). Ribbons run 0.5 m past nodes with degree > 1, because coincident end caps make polygon-clipping 0.15.7 throw ("Unable to complete output ring"); 12-gons are turned 0.1 rad. `contains` = even-odd ray cast over the wall band `floor(z / 20)`. `nearestValidPose` = centre-line point of `nearestEdge`, heading from the edge's point order.

- 2026-12-10 (P1-3): `RoadEdge.id` = index in `graph.edges`; `from`/`to` are OSM node ids; `RoadEdge.length` added; `nearestEdge.t` is 0..1 by length; `route(a, a)` = `[a]`; unknown node id gives `[]`; empty graph makes the nearest queries throw. Nodes are way endpoints and nodes used 2+ times; `oneway` edges only go from to.

- 2026-12-10 (P1-5): offset sign: positive `d` = left of the direction of travel (heading north, +d is west). `ribbon` returns an implicitly closed ring (first point not repeated): left side forward, right side back. Fewer than two distinct points gives `[]`. The bevel on the inner side of a very sharp turn can make the offset line self-cross; P1-6's union is expected to absorb that.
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

- 2026-12-10 (P1-6): polygon-clipping can still throw on unlucky real geometry; untested on real OSM. The 0.5 m overrun pokes up to ~4 cm out at sharp degree-2 corners.

- 2026-12-10 (playtest 261210-0011, not scheduled): G1 with the camera pitched low next to the perimeter wall the car is hidden (camera has no collision); G2 `?fps=0x10` is accepted as 16; `replay` with an out-of-arena spawn lets the car fall out of the world.
- 2026-12-10 (eval round 2, not scheduled): N9 fps cap overshoots up to 10% on displays that are not a multiple of it (32.8 fps at 165 Hz); the drawn pose is not interpolated with alpha; N4 W+S together ignores the brake; N3 see F9 replay above.
- 2026-12-09 (playtest 261209-2334, not scheduled): F3 chase camera has no collision, near the perimeter wall it sits outside the wall; F6 holding throttle into a wall at a shallow angle crawls at 3.7 m/s; F10 production build is one 4.9 MB chunk.
- 2026-12-09: F9 replay.json has no start velocity; a report taken mid-motion (buffer full, 600 steps) replays from rest at the start pose, not bit-exact.
- 2026-12-09 (playtest 261209-2257, not scheduled): F5 monkey bot hugs the perimeter and rarely exceeds 25 m/s; F6 wall hits penetrate up to 0.45 m for one tick (no tunnelling); F8 spawn() accepts bad poses (below ground, inside walls, upside down) - P0-10 teleport must only use safe named poses; F9 any brake at standstill reverses.
- 2026-12-09: vitest fails with "Cannot read properties of undefined (reading 'config')" when the shell cwd has a lowercase drive letter (Git Bash `cd /d/...`). Use `cd /D/...` or PowerShell.
- None in code. Open questions for the user: Jarvis rounds 2 and 3.
- `docs/Tasks.md` sections 0, 3 and 4 are still written for design v1; re-split P1 when P1 starts.

## How to resume

- **From another machine or a cloud session** (the user plans to continue P1 from the phone): `git switch phase/P1`, `npm install`, `npx playwright install chromium`. Saying `开工 P1` there counts as the OK on the P1 task list.
  - P1-2 needs to reach `overpass-api.de`; if the sandbox blocks it, mark P1-2 `blocked` and say so: it can be run on the PC.
  - `.claude/hooks/guard-shell.mjs` denies every `git push` (project rule). A cloud session cannot hand work back without a push: ask the user before changing that rule.
  - No GPU there: frame-rate numbers mean nothing; `tests/e2e/fps.spec.ts` may fail if the page cannot reach 55 fps uncapped.

1. `git status`, `git log --oneline -5`.
2. Read your task in `.agents/state/tasks.json`.
3. Read the design doc sections the task names.
