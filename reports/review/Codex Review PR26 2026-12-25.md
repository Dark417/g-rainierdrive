# Codex Review PR26 2026-12-25

- PR: #26 `claude/p13-plan`, head `6602be6`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), PC review job, static review (no tests run).
- Raw output: `reports/review/raw/Codex Review PR26 2026-12-25.txt`.
- Result: 0 P1, 1 P2, 0 P3 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Parked cars are picked by horizontal distance only: `findParked` keeps 40, `parkedColliders.sync` gives colliders to the 12 nearest. Where a viaduct crosses a street, cars on the other level can take every collider slot, so a visible car on the player's level has no collider and the player drives through it. Filter by height before handing out the display and collider slots, and add a two-level collision test (`AGENTS.md` section 10, `docs/Tasks.md` no-pass-through acceptance). | `src/games/rainier-drive/city-scene.ts:484-485` | fixed: confirmed (`colliders.ts` sorts by plan distance only; reproduced in `tests/unit/parked-levels.test.ts`, where the plan-only pick drives through); colliders only for cars within 4 m in height (`onLevel`), drawn on-level first (`drawOrder`) |
