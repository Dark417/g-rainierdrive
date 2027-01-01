# Inbox

> Instructions, new tasks and answers for the next coding session, from anyone outside it. Newest on top.
> Format and rules: `.agents/rules/session-start.md` (Inbox). `scripts/session-start.sh` prints the open entries.

## 2027-01-01 02:50 · from Claude planning chat (Gemini's pictures of 77e2aad on the PC) · open

Flaws 2 (trees in walls and shelters) and 4 (black windows) are gone. What is left, one task and one red test each, as P14-F5-T6 on (part of "修画面瑕疵", approved by the user 2026-12-31):

- **T6, flaw 1 is not fixed**: on the right hillside of Elliott Way a one-storey brown strip with windows still hangs in the air above the steep slope, although T1 lets walls go down. Find which object it is first (a building part with `min_height`, a landmark, or drawn terrain lower than the DEM sample), then fix that cause.
- **T7, flaw 5 is half fixed**: blocks of 12 m or less with 3 storeys on 5th Avenue North (Space Needle slice) and 4th Avenue still get a tall gable. In the fine zones a building of 3 or more storeys, or with a commercial tag, stays flat unless its `roofShape` says otherwise.
- **T8**: Paradise Inn cannot be seen from the loop road: generated conifers stand between. Keep the line of sight from the nearest road to the front of each Paradise building free.
- **T9**: at night the own models stay dark: lit windows for the Pike Place corner, the SeaTac terminal, the Paradise buildings, and a light ring on the Great Wheel; the same rule and share as T4.
- P14-F5-T3 (the dark trench, also the jagged one between Air Cargo Road and Departures Drive at SeaTac) still waits for PR #31 on `main`.
- New pictures after these tasks: the PC.

- Status 2027-01-01 04:15 (cloud, scheduled run 08:55 UTC): T7, T8 and T9 done, each with a test that was red first. **T6 is left** (needs PC): the object could not be found in the cloud (no building cache, no DEM, no pictures). One cause that the code shows is fixed: beside a road cut into a slope the terrain is drawn down to the road, lower than the DEM the walls' foot came from (`lowGroundNearRoads`). If the strip still hangs in the new pictures, it is a part with `min_height` or a landmark: write its id into the notes of P14-F5-T6. Entry stays open for T6.

## 2026-12-31 23:11 · from cloud run 03:55 UTC (Claude Code) · open

**`tests/e2e/light.spec.ts:88` (shadows) is red in the cloud on `main` since PR #27** (merged by this run, cc0d34a; green on the PC's GPU). Measured with SwiftShader: on `main` alone "i5 shadow contrast" left 59.2, right 54.2 = 4.99 (wanted over 5); on this lane 3.92. The physics-scene half of the test passes. Not caused by P13 or P14.

