# Codex Review PR26 2027-01-01 Round 10

- PR: #26 `claude/p13-plan`, head `23b7e35`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr26-20270101-r10.txt` (git-ignored, on the PC only).
- Verdict: 0 P1, 1 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Avoid parked cars when getting out. The kerbside parked cars take part in collisions, but `exitSpot` still receives only the moving NPCs (`traffic?.vehicles()`). It prefers the left side and checks a side only against the list it is given, so next to a parking strip the player can be placed inside a parked car on the left even when the right side is free. Pass `parkedAround` (same height frame) to `exitSpot` as well, and test a case with one side taken by a parked car and the other free. | `src/games/rainier-drive/city-scene.ts:800` (Codex cited 504-508) | fixed (c13796c): confirmed in the code and by a red test (`tests/unit/exit-parked.test.ts`: the person stood 0.65 m from the middle of the parked car at the driver's door); `getInOut` now hands `parkedAround` to `exitSpot` with the NPCs |
