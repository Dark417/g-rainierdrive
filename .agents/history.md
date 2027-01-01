# Work History

> What happened, one entry per session, newest on top. Where things stand now: `.agents/state/PROGRESS.md`.
>
> Entry format:
> ## YYYY-MM-DD · <tool> on <device> · <branch>
> - Done: <tasks and what they changed>
> - Decisions: <one line each, or "see docs/decisions.md">
> - Next: <next task>



## 2027-01-01 · Claude Code (Fable 5.2) on Cloud (scheduled 22:55 UTC) · claude/p13-plan

- Done: PR #26 was `needs-fixes` (review round 10 by Codex on the PC, 1 P2); #31 is `reviewed` but stacked on #26, #32 is Gemini's, #29 and #30 have only PC work left. The finding confirmed in the code and with a red test, then fixed in c13796c: getting out (`E`) beside a parking strip no longer puts the person into the parked car at the driver's door; `getInOut` hands the parked cars to `exitSpot` with the NPCs. Checks: tsc green, unit 713/713 (136 files), locked acceptance 88/88, e2e 79 passed and browser acceptance 21 passed (only the PC-only tests red). Report and inbox marked, PR #26 labelled `needs-review`.
- Decisions: see docs/decisions.md (2027-01-01: round 10).
- Next: the PC review of PR #26 (round 11); on `reviewed` the merges in the order of the inbox entry of 2027-01-01 00:15 (#26, #31, #29), then P14-F5-T3 and P16 direction B.

## 2027-01-01 · Claude Code (Fable 5.2) on Cloud (scheduled 20:55 UTC) · claude/p13-plan

- Done: PR #26 was `needs-fixes` (review round 9 by Codex on the PC, 1 P1); #31 is `reviewed` but stacked on #26, #32 is Gemini's, #29 and #30 have only PC work left. The finding confirmed in the code and with a red test, then fixed in 91bcf81: the traffic `check` refuses a recording whose `parked.at` is not a finite place on or near the road network (`"Infinity"` made the parked car lookup loop for ever); missing and `null` stay allowed. Checks: tsc green, unit 711 of 712 (one timeout, green alone), locked acceptance 88/88, e2e 79 passed and browser acceptance 21 passed (only the PC-only tests red). Report and inbox marked, PR #26 labelled `needs-review`.
- Decisions: see docs/decisions.md (2027-01-01: round 9).
- Next: the PC review of PR #26 (round 10); on `reviewed` the merges in the order of the inbox entry of 2027-01-01 00:15 (#26, #31, #29), then P14-F5-T3 and P16 direction B.

## 2027-01-01 · Claude Code (Fable 5.2) on Cloud (scheduled 18:55 UTC) · claude/p13-plan

- Done: PR #26 was `needs-fixes` (review round 8 by Codex on the PC, 1 P2); #31 is `reviewed` but stacked on #26, #32 is Gemini's, #29 and #30 have only PC work left. The finding confirmed in the code and with a red test, then fixed in 45b83c6: `crossingsIn` filters each whole group of overlapping crosswalks once, so neighbouring road squares choose the same ones (a chain A-B-C across a square edge lost B and C before). Checks: tsc green, unit 708 of 709 (one timeout, green alone), locked acceptance 88/88, e2e 79 passed and browser acceptance 21 passed (only the PC-only tests red). Report and inbox marked, PR #26 labelled `needs-review`.
- Decisions: see docs/decisions.md (2027-01-01: round 8).
- Next: the PC review of PR #26 (round 9); on `reviewed` the merges in the order of the inbox entry of 2027-01-01 00:15 (#26, #31, #29), then P14-F5-T3 and P16 direction B.

## 2027-01-01 · Claude Code (Fable 5.2) on Cloud (scheduled 16:55 UTC) · claude/p13-plan

- Done: PR #26 was `needs-fixes` (review round 7 by Codex on the PC, 1 P2, 1 P3); #31 is `reviewed` but stacked on #26, #32 is Gemini's, #29 and #30 have only PC work left. Both findings confirmed in the code and with a red test, then fixed: 5f84c87 (the two road paint meshes carry `userData.__noCastShadow`: they take shadows and cast none), 993fd77 (add-only `RoadPaintLayer.dispose()`, called when the city scene is taken down; the same lines as 43ae784 on `claude/p15-f1-stalls`). Full check: unit 707, locked acceptance 88, e2e 79 with the two PC-only red, browser acceptance 21 with the two PC-only red. Report and inbox marked, PR #26 labelled `needs-review`.
- Decisions: see docs/decisions.md (2027-01-01: two rows, round 7).
- Next: the PC review of PR #26 (round 8); on `reviewed` the merges in the order of the inbox entry of 2027-01-01 00:15 (#26, #31, #29), then P14-F5-T3 and P16 direction B.


- Done: PR #26 was `needs-fixes` (review round 6 by Codex on the PC, 1 P2); #31 is `reviewed` but stacked on #26, #32 is Gemini's, #29 and #30 have only PC work left. The finding confirmed with a red test and fixed in fe7ce1f: a recording without `traffic` never reached `restoreTraffic`, so it played with today's parked cars; `replay()` now calls `Scene.replayWithoutTraffic()` and the city scene switches them off until `endReplay`. Full check as before (unit 705, locked acceptance 88, e2e 79 with the two PC-only red, browser acceptance 21 with the two PC-only red). Report and inbox marked, PR #26 labelled `needs-review`.
- Decisions: see docs/decisions.md (2027-01-01: `Scene.replayWithoutTraffic`, add only).
- Next: the PC review of PR #26 (round 7); on `reviewed` the merges in the order of the inbox entry of 2027-01-01 00:15 (#26, #31, #29), then P14-F5-T3 and P16 direction B.

## 2027-01-01 · Claude Code (Fable 5.2) on Cloud (scheduled 08:45 UTC) · claude/p13-plan

- Done: PR #26 was `needs-fixes` (review round 5 by Codex on the PC, 2 P2); the other lanes were Gemini's (#32), waiting for #26 (#31 `reviewed`, stacked) or without a label. Both findings confirmed with a red test and fixed: bdac366 (`trafficOff` switches off only the moving NPCs; parked cars keep their lookup, boxes and meshes, and the 168 km hero drive and the median test stay green with them), acc1db6 (`refresh()` no longer forces a new parked car lookup, so the end of a replay keeps the recording's). Whole suite green but the four PC-only tests; PR #26 `needs-review` again.
- Decisions: none (no interface changed; `trafficOff` now does what its comment in `game.ts` says).
- Next: the PC review of PR #26 (round 6); on `reviewed` the merges in the order of the inbox entry of 2027-01-01 00:15 (#26, #31, #29), then the P14 inbox tasks and P16 direction B.

## 2027-01-01 · Claude Code (Fable 5.2) on Cloud (scheduled 06:55 UTC) · claude/p13-plan