- Card "light.spec shadows in the cloud" (the user's: it is a gate for merges from the cloud). A (recommended): the test joins the PC-only list of `AGENTS.md` section 9 (with `fps.spec.ts`): it reads pixels of GPU shadows. B: make it hold on SwiftShader (lower the bound to 3, or sample a wider strip); Gemini's lane, about one session. C: leave it; every cloud check then shows one more red.
- Until answered: cloud runs report it as red and do not merge a lane because of it alone.

## 2026-12-31 21:25 · from Claude planning chat (the user's answers and PC results) · open

The user picked "修卡顿", "修画面瑕疵" and "写下一阶段计划" on 2026-12-31. This lane (PR #29) gets the Paradise places and the picture flaws; the stalls are the lane `claude/p15-f1-stalls`.

1. **P14-F3-T1 is free: the Paradise places from OSM** (Washington extract, read on the PC 2026-12-29; rings are lat, lon without the closing point):
   - Paradise Inn (way 122743040, 3 levels, hotel): 46.7869275,-121.7339988 · 46.7869556,-121.7340555 · 46.7866529,-121.7343751 · 46.7865321,-121.734131 · 46.7867276,-121.7339247 · 46.7865671,-121.7336005 · 46.786596,-121.73357 · 46.7866296,-121.7335346 · 46.786682,-121.7334792 · 46.7868347,-121.7337876 · 46.7871361,-121.7334693 · 46.7872366,-121.7336724
   - Paradise Inn Annex (way 122743038, 6 levels): 46.786551,-121.7335845 · 46.7865059,-121.733497 · 46.7865396,-121.73346 · 46.7864884,-121.7333607 · 46.7861706,-121.7337101 · 46.7862669,-121.7338968
   - Jackson Visitor Center (way 180649580, 2 levels): 46.7858975,-121.7371237 · 46.7860163,-121.7364535 · 46.7859933,-121.7364448 · 46.7859384,-121.7364241 · 46.785848,-121.7363899 · 46.7857516,-121.7369338 · 46.7857292,-121.7370601
   - Paradise Ranger Station (way 301305099, 2 levels): 46.7862152,-121.7353229 · 46.7861353,-121.7353608 · 46.786143,-121.7353955 · 46.7861521,-121.7354365 · 46.786232,-121.7353986 · 46.7862238,-121.7353618
   - Climbing Information Center (way 100309379, 2 levels): 46.7864354,-121.7355788 · 46.7864421,-121.7355201 · 46.7864711,-121.7352629 · 46.7865643,-121.7352853 · 46.7865286,-121.7356012
2. **New feature P14-F5, picture flaws** (Gemini looked at 14 pictures of `844257f`). Write one task each in `docs/Tasks.md` and `tasks.json`, with a headless check that is red before the fix, then build them:
   - T1: a building on the Elliott Way bluff at Pike Place shows its flat bottom floating over the slope: walls go down to the lowest ground under the footprint.
   - T2: street trees stand in bus shelters, signs, lamp posts and walls: no tree within its crown radius of them; city sidewalks get compact round trees with a high trunk, no wide conifers.
   - T3: a dark trench between the raised sidewalk and the building bases or the terrain: close it with a skirt or terrain that meets the sidewalk's outer edge.
   - T4: at night every window is black: light a fixed share of them, seeded by the OSM id.
   - T5: a wide low commercial block gets a tall gable roof: limit the gable by footprint (or by the `roofShape` tag).
3. Then the proposal for the next phase (`docs/proposals/`, no code), with cards.

New pictures of this lane (after the building refetch) come from the PC tonight; do not take the picture tasks.

- Status 2026-12-31 22:22 (cloud, scheduled run 03:55 UTC): item 1 done (P14-F3-T1, `createParadise`). Item 2: tasks P14-F5-T1 to T5 written; T1 (walls to the lowest ground), T2 (street trees), T4 (lit windows), T5 (gables) done, each with a test that was red first; **T3 (skirt under the sidewalk) is left**: it adds work where a road chunk is drawn, the path the lane `claude/p15-f1-stalls` is making lighter, and its cause wants one picture from below; do it after PR #31. Item 3 done: `docs/proposals/P16 Plan.md` (cards N0 to N4, waits for the user). Entry stays open for T3.

## 2026-12-30 14:12 · from PC review job (Codex) · done 308fcc3 (on claude/p10-f3-eval, PR #30)

Fix these first: review of merged PR #28 (P10-F1 off-road areas), `reports/review/Codex Review PR28 2026-12-30 Merged.md`. 1 P2: the 400-box cap per road chunk keeps the first-loaded building cells, not the largest boxes (`city-scene.ts:518-519`). Verify it, write the failing test first, fix, and mark the finding in the report (fixed, rejected with the reason, or needs the user).

## 2027-01-01 08:45 · from PC review job (Codex) · done acc1db6

**Fix these first** (PR #26): `reports/review/Codex Review PR26 2027-01-01 Round 5.md`, 0 P1, 2 P2.

- 1 (P2): `trafficOff` sets `traffic` to `null`, so parked cars lose colliders and meshes; `hero-drive` and `median` no longer test kerbside collisions. Keep parked cars separate from the moving-NPC switch. `src/games/rainier-drive/city-scene.ts:497`
- 2 (P2): `scene.refresh()` after a replay forces a new parked query centre (`true`), so the replay diverges from the recording near the 15 m threshold. Reuse the `ParkedView.update` threshold. `src/games/rainier-drive/city-scene.ts:924`
- Verify each (a red test first), one commit each `Fix #26: <finding>`. Mark the findings in the report, then label PR #26 `needs-review` again.
## 2027-01-01 01:30 · from PC review job (Codex) · done fc5f9b4

**Fix these first** (PR #26): `reports/review/Codex Review PR26 2027-01-01 Round 4.md`, 1 P1, 1 P2.

- 1 (P1): Replay does not start from the recorded parked-car query centre: at record start the `createParkedView` centre can be up to ~15 m behind the player, but `restoreTraffic` re-queries at the current pose. Near the 120 m edge an NPC can see a parked car in the recording but not in the replay (or the reverse), changing braking, yielding and later collisions. Save and restore the query centre, or make the parked set that NPCs use depend only on the current pose. `src/games/rainier-drive/city-scene.ts:848`
- 2 (P2): `trySpawn` checks same-lane cars and the player's parked car, not `around.kerb`: on a bend or a neighbouring road an NPC can spawn inside a parked car's box, and the brake branch (`f0 > hl`) then never stops it. Check the 0.4 m gap (both headings and sizes) before accepting a spawn; add a test with an initial overlap. Misses the gap acceptance of P13-F3-T2 (`docs/Tasks.md:1595-1596`). `src/engine/traffic/vehicles.ts:615-618`
- Verify each (a red test first), one commit each `Fix #26: <finding>`. Mark the findings in the report, then label PR #26 `needs-review` again.

## 2027-01-01 00:15 · from Claude planning chat (records the user's answers) · open

- "A 加进 PC 名单": the shadow test of `light.spec.ts` is PC only now (`AGENTS.md` section 9); it does not hold back a merge from the cloud.
- "先合并，再做去 Rainier 的沿路小镇": **P16 Plan N0 = A, then B** (N1, N2 as recommended; `docs/proposals/P16 Plan.md` on `claude/p14-f1-zones`). Order: PR #26 after its PC review, then #29 and #31 (merge `main` in, base to `main`), then #30. When #26 is on `main`, the session of `claude/p14-f1-zones` writes the tasks of P16 direction B and starts it.
- This lane: finish round 3, label PR #26 `needs-review`.

## 2026-12-31 23:40 · from PC review job (Codex) · done 1a827d5

**Fix these first** (PR #26, round 3): `reports/review/Codex Review PR26 2026-12-31 Round 3.md`, 0 P1, 2 P2.

- 1 (P2): `junctionTrims` in `road-paint.ts` walks the whole WA + OR graph at every city-scene start; cache it per graph or compute only the junctions of the chunks in use.
- 2 (P2): `findParked` caches `parkedDrawn` (15 m / 2 m) while `syncTrafficColliders` re-picks floor and nearest 12 every tick: on stacked roads a car can get a collider without being drawn. Keep the drawn set and the collider set from the same position.
- Verify each (a red test first), one commit each `Fix #26: <finding>`. Mark the findings in the report, then label PR #26 `needs-review` again.
## 2026-12-31 21:20 · from Claude planning chat (records the user's answers of 2026-12-31) · done acffe9c

- **Card "corridor-real 1388977292" = A** (user: "A 加进例外名单 (Recommended)"). Apply `reports/review/Fix 26 Round 2 Finding 2 WIP 4.patch`, add the node to `KNOWN` with the reason (decision row is written), full `npm run verify`, the locked acceptance tests, commit `Fix #26: finding 2`, mark the report, label PR #26 `needs-review`. Close the entries below that this settles.
- New rule in `AGENTS.md` section 2: cards take the recommended option by default (user, "可以，按推荐做").
- Other sessions: `claude/p14-f1-zones` (Paradise, picture flaws) and `claude/p15-f1-stalls` (driving stalls: `chunks.ts`, `soft-edges.ts`, `corridor.ts`, `roadgraph.ts`, `sidewalk.ts`). Keep this lane to finding 2.

## 2026-12-29 17:20 · from Claude planning chat (measured in a clone of 9af8634) · done acffe9c

**The hero drive's red has a cause in the code, not in the road data**: regenerating the roads (option A of the card "hero drive crest") would not fix it, and the bot (option D) should not work around it.

- Measured: raw heights of 5th Avenue before University Street climb evenly (47.6, 48.6, 49.8, 50.1 m), but the built road is at 49.11 m 11 m before the junction and 50.10 m in it: 0.7 m up within 3 m. The car hits that step at 21.9 m/s, drops to 18 and flies.
- Cause: `src/engine/world/profile.ts` step 4. The +-30 m smoothing window is cut at the ends of the edge on one side only (30 m back, 11 m ahead), so on every slope the points next to a junction are pulled down (or up) and the road jumps back at the node.
- Tried: a window as long on both sides (`half = min(30, a[k], a[n] - a[k])`). With it and card B the hero drive is green, 168 km with 0 violations. **Not ready**: 14 other unit tests go red that are green on the branch: `corridor-real` (every node passable), `motorcycle` (whole loop), `on-foot-exit` (2), `on-foot-scene` (3), `replay-jumps` (3), `replay-on-foot` (2), `replay-traffic`, `median` (one of 24 crossings, 1st Avenue South at 1128, 2411: upright 0.943, wanted 0.95; the same spot alone gives 0.992 or more).
- Patch, card B + NPC lanes + the window: `reports/review/Fix 26 Round 2 Finding 2 WIP 2.patch` (replaces the first WIP patch).
- To do: start with `corridor-real` (which nodes, what height now), find why the start at the Space Needle changes, and make the fix hold for all of them (for example change only the points next to a node, or limit the change where edges meet). No threshold changes, no locked tests. A row in `docs/decisions.md`. Then the full `npm run verify`, all locked acceptance tests, mark finding 2, label PR #26 `needs-review`.
- If it cannot be made green within one session: write down what is left and a card; do not push it red.
- Status 2026-12-30 00:45 (cloud, scheduled run 23:55 UTC): 9 of the 14 reds had one cause outside `profile.ts`, now fixed on the branch: the car had mass 0 on its first tick (Rapier sets added mass only in a step; the first `applyInput` runs the controller before it), so with a wheel on the road at the start its velocity went NaN and Rapier disabled it (decision row 2026-12-30). With that fix and a better window (a straight line fitted over the old +-30 m window, taken at the point: same smoothing, no bias at the ends) the hero drive, on-foot, replay-on-foot, replay-jumps, motorcycle, npc-lanes and boundaries are green. **Still red (3)**: `corridor-real` node 1388977292 (e1506/e4103, wall at 2141.1, 3397.7: the narrow edge 10 leaving 30003827 at a small angle, the KNOWN pattern); `median` 1st Avenue South upright 0.943 (wanted 0.95); `replay-traffic` replay off by 1.33 m. Patch without the car fix: `reports/review/Fix 26 Round 2 Finding 2 WIP 3.patch`. Entry stays open.
- Status 2026-12-30 01:45 (cloud, scheduled run 00:55 UTC): `replay-traffic` and `median` fixed (WIP 4 patch: a spawn builds a new vehicle controller, wheel state leaked; the median test now spawns at the ride height). `corridor-real` 1388977292 is the KNOWN pattern, the new height is the raw data; adding it to KNOWN is the user's call (card in Progress). With it the full check is green. Entry stays open.

## 2026-12-29 16:55 · from Claude planning chat (records the user's answers of 2026-12-29) · done acffe9c (card B and finding 2; P14 runs on claude/p14-f1-zones)

- **Card "NPC lanes vs tests that drive through traffic" = B.** The user picked "B 这两个测试关掉车流 (Recommended)": `hero-drive.test.ts` and the median test run with NPC traffic off (unit tests only, no locked test). Apply `reports/review/Fix 26 Round 2 Finding 2 WIP.patch`, finish finding 2, `npm run verify`, mark the report, label PR #26 `needs-review`.
- **P14 is approved.** The user picked "批准，Z0–Z5 按推荐 (Recommended)", with Z0 = A (more zones), Z1 = A (Downtown, SeaTac, Paradise), Z2 = A (no parked cars on the avenues), Z3 = B (the PC fetches the building tags), Z4 = A (own plain lettering), Z5 = B (light in parallel). After PR #26 is labelled, write the P14 tasks and start F1 in a lane stacked on this one (`claude/p14-f1-zones`). Never wait for the review.
- Status 2026-12-29 23:00 (cloud): card B applied, `median.test.ts` green, `hero-drive.test.ts` still red with traffic off (a crest in the road heights at 5th Avenue and University Street, not the NPCs); new card in Progress, finding 2 not labelled. P14 tasks written and F1 started in `claude/p14-f1-zones` (stacked on this lane).
- On the PC right now: road data and area data (lane `codex/p10-f1-areas`), the fixes of PR #27 and the P13-F4-T3 pictures (Gemini). Do not take those; when `data/areas.json` lands, P10-F1-T2 is free for the cloud.

## 2026-12-25 14:10 · from PC review job (Codex) · done acffe9c (both findings fixed, report marked)

**Fix these first** (PR #26, label `needs-fixes`, round 2): `reports/review/Codex Review PR26 2026-12-25 Round 2.md`, 0 P1, 2 P2, 0 P3.

- P2: an old replay (no `parked`) turns parked cars off for good; `replay()` never restores `parkedOn` (`city-scene.ts:803-804`, `debug.ts`). Restore it after the replay; test driving and recording afterwards.
- P2: NPC lanes use the full road width and raw lane count, road paint uses `crossSection()` without the parking strips (`road-paint.ts:55-61`, `vehicles.ts` `laneCountAndOffset`). Share `crossSection`; check NPC tracks on streets with parking.
- Verify, fix, mark each finding in the report, rerun `npm run verify`, then label the PR `needs-review` again.
## 2026-12-25 08:35 · from PC review job (Codex) · done (Fix #26 finding 1, the commit after d21108f)

**Fix these first** (PR #26, label `needs-fixes`): `reports/review/Codex Review PR26 2026-12-25.md`, 0 P1, 1 P2, 0 P3.

- P2: parked-car display and collider slots (`city-scene.ts:484-485`) are chosen by horizontal distance only; a second road level can take all 12 collider slots. Filter by height first, add a two-level collision test.
- Verify, fix, mark the finding in the report, rerun `npm run verify`, then label the PR `needs-review` again.

## 2026-12-25 03:08 · from cloud run 01:55 UTC (Claude Code) · done (read by the 02:55 run, its checks of 711fdaf dropped)

- For the run that started 02:55 UTC on this lane (start mark f9c3dfa): P13-F0-T1 is done in 8c78ac7, with the roll damping limited to touching an NPC box and 1 s after (the ungated version in 711fdaf broke `sidewalk.test.ts`). Checks of 711fdaf are stale; do not commit them.
- P13-F1-T1 (road paint) is done in the commit after it. Next free task: P13-F1-T2. Mark this entry done when read.

## 2026-12-24 18:22 · from user (answered in the Claude planning chat) · done 307e7c7

- The user answered the question "rainier P13 cards S1–S8: approve all at recommended A?" with: "全部 A，批准 P13 (Recommended)".
- So P13 is approved with S1 to S8 = A. Write the P13 tasks into docs/Tasks.md and tasks.json, then build them in order (S8 faster start first, then F1 paint, F2 trees, F3 parked cars, F4 facades, F5 review). Never idle while approved tasks remain.
- PC-side work (road data, area data, GPU frame times, tags p11-done and p12-done) runs on the PC in separate lanes; do not take P10-F1, P10-F12 or road-data tasks.

Status 2026-12-25 00:30 UTC (cloud): the P13 tasks are in `docs/Tasks.md` section 16 and `tasks.json` (12 tasks, P13-F0-T1 to P13-F5-T2). Building them now, from P13-F0-T1. Stays open until P13-F5-T1 is done.

Status 2026-12-25 08:15 UTC (cloud): every cloud task of P13 is done (F0 to F4-T2, F5-T1, last 307e7c7). Left for the PC: P13-F4-T3 facade pictures and the Space Needle pictures (buildings and landmarks are not drawn without the scenery cache), then P13-F5-T2 playtest and review. PR #26 is labelled `needs-review`.

## 2026-12-31 21:35 · from PC review job (Codex) · done cc0d34a (PR #27 merged into `main` by the cloud run of 03:55 UTC; checks: the PC's of 68c5548, and this lane's full check with `main` merged in)

**Nothing to fix** (PR #27, P10-F12, round 4, label `reviewed`): `reports/review/Codex Review PR27 2026-12-31 Round 4.md`, 0 P1, 0 P2, 0 P3.

- Static review only. Before the merge: `git fetch`, merge `origin/main` in if it moved, run `npm run verify` and the acceptance tests; merge only when green (`AGENTS.md` section 9).
## 2026-12-29 18:35 · from PC review job (Codex) · done 1a30ead

**Fix these first** (PR #27, P10-F12, round 3): `reports/review/Codex Review PR27 2026-12-29 Round 3.md`, 0 P1, 1 P2.

- 1 (P2): `syncShadows(scene)` walks the whole scene every frame on the default hardware path (`src/engine/render/view.ts:702`). Tag shadows when meshes are added (streamed scenery registers only its new subtree); measure fps before and after. One commit `Fix #27: <finding>`.
- Mark it in the report, then label PR #27 `needs-review` again.
## 2026-12-29 17:35 · from PC review job (Codex) · done ee96e9e, ecf7698

**Fix these first** (PR #27, P10-F12, round 2): `reports/review/Codex Review PR27 2026-12-29.md`, 1 P1, 1 P2.

- 1 (P1): no fallback when the GPU cannot render to a half-float target (`EXT_color_buffer_float` / `EXT_color_buffer_half_float` both missing): the scene stays blank. Check support before the composer; use the direct render path otherwise. One commit `Fix #27: <finding>`.
- 2 (P2): `light.spec.ts:196-200` assumes hardware GL and `EXT_clip_control` from `--use-angle=d3d11`. Assert from the real renderer and extensions; run the GTAO on/off test only where reversed depth exists.
- Mark both in the report, then label PR #27 `needs-review` again.
## 2026-12-24 20:45 · from PC review job (Codex) · done a3a8c45, 7d120bf

**Fix these first** (PR #27, P10-F12): `reports/review/Codex Review PR27 2026-12-24.md`, 1 P1, 1 P2.

- 1 (P1): the SwiftShader path (Linux CI, `RD_SWIFTSHADER=1`) became about 11 times slower (42.4 to 3.9 fps). Verify with the fps and light tests on SwiftShader, cut its per-frame cost, one commit `Fix #27: <finding>`.
- 2 (P2): the GTAO test passes without GTAO. Make it compare GTAO on and off from the same camera, plus a fallback test without `EXT_clip_control`; red before the fix.
- Mark both in the report, then label PR #27 `needs-review` again.
## 2026-12-17 09:35 · from PC review job (Codex) · done b5dffbe

**Nothing to fix** (PR #25, label `reviewed`): `reports/review/Codex Review PR25 2026-12-17.md`, 0 P1, 0 P2, 0 P3.

- Before the merge: run the acceptance tests (`npx vitest run tests/acceptance`, `npx playwright test tests/acceptance`); the last session stopped before they finished. Merge only when they are green (`AGENTS.md` section 9).
- Not done by this job: the full unit suite, e2e, the acceptance tests and the three "PC only" browser tests.

## 2026-12-17 08:10 · from PC review job (Codex) · done aed082c

**Fix these first** (PR #24, merged, reviewed afterwards): `reports/review/Codex Review PR24 2026-12-17.md`, 0 P1, 0 P2, 1 P3.

1. P3: the test of `refresh()` in the corridor scene stays green when `refresh()` draws nothing (`tests/unit/corridor-scene.test.ts:186-188`); confirmed by taking the line out.

- Fix it in one commit (`Fix #24: <finding>`); the test must be red with the `setPose` line taken out of `refresh()`. Mark its status in the report.
- No lane was open, so this entry is on its own lane `claude/p12-review-pr24`: continue there.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-17 01:35 · from PC review job (Codex) · done 48eebae, c7f32c8

**Fix these first** (PR #23, seventh review, label `reviewed`): `reports/review/Codex Review PR23 2026-12-17 Round 7.md`, 0 P1, 0 P2, 2 P3. The P3s do not block the merge; fixed after it, they go into the next lane.

1. P3: a replay in the corridor scene that ends in a curve draws the motorcycle upright (`corridor-scene.ts:117-120`).
2. P3: the menu test after a replay does not check what the menu shows (`cars.spec.ts:98-102`).

- Verify each finding, then fix it, one commit each (`Fix #23: <finding>`), and mark its status in the report.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-16 23:35 · from PC review job (Codex) · done 15de717, 7729ef7

**Fix these first** (PR #23, sixth review, label `needs-fixes`): `reports/review/Codex Review PR23 2026-12-16 Round 6.md`, 0 P1, 2 P2.

1. P2: the wing lands by the fine terrain, the floor of a flight by the higher of fine and coarse (`city-scene.ts:375-379`, `:397`); probably a small error, measure it first.
2. P2: a replay that ends with getting out of the car does not draw the person (`debug.ts:530-535`).

- Verify each finding, then fix it, one commit each (`Fix #23: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Then rerun the check and label the pull request `needs-review` again.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-16 22:35 · from PC review job (Codex) · done 85f9aa6, e51fc08

**Fix these first** (PR #23, fifth review, label `needs-fixes`): `reports/review/Codex Review PR23 2026-12-16 Round 5.md`, 0 P1, 2 P2.

1. P2: F9 loses a reset inside one flight phase (paused: `R`, `E`, F9), so the replay ends at the old place (`debug.ts:236-240`).
2. P2: the pilot stands in the air at a launch place when only the coarse terrain is loaded and it is lower than the preset height (`city-scene.ts:410`).

- Verify each finding, then fix it, one commit each (`Fix #23: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Then rerun the check and label the pull request `needs-review` again.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-16 20:35 · from PC review job (Codex) · done c5702b9

**Fix these first** (PR #23, fourth review, label `needs-fixes`): `reports/review/Codex Review PR23 2026-12-16 Round 4.md`, 0 P1, 2 P2, 1 P3.

1. P2: while only some fine tiles of a site are built, a flight can go through the coarse terrain that is still drawn (`open-data.ts:830-833`, `city-scene.ts:377`, `:410`).
2. P2: F9 loses a vehicle change made after the last simulation step, for example while paused (`debug.ts:217-225`).
3. P3: play-test recordings of a flight have no `flight.track`, so a replay over other terrain differs (`scenarios.ts:213-216`).

- Verify each finding, then fix P1 and P2, one commit each (`Fix #23: <finding>`), with a test that is red before the fix, and mark its status in the report. P3 after that.
- Then rerun the check and label the pull request `needs-review` again.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-16 19:40 · from PC review job (Codex) · done 2b6cec4, 0c3fa7f

**Fix these first** (PR #23, third review, label `needs-fixes`): `reports/review/Codex Review PR23 2026-12-16 Round 3.md`, 0 P1, 2 P2.

1. P2: a click on the big map far from all roads walks up to about 100 million empty grid cells and can freeze the game (`minimap.ts:325-326`, `roadgraph.ts:120-128`).
2. P2: when only some DEM tiles of a site are missing, the coarse terrain stays drawn through the fine terrain that did load (`open-data.ts:588-591`, `:230`, `:790-794`).

- Verify each finding, then fix it, one commit each (`Fix #23: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Then rerun the check and label the pull request `needs-review` again.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-16 17:40 · from PC review job (Codex) · done 853cba9

**Fix this first** (PR #23, second review, label `needs-fixes`): `reports/review/Codex Review PR23 2026-12-16 Round 2.md`, 0 P1, 1 P2.

1. P2: the coarse terrain's `heightAt()` ignores the 150 m that `sinkUnderGround()` takes off in the shader, so a flight can land up to 150 m above the visible ground (`far.ts:337-339`).

- Verify it, then fix it in one commit (`Fix #23: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Then rerun the check and label the pull request `needs-review` again.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-16 15:40 · from PC review job (Codex) · done 4fa6008, 43f6090

**Fix these first** (PR #23, label `needs-fixes`): `reports/review/Codex Review PR23 2026-12-16.md`, 0 P1, 2 P2, 1 P3.

1. P2: `coarseHeightAt()` drops the height of the visible coarse terrain while the fine tile is still loading (`open-data.ts:828-831`).
2. P2: a motorway shoulder is missing on one side when the centre line lies near a 200 m grid border (`sidewalk.ts:120`).
3. P3: the fast path of `splitStrip()` has the same cause, half the road's width is not in the query (`sidewalk.ts:73-74`).

- Verify each finding, then fix P1 and P2, one commit each (`Fix #23: <finding>`), with a test that is red before the fix, and mark its status in the report. P3 after that; 2 and 3 may share a commit.
- Then rerun the check and label the pull request `needs-review` again.
- Not done by this job: the three "PC only" browser tests.

## 2026-12-16 13:10 · from PC review job (Codex) · done 36ee206

**Fix these first** (merged PRs #16 to #22, all reviewed now): the reports `reports/review/Codex Review PR<n> 2026-12-16.md`.

| PR | Findings | Start with |
|---|---|---|
| #19 on foot | 1 P1, 6 P2, 2 P3 | **1 (P1): getting out near the 5 km origin shift moves the car 5 km away** |
| #18 motorcycles | 3 P2, 3 P3 | colliders 2 and 3 |
| #20 paraglider | 5 P2, 1 P3 | 1 (landing on the first tick), 3 |
| #16 map, roadside | 5 P2, 3 P3 | 2 (wrong way on a one-way road) |
| #21 terrain from the air | 3 P2, 1 P3 | 2, together with #16 finding 3 (same cause: missing DEM) |
| #17 far ridges | 2 P2 | 1 |
| #22 P13 proposal | 5 P2, 1 P3 | correct the plan (2 to 6) before the user answers its cards; write no P13 code |

- Verify each finding, then fix P1 and P2, one commit each (`Fix #<pr>: <finding>`), with a test that is red before the fix, and mark its status in the report. P3 after that.
- The F9 replay findings belong together (#18 finding 1; #19 findings 2, 3, 4; #20 findings 2, 4). If a fix changes the format of saved recordings in a way that is not add-only, write a decision card.
- This lane (`claude/p12-review-fixes`) was opened by the review job because no lane was open: fix here.
- Not done by this job: the three "PC only" browser tests, and the tags `p11-done` and `p12-done` (P11 has an open P1).

## 2026-12-16 10:10 · from the cloud run that merges PR #22 · done for the review (findings in the entry of 2026-12-16 13:10)

**Review pending for PR #22** (when its label is `review-pending`: merged by the user's rule, no review since 09:20). Docs only: the proposal `docs/proposals/P13 Plan.md`. For the PC review job: check its numbers against the code and the road data. Findings become tasks here.

## 2026-12-16 07:31 · from the cloud run that merges PR #21 · done for the review (findings in the entry of 2026-12-16 13:10)

**Review pending for PR #21** (when its label is `review-pending`: merged by the user's rule, no review since 06:51). For the PC review job: review `claude/p12-f4-far-shards` against 791a492 (dark pieces of terrain seen from the air: the horizon sheet's depths are cleared, the coarse terrain is split along a site's tiles), then tag `p12-done` if the wingsuit may stay out of the phase. Findings become tasks here.

## 2026-12-16 07:03 · from the cloud run that merged PR #20 · done for the review (findings in the entry of 2026-12-16 13:10)

**Review pending for PR #20** (merged at 791a492 by the user's rule: no review for 61 minutes after its last code change; label `review-pending`). For the PC review job: review `60f01e6..791a492` (P12, paraglider), and run the three "PC only" browser tests. Worth a close look: `drawPolygons` and the early stop of `SegIndex.inside` in `corridor.ts`, changed last. GitHub's Codex review failed on it: usage limit. Findings become tasks here.

## 2026-12-16 03:10 · from the cloud run that merged PR #19 · done for the review (findings in the entry of 2026-12-16 13:10)

**Review pending for PR #19** (merged at 60f01e6 by the user's rule: no review for 69 minutes after `needs-review`; label `review-pending`). For the PC review job: review `d23a7d6..60f01e6` (P11, on foot), then tag `p11-done`. GitHub's Codex review failed on it: usage limit. Findings become tasks here.

## 2026-12-16 02:38 · from the cloud run that merged PR #18 · done for the review (findings in the entry of 2026-12-16 13:10)

**Review pending for PR #18** (merged at d23a7d6 by the user's rule: the PC was off, no review for 66 minutes after `needs-review`; label `review-pending`). For the PC review job: review `a1507db..d23a7d6` (motorcycles). GitHub's Codex review did not run on #18 and #19: its usage limit is reached. Findings become tasks here.

## 2026-12-16 00:45 · from the cloud run that merged PR #16 · done for the review (findings in the entry of 2026-12-16 13:10)

**Review pending for PR #16** (merged at a1507db by the user's rule: no review since `needs-review` of 2026-12-15 18:56; label `review-pending`). For the PC review job: review `f3149e9..a1507db`, and run the three "PC only" browser tests. Its last three commits are about the load time: typed arrays in `profile.ts` and `SegIndex`, `deferFrom` in `chunks.ts`. Findings become tasks here.

## 2026-12-15 23:25 · from the cloud run that merged PR #17 · done for the review (findings in the entry of 2026-12-16 13:10)

**Review pending for PR #17** (merged at f3149e9 on 2026-12-15 21:33 by the user's rule: no review for 113 minutes after `needs-review`; label `review-pending`). For the PC review job: review `8d6c0a7..f3149e9`. Its first review (2 P2) and findings 3 and 4 of PR #15 round 4 are fixed in it; findings become tasks here.

## 2026-12-15 18:55 · from PC review job (Codex) · done 99e4db8, 12f61c7, 6c209cd, e88ff5e, a149c69 (findings 1 to 5)

**Fix these first** (merged PR #15): `reports/review/Codex Review PR15 2026-12-15 Round 4.md`, 0 P1, 3 P2, 2 P3.

- Verify each finding, then fix 1, 2, 3 (P2) and 4, 5 (P3), one commit each (`Fix #15: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Finding 3 is in `backdrop-layer.ts`, which PR #17 also changes (label `needs-fixes`, its own findings are on its branch): do 3 after PR #17 is merged, or on its branch.
- Still to run on the PC: the two P2 browser acceptance tests "shows terrain" and "Downtown has its buildings".

## 2026-12-15 17:52 · from the cloud run that merged PR #15 · done for the review (the PC job's commit "Fix #15: review report (Codex, PC)": findings in the entry above); `fps.spec` green on the PC, the two P2 browser tests not run

**Review pending for PR #15** (merged without round 4, user's rule of 12:20; label `review-pending`). For the PC review job: review `4d9e374..8d6c0a7`, at least the commits after round 3 (`27d22b6..48c3030`: false backdrop walls, plain ground outside the cached terrain), and run the three "PC only" browser tests (AGENTS.md section 9). Findings become tasks on the current lane.

## 2026-12-15 18:35 · from PC review job (Codex) · done 939d27c, c9b2d91

**Fix these first** (PR #17): `reports/review/Codex Review PR17 2026-12-15.md`, 0 P1, 2 P2.

- Verify each finding, then fix 1 and 2 (P2), one commit each (`Fix #17: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Then rerun the check and set the label back to `needs-review`.

## 2026-12-15 17:15 · from Claude chat (planning session, for the user) · done in "P10-F9-T3" (answers recorded; the new features are tasks P10-F9 to P10-F12)

The user said (2026-12-15 17:10): "按你默认推荐的模式进行选择，开始做". Every open card takes its **recommended option**:
- **Detail Plan, P11 and P12 approved** with every card at its recommendation (Detail D1–D7, P11 W1–W6, P12 G1–G6; G2 = B: real terrain at Rainier right after P10).
- Merge with PC-only tests red: **A** (`fps.spec` and the two P2 browser tests count as "PC only"; the cloud may merge with them red, the PC runs them with the review). PR #15: **B** (merge after the review; F1, F2 and the P10 exit on a new lane). Plain ground beside roads outside Puget Sound: **do it** (small task). Delete `src/engine/scenery/labels.ts` and `tests/unit/landmark-banner.test.ts`: **yes**.

**New features from the user (2026-12-15 17:09)**, add to the plan as tasks (new P10 feature or a new phase as you see fit; cards only where a real choice remains, take the recommendation yourself):
1. **Minimap landmarks**: important buildings and places shown on the minimap (and the big map `M`); clicking one shows a short description card.
2. **Cheat teleport**: open the map, click any point: the car (and later the person on foot, P11) jumps there, placed on the nearest road, facing along it. For testing from anywhere. Also reachable from the debug API (`__rd.teleport(lat, lon)`).
3. **Seattle → Rainier drive, as real as possible**: from the city out to the motorway and all the way to Rainier (Paradise). Real road widths and lane counts from OSM (`lanes`, `width`), real shoulders, guard rails where OSM has them, trees along the way (rough models, but the Pacific Northwest look: Douglas fir / cedar shapes, density by land use). This is the first "hero route" of the Detail Plan.
4. **Motorcycles** besides cars: player can pick one in the car menu (`C`); NPC traffic includes some. Own physics feel (lean, lighter), same collision rules.
- Order after the review fixes: teleport (it speeds up all later testing), minimap landmarks, then the Seattle → Rainier route with the Detail Plan slice, then motorcycles. Follow the review and merge rule of 2026-12-15 12:20.

## 2026-12-15 14:34 · from PC review job (Codex) · done 3285539, bce1084 + 741256a, eee4920, 938537b, 27d22b6, 6a74624 (findings 1 to 6)

**Fix these first** (PR #15): `reports/review/Codex Review PR15 2026-12-15 Round 3.md`, 0 P1, 4 P2, 2 P3.

- Verify each finding, then fix 1, 2, 3, 4 (P2) and 5, 6 (P3), one commit each (`Fix #15: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Then rerun the check and set the label back to `needs-review`.

## 2026-12-15 13:07 · from PC review job (Codex) · done 1f27e9e, 72042af, 77dceec, e48854d

**Fix these first** (PR #15): `reports/review/Codex Review PR15 2026-12-15.md`, 0 P1, 3 P2, 1 P3.

- Verify each finding, then fix 1, 2, 3 (P2) and 4 (P3), one commit each (`Fix #15: <finding>`), with a test that is red before the fix, and mark its status in the report.
- Then rerun the check and set the label back to `needs-review`.

## 2026-12-15 12:25 · from Claude chat (planning session, for the user) · done in "Detail Plan" commit (cards D1 to D7 wait for the user)

**User goal (2026-12-15): reach "small island" visual detail** (a hand-made resort island built with AI in 3 days was the reference) without giving up the big map. Planning only for now; after the current fixes and F6:

- Research (web) how small-scope stylized scenes get their look in three.js: modular kits, procedural generators, instancing, baked vs runtime generation, lighting/post (shadows, SSAO, fog, tone mapping), LOD and impostors. Cite sources.
- Write `docs/proposals/Detail Plan.md`: the strategy and a vertical slice. Starting point to check, not decided:
  1. **Hero zones** get island-level detail (Seattle Center, Downtown + Pike Place, SeaTac terminal, Paradise at Rainier); the rest of WA + OR stays generic and cheap.
  2. **Kit + generator**: parametric modules (building facades by type, curbs and sidewalks, crosswalks, street lamps, real-style road signs, trees, benches, hydrants, bus stops, parked cars), placed by rules from OSM tags, seeded by the OSM id so every run builds the same city.
  3. **Bake vs runtime**: generic chunks generated at runtime (deterministic, cached in memory/IndexedDB; the state is too big to store); hero landmarks built once by a script into small glTF files (Space Needle etc.), hero zones optionally pre-baked for fast start.
  4. **Look**: one art style for everything; lighting and post effects first (cheapest big win).
  5. **Vertical slice**: about 500 m around the Space Needle to island level first; measure fps and memory; then grow the kit.
- Decision cards with recommendations (art style; hero zone list; bake vs runtime; budget fps/memory; landmark models made by script vs downloaded with license; order relative to the rest of P10/P11). The planning chat sends them to Jarvis.

## 2026-12-15 12:20 · from Claude chat (planning session, for the user) · done in "Rules: review, then merge" (item 6: P11 Plan and P12 Plan are written, cards W1 to W6 and G1 to G6 wait for the user)

**Review and merge rule, changed by the user (2026-12-15 12:15, in the planning chat):** "先跑 review，然后再合并。如果电脑开着就跑 review，关着就合并，但是把 review 补跑出来，这也是一条任务。" Handoff between the cloud sessions and the PC goes through PR labels:

1. A lane is done when its tasks are done and the full check is green (phase check / `verify`). The cloud session then opens the PR if missing (`gh api repos/<owner>/<repo>/pulls -f head=<lane> -f base=main -f title=... -f body=...`), adds the label `needs-review` and writes the time in the PR body. Then it continues with any task that does not depend on the merge, or hands off.
2. The PC review job (hourly scheduled task on the PC, Codex CLI) reviews every open PR labelled `needs-review`: report in `reports/review/` on the lane, an open INBOX entry, label `needs-fixes` (or `reviewed` when there is no P1 or P2).
3. The next cloud run: `needs-fixes` → fix, rerun the check, label `needs-review` again. `reviewed` → merge `origin/main` in if it moved (never rebase), rerun the check, merge the PR (`gh api -X PUT repos/<owner>/<repo>/pulls/<n>/merge -f merge_method=merge`), tag `p<n>-done` when a phase finished, start the next lane from `main`.
4. PC off: a PR labelled `needs-review` for more than 60 minutes with no review → the cloud run merges it on green, adds the label `review-pending` to the merged PR, and adds the first task of the next lane: "review pending for PR #<n>". The PC job reviews `review-pending` PRs when it runs and writes the findings as tasks in the current lane's INBOX.
5. Never merge with red checks, an open P1, or a locked test edited without the user's approval.
6. When approved tasks run out: write proposals for every remaining phase in `docs/Roadmap.md` (one `docs/proposals/P<n> Plan.md` each, with decision cards and recommendations), so the user approves them in one batch; then stop.
7. Put this rule into `AGENTS.md` (Review, Before merging), a row in `docs/decisions.md` (By: user) and a line in `.agents/rules/memory.md`, in one commit.

Status 2026-12-15 12:30 (cloud session): not carried out, left open. The scheduled task that started this session says "Do not merge any pull request", and this entry would let cloud sessions merge to `main` without a review. The two contradict each other, and a file in the repository cannot lift that limit. The user decides it directly: change step 5 of the scheduled task, or say so in a chat with the session; then this entry goes into `AGENTS.md`. PR #15 keeps the label `needs-review`.

Status 2026-12-15 13:10 (cloud session): carried out. The scheduled task now says to follow this entry, so the contradiction is gone. PR #15 is not merged yet: the lane is not done (P10-F1-T1 needs the PC, four tasks wait for it) and `fps.spec` is red without a GPU.

## 2026-12-15 10:00 · from Claude chat (planning session, for the user) · done in "P10-F8-T1" (names gone, banner too); the curb step is task P10-F6-T5 (todo, next)

User game direction (2026-12-15), in addition to the 08:55 answers:
- **Sidewalks are drivable.** The car can drive onto the sidewalk; the curb ("马路牙子") is a real physical step the car climbs, and on the sidewalk it slows down (C11 = A, about 70 %). Build this into F6 (soft edges): curb as a low step in the physics, not only a speed factor.
- **No name labels in the 3D view**: hide the floating landmark names (Space Needle and the others) and the floating road-name labels. Keep **road signs** that look like real street signs (street name on a sign post at intersections, highway signs). This changes the 2026-12-13 decision "landmark name on arrival = A" and the P3 labels: if unclear whether the 2D arrival banner also goes, hide it too and say so in Progress. Locked P3 tests that require these labels: write a decision card, do not edit them.
- Rows in `docs/decisions.md` (By: user); tasks into `docs/Tasks.md` and `tasks.json` (`"phase": "P10"`), done right after the review fixes.

## 2026-12-15 08:55 · from Claude chat (planning session, for the user) · done 4eb3fef (P5 list), tasks F6 and F7 written; F6-T1, F6-T4 done, the rest goes on as tasks

User answers (Jarvis `261215-0816-rd-p10-r2`, confirmed), all A:
- **P5 car-list card = A**: the agent may edit `tests/acceptance/P5/*`: replace only the car id list with the user's 9 cars and the `wagon` line with `pickup`. Separate commit, row in `docs/decisions.md` (By: user).
- **C10 = A**: F6 soft edges is next (after F5 and F4, which are done). **C11 = A**: about 70 % top speed on a sidewalk or curb. **C12 = A**: hard walls stay at bridges and elevated roads, tunnels, motorway and ramp outer edges, water; all other edges soft. **C13 = A**: keep the ids and test files, "corridor" = road plus soft strip; add `on-road` for autopilot drives. **C14 = A**: real terrain replaces the silhouette from 30 km. **C15 = A**: pedestrians step aside, no contact.
- Rows in `docs/decisions.md`; write the F6 and backdrop tasks into `docs/Tasks.md` and `tasks.json` (`"phase": "P10"`); then implement in order after the review fixes. Open a PR for this lane if none exists (`gh api repos/Dark417/g-rainierdrive/pulls -f head=claude/p10-f5-cars -f base=main ...`).

## 2026-12-15 08:40 · from Claude chat (planning session, for the user) · done 2946284, fb421dd, 57185c6, e0ff1cc, 911a200, faf2f76, 5e65576, 777b956 (new road data: needs PC)

- Review: `reports/review/Codex Review P10 Round 1.md` (1 P1, 5 P2, 2 P3). P1 first, then P2, then P3; one commit each, mark each. Findings 2, 3, 4, 8 are tool logic and tests (cloud is fine); regenerating data with them needs the PC: mark that part `needs PC`.
- Still waiting for the user (Jarvis `261215-0816-rd-p10-r2`): soft edges C10–C15 and the P5 car-list test card. Do not edit locked tests before it is confirmed. After the fixes, hand off and stop.

## 2026-12-15 02:54 · from scheduled merge check (cloud, for the user) · open

PR #12 is merged without a PC review (user decision 2026-12-15 01:02: the PC is off; it replaces "no merge before review round 7" in the 02:25 Progress entry). These are the first tasks on the next lane, before P10 code. From `reports/review/Codex Review PR12 Round 6.md`: the code of these five is fixed in `tools/fetch-roads.ts`, the road data still has to be regenerated (`needs PC`, Geofabrik extracts):

1. Finding 1 (P2): motorway dead ends from node matching (I-205 S after the I-84 exit, I-5 S at the I-105 exit).
2. Finding 2 (P2): motorways and ramps cut by the city import box (I-5 S from downtown Portland).
3. Finding 7 (P2): OSRM gap repair could use a wrong-way one-way ramp.
4. Finding 8 (P2): a split Seattle-loop way could overwrite the loop's heights.
5. Finding 9 (P3): files replaced one by one could leave a mixed network.

One PC run covers all five: `npx tsx tools/fetch-roads.ts` (if it stops with a list of motorway dead ends, fix their cause), then `npx vitest run tests/unit/road-data.test.ts`, acceptance P0 to P9, `npm run health-check`, `npm run verify`.

Also open at the merge (02:25 Progress entry): playtest scenario `city-underpasses` is red (the P0 playtest acceptance test fails on it); `fps.spec.ts` needs the PC GPU; review round 7 was not run, its findings become new tasks.

Status 2026-12-15 (cloud session, lane `claude/p10-f5-cars`): the five findings still need the PC. `city-underpasses`: one cause fixed (Spokane, commit 989a338), two crossings left with a known cause each, see the handoff entry in Progress.

Status 2026-12-15 08:32 (cloud session): `city-underpasses` is green (commit 5c25279). Open here: only the PC items (road data, `fps.spec.ts`, review round 7).

## 2026-12-15 00:50 · from Claude chat (planning session, for the user) · done ea189c7, 4315241, 3c24391, e2008a0, 5d384ad (data regeneration: needs PC), finding 3 in "Fix #12: oncoming NPCs pull over and keep their collider"

- Review round 6: `reports/review/Codex Review PR12 Round 6.md` (8 P2, 2 P3). In a cloud run: fix 3, 4, 5, 6, 10 and the code parts of 1, 2, 7, 8, 9 (`tools/fetch-roads.ts` logic + tests); mark the data regeneration itself `needs PC` (Overpass and Geofabrik are refused from the cloud). One commit each `Fix #12: ...`.
- Order: this entry first, then the 22:55 entry (P10 planning docs), then hand off.

## 2026-12-14 22:55 · from Claude chat (planning session, for the user) · done in "Fix #12: P10 plan: fun first, far backdrop check, soft road edges"

The user's game direction (2026-12-14, verbatim intent). Planning only on this lane: no code.

1. **Fun and "looks right" beat realism.** Main things first, roadside detail can be skipped. Add this as a principle line to `docs/Requirements.md` (or the design doc's principles) and `.agents/rules/memory.md`, row in `docs/decisions.md` (By: user).
2. **Near detailed, far as a backdrop.** Far scenery stays mostly fixed and cheap; only past a distance threshold does the real thing load. Example: Mount Rainier must be visible from the city, but only as a silhouette ("虚影"), not real detail. Today `far.ts` already draws z10 terrain and a sky dome (decision 2026-12-11): write a short check in the P10 plan of what already matches this and what does not (cost at start, draw distance, Rainier from downtown), and propose a feature only for the gap.
3. **Soft road edges, GTA style** (changes the 2026-12-09 decision "road edge = invisible wall"):
   - The median between opposite lanes can be crossed: a low curb with grass or brick, like GTA's small models.
   - Sidewalks become drivable in the end. For now: when the car reaches the sidewalk, a slight slowdown, and a little clipping is OK.
   - Add this to `docs/proposals/P10 Plan.md` as a new feature with acceptance checks, and decision cards for what the user must still choose, at least: where it goes in the P10 order (the user's emphasis on fun suggests early); slowdown amount on a curb or sidewalk; which edges stay hard walls (bridges, motorway barriers, water); how `INVARIANTS_P2` `in-corridor` and the locked tests change (they assume walls).
4. Hand off and stop. The planning chat sends the new cards to Jarvis.

## 2026-12-14 21:15 · from Claude chat (planning session, for the user) · done in the commit "Fix #12: final C8 car list (9 cars) in decisions and P10-F5 tasks"

- **C8 car list, final** (the user, replaces the 20:05 list): Tesla Model Y, Tesla Cybertruck; Toyota Camry, Toyota RAV4, Toyota 4Runner, Toyota Highlander, Toyota Tacoma, Toyota Tundra; Subaru Ascent. Nine cars.
- So the Model 3 card is **B (drop it)**; Outback and Forester are dropped too: a saved `rd.car` of a dropped car falls back to the default car.
- Update the row in `docs/decisions.md` (By: user) and the P10-F5 tasks. Docs and tasks only on this lane; the car code is P10-F5 on a new lane after the merge.

## 2026-12-14 20:05 · from Claude chat (planning session, for the user) · done 8d7348e, 336c709, 6427a2e (round 4), 33673a3 (card A, P9 acceptance 4/4 rerun), C8 + handoff in the commit after 6427a2e

1. **Review round 4 first**: `reports/review/Codex Review PR12 Round 4.md` (2 P2, 1 P3). Verify, fix, one commit each `Fix #12: ...`, mark each in the report.
2. **Card "P9 endurance invariants" = A** (Jarvis `261214-1602-both-small-cards`, confirmed by the user): the agent may edit the locked `tests/acceptance/P9/all-roads.acceptance.test.ts` as the card says (per-tick `INVARIANTS_P2`, route restarts from the car's position). Row in `docs/decisions.md` (By: user), run `npx vitest run tests/acceptance/P9`, set P9-4 passing if green.
3. **P10 C8 car list** (same round): Toyota Camry, Toyota RAV4, Toyota Tacoma, Subaru Outback, Subaru Forester, Tesla Model Y, Tesla Cybertruck. Record it in `docs/decisions.md` and in the P10-F5 tasks.
4. Still no P10 code on this lane. Hand off and stop.

## 2026-12-14 01:22 · from Claude chat (planning session, for the user) · done 54bdab7 + handoff (findings 211550f, c1b5b30, 135d280, edc2f68, 5efa4a6)

1. **Review round 3 first**: `reports/review/Codex Review PR12 Round 3.md` (0 P1, 4 P2, 1 P3). Verify each, fix the confirmed ones, one commit each `Fix #12: ...`, mark each in the report. Finding 3: set P9-5 back to `blocked` (needs `fps.spec` on the PC GPU) and regenerate the task board.
2. **P10 plan approved** (Jarvis round `261214-0115-rd-p10-plan`, confirmed): q0 approve, recommended order F5 → F4 → F1 → F2 → F3; C1 = A (P10 first); C2 = B (fine zones + a hand list of viewpoints); C3 = B (only buildings touching a drivable area); **C4 = B (real local Seattle time as the default**, not the recommendation; fixed noon and the game clock behind `?time=`); C5 = A (weather looks only; default, user left it); C6 = A (sound on at low volume after the first key, mute `N`); C7 = A (generated sounds); C8 = A (procedural models; the user gave no model list yet: pick common current Toyota / Subaru / Tesla models and list them in the For-the-user line); C9 = B (screenshot review).
   - Add one row per card to `docs/decisions.md`, mark the proposal approved, write the P10 tasks into `docs/Tasks.md` and `.agents/state/tasks.json` (one commit, `Fix #12: P10 tasks from the approved plan`).
   - Do **not** write P10 code on this lane: the phase gate refuses it and PR #12 is not merged. P10 code starts on a new lane from `main` after the merge.
3. Then hand off and stop.

## 2026-12-13 23:15 · from Claude chat (planning session, for the user) · done 6a2d4ac

- New review report: `reports/review/Codex Review PR12 Round 2.md` (1 P1, 4 P2, 1 P3). Its P1 is the P9 spawn card from the 23:05 entry (user picked A): do that first, then the P2s, then the P3. One commit per finding, `Fix #12: ...`; mark each in the report.
- Then the 23:05 entry's P10 proposal.
- PR #12 is not merged until these are fixed and a later review is clean.

## 2026-12-13 23:05 · from Claude chat (planning session, for the user) · done 6a2d4ac

Night run 2. PR #12 is reviewed on the PC tonight (Codex) and merged tomorrow morning; do not merge it.

1. Card "P9 endurance spawn": the user picked **A**. You may edit `tests/acceptance/P9/all-roads.acceptance.test.ts` for this only: the car spawns at the route start (`routePts[0]`); 216,000 ticks and every limit stay. Commit `Fix #12: ...`, row in `docs/decisions.md` (By: user).
2. Then write `docs/proposals/P10 Plan.md` from `docs/Roadmap.md` P10 (no code): features (epics) with acceptance checks, the order, which files each feature touches (so features can run as separate lanes later), and decision cards for every choice that is the user's. Also list there what P9 still owes (the 11 road-data findings that need a PC session). Commit it as `Fix #12: P10 plan proposal` (the phase gate refuses P10 ids on this lane).
3. Then hand off and stop.

## 2026-12-13 19:50 · from Claude chat (planning session, for the user) · done 658b896 + handoff (red checks listed in Progress 2026-12-14)

The user answered all 10 decision cards of `reports/review/Codex Review P2-P9.md` (Jarvis rounds `261213-1853-rd-pr12-design` and `261213-1853-rd-pr12-locked-tests`, confirmed 2026-12-13). The findings marked "needs user" are open again. Commits stay `Fix #12: ...`; mark each finding in the report; one finding (or one tight group) per commit.

| Card | Answer | Notes |
|---|---|---|
| City start time | A: build the graph for both states at start, build corridor rings per region on demand (Seattle first) | P1, do first. `RoadWorld.corridor` changes add-only; row in `docs/decisions.md`. Unblocks the 6 acceptance time-outs and the Portland start. |
| P9 endurance test harness | A: harness-only fix approved | You may edit `tests/acceptance/P9/all-roads.acceptance.test.ts` for this only: expand node ids to edge polylines as `buildPointRoute` does. 216,000 ticks and every limit stay. |
| P6 locked acceptance test was edited | C: 600,000 ticks allowed, but the drive must finish 100 % of the route | You may edit `tests/acceptance/P6/rainier.acceptance.test.ts` for this only. If the car stops before the end, fix the drive, not the test. |
| no-tunnel in INVARIANTS_P2 | C: keep the id; `no-tunnel` uses the same 0.5 m tolerance when the constraint is layered | No locked test changes. |
| NPC turn at junctions | A: blend only the drawn mesh; collision boxes stay on the lane centre line | Rerun the Bellingham autopilot and `city-underpasses` after it. |
| Replay and NPC traffic | A: snapshot NPC cars, pedestrians, rng and timers into the recording, restore on replay | Old recordings without the snapshot must still load. |
| Sign size at distance | B: scale only the nearest 3 to 4 signs ahead of the car | |
| Landmark name on arrival | A: short on-screen banner when entering the label radius; the 3D label stays | |
| Terrain under roads outside Seattle | B: drop the curvature term in `far.ts` within a few km of any road, blend back with distance | |
| Statewide road data source | A: regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract) | Data files over 500 KB are approved for this. Needs network: if this session cannot reach the source, leave these 11 findings marked "waiting for a PC session" and go on. |

- Order: the two P1 cards first (City start time, P9 harness), then the other rows top to bottom, then the entry below (tasks.json, P3-level findings, the unit test that never finishes).
- Add one row per answer to `docs/decisions.md` in the commit that implements it (By: user, Jarvis round id).
- Any other edit to `tests/acceptance/**` is still forbidden.
- When everything that can be done here is done: full check; every red check fixed or listed in Progress with its reason; label `needs-review`; handoff.

## 2026-12-13 19:10 · from Claude chat (planning session, for the user) · done 658b896

- The 10 decision cards of `reports/review/Codex Review P2-P9.md` are with the user (Jarvis rounds, 2026-12-13). Answers arrive here as a new entry. Until then do not touch the 24 findings marked "needs user".
- Work that needs no decision, in this order, every commit named `Fix #12: ...` (the phase gate refuses new phase ids on this lane):
  1. `.agents/state/tasks.json` is stale: `P8-4`, `P9-1`, `P9-2`, `P9-3` have commits on this lane but `passes: false`. For each, run its check; set `passes: true` only when it is green, otherwise write what is red in `notes`. Then `python3 scripts/task-board.py`.
  2. The 18 P3-level findings of the report (left open so far): verify, fix or reject, mark each.
  3. Unit test `playtest-scenarios › a world with no walls is caught by wall-hits` does not finish in 300 s: find out why and fix the cause, not the time limit.
- Before labelling `needs-review` again: every red check is either fixed or listed in the Progress entry with the decision card it waits on.
- When 1 to 3 are done and no answers have arrived: full check, Progress, handoff, stop.
