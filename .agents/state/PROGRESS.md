# Progress

> Handoff file for agents. Read this first in every session; update it before you stop. Keep it under 60 lines.

## READY: P0 (physics sandbox), 2026-12-10

- **Start**: double-click `start.cmd` (or `npm run dev -- --open`), then `http://localhost:5173/?tiles=off`; press a key. Keys: README section 3.2.
- Evidence and what P0 added: `.agents/history.md` (2026-12-10 P0 done), `reports/eval/P0.md`, `reports/playtest/261210-0011/Playtester.md`.
- **Questions for the user (yes / no)**:
  1. Does a double-click of `start.cmd` open the game with no server already running?
  2. Does the default 30 fps look smooth on your screen (it was about 22 fps when you first played)?
  3. Is the car feel acceptable: no rollover, no body roll, handbrake slows without drifting, sharp steering at mid speed?
  4. Is the camera right: distance, drag speed, up/down direction, 2 s recentre?
  5. Did F9 save a report you could open?

## Now

- **Phase**: P1 (road corridor), planned 2026-12-10; P0 closed and merged to `main`, its READY questions still open. Specs: `docs/Tasks.md` section 3 and "P1 通用约定"; acceptance tests `tests/acceptance/P1/` (locked, not in `npm run verify`).
- **Last task**: P1-10, P1-11, P1-12 (browser half), 2026-12-10, cloud, branch `claude/keen-newton-nvmaa6`, proven on the test-only page `/tests/fixtures/corridor.html?tiles=off` (game built from `tests/fixtures/mini-roads.json`): `tests/e2e/corridor.spec.ts` mirrors every P1 browser acceptance case; verify:logic, e2e (except `fps.spec.ts`, no GPU), playtest, P0 acceptance green.
- **P1 partial, all waiting for `data/loop-roads.json`** (P1-2 blocked: Overpass resets TLS from the cloud sandbox; run `npm run fetch:osm` on the PC, then add `tests/unit/loopdata.test.ts`, see task notes). Engine code and synthetic tests are green; each stays `passes: false` until its real-data part lands:
  - P1-3 `roadgraph.ts`: owes the Space Needle <-> SeaTac route both ways and real build < 500 ms.
  - P1-6 `corridor.ts`: owes real-data cases, `roadWorld().corridor` and `world.acceptance`.
  - P1-4 `roads.ts` (`createRoadWorld`, `buildLoopRoute`, `LOOP_VIA` unverified, `TELEPORTS`): owes `roadWorld()` (3 lines under `// P1-2 wiring:`), `game.routes.loop`, `game.teleports`, real-data `loop-route` cases.
  - P1-7 `corridor-scene.ts` (`createCorridorScene(world, teleports)`): owes `game.scenes.corridor = (ctx) => createCorridorScene(roadWorld(), TELEPORTS)(ctx)` and acceptance group `corridor scene`.
  - P1-8 `followRoute`: owes the whole-loop acceptance case (needs the corridor scene and `game.routes.loop`); record its time and max deviation in the task notes.
  - P1-10 .. P1-12 (shell, road drawing, HUD, R, teleport by lat/lon, autopilot): owe only the real wiring above (`game.scenes.corridor`, `game.routes.loop = buildLoopRoute(roadWorld(), LOOP_VIA)`, `game.teleports = TELEPORTS`), then `tests/acceptance/P1/browser.acceptance.spec.ts`.
- **Next task**: P1-2 (road data on the PC), the real wiring, then P1-9 (playtest), P1-13 (README). Phase branch: `phase/P1`.

## Decisions made by agents (newest first)

- 2026-12-10 (P1-10..12): `src/shell.ts` `startShell(game, { cameraConfig, createHud, resetKey })`; `main.ts` is one call. Scene gains optional `toLocal(LatLon)` and `roadName()` (refreshed every 6 steps by the scene). `SceneView.addPolygons / addLines / setFog`. Autopilot = testkit `followRoute(route, { start })` injected by the shell; a function override in `KeyboardInput`; any key but F9 takes over. `RESET_KEY` lives in `bindings.ts`. Replay records the start forward speed.
- 2026-12-10 (P1-4/P1-7): game layer is written as functions of the data so it is testable before P1-2; `buildLoopRoute` picks, per node pair of a route, the shortest edge that can be driven that way (helper in `roads.ts`, engine untouched). Corridor scene spawns at `nearestValidPose(0,0,0)`; `reset()` = `spawn(nearestValidPose(position), 0)`.

