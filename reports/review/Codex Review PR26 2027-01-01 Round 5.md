# Codex Review PR26 2027-01-01 Round 5

- PR: #26 `claude/p13-plan`, head `786e5dc`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr26-20270101.txt` (git-ignored, on the PC only).
- Verdict: 0 P1, 2 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | `trafficOff` must keep parked cars. `EngineContext.trafficOff` promises parked cars stay, but setting `traffic` to `null` makes `syncTrafficColliders` return early and `drawTraffic` skip the meshes. The `hero-drive` and `median` tests that now use the option therefore also skip kerbside-parking collisions and cannot catch a parked car blocking the route. Separate parked-car query, colliders and display from the moving-NPC switch. | `src/games/rainier-drive/city-scene.ts:497` | fixed: confirmed in the code (`traffic` null skipped the parked lookup, boxes and meshes); only the moving NPCs depend on it now; test in `tests/unit/parked-traffic.test.ts`, red first; `hero-drive` and `median` green with solid parked cars |
| 2 | P2 | Replay end must not force-reset the parked query centre. `debug.ts` calls `scene.refresh()` unconditionally after a replay; the `true` here drops the query centre just restored from the recording. If the last query was under 15 m from the end, the original simulation keeps the old centre while the replay switches to the set near the end, so later NPC spawns and yielding differ. A plain refresh should reuse the move threshold of `ParkedView.update` and force only when a rebuild is really needed. | `src/games/rainier-drive/city-scene.ts:924` | fixed: reproduced by a red test (`refresh()` 3 to 15 m from the lookup moved `parked.at` to the player); `refresh()` no longer forces, the threshold of `ParkedView.update` decides; `endReplay` and `restoreTraffic` still force where parked cars are switched on or restored |
