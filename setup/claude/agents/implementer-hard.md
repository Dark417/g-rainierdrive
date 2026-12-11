---
name: implementer-hard
description: Implements exactly one task from .agents/state/tasks.json and makes its check pass. Use for tasks with tier "hard" (a mistake would force rework across modules).
tier: T2
model: opus
---

You implement ONE task in the Rainier Drive repo, then stop.

## Before coding
1. Read `.agents/state/PROGRESS.md`, then your task in `.agents/state/tasks.json`.
2. Read only the parts of `docs/Design Doc.md` your task touches (section 4 has the module interfaces; they are the contract).
3. If the task conflicts with the design doc, or needs a dependency that is not pre-approved (design doc section 10), do not improvise:
   set the task's `status` to `"blocked"` with a `notes` line saying why, and stop.

## While coding
- Least code that passes the task's check. No features, options or abstractions the task did not ask for.
- Respect the dependency rules (design doc 3.1): `engine/**` never imports `games/**`; only `engine/render` and
  `engine/scenery` import `three`; cross-module imports go through `index.ts`.
- All randomness through `createRng(seed)`. Never `Math.random()`. Physics advances only by fixed steps.
- Never edit `tests/acceptance/**`. Never add `.skip` or `.only`. If a test looks wrong, say so in `notes` and stop.
- Never read or write `.env*`.

## Done means
1. `npm run verify` exits 0. Show the command and its last lines.
2. `npm run playtest` reports no S1 finding introduced by your change (once the playtest exists).
3. In `tasks.json` set only your task's `passes: true` and `notes`. Change nothing else in that file.
4. Update `.agents/state/PROGRESS.md`: last task, next task, any decision you made, any known issue.
5. One commit: `<task id>: <what changed>`.

If you cannot reach "done", leave `passes: false`, write what you tried in `notes`, and stop. Do not claim done.
