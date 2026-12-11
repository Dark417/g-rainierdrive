# Progress

> Handoff file for agents. Read this first in every session; update it before you stop. Keep it under 60 lines.

## READY: P1 (road corridor), 2026-12-10

- **Start**: double-click `start.cmd`, then `http://localhost:5173/?tiles=off`; press a key. You are on John Street by the Space Needle.
- **New**: the real road network of the Space Needle <-> SeaTac loop (grey, flat), invisible walls you slide along, mph and road name on screen, `R` puts the car back on the road. In the browser console `__rd.autopilot('loop')` drives the loop for you.
- **Evidence**: `reports/eval/P1.md` (PASS), `reports/playtest/261210-2039/Playtester.md` (round 3 PASS), `.agents/history.md`.
- **Known**: bridges and the roads under them are flat junctions until P2 (F5.5 is only "passable"); no scenery yet; frame rate was never measured on the real GPU.
- **Questions (yes / no)**:
  1. Does the car slide along the road edge instead of stopping dead when you brush it?
  2. Does cornering feel right after the tyre grip change (no sliding wide, no tipping)?
  3. Are the roads where you expect them: can you get from the Space Needle onto I-5 south and reach SeaTac?
  4. Are the speed and the road name readable and correct?
  5. Does `R` always get you out when you are stuck?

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

