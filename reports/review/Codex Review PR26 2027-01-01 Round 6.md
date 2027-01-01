# Codex Review PR26 2027-01-01 Round 6

- PR: #26 `claude/p13-plan`, head `2ae1bfd`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr26-20270101-r6.txt` (git-ignored, on the PC only).
- Verdict: 0 P1, 1 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Old replays without a traffic snapshot must also turn kerbside parking off. `debug.ts` still accepts recordings without `traffic`, but `replay()` (line 547) calls `restoreTraffic()` only when `traffic` is not null, so such a recording skips the `parkedOn` assignment here and the replay can hit parked cars that were not there when it was recorded, leaving the recorded route. Set the parking switch at replay start independently of whether an NPC snapshot can be restored; check with a recording without `traffic` that crosses a parking spot, during the replay and after it ends. | `src/games/rainier-drive/city-scene.ts:847-848` | open |