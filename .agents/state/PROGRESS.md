# Progress

> Handoff file for agents. Read this first in every session; update it before you stop. Keep it under 60 lines.

## Now

- **Phase**: P0 (physics sandbox). Not started. No game code exists.
- **Last task**: none.
- **Next task**: none yet. `tasks.json` does not exist. `开工 P0` starts at `docs/Dev Loop.md` step 1 (plan): build the P0 tasks from
  `docs/Design Doc.md` v2; `docs/Tasks.md` is stale but its section 1 data shapes still hold.
- **Branch**: `main`. Create `phase/P0` before the first code commit.

## Decisions made by agents (newest first)

- 2026-12-09: physics step fixed at 60 Hz while render is capped at 30 fps (design doc 5).
- 2026-12-09: `reports/` is git-ignored; evidence worth keeping is promoted to `tests/fixtures/`.

## Known issues

- None in code. Open questions for the user: Jarvis rounds 2 and 3.

## How to resume

1. `git status`, `git log --oneline -5`.
2. Read your task in `.agents/state/tasks.json`.
3. Read the design doc sections the task names.