- **Phase**: P2 (Seattle scenery and real heights). P1 passed its review on 2026-12-10 (`reports/eval/P1.md`); its READY questions and P0's are still open. Specs: `docs/Tasks.md` section 4; acceptance tests `tests/acceptance/P2/` (locked, red until P2 is done, so mid-phase the check is `npm run verify`).
- **Branch**: `claude/p2-heights`, cut from `main` at 05b9a44 (P1 was merged by pull request #4). Earlier `phase/P1` (with the cloud line `claude/keen-newton-nvmaa6`) was merged into `main` on 2026-12-10; phase branches are retired, pull requests go into `main`. Branch rules: AGENTS.md section 9.
- **Done on real data** (`data/loop-roads.json`, 4517 ways): P1-1 to P1-12. All of `tests/acceptance/P1/` passes (18 headless, 5 browser), plus P0 acceptance, e2e (except `fps.spec.ts`, no GPU in the cloud) and `npm run playtest`.
- **Merge choices**: engine and game code = this branch; `data/loop-roads.json`, `tools/fetch-osm.ts`, `tests/unit/loopdata.test.ts`, `LOOP_VIA`, `TELEPORTS` and `labelUnnamedLinks` = `phase/P1`.
- **Next task**: planner call on the P2-3 follow-up (seam target missed at 1.6% of nodes), then P2-4 (`city` scene, headless; layered `addColliders`, `cityWorld()`).
- **Last task, P2-3 follow-up (2026-12-10, passes=false)**: new opening rule (pieces inside another layer at < 1 m height difference, no node limit) and junction planes in `surface()`. Walls on another layer's road 605 m -> 15 m; F9 5 closed pairs still closed; synthetic 10% 4-way junction seamless; real 2000-node sample: 31 nodes with a seam >= 0.05 m (worst 0.65 m). Surface 284k vertices / 269k triangles, build 2.1-2.9 s. Numbers in tasks.json notes; new `tests/unit/corridor-real.test.ts`.
- **Last task, P2-3 (2026-12-10, done)**: `buildCorridor(graph, { layered: true })` in `corridor.ts`; `Corridor.polygonLayer`, `wallY`, `surface()`, `surfaceHeight()` (flat corridors get them too; flat output bit-identical to before). Real data: build ~1.4-2.0 s, 48028 walls, surface 149k vertices / 134k triangles, 421 multi-layer nodes all opened, 481 crossings clean. F9: 5 of 8 closed by layers, 3 left at edge 4190 near (6513, 18251), all layer 0 (numbers in tasks.json notes).
- **Last task, P2-2 (2026-12-10, done; planner follow-up on grades)**: `buildRoadGraph(data, enu, { heights })`, `src/engine/world/profile.ts`, `RoadEdge.layer`, `LoopHeightsJson` exported. Real data: max grade 12.0%, 481 crossing pairs all >= 5.505 m clearance, 5 rounds, build ~390 ms. Decisions: node heights are not fixed to terrain (planner); graph-wide limiter = mean of the 12% upper and lower envelopes (cut and fill, about half the fill of raise-only); clearance lifts and tunnel sinks are 6% tents of amounts (an absolute 6% floor rode 30 m above the waterfront down Madison St), then raise-only / lower-only 12% limiters. Known: 807 points > 8 m above raw terrain (almost all bridges; plain roads 8), 77 > 8 m below; P2-8 must fit terrain to the road; `nearestEdge` with heights ~4x slower per call than flat.
- **Last task, P2-M (2026-12-10, done, user request)**: minimap bottom left and big map on `M`; see the decision below.
- **Last task, P1-16 (2026-12-10, done)**: F7 tyre grip 5 (was Rapier default 10.5) + wheel-ray redo when a ray hits a wall face or starts inside a box; F11 same redo + `spawn` re-enables the body; F8 `placeOnRoute(..., inside)` line-of-sight check; playtest scenario `junction-full-lock`. Numbers in tasks.json notes.
- **User, 2026-12-10**: "do P1 to Pn one after another": the per-phase task-list approval and the 10-minute play are not waited for; READY blocks pile up at the top of this file.
- **Tests use port 5183** (`playwright.config.ts`, `RD_TEST_PORT`): project `3sequoia-drive` on this PC starts and kills servers on 5173.

## Decisions made by agents (newest first)

- 2026-12-10 (P2-3 follow-up): openings by surface height (planner rule): a 0.5 m wall piece of layer A goes when inside layer B (> 0.2 m from its edge) and A/B heights there differ < 1 m. Surface = junction planes: per node, a zone on each incident edge end (disc radius + 0.3 m, extended while the drivable cross-section still touches another ribbon or a disc, capped at min(len/2, 20 m)); nodes whose zones meet share one least-squares plane (cluster <= 50 m, node weight 10, grade <= 15%); smoothstep back to the edge profile over 15 m. Surface height for `contains`/`surfaceHeight` now read from the mesh. Flat corridors build mesh and `wallY` lazily.
- 2026-12-10 (P2-3): openings test each wall in 0.5 m pieces (the spec's midpoint rule on whole segments would drop or keep 400 m walls: simplify merges collinear ring edges); kept pieces are merged back. Surface height at (x, z) of a layer = strips (half width) or node discs within 0.5 m; heights within 2 m are one level, the piece deepest inside wins (discs are flat at node height, strips slope). Layered `contains(p, margin)` checks only walls whose -1..+4 m window holds p.y. Layered `addColliders` throws until P2-4.
- 2026-12-10 (P2-M): keys `=`/`+` zoom in, `-` zoom out (minimap; the big map when open), `M` toggles the big map, `Esc` closes it; none of them end the autopilot (`DebugDeps.passiveKey`). Minimap zoom levels 0..4 = 5 km, 2.5 km, 1.2 km, 600 m (default), 300 m across 220 px; `__rd.map()` = `{ open, zoom }`. Road tiers: motorway (amber), trunk and primary (light grey), secondary and tertiary, rest; views wider than 2 km draw tiers 0-1 only, wider than 0.8 km tiers 0-2. Files: `games/rainier-drive/minimap.ts`, `Scene.roads?` (corridor sets it), `ShellExtras.createMap?`, `tests/unit/minimap.test.ts`, `tests/e2e/minimap.spec.ts`. The big map is a `#bigmap` canvas over the page (mouse events never reach the chase camera); the minimap hides while it is open. The F9 toast moved to the bottom right.
- 2026-12-10 (P1-16): `TYRE_GRIP = 5` in car.ts (Rapier friction slip; flips start between 8 and 9 when grinding a wall at full lock). A wheel ray hit whose normal y < 0.5 or that lies nearer the hub than the wheel radius undoes that tick's wheel impulses and redoes it with that collider hidden (a guard; predicates may only read `handle`, calling Rapier from them throws). `placeOnRoute` gets an optional `inside(p)`; the debug API passes `scene.constraint.contains`.
- 2026-12-10 (P1-15): additive contracts `Scene.refresh?()`, `View.snapCamera()`, `DebugDeps.snapCamera`. Teleport and autopilot placement call refresh, snap and one drawFrame. Road surface y = 0.1, `createRoadMaterial` polygonOffset -2/-2, edge lines y 0.13.
- 2026-12-10 (P1-14): car chassis collider = lower half of the `halfExtents` box (`roundCuboid`, edge radius 0.35 m), mass at its centre (0.5 m above ground). Wall contacts then sit level with the mass (no nose-up spin, no flips) and rounded corners slide past the seams of the compound wall collider. `halfExtents` stays the drawn body box. Radius 0.2-0.27 flips the car; keep >= 0.3.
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

- 2026-12-10 (P2-3 follow-up): seams >= 0.05 m remain at 1.6% of nodes (worst 0.65 m) at shallow merges onto short edges (zone capped while ribbons overlap); same-layer ribbons overlapping without a shared node at different heights leave ~307 steps up to 2 m (e.g. (1786, 5466), e1416/e1652 near (1326, 1201), e1602/e3134 near (6499, 18192)); centreline vs mesh p99 0.26 m, max 2.0 m; 9 of 481 crossings have surfaceHeight >= 0.6 m off the graph heights; 3 walls (15 m) still on another layer's road at (3731, 19873), (1544, 1559). The -1..+4 m window lets `contains` read 1263/1716 (2.9 m apart, layers 2/0) as joined; walls still separate them.
- 2026-12-10 (P2-0): if the user's `vite --open` (start.cmd) runs, `npm run verify` fails to start its own server (vite command lock); run `RD_TEST_PORT=5173 npm run verify` to reuse it.
- 2026-12-10 (P1-16, not done by plan): F9 the 1-lane widening joined 8 pairs of separate roads (all 53 m+ from the loop), for P2-3; F10 `followRoute` jams at 106-116 degree entries into 1-lane streets (bot never reverses); F12 white speckle on the horizon.
- 2026-12-10 (P1-14): `route()` has no turn restriction: A-to-B routes can contain U-turns and hairpins (up to 174 deg at one node) the car cannot drive forward; the 60-route test skips routes with a turn over 120 deg.
- 2026-12-10 (P1-14): with the mass at 0.5 m (was 0.13 m) the car rolls over above ~70 m/s^2 lateral; the shipped spec peaks at ~54. A car tuned with more steering at speed (`steerAtTopSpeed` >= 0.5) can roll. Body roll max 1.4 deg (was 0.3).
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