- 2026-12-10 (P1-8): `followRoute` resamples the route every 1 m; curvature = max over half-windows 4/8/16/32 m of |turning| / window; target speed = sqrt(4 / curvature), 4..cruise m/s, braking pass at 3 m/s^2, 2 m/s at the end, then brake to a stop (no brake below 1 m/s, so it never reverses). Look-ahead 4 m + 0.5 s * speed; steering maps the pursuit angle with the shared car's wheelbase 2.8 m and its speed-dependent max steer (constants in `bots.ts`, the bot only sees `VehicleState`). Closed route (ends within 1 m): curvature wraps; progress searches 40 samples forward only.
- 2026-12-10 (P1-7): walls = 1 m thick boxes, inner face on the ring edge, friction 0, ONE compound collider (`PhysicsWorld.addStaticBoxes`, in the Design Doc 4 drift table): 40000 separate colliders cost 4.5 ms per step, the compound ~20 us. A box runs 0.5 m past a vertex where the next wall turns toward the road (ghost hits stopped cars at 7 degree kinks). `spawn` sets linvel along the nose.
- 2026-12-10 (P1-6): `buildCorridor(graph, { spawnY = 1 })`; `WorldConstraint` and `Corridor` in `engine/world/corridor.ts`. Union per 100 m tile, then one union of the tiles. Ribbons run 0.5 m past nodes with degree > 1 (coincident end caps make polygon-clipping 0.15.7 throw); 12-gons turned 0.1 rad. `contains` = even-odd ray cast over wall band `floor(z / 20)`. `nearestValidPose` = centre-line point of `nearestEdge`, heading from the edge's point order.
- 2026-12-10 (P1-3): `RoadEdge.id` = index in `graph.edges`; `from`/`to` are OSM node ids; `RoadEdge.length` added; `nearestEdge.t` is 0..1 by length; `route(a, a)` = `[a]`; unknown id gives `[]`; empty graph makes nearest queries throw. Nodes = way endpoints and nodes used 2+ times; `oneway` edges only go from to.
- 2026-12-10 (P1-5): offset sign: positive `d` = left of travel. `ribbon` returns an implicitly closed ring (left side forward, right side back). Fewer than two distinct points gives `[]`.
- 2026-12-10 (user): the agent fetches the road network from Overpass itself; `polygon-clipping` is approved.
- 2026-12-10 (planner): OSM fetch tool is TypeScript (`tools/fetch-osm.ts`, `npm run fetch:osm`). Additive P1 contracts: `Vehicle.spawn(pose, forwardSpeed = 0)`, `Scene.reset?()`, `RoadGraph.nearestNode`, `followRoute(...)` returns `Bot & { progress() }` (Design Doc 4.9 still says `routeFollower`), game exports `ORIGIN` and `roadWorld()`. `WorldConstraint` moves to `engine/world`, `LatLon` to `engine/geo`.
- 2026-12-09 (planner): the game exports `game`, `carPhysics`, `chaseCameraConfig` from `src/games/rainier-drive/index.ts`; `GameDefinition`, `Scene`, `EngineContext` live in `engine/core`; `EngineContext = { physics, view | null }`; `runHeadless` takes a required `game`; reverse = brake held, throttle 0, speed < 0.5 m/s; `tsconfig.json` excludes `tests/acceptance`. Older P0 decisions: `.agents/history.md` and the Design Doc drift table.

## Known issues

- 2026-12-10 (P1-12): the autopilot starts from the car's spot but keeps its heading; facing against the route (e.g. a teleport landing on a carriageway the other way) it U-turns, which a divided motorway does not allow. Untested on real data.
- 2026-12-10 (P1-7): the corridor scene's `dispose` leaves the corridor colliders in the physics world (`addColliders` returns no handles); fine while the world is disposed with the scene.

- 2026-12-10 (P1-8): `followRoute` proven on synthetic corridors only; real OSM ramps tighter than R 25 or kinks between 1-lane ramps and junctions are untested. Its car constants (wheelbase, max steer) must change if `data/cars.json` physics changes.
- 2026-12-10 (P1-7): wall slide proven on a synthetic network only (a car sliding into a dead-end cap stops).
- 2026-12-10 (P1-6): polygon-clipping can still throw on unlucky real geometry; untested on real OSM. The 0.5 m overrun pokes up to ~4 cm out at sharp degree-2 corners.
- P0 findings not scheduled (camera has no collision, fps cap overshoot, spawn accepts bad poses, 4.9 MB chunk; replay now has start speed but no sideways velocity or spin): see `reports/playtest/` and `reports/eval/P0.md`.
- vitest fails with "Cannot read properties of undefined (reading 'config')" when the shell cwd has a lowercase drive letter (Git Bash `cd /d/...`). Use `cd /D/...` or PowerShell.
- Open questions for the user: Jarvis rounds 2 and 3. `docs/Tasks.md` sections 0 and 1.2-1.3 are still design v1 (section 3 wins).

## How to resume

- Cloud session: `npm install`, `npx playwright install chromium`; no GPU (fps numbers mean nothing); Overpass is blocked, so P1-2 runs on the PC. `.claude/hooks/guard-shell.mjs` denies every `git push`: ask the user before changing that.
- `git status`, `git log --oneline -5`, then your task in `.agents/state/tasks.json` and the design doc sections it names.