- Done: at the start no task was free (PR #26, #31, #32 waited for the PC review); waited for the other session's suite on `claude/p15-f1-stalls` instead of running a second one, and corrected the hand-off: PR #26 merges only after its PC review (the user's N1 = B). At 07:32 UTC the PC review came (round 4: 1 P1, 1 P2; PR #31 `reviewed`). Both confirmed with a red test and fixed: 9c0df07 (`trySpawn` keeps 0.4 m from parked cars), fc5f9b4 (a replay looks the parked cars up where its recording did; `parked.at` in the traffic snapshot). Whole suite green but the four PC-only tests; PR #26 `needs-review` again.
- Decisions: see docs/decisions.md (2027-01-01: `parked.at`, add only).
- Next: the PC review of PR #26 (round 5); on `reviewed` the merges in the order of the inbox entry of 2027-01-01 00:15 (#26, #31, #29), then P14-F5-T3 and the P16 direction B tasks.

## 2027-01-01 · Claude Code (Fable 5.2) on Cloud (scheduled 05:55 UTC) · claude/p13-plan

- Done: Fix #26 round 3 (Codex, 2 P2), both confirmed first. Finding 1: the junction trims are worked out per 200 m cell on first use (`junctionTrimsNear`), so the paint layer and the parked car finder no longer walk all 24,997 edges at scene start. Finding 2: `createParkedView` keeps only the range query and sets the drawn parked cars from the current position at every call, so no car has a collider without being drawn. Each with a test that was red first. Full check green but the known PC-only reds and `light.spec.ts:88`; PR #26 labelled `needs-review`.
- Decisions: see docs/decisions.md (2027-01-01, two rows).
- Next: the PC reviews PR #26 (round 4); merge on `reviewed` or after 60 minutes without a review. P15-F1-T3 is with another cloud session.

## 2026-12-31 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC) · claude/p13-plan

- Done: Fix #26 finding 2 finished (acffe9c): the prepared patch (NPC lanes by the painted cross-section, smoothing without bias at junctions, car mass from the first tick, a new controller per spawn) and node 1388977292 in `KNOWN` (user's card = A). Report and four inbox entries marked; PR #26 labelled `needs-review`. PR #27 (P10-F12, `reviewed`) merged into `main` (cc0d34a).
- Decisions: see docs/decisions.md (2026-12-31, written by the planning chat).
- Next: the PC reviews PR #26; before its merge: merge `origin/main` (cc0d34a) in and run the check again. Picture tasks P13-F4-T3 and P13-F5-T2 on the PC.

## 2026-12-30 · Claude Code (Opus 5.5) on Cloud (scheduled 12:55 UTC) · claude/p13-plan, claude/p14-f1-zones
- Done: merged main (PR #28) into claude/p13-plan, fixed the one red it made (parked cars blocked a lot's way in: `keepClear`), merged that into claude/p14-f1-zones; `npm run verify` green on both except `fps.spec.ts`; checked that finding 2's WIP 4 patch still applies and that 1388977292 is still red on the new road data
- Decisions: parked cars keep 2 m off joined off-road areas (docs/decisions.md)
- Next: the user's card "corridor-real 1388977292"; PC tasks (P14 Paradise places, pictures, road data, PR #28 review)

## 2026-12-30 · Claude Code (Opus 5.5) on Cloud (scheduled 00:55 UTC) · claude/p13-plan
- Done: Fix #26 finding 2: two more causes found and fixed in the WIP 4 patch (a spawn kept the wheel state of the vehicle controller; the median test spawned the car with its floor on the road); the last red, `corridor-real` 1388977292, is the KNOWN split-ramp pattern; with it in KNOWN the full check is green (not committed: the user's call)
- Decisions: none committed; card "corridor-real 1388977292" in Progress
- Next: the user's answer to the card, then apply WIP 4 and label PR #26 `needs-review`

## 2026-12-30 · Claude Code (Opus 5.5) on Cloud (scheduled 23:55 UTC) · claude/p13-plan
- Done: Fix #26 finding 2 groundwork: `createCar` sets the mass before the first controller update (a NaN at the start disabled the car once the road heights moved); new window in `profile.ts` tried (fitted line), 3 unit tests still red, kept as WIP 3 patch
- Decisions: see docs/decisions.md (2026-12-30, car mass)
- Next: the 3 reds of WIP 3 (replay-traffic, median, corridor-real), then label PR #26 `needs-review`

## 2026-12-29 · Claude Code (Opus 5.5) on Cloud (scheduled 19:55 UTC) · claude/p13-plan
- Done: nothing runnable; rechecked branches, main (205d81f), PR #26 and #27 (no comment, review or label change), INBOX (no new entry); no code change
- Decisions: none
- Next: the user's answer on card "NPC lanes vs tests that drive through traffic" (PR #26 finding 2), the P14 plan, PC runs (P13-F4-T3, P10-F1-T1)

## 2026-12-29 · Claude Code (Opus 5.5) on Cloud (scheduled 18:55 UTC) · claude/p13-plan
- Done: nothing runnable; rechecked branches, main (205d81f), PR #26 and #27 (no comment, review or label change), INBOX (no new entry); no code change
- Decisions: none
- Next: the user's answer on card "NPC lanes vs tests that drive through traffic" (PR #26 finding 2), the P14 plan, PC runs (P13-F4-T3, P10-F1-T1)

## 2026-12-29 · Claude Code (Opus 5.5) on Cloud (scheduled 10:55 UTC) · claude/p13-plan
- Done: nothing runnable; rechecked branches, PR #26 and #27 (no comment, review or label change), INBOX (no new entry); no code change
- Decisions: none
- Next: the user's answer on card "NPC lanes vs tests that drive through traffic" (PR #26 finding 2), the P14 plan, PC runs (P13-F4-T3, P10-F1-T1)

## 2026-12-29 · Claude Code (Opus 5.5) on Cloud (scheduled run, 08:55 UTC) · claude/p13-plan

- Done: session start only; no new commit, comment, review, label or INBOX entry since 05:55 UTC.
- Decisions: none.
- Next: the user's answer on the NPC-lanes card (PR #26 finding 2) and on P14; PC runs for P13-F4-T3 and P10-F1-T1.

## 2026-12-29 · Claude Code (Opus 5.5) on Cloud (scheduled run, 05:55 UTC) · claude/p13-plan

- Done: session start only; no new commit, comment, review, label or INBOX entry since 02:55 UTC.
- Decisions: none.
- Next: the user's answer on the NPC-lanes card (PR #26 finding 2) and on P14; PC runs for P13-F4-T3 and P10-F1-T1.

## 2026-12-29 · Claude Code (Opus 5.5) on Cloud (scheduled run, 02:55 UTC) · claude/p13-plan

- Done: session start only; no new commit, comment, review, label or INBOX entry since 00:55 UTC.
- Decisions: none.
- Next: the user's answer on the NPC-lanes card (PR #26 finding 2) and on P14; PC runs for P13-F4-T3 and P10-F1-T1.

## 2026-12-29 · Claude Code (Opus 5.5) on Cloud (scheduled run, 00:55 UTC) · claude/p13-plan
- Done: session start only; nothing changed since the 23:55 UTC run (no commit on any branch, no PR #26/#27 comment or label change, no new INBOX entry); every open task is blocked (user card, PC, PR #27). Docs only.
- Decisions: none.
- Next: the user's answer on the PR #26 finding 2 card (B recommended); then apply the WIP patch and verify.

## 2026-12-28 · Claude Code (Opus 5.5) on Cloud (scheduled run, 18:55 UTC) · claude/p13-plan
- Done: session start only; nothing changed since the 16:55 UTC run (no commit on any branch, no PR #26/#27 comment or label change, no new INBOX entry); every open task is blocked (user card, PC, PR #27). Docs only.
- Decisions: none.
- Next: the user's answer on the PR #26 finding 2 card (B recommended); then apply the WIP patch and verify.

## 2026-12-28 · Claude Code (Opus 5.5) on Cloud (scheduled run, 16:55 UTC) · claude/p13-plan
- Done: session start only; nothing changed since the 14:55 UTC run (no commit on any branch, no PR #26/#27 comment or label change, no new INBOX entry); every open task is blocked (user card, PC, PR #27). Docs only.
- Decisions: none.
- Next: the user's answer on the PR #26 finding 2 card (B recommended); then apply the WIP patch and verify.

## 2026-12-28 · Claude Code (Opus 5.5) on Cloud (scheduled run, 14:55 UTC) · claude/p13-plan
- Done: session start only; nothing changed since the 11:55 UTC run (no commit on any branch, no PR #26/#27 comment or label change, no new INBOX entry); every open task is blocked (user card, PC, PR #27). Docs only.
- Decisions: none.
- Next: the user's answer on the PR #26 finding 2 card (B recommended); then apply the WIP patch and verify.

## 2026-12-28 · Claude Code (Opus 5.5) on Cloud (scheduled run, 11:55 UTC) · claude/p13-plan
- Done: session start only; nothing changed since the 09:55 UTC run; every open task is blocked (user card, PC, PR #27). Docs only.
- Decisions: none.
- Next: the user's answer on the NPC-lanes card (recommended B), or P14 approval, or a PC run.

## 2026-12-27 · Claude Code (Opus 5.5) on Cloud (scheduled run, 07:55 UTC) · claude/p13-plan
- Done: session start only; every open task is blocked (user card, PC, PR #27). Docs only.
- Decisions: none.
- Next: the user's answer on the NPC-lanes card (recommended B), or P14 approval, or a PC run.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 15:55 UTC) · claude/p13-plan
- Done: redid Fix #26 round 2 in parallel with the 14:55 run (which had made no commit for an hour); dropped its own copy when the other run pushed. New fact for finding 2: the lane fix also turns `median.test.ts` red (1st Avenue South), not only the hero drive. Docs only.
- Decisions: none; the card in Progress now names both tests.
- Next: the user's answer on the card (recommended B: driving tests without NPC traffic), then finding 2.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 14:55 UTC) · claude/p13-plan
- Done: Fix #26 round 2 finding 1 (P2): parked cars come back when an old replay ends (`Scene.endReplay`); unit 675/675, e2e 73/74 (`fps.spec`, PC-only). Finding 2 (P2) confirmed in part and fixed in a patch kept in `reports/review/`, since it turns the hero drive red: traced to a crest at 5th Avenue and University Street that throws the unslowed bot 2.57 m up (no NPC involved); the old traffic only happened to slow it.
- Decisions: `endReplay` in a `finally`; see `docs/decisions.md`.
- Next: the user's crest card (A road data, B bot slows on crests, C slower hero drive), then apply the finding 2 patch, PR #26 back to `needs-review`.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 07:55 UTC) · claude/p13-plan
- Done: full check on cc71b6c (unit 673/673, e2e 73/74, acceptance 88/88 and 21/23; red only PC-only tests). Fix #26 finding 1 (P2): parked cars on another road level no longer take the collider slots (`onLevel`, `drawOrder`), two-level test `parked-levels.test.ts`; unit 675/675, e2e 73/74. PR #26 back to `needs-review`.
- Decisions: 4 m height band for parked-car colliders; see `docs/decisions.md`.
- Next: PC re-review of PR #26, P13-F4-T3, P13-F5-T2; the user's answer on P14.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 06:55 UTC) · claude/p13-plan
- Done: P13-F4-T1 facades (`scenery/facades.ts`: 4 styles; closed bands for shop fronts, window skin and roof edge at most 0.3 m in front of the wall, a door box; 200 m squares within 600 m built in 4 ms slices in `open-data.ts`). P13-F4-T2 gable roofs on convex 4-corner buildings up to 12 m. P13-F5-T1 Space Needle (curved legs, halo, mullions, lifts; 6,008 triangles, 10 draw calls via `mergeByColor`). P14 plan proposal (cards Z0 to Z5). Unit 673/673, acceptance headless 88/88, e2e 73/74 (`fps.spec`, PC-only). PR #26 labelled `needs-review`.
- Decisions: facades in squares, not per building cell (cells are about 5 km); gable on top of the flat roof; landmark parts merged by colour only for the Needle. See `docs/decisions.md`.
- Next: PC review of PR #26 and the P13 pictures (F4-T3, Needle), then P13-F5-T2; the user answers card Z0.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 04:55 UTC) · claude/p13-plan
- Done: P13-F3-T1 parked cars (`traffic/parked.ts`: places every 6.5 m in the parking strips of `crossSection`, 60 % taken by seed; drawn by the traffic mesh, a second pool of 12 boxes; 100 hits at 25 m/s, 0 flips, 0 through). P13-F3-T2 NPCs beside them (`TrafficAround.kerb`: pull over only to 0.4 m of a parked car, stop before one in the lane; a recording without `parked` replays with none). Unit 648/648, acceptance headless 88/88, e2e city 5/5.
- Decisions: parked cars on town streets only; snapshot field `parked`; NPC clearance from boxes, not the 3.2 m `parked` list. See `docs/decisions.md`.
- Next: P13-F4-T1 facades.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 02:55 UTC) · claude/p13-plan
- Done: its own copy of P13-F0-T1 (a faster `ROLL_FREE`) and F1-T1 dropped: the 01:55 run had pushed both while this one ran its checks. P13-F2-T1 street trees (maple, oak, cherry behind the sidewalks of town streets, `street-furniture.ts`, `trees.ts` add only). P13-F2-T2 street furniture (benches, bins, hydrants, bus stops; 4 draw calls, not solid).
- Decisions: trees keep 15 m from every sign on all sides; the 1 m building rule is a hook that knows only the landmarks until footprints are queryable. See `docs/decisions.md`.
- Next: P13-F3-T1 parked cars.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 01:55 UTC) · claude/p13-plan
- Done: P13-F0-T1 finished: the red P7 drive was a pinch between two NPC boxes that rolled the car over (chaos chose it with 1 km squares); a car beside an NPC box now has a fast roll damped (`car.ts`, `car-roll.test.ts`). P13-F1-T1 road paint (cross-section rule, centre, lane and parking lines; 2 meshes round the car). P13-F1-T2 crosswalks and stop lines at town junctions. Unit 631/632 (one load timeout), acceptance headless 88/88 (before the last small change), e2e 73/74 (`fps.spec`, PC-only).
- Decisions: roll damping only beside NPC boxes (ungated it slowed the sidewalk test less); paint drawn per 3 x 3 squares (2 draw calls); dashes 3 on 9 off. See `docs/decisions.md`.
- Next: P13-F2-T1 street trees.

## 2026-12-25 · Claude Code (Opus 5.5) on Cloud (scheduled run, 00:14 UTC) · claude/p13-plan
- Done: P13 tasks written (12, section 16 of `docs/Tasks.md`). P13-F0-T1 built but not done: road squares of 1 km (start 7.4 → 6.1 s), unit and e2e green, the locked P7 drive to Bellingham red (the car tips over on Aurora Avenue at tick 25,711).
- Decisions: the load window stays 2 squares (2 km of road ahead instead of 4 km), because the locked P6 and P7 tests want fewer than 40 loaded squares; `buildCorridor` takes an optional `regionSize` (tests only). See `docs/decisions.md`.
- Next: find why the P7 drive tips over with 1 km squares, fix it without touching the test, then P13-F1-T1.
## 2026-12-31 (round 3) · Gemini on PC (RTX 3080) · gemini/p10-f12-frames
- Done: fixed PR #27 round 3 Codex review finding 1 (P2, `1a30ead`): extracted `tagShadows` into `src/engine/render/shadows.ts`, removed per-frame `syncShadows(scene)` from `view.ts` `render()`, tagged meshes on add in `view.ts` and streamed scenery (`open-data.ts`, `signs.ts`, `trees.ts`), added red-before-fix `tests/unit/shadows.test.ts` (4/4), and measured before/after frame times on RTX 3080 D3D11 (`city-tiles-off` 420.7 → 521.6 fps, `city-scenery` 256.6 → 286.3 fps, 10k-node walk 0.262 → 0.000 ms/frame). Merged `origin/main` (`68c5548`), passed full verify (`typecheck`, `vitest` 120/120 files 643/643 tests, `test:e2e` 81/81 tests), marked report and inbox done, pushed, and relabelled PR #27 `needs-review`.
- Decisions: add-only `tagShadows` export from `src/engine/render/index.ts`.
- Next: Codex re-review of PR #27 and merge into `main`.

## 2026-12-29 (round 2) · Gemini on PC (RTX 3080) · gemini/p10-f12-frames
- Done: fixed both PR #27 round 2 Codex review findings (`reports/review/Codex Review PR27 2026-12-29.md`): P1 (`ee96e9e`, probe `EXT_color_buffer_float || EXT_color_buffer_half_float` before enabling `EffectComposer` and fall back to the direct render path with `logarithmicDepthBuffer`, plus add-only `composer: boolean` and red-before-fix e2e test), P2 (`ecf7698`, derive `light.spec.ts` expectations from actual WebGL2 renderer and extensions via `probeWebGlCaps(page)`, gate GTAO on/off comparison on `reversedDepth`, and add red-before-fix unexpected software-GL fallback test). Marked report and inbox done, ran full verify (`typecheck`, `vitest` 625/625, `e2e` 80/81 + `fps.spec.ts` 1/1 rerun, `light.spec.ts` 7/7 on D3D11 and SwiftShader), pushed, and relabelled PR #27 `needs-review`.
- Decisions: add-only `composer: boolean` field on `ViewRenderInfo`.
- Next: Codex re-review of PR #27 and merge into `main`.

## 2026-12-29 · Gemini on PC (RTX 3080) · gemini/p10-f12-frames
- Done: fixed both PR #27 Codex review findings: P1 (`a3a8c45`, skipped `EffectComposer`/MSAA/`GTAOPass`/shadows by default on software WebGL while keeping `logarithmicDepthBuffer` + `NeutralToneMapping`, restoring SwiftShader `fps.spec.ts` from 4.04 to 40.10 fps, plus `?light=full` and add-only `renderInfo()`), P2 (`7d120bf`, added add-only `setGtao(on)`, rewrote GTAO test to compare on vs off from the same paused camera, added standalone `EXT_clip_control` fallback test; proved RED with `GTAOPass` removed, then GREEN on D3D11 and SwiftShader). Marked findings fixed in `reports/review/Codex Review PR27 2026-12-24.md`, marked inbox done, passed full verify (`typecheck`, `vitest` 625/625, `e2e` 79/79), and relabelled PR #27 `needs-review`.
- Decisions: see `docs/decisions.md` (2026-12-29 rows: software-GL direct rendering path, `?light=full`, add-only `renderInfo()` and `setGtao(on)`).
- Next: Codex re-review of PR #27 and merge into `main`.

## 2026-12-24 · Gemini on PC (RTX 3080) · gemini/p10-f12-frames
- Done: completed `P10-F12-T1` (Detail Plan S0: added 5-spot frame-time & JS heap measurements to `tools/playtest/browser.ts` + `browser-report.ts` and ran RTX 3080 baseline, confirming <= 25 ms p95 / <= 1.5 GB budget) and `P10-F12-T2` (Detail Plan S1 in `src/engine/render/view.ts` + `src/shell.ts`: `reversedDepthBuffer` + Float32 depth, texel-snapped 150 m sun shadow map, half-res Three.js `GTAOPass` reusing scene depth with 100–180 m fadeout, `NeutralToneMapping`, 4× MSAA, and `tests/e2e/light.spec.ts`). Enabled hardware WebGL on Windows in `playwright.config.ts` (unless `RD_SWIFTSHADER=1`). Verified all 5 spots stay <= 16.8 ms p95 / <= 1114 MB heap on RTX 3080, `tests/e2e/fps.spec.ts` 1/1, `tests/acceptance/P2/browser.acceptance.spec.ts` 3/3, `vitest` 625/625, and `playwright test tests/e2e` 77/77. Opened PR #27 and labelled `needs-review`.
- Decisions: see `docs/decisions.md` (2026-12-24 rows: S1 rendering pipeline and Playwright hardware WebGL on Windows).
- Next: review PR #27 (`needs-review`) and merge into `main`.
## 2026-12-30 08:55 to 09:50 · cloud scheduled run, lane codex/p10-f1-areas

- Done: P10-F2-T2 (P9 endurance green, the one heap red is GC timing with the same end heap as before F2-T1; health-check 200/200; city start 7-9 s, unchanged). PR #28 labelled `needs-review`. Lane `claude/p13-plan` and its stack: still waiting for the user's card, not touched.
- Decisions: none.
- Next: PC review of PR #28 and the checks with the real scenery cache; merge on green if the PC stays off for 60 minutes.

## 2026-12-29 22:46 to 2026-12-30 00:30 · cloud scheduled run, lane codex/p10-f1-areas

- Done: P10-F1-T2 (7ee3232, areas join the corridor: 9 of 123 drivable, drive into 3 lots and back with 0 violations); merged the PC's road data 6093d41 (area test still 4/4); P10-F2-T1 (building collision boxes per road chunk, cap 400).
- Decisions: rows in `docs/decisions.md` (area join and height rule; one oriented box per footprint, cap 400).
- Next: P10-F2-T2 regression (P9 endurance, health-check, start time) with the real scenery cache on the PC; then PR #28 `needs-review`.

## 2026-12-17 · Claude Code (Opus 5.5) on Cloud (scheduled run, 09:55) · claude/p12-review-pr24
- Done: the acceptance tests run to the end (88/88 headless, 21/23 in the browser, red: the two PC-only ones); PR #25 merged (label `reviewed`). No code changed.
- Decisions: none.
- Next: the user's answers (cards S1 to S8, G5) or the PC.

## 2026-12-17 · Claude Code (Opus 5.5) on Cloud (scheduled run, 08:55) · claude/p12-review-pr24
- Done: the P3 of the PC review of PR #24 confirmed and fixed (aed082c, one test). Unit and e2e green but for `fps.spec`; acceptance not run: the user said to stop.
- Decisions: none.
- Next: acceptance tests, then PR #25 merges by the review rule.

## 2026-12-17 · Claude Code (Opus 5.5) on Cloud (scheduled run, 03:55) · claude/p12-replay-lean
- Done: PR #24 merged by the 60-minute rule, label `review-pending`. No code changed: every open task waits for the user or the PC.
- Decisions: none.
- Next: the user's answers (cards S1 to S8, G5) or the PC.

## 2026-12-17 · Claude Code (Opus 5.5) on Cloud (scheduled run, 01:55) · claude/p12-replay-lean
- Done: PR #23 merged (label `reviewed`). The 2 P3 of its seventh review confirmed and fixed: the corridor scene draws the motorcycle leaning after a replay; the menu test checks what the menu shows. Full check green but for the PC-only tests.
- Decisions: none.
- Next: PR #24 merges by the review rule; then the user's answers or the PC.

## 2026-12-17 · Claude Code (Opus 5.5) on Cloud (scheduled run, 23:55) · claude/p12-review-fixes
- Done: the 2 findings of the sixth Codex review of PR #23 confirmed and fixed, each with a test that was red before: on a steep slope the wing stands on the higher one of the two terrains; a replay draws the player where it ends. Full check green but for the PC-only tests.
- Decisions: none.
- Next: PR #23 merges by the review rule; then the user's answers or the PC.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 21:55) · claude/p12-review-fixes
- Done: the 2 findings of the fifth Codex review of PR #23 confirmed and fixed, each with a test that was red before: F9 keeps R and a new take-off inside one flight; the pilot stands on the land one sees, also where it is lower than the launch place. Full check green but for the PC-only tests. Before that, the full check of round 4 was run a second time (the 20:55 run was still busy with it): green.
- Decisions: none.
- Next: PR #23 merges by the review rule; then the user's answers or the PC.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 20:55) · claude/p12-review-fixes
- Done: the 3 findings of the fourth Codex review of PR #23 confirmed and fixed, each with a test that was red before: a flight stays above the coarse terrain while it is drawn over the fine one; F9 keeps what was done while paused; play-test recordings of a flight hold the wing's path. Full check green but for the PC-only tests and one slow P1 load (5,063 ms, limit 5,000; green when run again).
- Decisions: two rows in docs/decisions.md (tick after the last input; where `coarseHeightAt` answers).
- Next: PR #23 merges by the review rule; then the user's answers or the PC.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 18:55) · claude/p12-review-fixes
- Done: the 2 findings of the third Codex review of PR #23 confirmed and fixed, each with a test that was red before: the nearest road is found at once from any distance, with the same answers as before; coarse terrain goes where the fine one is drawn, also when part of a site has no elevation. Full check green but for the PC-only tests.
- Decisions: one row in docs/decisions.md (coarse terrain of a site).
- Next: PR #23 merges by the review rule; then the user's answers or the PC.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 16:55) · claude/p12-review-fixes
- Done: the one finding of the second Codex review of PR #23 confirmed and fixed, with a test that was red before: the floor of a flight is the coarse terrain as the shader draws it, sunk by 150 m beside plain ground. Full check green but for the PC-only tests.
- Decisions: none.
- Next: PR #23 merges by the review rule; then the user's answers or the PC.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 15:55) · claude/p12-review-fixes
- Done: the 3 findings of the Codex review of PR #23 confirmed and fixed, each with a test that was red before: coarse terrain counts as land until finer is drawn (also at take-off); ramps on a 200 m grid border have both shoulders, wide streets keep their sidewalk. Full check green but for the PC-only tests.
- Decisions: none.
- Next: PR #23 merges by the review rule; then the user's answers or the PC.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 13:55) · claude/p12-review-fixes
- Done: all 41 findings of the Codex reviews of PRs #16 to #22 verified and handled, each fix with a test. Main ones: getting out at the 5 km origin shift no longer moves the car; F9 recordings hold teleports, vehicle changes and the flown path; missing elevation no longer drops a slope to sea level; a flight lands on the land one sees; motorways have a shoulder; the P13 plan has one rule for lanes and parking. Full check green but for the PC-only tests.
- Decisions: see `docs/decisions.md` 2026-12-16 (6 agent rows).
- Next: PR #23 merges by the review rule; then the user's answers or the PC.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 09:55) · claude/p13-street-detail-plan
- Done: no approved task could start; no product code changed. The two load tests that were red are green on this machine (10/10), PR #22 (docs only) merges by the review rule.
- Decisions: none; cards S1 to S8 and G5 wait for the user.
- Next: the user's answers, or the PC for the road data, the areas and the frame times.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 07:55) · claude/p13-street-detail-plan
- Done: no approved task could start. Proposal for the street detail phase (`docs/proposals/P13 Plan.md`) with numbers from the road graph; full check on main. The city's start was over its 10 s limit on this machine: measured against four older merges, no new loss; 1 km road squares tried out (about 2.9 s sooner), not kept, card S8.
- Decisions: none; cards S1 to S8 wait for the user.
- Next: the user's answers; PR #22 (docs only) merges by the review rule.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 04:55) · claude/p12-f4-far-shards
- Done: the dark pieces of terrain seen from the air are gone: the horizon's sheet never covers real terrain, and beside the Rainier box coarse and fine terrain no longer lie through each other. Full check green, PR #21 needs-review, stacked on #20.
- Decisions: see `docs/decisions.md` 2026-12-16 (1 agent row).
- Next: #20 merges (11:55 UTC run), then #21 gets `main` as its base and merges by the review rule.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 05:55) · claude/p12-f2-wing
- Done: the P1 load test was red again, so PR #20 was not merged at once. Cause found with a profiler: the road surface of the corridor scene was triangulated as one polygon with 1,205 holes. Now drawn in parts, 1.2 s sooner, same walls and same picture. Full check green.
- Decisions: see `docs/decisions.md` 2026-12-16 (1 agent row).
- PR #20 merged after 61 minutes without a review (review-pending); `main` merged into PR #21, play-test on the merged code PASS.
- Next: PR #21 by the same rule from 07:51 on; then the PC items and the user's word on flying.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 03:55) · claude/p12-f2-wing
- Done: finer terrain that loads under the wing no longer ends a flight (Mount Si, Tiger Mountain); found in the pictures from the air. Full check of PR #20 with it. The pictures themselves were made twice, the 02:55 run was still on the lane; its version is the one kept.
- Decisions: see `docs/decisions.md` 2026-12-16 (1 agent row).
- Next: merge of PR #20 after a steady P1 load test or the user's card; then the PC items and the user's word on flying.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 02:55) · claude/p12-f2-wing
- Done: PR #19 (on foot) merged after 69 minutes without a review (review-pending). From the air the horizon is one sheet of land without steps; broken pixels of the elevation source filtered, also on the horizon seen from the roads. Five flight pictures in the browser play-test. P12 evaluated as a self-check, its findings fixed. Full check green, PR #20 needs-review.
- Decisions: see `docs/decisions.md` 2026-12-16 (4 agent rows).
- Next: the review or the 60-minute rule for PR #20; then the PC items and the user's word on flying.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (follow-up of the 23:55 run, 02:37) · claude/p12-f2-wing
- Done: PR #18 merged (PC off, 66 minutes without a review; review-pending). P12 paraglider committed: wing and lift, three launch places, flight in the city scene, F9 replay, forest and haze from the air, terrain box for Mount Si and Tiger Mountain.
- Decisions: see `docs/decisions.md` 2026-12-16 (5 agent rows).
- Next: PR #19 by the same rule, the full check of this lane, then P12-F4-T3.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 23:55) · claude/p10-f11-motorcycle, claude/p11-f1-on-foot
- Done: full checks of PR #18 (motorcycles) and PR #19 (on foot), both `needs-review`; P11 evaluation as a self-check. A wrong click point in `menus-on-foot.spec` fixed. P12 F1 to F4 (paraglider) written, not committed yet (phase gate).
- Decisions: none on this lane. The 04:55 run and this one shared the lanes; that run merged PR #16.
- Next: PR #18 merges after the review or the 60 minutes, then PR #19 gets `main` as its base, then P12 is committed.

## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 22:55) · claude/p10-f9-map, merges into claude/p10-f11-motorcycle and claude/p11-f1-on-foot
- Done: the city starts about 15 % sooner than on main before (road heights, profile and wall index in flat arrays; far road squares stream in after the first frame). PR #16 fully checked and merged (review-pending). #16 merged into #18 and both into #19, conflicts solved; map click on foot tested in `menus-on-foot.spec` (written, not run here).
- Decisions: `docs/decisions.md` 2026-12-16 (`deferFrom`).
- Next: the 05:55 UTC run checks #18 and #19; then the P11 evaluation.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 20:55) · claude/p11-f1-on-foot
- Done: P11 on foot is playable: the person in the city, E in and out, keys and camera on foot, F9 replay, start on foot, menus and teleports on foot, bot walk-to-car (P11-F2-T1 to P11-F3-T2 done, P11-F4-T1 mostly). In the same run PR #17 merged and PR #16 checked (claude/p10-f9-map).
- Decisions: see `docs/decisions.md` 2026-12-15 (3 agent rows).
- Next: load time of PR #16, merge it; main into claude/p10-f11-motorcycle (#18) and its full check; then this lane, its full check and the P11 evaluation.
## 2026-12-16 · Claude Code (Opus 5.5) on Cloud (scheduled run, 23:55) · claude/p10-f11-motorcycle
- Done: full check of the motorcycles with PR #16 in; PR #18 is out of draft and `needs-review`.
- Decisions: none.
- Next: review or merge of PR #18, then PR #19 gets `main` as its base.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 20:55) · claude/p10-f9-map, claude/p11-f1-on-foot
- Done: PR #17 merged on green without a second review (review-pending). Main into this lane, full check again. The run's feature work (P11 on foot) is on claude/p11-f1-on-foot.
- Decisions: none here. PR #16 not merged: two load-time tests are red on this cloud machine, on main as well, and they are not on the user's list of PC-only tests.
- Next: the user's card on load times, or the PC's review; then merge #16 and take main into claude/p10-f11-motorcycle.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 17:12) · claude/p10-f5-cars, then claude/p10-f9-map
- Done: the user's answers recorded, new features written as tasks P10-F9 to F12; PR #15 merged on green without its round 4. On the new lane: teleport by click, landmarks with a card, plain ground outside the cached terrain, hero route Space Needle to Paradise with shoulders, guard rails and trees, real terrain at Rainier, a scripted drive of the whole route.
- Decisions: see `docs/decisions.md` 2026-12-15 (4 user rows, 10 agent rows).
- Next: review or merge PR #16, then motorcycles (P10-F11); the 5 findings of PR #15's review (inbox 18:55); PC: scenery download, road and area data.
## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 18:55) · claude/p10-f7-curtain-step
- Done: review of PR #17 (2 findings) and findings 3 and 4 of PR #15 round 4: the ridges' joins follow the camera and its height, the silhouette is cut by the tiles' real outline, the 30 km test measures what is drawn.
- Decisions: none new.
- Next: review or merge of PR #17; the rest of this run is on claude/p10-f9-map and claude/p10-f11-motorcycle.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 16:55) · claude/p10-f7-curtain-step
- Done: P10-F7: far ridges stay in one piece; a curtain steps only where its join would be a wall. Found by comparing pictures of the old and the new code. Another scheduled session finished and merged PR #15 at the same time, so this fix is its own small pull request.
- Decisions: see `docs/decisions.md` 2026-12-15 (1 agent row).
- Next: review or merge of this pull request; P10-F9-T1 in the other session's lane.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 15:55) · claude/p10-f5-cars
- Done: health-check and browser play-test on the lane; false backdrop walls beside roads fixed (found in the Tacoma screenshot), with two new unit tests and a scan of all roads.
- Decisions: see `docs/decisions.md` 2026-12-15 (1 agent row, curtain steps). Not merged: open tasks, checks that need the PC.
- Next: PC: review round 4, road and area data; user: the five questions in Progress.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 14:55) · claude/p10-f5-cars
- Done: review round 3 of PR #15, all 6 findings (pedestrians and freeways, sharp bends, silhouette cut at 30 km, terrain in rain and fog, switch follows the camera, unused start-up index). New browser tests read the backdrop's rendered pixels.
- Decisions: see `docs/decisions.md` 2026-12-15 (1 agent row, `Scenery.update`). Not merged: open tasks, three checks need the PC.
- Next: PC: review round 4, road and area data; user: the five questions in Progress.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 12:55) · claude/p10-f5-cars
- Done: review round 2 of PR #15, all 4 findings (median hole, pedestrians beside a median, terrain and silhouette swap, viewpoint candidates). The user's review-and-merge rule is in `AGENTS.md`. Proposals for P11 (on foot) and P12 (paraglider, with computed flight times).
- Decisions: see `docs/decisions.md` 2026-12-15 (1 user row, 2 agent rows). Not merged: the lane has open tasks and three checks need the PC.
- Next: PC: review round 3, road and area data; user: cards D, W, G, and what counts as green in the cloud.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 10:55) · claude/p10-f5-cars
- Done: P10-F6-T2 (start time), P10-F6-T5 (curb step), P10-F6-T3 (medians), P10-F7-T1 and P10-F7-T2 (far backdrop). The car keeps level in the air. Proposal `docs/proposals/Detail Plan.md`.
- Decisions: see `docs/decisions.md` 2026-12-15 (agent rows). Not carried out: the merge rule of inbox 12:20 (it contradicts the scheduled task).
- Next: PC: road and area data, review round 2; user: cards D1 to D7, merge rule.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 08:38) · claude/p10-f5-cars
- Done: review P10 round 1, all 8 findings (one commit each). P5 locked tests take the user's 9 cars. Tasks F6, F7, F8 written from the user's answers. P10-F6-T1 (soft edges in the corridor), P10-F6-T4 (pedestrians step aside), P10-F8-T1 (no floating names). P10-F6-T2: sidewalks are on in the city and every drive is green; only its start time is open.
- Decisions: see `docs/decisions.md` 2026-12-15 (9 user rows from the inbox, 4 agent rows).
- Next: P10-F6-T2 start time, then P10-F6-T5 (real curb step), P10-F6-T3 (medians); PC: road data, area data, review round 2.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run, 06:10) · claude/p10-f5-cars
- Done: playtest `city-underpasses` green (all 1,101 crossings): a ramp moves aside from a deck edge in its lane; roads on different levels no longer pull each other's surface; motorway dips at way cuts gone. Four regression tests, red on the old code.
- Decisions: see `docs/decisions.md` 2026-12-15 (three agent rows).
- Next: PC: road data, area data, then P10-F1-T2; user: card on the P5 locked tests, cards C10 to C15.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run) · claude/p10-f5-cars
- Done: new lane after the merge of PR #12, draft PR #15. P10-F5 (the user's 9 cars, pickup body, NPC traffic from all 9), P10-F4 (generated engine, wind and city sound, mute `N`), P10-F3-T1 and T2 (real Seattle time, weather, headlights, street lights, rain). P10-F1-T1: tool and its tests only. Playtest `city-underpasses`: traced all failing crossings, fixed the bank under a Spokane bridge.
- Decisions: see `docs/decisions.md` 2026-12-15 (agent rows; one wider fix tried and dropped because it stopped the P2 lap).
- Next: PC: road data, area data, then P10-F1-T2; user: card on the P5 locked tests, cards C10 to C15.

