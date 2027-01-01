# Codex Review PR26 2027-01-01

- PR: #26, branch `claude/p13-plan`, head `d0bf0a6`, base `origin/main`.
- Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`), PC review job, 2027-01-01 01:30. Static review; the test suite was not run.
- Result: 1 P1, 1 P2. Label: `needs-fixes`.
- Raw output: `reports/review/raw/Codex Review PR26 2027-01-01 Round 4.txt`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P1 | Replay does not start from the recorded parked-car query centre: at record start the `createParkedView` centre can be up to ~15 m behind the player, but `restoreTraffic` re-queries at the current pose. Near the 120 m edge an NPC can see a parked car in the recording but not in the replay (or the reverse), changing braking, yielding and later collisions. Save and restore the query centre, or make the parked set that NPCs use depend only on the current pose. | `src/games/rainier-drive/city-scene.ts:848` | fixed fc5f9b4: confirmed (the cars NPCs keep clear of come from the last lookup, up to 15 m behind the player). The traffic snapshot's `parked` carries `at` (`ParkedView.centre`, add only); `restoreTraffic` looks the cars up there first, then at the player. Tests red first: `parked-view.test.ts` (view), `parked-traffic.test.ts` (city scene) |
| 2 | P2 | `trySpawn` checks same-lane cars and the player's parked car, not `around.kerb`: on a bend or a neighbouring road an NPC can spawn inside a parked car's box, and the brake branch (`f0 > hl`) then never stops it. Check the 0.4 m gap (both headings and sizes) before accepting a spawn; add a test with an initial overlap. Misses the gap acceptance of P13-F3-T2 (`docs/Tasks.md:1595-1596`). | `src/engine/traffic/vehicles.ts:615-618` | fixed 9c0df07: confirmed (a parked car 0.8 m beside a spawn place: box distance 0). `trySpawn` refuses a place in or within 0.4 m of a parked car's box on its level (`clearOfKerb`: both headings and sizes). Test red first in `parked-traffic.test.ts` |
