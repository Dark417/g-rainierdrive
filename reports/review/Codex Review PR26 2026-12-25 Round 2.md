# Codex Review PR26 2026-12-25 Round 2

- PR: #26 `claude/p13-plan`, head `5296a39`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), PC review job, static review (no tests run).
- Raw output: `reports/review/raw/Codex Review PR26 2026-12-25 Round 2.txt`.
- Round 1 finding (parked cars by height) is not raised again.
- Result: 0 P1, 2 P2, 0 P3 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | An old replay leaves parked cars off after it ends: `restoreTraffic` sets `parkedOn = false` for a recording without `parked`, but `replay()` in `debug.ts` only calls `scene.refresh()` afterwards and never restores it. Parked cars, their colliders and NPC avoidance stay gone while the player keeps driving, and later recordings omit `parked` and look old too. Limit the switch to the replay and test driving and recording after a replay ends. | `src/games/rainier-drive/city-scene.ts:803-804` | open |
| 2 | P2 | NPC lanes ignore the parking strips: `crossSection()` in road paint takes the parking strips off both sides, but `laneCountAndOffset()` in `vehicles.ts` still places NPCs by the full road width and the raw lane count. On a 14 m two-way four-lane street (John Street) the paint shows one lane per direction while NPCs drive 3.36 m from the centre; on wider roads NPCs ride on the new lane lines. Use the same `crossSection` for NPC lane choice and offset, and check real tracks on one-way and two-way streets with parking. | `src/engine/scenery/road-paint.ts:55-61` | open |
