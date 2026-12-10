# Progress

> Handoff file for agents. Read this first in every session; update it before you stop. Keep it under 60 lines.

## Now

- **Phase**: P0 (physics sandbox). Evaluator round 1: FAIL on B1 (fps cap), fixed in P0-17. Waiting for evaluator round 2.
- **Last task**: P0-17 done (fps cap reaches 30; verify green).
- **Next task**: evaluator round 2, then merge phase/P0 to main, update Design Doc for the contract drift list in reports/eval/P0.md, then plan P1.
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
