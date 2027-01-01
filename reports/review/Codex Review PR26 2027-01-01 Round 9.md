# Codex Review PR26 2027-01-01 Round 9

- PR: #26 `claude/p13-plan`, head `ba5515b`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr26-20270101-r9.txt` (git-ignored, on the PC only).
- Verdict: 1 P1, 0 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P1 | Validate `parked.at` before a replay. The pre-replay `check` validates only `parked.colliders`, not `parked.at`, which is then passed to `findParked`. An imported recording with valid colliders but `at.x` = the string `"Infinity"` makes both the start and the bound of `cx` in `parked.ts:130` `Infinity`; `cx++` never advances and the replay hangs the main thread. Reject non-finite numbers and coordinates far outside the map before moving the player; keep accepting a missing or `null` value. | `src/engine/traffic/index.ts:88` (loop at `src/engine/traffic/parked.ts:130`) | fixed (91bcf81, `Fix #26: parked.at of a recording is checked before a replay`): confirmed in the code (`check` looked only at `parked.colliders`; `"Infinity"` makes start and bound of the cell loop `Infinity`) and with a red test first (`tests/unit/parked-at-check.test.ts`, 2 of 3 red before). `check` now refuses a `parked.at` that is not `{x, y, z}` of finite numbers or lies more than 1000 m outside the road network's box, before the player moves; missing and `null` stay allowed. |