## 2026-12-15 · Claude Code (Opus 5.5) on Cloud (scheduled run) · antigravity/p9-all-roads-9.1
- Done: review round 6 of PR #12: findings 3, 4, 5, 6, 10 fixed; 1, 2, 7, 8, 9 fixed in the tool (`tools/lib/road-select.ts`), data regeneration left for the PC. Found on the way: humps in the road surface at the inner points of every edge (car took off at 22 m/s); fixed, which also turned the P2 lap green (red since the new road data). Inbox 22:55: P10 plan with F6 (soft road edges), F7 (far backdrop), the far-scenery check and cards C10 to C15; no P10 code.
- Decisions: see `docs/decisions.md` (3 user rows from the inbox; agent rows: snapshot `colliders` and `network`, NPC pull-over, hand-over at inner points, road-select module).
- Next: PC: regenerate the road data, then Codex review round 7; user: cards C10 to C15.

## 2026-12-14 · Claude Code (Opus 5.5) on PC · antigravity/p9-all-roads-9.1
- Done: inbox 21:15 (C8 list, 9 cars). Road data regenerated from OSM ways of the Geofabrik WA + OR extracts (`tools/fetch-roads.ts`, `tools/lib/pbf.ts`; Overpass was at capacity); Mukilteo-Clinton ferry, Kingston dock, US 101 to the state line; the 11 road-data findings of the P2-P9 report fixed and marked. Acceptance follow-ups on the new data: I-5 corridor avoids the SR 509 spur (P6), NPC box jump onto the player, head-on NPCs, `followRoute` start ties (P9 lap restart). P6..P9 13/13, health-check 200/200, fps.spec green on the GPU, `npm run verify` green; P9-5 done (board 89/100).
- Decisions: see `docs/decisions.md` (C8 final list, by user; road data card A carried out).
- Next: Codex review round 5 of PR #12, then merge and tag `p9-done` (user); inbox 22:55 (P10 planning docs).

