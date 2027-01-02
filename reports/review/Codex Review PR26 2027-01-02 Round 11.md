# Codex Review PR26 2027-01-02 Round 11

- PR: #26 `claude/p13-plan`, head `c8bf6aa`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr26-20270101-r11.txt` (git-ignored, on the PC only).
- Verdict: 0 P1, 1 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Keep the old NPC lane rule for pre-P13 replays. `restoreTraffic` turns the parked cars off for a recording made before P13, but `laneCountAndOffset` still uses the new `crossSection` for NPCs that spawn or change road. Example: on a 14 m two-way street the old offset was 3.36 m, now it is computed from the lanes left after the parking strips. Even with the same traffic snapshot, an NPC that changes road can meet the player somewhere else, so the replay ends elsewhere. Keep the old lane choice and offset while an old recording plays, and check the end point with an old recording that has a road change and a close pass. See `AGENTS.md` (Correctness) and P13-F3-T2 in `docs/Tasks.md`. | `src/engine/traffic/vehicles.ts:133-135` | open |
