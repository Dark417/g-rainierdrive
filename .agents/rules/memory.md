# Project Memory

> Durable facts any AI agent should know about this project. One line each, newest at the bottom. Prune what went stale. No secrets.

## Decisions

- 2026-12-09: project created from the `0base` template.
- 2026-12-09 22:12: scenery default = downloadable open data (OSM buildings, public elevation, NAIP imagery, a few landmark models); Google 3D Tiles is an optional mode behind the same `Scenery` interface. Reason: per-session billing and no offline use if the game ever goes public. OSM road graph still drives all logic.
- 2026-12-09: drivable area = road corridor (ribbon mesh + invisible walls) built from OSM; roadsides are not reachable yet.
- 2026-12-09: GTA-style chase camera from above, mouse orbits; no in-car view; local only, no deploy.
- 2026-12-09: first scope = Space Needle to SeaTac loop; 13 phases, P0 to P12, in `docs/Roadmap.md`.
- 2026-12-09: the user stays hands-off; decisions that are the user's go to Jarvis Decide, and only confirmed rounds count.
- 2026-12-09: Jarvis round 1 confirmed: loop = I-5 + SR-518 out, SR-509 + SR-99 + Alaskan Way back; road edge = invisible wall; physics = Rapier; fine-detail zones = Seattle Center, Downtown + Pike Place, SeaTac terminal; city range = loop + Seattle Center to Downtown grid.
- 2026-12-09: agents run code and tests on this PC (or in a cloud session for logic-only work) and close what they start; the user double-clicks `start.cmd` and presses F9 to write a report into `debug/`. (Updated 2026-12-10: P0 ran locally.)
- 2026-12-09: end goal = all of WA + OR drivable; reached at P9; P10 polish, P11 on foot, P12 paraglider. Phase numbering lives in `docs/Roadmap.md` only.
- 2026-12-09: render capped at 30 fps by default (adjustable 30 / 60 / uncapped); physics fixed at 60 Hz regardless.
- 2026-12-09: cars = Toyota, Subaru, Tesla models with colours; ONE shared physics spec and collision box for all; only visuals differ.
- 2026-12-09: code is split into `src/engine/*` (reusable, no game rules) and `src/games/rainier-drive`; contracts in design doc section 4. Planes and paragliders are future games: keep the three interfaces open, write no code for them.
- 2026-12-09: a playtester agent plays the game and writes `reports/playtest/<run>/Report.md`; every S1/S2 finding becomes a failing regression test before it is fixed.
- 2026-12-09: `docs/` = design and planning only; generated output goes to `reports/` and `debug/` (both git-ignored).

- 2026-12-09: future modes, not built now: on-foot character that enters the car (P11) and paraglider / wingsuit seen from high up (P12). P0 must only keep three doors open: `Scene.active` + `possess()`, camera parameters as config, key bindings in the game layer (design doc 3.3).
- 2026-12-10: branches follow sessions, not devices: each session branches from the latest `main` as `claude/<topic>` and merges back by pull request. `phase/P<n>` branches are retired (user, 2026-12-10); details in AGENTS.md section 9.
- 2026-12-14 (user): fun and "looks right" beat realism: main things first, roadside detail can be skipped; near is detailed, far is a cheap fixed backdrop (Rainier from the city = a silhouette). Road edges turn soft, GTA style (P10 F6); since P10-F6-T2 city streets have a drivable sidewalk and the wall stands behind it; bridges, tunnels, motorways, ramps and shore roads keep theirs.
- 2026-12-15 (user): review first, then merge; PC off for 60 minutes = a cloud session merges a done, green lane and the review follows (`review-pending`). AGENTS.md section 9.

## Gotchas

- No API key is needed: scenery is open data by default. If the optional Google mode is ever built, its key lives in `.env.local`; never read it.
- A remote (cloud) session cannot write into `.claude/`. Claude Code config is kept in `setup/claude/` and installed by the user with `setup/install-claude-config.cmd`.
- Tests and play-tests default to `?tiles=off` (flat ground, no downloads). Only the optional Google mode bills per page load.
- Google tiles: do not cache or write tile data or heights derived from it to disk.
- Curb height (`CURB_M`) must stay well under the car's ground clearance of 0.12 m: at 0.12 wall hits flip the car (2026-12-15).
- Cloud container: run locked acceptance tests with `--testTimeout=600000 --maxWorkers=2`, alone: each worker needs about 2 GB of the 8, and a killed worker looks like a red or missing test.
- Two scheduled cloud runs can be on one lane at once (each up to 2 h, started hourly): `git fetch` before every commit, and push a Progress line before a long check (2026-12-16: the same task was done twice).
- Cloud container: Playwright 1.65 wants chromium 1255 but `/opt/pw-browsers` has 1243; e2e runs with `PLAYWRIGHT_BROWSERS_PATH` set to a scratch folder of symlinks `*-1255 -> /opt/pw-browsers/*-1243` (never reinstall Playwright).
- `tests/e2e/light.spec.ts` "shadows" (from PR #27) is red in the cloud on `main` too: SwiftShader gives a contrast of 4.99 where over 5 is wanted (2026-12-31); one browser test beside a vitest acceptance run kills a process for lack of memory.

## Commands That Work

- `npm run verify` (typecheck, unit, e2e) and `npm run playtest` (headless, writes `reports/playtest/<run>/`).
- In Git Bash, `cd /D/1X/g-rainierdrive` with an uppercase drive letter; a lowercase one makes vitest fail with "reading 'config'".
- State road data: `npx tsx tools/fetch-roads.ts` (Geofabrik extracts in `data/cache/geofabrik/`; Overpass was at capacity 2026-12-14). OSRM prints node ids above 1e10 with 10 significant digits: match them as buckets of 10 and never against a way's one-way direction.