## 2026-12-14 · Claude Code on Cloud (scheduled run) · antigravity/p9-all-roads-9.1
- Done: inbox 20:05. Review round 4: finding 3 (snapshot check refuses holes), finding 2 (`phase` on every P9/P10 task), finding 1 (regions file edges out to the largest miter, sharp-turn regression test); all red-first. Card A was already in 33673a3: P9 acceptance rerun 4/4. C8 car list from the user written into decisions, Tasks, tasks.json (F5 adds Tacoma and Cybertruck; menu 8).
- Decisions: see `docs/decisions.md` (C8 list, by user; Model 3 kept as the agent's reading).
- Next: PC: Codex review round 5 of PR #12, fps.spec (P9-5), OSM data, merge, tag `p9-done`; then P10-F5-T1 on a new lane.

## 2026-12-14 · Claude Code on Cloud (live, second request) · antigravity/p9-all-roads-9.1
- Done: user asked to run the PC steps; this session has no PC link, Overpass/Geofabrik are refused and there is no GPU. Fixed the GitHub Codex re-review finding instead: `createRefCache` never evicts an entry still loading (regression test red before); verify:logic 341/341, e2e 55/56 (fps.spec).
- Decisions: none new (implementation detail in the report).
- Next: PC: review round 4, fps.spec (P9-5), OSM data, merge, tag `p9-done`.

## 2026-12-14 · Claude Code on Cloud (live, after the scheduled run) · antigravity/p9-all-roads-9.1
- Done: user answered card "P9 endurance invariants" = A; the endurance test now runs `INVARIANTS_P2` every tick and restarts the lap at the car; P9 acceptance 4/4; P9-4 passes again; board 88/100.
- Decisions: see `docs/decisions.md` (P9 endurance invariants A, by user).
- Next: PC: review round 4, fps.spec (P9-5), OSM data, merge, tag `p9-done`.

## 2026-12-14 · Claude Code on Cloud (scheduled run, fourth fire) · antigravity/p9-all-roads-9.1
- Done: no open inbox entry. Checked the 2 GitHub Codex comments on `1aae24f` (no report had them): far.ts NaN already fixed in 510c4d3, re-verified (0 NaN in a 32,361-point sweep); P9 endurance test checks no invariant, confirmed by a scratch probe (car stuck for the last ~22 min after the route restart, test still green). Wrote `reports/review/Codex Review PR12 GitHub 2026-12-14.md` with a decision card; P9-4 back to `blocked`; board 87/100.
- Decisions: none (the endurance test edit is the user's call: card A/B/C).
- Next: user answers the card; PC: review round 4, fps.spec, OSM data, merge, tag `p9-done`.

## 2026-12-14 · Claude Code on Cloud (scheduled run, third fire) · antigravity/p9-all-roads-9.1
- Done: Codex review round 3 of PR #12, all 5 findings fixed and marked: F3 P9-5 back to `blocked` (fps.spec needs the PC GPU), board regenerated; F5 cross-chunk ground test asserts it sampled triangles; F4 browser play-test lists sign legibility under `Not tested`; F2 replay checks every car and pedestrian field (`snapshot-check.ts`) before `spawn()`, regression test red on the old code; F1 plain ground takes cross-boundary triangles from its own region (`overlap`), no neighbour region builds (1.55 s saved at the Seattle start in the cloud). Recorded the approved P10 plan: 10 decision rows, proposal marked approved, 11 P10 tasks (F5 → F4 → F1 → F2 → F3) in `docs/Tasks.md` section 13 and `tasks.json`; no P10 code.
- Decisions: see `docs/decisions.md` (traffic snapshot check, plain ground overlap: agent; P10 q0 and C1 to C9: user, Jarvis 261214-0115-rd-p10-plan).
- Next: PC: Codex review round 4 of PR #12, fps.spec on the GPU (P9-5), OSM road data (11 findings); merge, tag `p9-done`; then P10-F5-T1 on a new lane from `main`.

## 2026-12-14 · Claude Code on Cloud (scheduled run, second fire) · antigravity/p9-all-roads-9.1
- Done: no open inbox or review work; P9-4 passes (P9 acceptance 4/4, health check 200/200); P9-5: play-test `PHASE = 'P9'` with Portland and Tacoma shots (PASS, 13 shots), README and Developer Guide synced, P0-P9 regression (reds environment-only), self-check eval. Task board 89/89.
- Decisions: none new.
- Next: PC session: review round 3, OSM road data, merge PR #12, tag `p9-done`; P10 after the user approves the proposal.


## 2026-12-13 · Claude Code on Cloud (scheduled run) · antigravity/p9-all-roads-9.1
- Done: Codex review round 2 of PR #12, all 6 findings fixed and marked (P1 P9 endurance spawn at `routePts[0]`, card A; P2 far road distance NaN; P2 plain ground samples neighbouring chunks; P2 `LazyChunks` full `ReadonlyMap`; P2 play-test sign check is data-only, legibility to screenshot review; P3 replay validates the traffic snapshot before `spawn`), one `Fix #12:` commit each with a test that is red on the old code (except the sign wording). Wrote `docs/proposals/P10 Plan.md` (F1 to F5, order and lanes, cards C1 to C9, the 11 P9 road-data findings).
- Decisions: see `docs/decisions.md` (P9 endurance spawn A, by user; plain ground neighbours, by agent).
- Next: Codex review round 3 on the PC; the user approves the P10 proposal and answers its cards; a PC session regenerates the OSM road data.


## 2026-12-14 · Claude Code on Cloud · antigravity/p9-all-roads-9.1

- Done: applied all 10 user decision cards (city start time per 2 km region, P9 harness, P6 100 % drive, no-tunnel tolerance, NPC drawn-pose blend, replay traffic snapshot, nearest-sign scaling, landmark banner, far-terrain curvature near roads; statewide road data waits for a PC); worked every P3 finding (wheel deltaMode, menus per scene + statewide T menu + small windows + C after U, search refresh, tail lights, ferry hint, plain ground without tiles, browser play-test via the real T menu); fixed the no-walls unit test's cause (`Grid.nearest` ring walk); Portland start, Shift keys, health-check samples, enu equal parallels; tasks.json P8-4, P9-1..3 pass.
- Decisions: see `docs/decisions.md` (rows 2026-12-13 and 2026-12-14; user rows carry the Jarvis round ids).
- Next: PC: review PR #12; OSM road data; card "P9 endurance spawn".

## 2026-12-13 · Claude chat (planning session, cloud container) · antigravity/p9-all-roads-9.1
- Done: inbox (`.agents/state/INBOX.md`) with the work that needs no decision; `scripts/task-board.py` and `docs/Task Board.md` (every task as a checkbox); `scripts/session-start.sh` fixed under dash, prints the inbox and a behind-origin hint; rule text in `.agents/rules/session-start.md`.
- Decisions: none; the 10 decision cards went to the user as Jarvis rounds.
- Next: the open inbox entry.


## 2026-12-13 · Claude Code on Cloud · antigravity/p9-all-roads-9.1

- Done: worked every P1 and P2 finding of `reports/review/Codex Review P2-P9.md` for PR #12, one `Fix #12: ...` commit each: verified, then fixed (34) or marked `needs user` with a decision card (24); none rejected; P3 findings untouched. Fixes cover the browser play-test (Vite start on Windows, `fps=0`, warm-up ticks, report merge), imagery flip and terrain skirts, chase camera across origin shifts, scene-aware teleports and search, planar teleport, state border, dead-end poses, wheel rays in the tick of an origin shift, NPC traffic (short edges, gaps across joints, pedestrians off freeways), bridge resampling, car ride height, P1 replay start points, exit signs, Pike Place position, Interstate refs as trunk, OSM multipolygon stitching, scenery cache release and LOD swap, scenario replay start, route spurs (Spokane, Olympic). The NPC junction blend was committed and then reverted (it broke autopilot drives).
- Decisions: see `docs/decisions.md` (three rows, 2026-12-13) and the decision cards in the report.
- Next: the user answers the decision cards (first: City start time / failed polygon union, statewide road data source); the PC reviews PR #12 again (label `needs-review`).

## 2026-12-12 · Antigravity on Cloud · antigravity/p8-oregon-8.1

- Done: Planned & implemented P8 (`P8-0..P8-4`): fetched real Oregon highway network & z12 Terrarium DEM (`tools/fetch-or.ts` -> `data/or-roads.json` 1,019 KB / 535 ways, `data/or-heights.json` 440 KB, `-17..2337.9 m`) stitched to WA across Columbia River I-5 Interstate Bridge & Astoria–Megler Bridge (Olympia->Portland->Eugene I-5, Portland->Columbia Gorge I-84, Portland->Mt. Hood->Bend->Crater Lake->Eugene, Aberdeen->Astoria->Cannon Beach->US-101 CA border, Cannon Beach->Portland US-26); replaced single-shot `polygonClipping.union` in `corridor.ts` `unionRings` with 1 mm quantized 100 m -> 2 km -> 16-batch hierarchical merge; added 7 OR teleports (`portland`, `mtHood`, `columbiaGorge`, `cannonBeach`, `bend`, `craterLake`, `eugene`), two-state `#bigmap` labels, and lazy `game.routes.{portland,craterLake,us101Oregon}`; verified P8 headless acceptance (2/2, 153 km WA -> OR across Columbia River 0 violations), P3-P8 browser acceptance (7/7), and `playtest:browser` (11/11 shots incl. `cannon-beach.png` & `crater-lake.png`, PASS). Wrote `reports/eval/P8.md` and `READY: P8`.
- Decisions: Hierarchical 1 mm quantized `unionRings` in `corridor.ts` eliminates `polygon-clipping` sweep-line overflow on 3,500 km 2-state road networks; `game.routes.portland` starts on I-5 Southbound near Centralia WA so autopilot finishes inside 600k ticks.
- Next: Branch `antigravity/p9-all-roads-9.1` from `antigravity/p8-oregon-8.1` and start P9 (two-state local roads, city street grids & urban pedestrians in Portland/Tacoma/Spokane, place-name search & teleport, full-map random-segment health check, endurance check).

## 2026-12-12 · Antigravity on Cloud · antigravity/p7-wa-highways-7.1

- Done: Planned & implemented P7 (`P7-0..P7-6`): upgraded `engine/geo/enu.ts` to 2-standard-parallel (`44.5°N / 47.5°N`) spherical Lambert Conformal Conic (<0.3% error across 600+ km WA & OR); fetched WA statewide highway network & z12 Terrarium DEM (`tools/fetch-wa.ts` -> `data/wa-roads.json` 842 KB / 493 ways, `data/wa-heights.json` 347 KB, `-7.7..1291.7 m`) covering Bellingham, Mt. Baker, Bellevue, Leavenworth, Spokane, Tacoma, Olympia, Olympic Peninsula US-101 loop & Bainbridge ferry; fixed 50M-cell statewide OOM in `corridor.ts` `grpCells`; added Puget Sound ferries (`ferries.ts`, `F` key, `__rd.ferry()`) & clickable statewide WA city bar (`[data-map-city]`) inside `#bigmap`; verified P7 headless acceptance (3/3, 145 km Seattle -> Bellingham 0 violations), P3-P7 browser acceptance + `wa-map.spec.ts` (7/7), and `playtest:browser` (9/9 shots incl. `spokane.png`, PASS). Wrote `reports/eval/P7.md` and `READY: P7`.
- Decisions: Spherical LCC projection inside `createEnu` keeps all modules aligned; per-edge `grpCells` rasterization avoids multi-state OOM; WA corridors attach only to ground-level (`layer: 0`) Seattle perimeter nodes.
- Next: Branch `antigravity/p8-oregon-8.1` from `antigravity/p7-wa-highways-7.1` and start P8 (Oregon statewide highways connected across Columbia River bridges + 7 OR teleports + two-state map).

## 2026-12-12 · Antigravity on Cloud · antigravity/p6-rainier-6.1

- Done: Planned & implemented P6 (`P6-0..P6-6`): real 144.9 km SeaTac -> Mt. Rainier Paradise road & z14 Terrarium DEM elevation (`tools/fetch-rainier.ts`, `data/rainier-roads.json`, `data/rainier-heights.json`, 7.2..1651.9 m) merged into `cityWorld()` with `TELEPORTS.paradise` & lazy `game.routes.rainier`; 2 km road chunking (`src/engine/world/chunks.ts`, `Corridor.wallBoxes()`); D6 floating origin (`src/engine/world/floating-origin.ts`, `PhysicsWorld.shiftOrigin`, `view.ts` `setOrigin` / `worldGroup` / removable chunk meshes, `worldCar` f64 proxy, `__rd.chunks()`); rural NPC density scaling & queue deadlock dissolution; `Shift` 4x time-speed gear (`engine/core/loop.ts`, `shell.ts`, HUD `4x` badge, `__rd.timeScale()`); Paradise in `#teleport-menu` (`5`) & `#car-menu`; `open-data.ts` `ready()` fix outside Seattle cache bbox; docs sync & full verification (51/51 unit files, P6 4/4 full 145 km climb 0 violations, P2/P4/P5 12/12, P3-P6 browser 6/6, `playtest:browser` 8/8 shots incl. `paradise.png` PASS). Wrote `reports/eval/P6.md` and `READY: P6`.
- Decisions: Partitioned pre-built `Corridor` triangles/wallBoxes/lines into 2 km chunks (zero border seams); `worldCar` proxy keeps upper-layer logic in f64 world coordinates while Rapier & Three.js stay within +-5 km of origin; scaled rural NPC density by local road count.
- Next: Branch `antigravity/p7-wa-highways-7.1` from `antigravity/p6-rainier-6.1` and start P7 (WA statewide highway network, Lambert conformal conic projection, statewide map, WA teleports, ferries).

## 2026-12-12 · Antigravity on Cloud · antigravity/p5-cars-5.1

- Done: Planned & implemented P5 (`P5-0..P5-5`): 6-model car catalog (`data/cars.json`, `src/games/rainier-drive/cars.ts`), compound low-poly car mesh (`src/engine/render/car-mesh.ts`, `SceneView.addCar`) with single outer occluded silhouette hull and `Scene.setVehicleAppearance`, 6-model NPC traffic with per-instance `traffic-mesh.ts` scaling, `#car-menu` (`C`, colour swatches, start spots, localStorage persistence), `__rd.vehicle()/setVehicle()`, docs sync, and full verification (`verify:logic` 48/48 272 tests, P2/P4/P5 headless acceptance 12/12, P3/P4/P5 browser acceptance + `cars.spec.ts` 5/5, `playtest:browser` PASS). Wrote `reports/eval/P5.md` and `READY: P5`.
- Decisions: All 6 cars share identical `carPhysics` (bit-identical replay, F9.3); single outer box hull for `GreaterDepth` cyan silhouette prevents roof bleed; `UiSnapshot` kept at 3 fields for P3 locked test compatibility (`carMenuOpen` added on controls handle).
- Next: Branch `antigravity/p6-rainier-6.1` from `antigravity/p5-cars-5.1` and start P6 (SeaTac -> Mt. Rainier Paradise: chunked road loading, floating origin, mountain grades, 4x time-speed key, Paradise teleport).

## 2026-12-12 · Antigravity on Cloud · antigravity/p4-traffic-4.1

- Done: Planned and completed all of P4 (`P4-0`..`P4-5`): P4-1 pure RoadGraph NPC vehicle traffic (`src/engine/traffic/vehicles.ts`: 150 m grid, 320 m spawn / 380 m despawn, lane offsets, intersection turning, car-following deceleration + 5.4 m hard spacing, 1.8 s nose-to-nose deadlock dissolution); P4-2 Rapier kinematic box colliders (`PhysicsWorld.addKinematicBox` using `setTranslation`/`setRotation` to prevent slot-reassignment railgun impulses) + D7 12-collider pool (`src/engine/traffic/colliders.ts`, stable NPC-id slot ownership, tall zero-friction wall-like boxes); P4-3 urban sidewalk pedestrians (`src/engine/traffic/pedestrians.ts`, strictly 0 on highways/bridges/tunnels); P4-4 4-mesh `InstancedMesh` renderer (`src/engine/render/traffic-mesh.ts`), `city-scene.ts` wiring (`graph.edges.length >= 10` guard for synthetic physics tracks), `__rd.trafficStats()`, `tests/e2e/traffic.spec.ts`; P4-5 `city-traffic-5min` playtest scenario, docs sync (`README.md`, `Developer Guide.md`, `Design Doc.md`, `decisions.md`), `playtest:browser` Verdict: PASS (7/7 shots, `traffic=16v/27p`, 0 errors), `reports/eval/P4.md` (PASS), and `READY: P4` in `PROGRESS.md`. Verified `verify:logic` 46 files / 266 tests PASS, P4 acceptance 3/3 headless + 1/1 browser PASS, and full 52 km P2 drive acceptance loop with live traffic 6/6 PASS.
- Decisions: see `docs/decisions.md` (P4 row).
- Next: Branch `antigravity/p5-cars-5.1` from `antigravity/p4-traffic-4.1` and start P5 (选车: Toyota/Subaru/Tesla 6 models + color switcher + start menu + NPC model variety).

## 2026-12-12 · Antigravity on Cloud · antigravity/p3-signs-3.1

- Done: Planned and completed all of P3 (`P3-0`..`P3-6`): P3-1 camera wheel zoom (0.5×–3.75×, ~4 m to ~30 m high, `__rd.cameraZoom()`); P3-2 4 launch teleport spots (`spaceNeedle`, `pikePlace`, `stadiums`, `seatac`) + `#teleport-menu` (`T`, `1`–`4`); P3-3 `H`/`?` `#help-overlay`, `U` `body.ui-hidden`, `#ui-hint`, `__rd.ui()`, `tests/e2e/p3-ui.spec.ts`; P3-4 pure street & highway exit sign extraction (`signs.ts`) + 2D-canvas 3D `createSignLayer` (`engine/scenery/signs.ts`) + `__rd.signs()`; P3-5 overhead landmark billboard labels (`engine/scenery/labels.ts`) for 6 Seattle landmarks + Pike Place / Lumen Field / T-Mobile Park compound models; P3-6 docs sync (`README.md`, `Developer Guide.md`, `Design Doc.md`, `Roadmap.md`), P3 `playtest:browser` (Verdict: PASS, 7/7 cached 3D shots, 0 console errors), `reports/eval/P3.md` (PASS), and `READY: P3` in `PROGRESS.md`. Verified `verify:logic` 44 files / 262 tests PASS, P3 acceptance 5/5 headless + 2/2 browser PASS.
- Decisions: see `docs/decisions.md` (P3 row).
- Next: Branch `antigravity/p4-traffic-4.1` from `antigravity/p3-signs-3.1` and start P4 (`engine/traffic`: NPC vehicles + pedestrians).

## 2026-12-12 · Antigravity on Cloud · claude/p2-heights

- Done: P2-15 (`defaultScene: 'city'`, `start.cmd` auto-fetch guard for `data\cache\manifest.json`, bottom-right `#attribution` overlay, synced `README.md`, `AGENTS.md`, `docs/Developer Guide.md`, `docs/Design Doc.md` 4.6–4.10, updated tests); fetched open-data scenery cache in cloud (301/301 terrain + 2849/2849 imagery + 2/15 building cells, Overpass cloud IP rate-limited remaining cells); ran full P2 playtest (`npm run playtest` 29 scenarios / 0 violations + cached `npm run playtest:browser` 7 real 3D shots); caught & fixed Playtest FB1 [S2] as P2-16 (`hasFineImagery` skipping out-of-fine-zone z17 siblings + `scenery-plugin.ts` returning HTTP 204 on cache miss + idempotent browser report re-merge → 0 console errors on rerun); visually verified Space Needle, Great Wheel, Elliott Bay, I-5 screenshots; wrote `reports/eval/P2.md` and `READY: P2` in `PROGRESS.md`.
- Decisions: see `docs/decisions.md` (rows for P2-15, P2-16).
- Next: Label PR #5 `needs-review` for PC `review-code` + GPU check, then branch `antigravity/p3-signs-3.1` from `claude/p2-heights` to plan and implement P3 (signs, landmark labels, teleport menu, camera zoom, help overlay, hide UI).

## 2026-12-11 · Antigravity on Cloud · claude/p2-heights

- Done: repo-scoped `.agents/environment.json` (`npm ci && npx playwright install chromium`, verified idempotent twice); P2-11 (Space Needle 184 m, Great Wheel 53 m diameter, SeaTac ATC Tower 71 m via reusable `engine/scenery/parts.ts` + game-layer `landmarks.ts` + OSM building exclusion); P2-12 (occluded cyan car silhouette via `GreaterDepth` with 1.02× scale and marker render-pass ordering + 1.2 m bridge deck side fascia panels); P2-13 (`#loading` progress bar with `position: absolute`, 4 s `preloadFocus` look-ahead, game-layer `FINE_ZONES` + three detail levels + `?detail=`); P2-14 (`npm run playtest:browser` with `gpu-probe`, 7 checkpoint screenshots, 3 × 60 s autopilot drives, `Report.md` + `summary.json` merger, `playtester.md` update, verified exit 0 with 7 shots and 0 errors). Handing back to PC for cached `browser.acceptance`, hardware GPU `playtest:browser`, P2-15 (`verify:phase`), and `review-code`.
- Decisions: see `docs/decisions.md` (rows for P2-11, P2-12, P2-13, P2-14).
- Next: PC cached browser acceptance + P2-15 (`defaultScene: 'city'`, `start.cmd`, docs/attribution, `npm run verify:phase`) + `review-code` before merging PR #5.

## 2026-12-11 · Antigravity on PC · claude/p2-heights

- Done: P2-5 (`INVARIANTS_P2`, corridor surfaceGroups/surfaceHeight/layeredColliders fixes, full 52 km loop verified); P2-6 (`CITY_SCENARIOS` playtest + SR 518 steep-climb speed cap, 29 scenarios green); P2-7 (`npm run fetch:scenery` + downloaded 97.7 MB cache: 301 terrain, 2842 imagery, 53,298 buildings into git-ignored `data/cache/`); P2-8 (open-data terrain quadtree, `/scenery/*` Vite plugin, 220 km logarithmicDepthBuffer view, `city` browser scene); P2-9 (OSM extruded buildings with window texture & 3-tier LOD); P2-10 (far mountains + Mount Rainier with curvature drop, sky dome, water plane, chase-camera look-ahead; P2 Rainier browser acceptance test green). Handing off to cloud Antigravity session for P2-11..P2-14.
- Decisions: see `docs/decisions.md` (rows for P2-5, P2-6, P2-8, P2-10).
- Next: P2-11 (Space Needle, Great Wheel, SeaTac tower).

## 2026-12-11 · Claude chat on PC · claude/p2-heights

- Done: handoff format from the base template: Progress is now a stack of state snapshots (top entry only), decisions moved to `docs/decisions.md` (17 rows), chat log committed, AGENTS.md section 9 rewritten (trunk-based, session branches, review before merge), `scripts/session-start.sh` and the push-check hook added; draft PR #5 opened.
- Decisions: see `docs/decisions.md` (2026-12-11 row).
- Next: P2-5.

## 2026-12-10 to 2026-12-11 · Claude Code (cloud and PC) · claude/p2-heights

- Done: P2-M minimap and big map; P2-2 road heights (`profile.ts`, 481 crossings >= 5.5 m clearance); P2-3 layered corridor and its two follow-ups (surface groups, openings by height; accepted with K1 to K4); P2-4 `city` scene headless (one surface trimesh, tilted wall boxes). Numbers: each task's notes in `tasks.json`.
- Decisions: `docs/decisions.md` rows dated 2026-12-10 and 2026-12-11.
- Next: P2-5.

## 2026-12-10 (P1 wrap-up on the PC: design review, P1-9, P1-13 to P1-15, two playtest rounds)

- Design review before P2: seven findings D1 to D7 in Design Doc 2.4 (the biggest: 474 grade-separated crossings are flat junctions today; P2 builds a layered corridor with real heights). P2 broken into 15 tasks (`docs/Tasks.md` section 4).
- P1-9 playtest on the corridor; P1-13 default scene `corridor`, docs in sync; tests moved to port 5183 (another project on this PC uses 5173).
- Playtest round 1 (`reports/playtest/261210-1801/Report.md`): 3 S2. P1-14: 1-lane roads 5.5 m wide; chassis collider = rounded lower half of the body with the mass at its centre (wall hits flipped the car; box corners caught on wall seams and stopped the slide). P1-15: autopilot placement, camera snap, redraw after teleport, road surface offset.
- Planner changed three locked asserts, each with a comment in the test: P0 default scene and playtest phase, P0 playtest tick floor, P1 shallow-slide measure (1 s after the spawn, only where the wall runs on).
- Playtest round 2 (`reports/playtest/261210-1919/`, the playtester could not write its own Report.md; its verdict is here): FAIL, 0 S1, 2 S2, 4 S3. Round 1 findings F1, F3 to F6 fixed, F2 fixed for single hits.
  - F7 (S2): full lock while grinding a wall from 25 m/s or more rolls the car over (1 to 43 flips per 150 poses). F8 (S2): autopilot started within 15 m of the route but behind a wall crawls for good.
  - F9 (S3): the 1-lane widening opened 8 crossings between separate roads, none within 53 m of the loop. F10 (S3): `followRoute` jams at 106 to 116 degree entries into 1-lane streets. F11 (S3): a spawn overlapping a wall leaves the car dead for the session. F12 (S3): white speckle along the horizon.
  - Not tested: frame rate and depth precision on a real GPU, keyboard takeover of the autopilot, F9 key, long play.
- Next: P1-16 (F7, F8, F11), playtest round 3, evaluator, merge, P2.

## 2026-12-10 (P1 browser half on the fixture, cloud session)

- P1-10 shell split (`src/shell.ts`), road polygons + edge lines + fog; P1-11 HUD (`hud.ts`, `Scene.roadName`); P1-12 R reset, teleport by lat/lon, `__rd.autopilot` with `followRoute { start }`, replay start speed. One commit each; all stay `passes: false`.
- Proven on the test-only page `tests/fixtures/corridor.html` (synthetic `mini-roads.json`): `tests/e2e/corridor.spec.ts` mirrors the P1 browser acceptance cases, green; full e2e green except `fps.spec.ts` (no GPU); playtest and P0 acceptance green.
- Next: P1-2 data on the PC, then three lines of wiring in `src/games/rainier-drive/index.ts` (see PROGRESS), then the P1 acceptance tests.

## 2026-12-10 (P1 engine half, cloud session)

- On branch `claude/keen-newton-nvmaa6` (not `phase/P1`), one commit per task: P1-1 `engine/geo`, P1-5 polyline offset and ribbon (both done); engine code with synthetic tests only for P1-3 road graph, P1-6 corridor (`polygon-clipping` added), P1-7 corridor colliders + `spawn(pose, speed)` + wall slide, P1-8 `followRoute` (all four stay `passes: false`).
- P1-2 is blocked: `tools/fetch-osm.ts` is written, but Overpass reset every TLS handshake from the cloud sandbox, so `data/loop-roads.json` does not exist. No data was faked.
- Not started: P1-4 and P1-9 to P1-13 (game layer; they import the data file).
- Checks: `npm run verify:logic` green (135 unit tests), P0 acceptance and `npm run playtest` green after P1-7. The e2e step ran only for P1-1 with a browser-path override (21 passed, `fps.spec.ts` failed: no GPU).
- Nothing left the container: the shell guard hook denies every push, although the user said yes to pushing this branch.
- Next: on the PC run `npm run fetch:osm` and commit the data; then the real-data cases of P1-3 / P1-6 / P1-7 / P1-8, P1-4, and P1-9 onward. Risk to check first on real data: `polygon-clipping` throwing on coincident ribbon ends.

## 2026-12-10 (P1 planned)

- On branch `phase/P1`: rewrote `docs/Tasks.md` section 3 for design v2 (13 tasks, P1-1 to P1-13), added them to `.agents/state/tasks.json`, wrote `tests/acceptance/P1/` (3 files, locked, not yet runnable).
- User decided: the agent fetches the road network from Overpass; `polygon-clipping` is approved.
- Docs synced: Design Doc (decisions, dependency list, fetch tool name), `docs/index.md`, Roadmap status; committed the user's Round Summary rule in `.agents/rules/ai-coding.md`.
- Pushed `main` and `phase/P1` on the user's request; the user will continue from the phone.
- Next: `开工 P1` starts at P1-1. See the cloud notes under "How to resume" in `.agents/state/PROGRESS.md`.

## 2026-12-10 (P0 done)

- Ran the dev loop for P0 (physics sandbox) on branch `phase/P0`: 18 tasks, one commit each; merged to `main`.
- Built: `engine/{core,sim,vehicle,scenery,render,testkit}`, the `rainier-drive` game layer with the `physics` scene, `npm run playtest`, `window.__rd`, F9 report, `start.cmd`; README section 4 says how to run.
- Three Playtester rounds and two Evaluator rounds found and fixed: steering mash stalling the car, handbrake dead under throttle, playtest scenarios that a broken car could pass, canvas offset and page scroll, and a 30 fps cap that rendered 22 fps.
- User asked for vertical mouse drag (P0-15) and a push (`main` and `phase/P0` pushed once, on request).
- Evidence: `reports/eval/P0.md`, `reports/playtest/261210-0011/Playtester.md`. Open items: `.agents/state/PROGRESS.md` (READY questions, known issues).
- Next: plan P1 (road corridor).

## 2026-12-09 (dev loop)

- Wrote `docs/Dev Loop.md`: the single definition of the development loop (trigger `开工 P<n>`, roles, steps 0 to 6, task order, `tasks.json` format, stop conditions, when to ask the user). Design doc section 10 now points to it.
- `setup/README.md` reduced to a pointer; AGENTS.md section 8 gained the trigger line.
- Next: user installs the Claude Code config, then says `开工 P0`; step 1 generates the P0 tasks.

## 2026-12-09 (design v2, autonomy setup)

- Rewrote `docs/Design Doc.md` as v2: directory rules, engine / game split with module contracts, 30 fps cap with 60 Hz physics, shared car physics, Google tiles explainer, feedback loop (testkit bots, playtester agent, evaluator, F9), AI workflow.
- Patched `Requirements.md` and `Roadmap.md` for the same decisions; marked `Tasks.md` stale.
- Added `.agents/state/PROGRESS.md`, `scripts/autorun.ps1` (untested), `reports/README.md`, and Claude Code config in `setup/claude/` (settings, 3 hooks, 3 agents) with an installer; hooks tested with simulated input only.
- Added AGENTS.md section 8 (autonomous mode) and filled the project, stack and commands.
- Next: user reviews the design doc and installs the config; then regenerate tasks against v2 and write `.agents/state/tasks.json`; then P0.

## 2026-12-09 (roadmap)

- Wrote `docs/Roadmap.md` (draft): high-level tasks per phase P0 to P10; end goal changed to all of WA + OR drivable (P9).
- Updated `docs/Requirements.md` F10.4 to F10.7 and phase numbers to match.
- `docs/Design Doc.md` P7 and P8 are now out of date (old: mountain loop incl. Shasta, then polish); not edited yet.
- Next: user confirms the P7 to P10 split; then sync the Design Doc and start P0.

## 2026-12-09 (requirements)

- Wrote `docs/Requirements.md` (draft): player-level functional requirements F1 to F10, light non-functional requirements, out of scope, assumptions A1 to A6.
- Next: user confirms or vetoes A1 to A6; then sync any change into `docs/Design Doc.md` and start P0.

## 2026-12-09 (Claude Remote Control)

- Confirmed workspace trust and started `claude rc` as a background process in `same-dir` mode.
- Verified the CLI reported `Connected` on `main`.
- Next: open the project from Claude Code on the web or in the Claude mobile app.

## 2026-12-09 (design)

- Wrote `docs/Design Doc.md`: decisions, architecture, road corridor, phases P0 to P8, unattended test loop, model split.
- Jarvis Decide round `261209-1300-rainier-core` confirmed; answers are in the design doc section 2.2 (Q6: sandbox only, nothing started on the user's PC).
- Next: `docs/Tasks.md` for P0 and P1 (Opus), then build P0.

## 2026-12-09

- Project created from the `0base` template.
- Next: fill the `TODO`s in `README.md` and `AGENTS.md`.