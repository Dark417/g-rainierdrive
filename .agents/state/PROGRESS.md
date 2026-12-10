# Progress

> Handoff file for agents. Read this first in every session; update it before you stop. Keep it under 60 lines.

## Now

- **Phase**: P0 (physics sandbox). Evaluator round 2: PASS WITH CONDITIONS (reports/eval/P0.md). Conditions: Playtester round on the final commit, user double-clicks start.cmd and looks at real 30 fps.
- **Last task**: P0-18 done (even steps per frame; fps e2e judges in the gate). verify:phase green: 95 unit, 22 e2e, 33 + 7 acceptance.
- **Next task**: final Playtester round, update Design Doc for the drift list, READY block, merge phase/P0 to main, then plan P1.
- **Branch**: `phase/P0`.
- **Specs**: `docs/Tasks.md` section 2 (rewritten for design v2). Acceptance tests: `tests/acceptance/P0/` (locked; they fail until the phase is done
  and are NOT part of `npm run verify`; they run in `npm run test:acceptance` / `verify:phase`).

## Decisions made by agents (newest first)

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

- 2026-12-10 (eval round 2, not scheduled): N9 fps cap overshoots up to 10% on displays that are not a multiple of it (32.8 fps at 165 Hz); the drawn pose is not interpolated with alpha; N4 W+S together ignores the brake; N3 see F9 replay above.
- 2026-12-09 (playtest 261209-2334, not scheduled): F3 chase camera has no collision, near the perimeter wall it sits outside the wall; F6 holding throttle into a wall at a shallow angle crawls at 3.7 m/s; F10 production build is one 4.9 MB chunk.
- 2026-12-09: F9 replay.json has no start velocity; a report taken mid-motion (buffer full, 600 steps) replays from rest at the start pose, not bit-exact.
- 2026-12-09 (playtest 261209-2257, not scheduled): F5 monkey bot hugs the perimeter and rarely exceeds 25 m/s; F6 wall hits penetrate up to 0.45 m for one tick (no tunnelling); F8 spawn() accepts bad poses (below ground, inside walls, upside down) - P0-10 teleport must only use safe named poses; F9 any brake at standstill reverses.
- 2026-12-09: vitest fails with "Cannot read properties of undefined (reading 'config')" when the shell cwd has a lowercase drive letter (Git Bash `cd /d/...`). Use `cd /D/...` or PowerShell.
- None in code. Open questions for the user: Jarvis rounds 2 and 3.
- `docs/Tasks.md` sections 0, 3 and 4 are still written for design v1; re-split P1 when P1 starts.

## How to resume

1. `git status`, `git log --oneline -5`.
2. Read your task in `.agents/state/tasks.json`.
3. Read the design doc sections the task names.
