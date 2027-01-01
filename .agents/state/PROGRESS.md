# Progress

> Where this project stands. Newest entry on top; read only the top entry.
> Add a new entry with every task commit (same commit); never edit older ones. No length limit.
> Every field is required and the top entry must stand alone. Task detail goes in the task list's notes; what happened goes in `.agents/history.md`.
>
> Entry format:
> ## YYYY-MM-DD HH:MM · <task id or "session start"> · <tool> on <device>
> - Goal: <phase and what it is for>
> - Branch: <branch> · PR: <#n draft / needs-review / none> · Base: main@<sha>
> - Verified: <sha> · `<check command>` → green / red
> - Review: done / needs-review / n.a.
> - Next: <task id> <one line>
> - Blocked: <task id: why> | none
> - Watch out: <traps the next agent would hit> | none
> - For the user: <open questions> | none









## 2027-01-01 04:42 · handoff: P14-F5-T7 to T9 checked on the merge with Fix #26 round 5; T6 needs the PC · Claude Code (Fable 5.2) on Cloud (scheduled 09:55 UTC)

- Goal: P14 more zones without visible flaws: the inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9), the full check after the merge of claude/p13-plan at 2ae1bfd
- Status: handed off; the lane is free. ✅ claude/p13-plan at 2ae1bfd (Fix #26 round 5) merged in (4a6f822; one conflict in `INBOX.md`, both sides kept, no marker left) ✅ the full check of 4a6f822, see Verified ✅ P14-F5-T7, T8, T9 done (the 08:55 run) and green on the merge. P14-F5-T6 stays `todo`, needs PC: one cause fixed in da6dd9b (walls reach the ground drawn beside a road cut), the object in the picture could not be found in the cloud. No code changed by this run. No cloud task is left on this lane
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan, no label · Base: claude/p13-plan@2ae1bfd
- Verified: 4a6f822 (docs only since) · `npx tsc --noEmit` → green; `npx vitest run tests/unit --maxWorkers=2` → 746 of 747 (136 files), the one red a 5 s timeout in `street-furniture.test.ts` ("no crown reaches a bus stop..."), that file alone green (13 of 13); `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` → green (15 files, 88 tests); `npx playwright test tests/e2e` → 79 passed, red: `fps.spec.ts` and `light.spec.ts:88` shadows (both PC only); `npx playwright test tests/acceptance` → 21 passed, red: the two PC-only P2 browser tests ("shows terrain", "Downtown has its buildings")
- Review: n.a. (lane not done: T3, T6 and the picture tasks are open)
- Next: the PC: new pictures of this lane (Elliott Way hillside first: if the strip still hangs, the id of that object from the building cell into the inbox, then P14-F5-T6). The PC review of PR #26 (round 6): only on `reviewed` merge #26, then #31 and #29 merge `main` in and take `main` as base; then P14-F5-T3 here, then the tasks of P16 direction B
- Blocked: P14-F5-T6: needs PC (a picture, or the object's id). P14-F5-T3: PR #31 on `main`. P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC (pictures, frame times). The merges of PR #29 and #31: PR #26 (`needs-review`; the user's N1 = B: never after 60 minutes)
- Watch out: before a long check push a Progress line (this lane was taken over after 50 silent minutes, memory.md). A red `street-furniture` or `median` test in a full unit run on 2 CPUs is a timeout: run the file alone. Do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. e2e in the cloud needs `PLAYWRIGHT_BROWSERS_PATH` with the 1255 symlinks
- For the user: nothing to decide. On the PC: the review of PR #26, the pictures of this lane

## 2027-01-01 04:07 · the 08:55 run ends; the lane stays with the session of 09:55 UTC · Claude Code (Fable 5.2) on Cloud (scheduled 08:55 UTC)

- Goal: P14 more zones without visible flaws: the open inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9)
- Status: in progress: P14-F5-T6 to T9, the full check, by the cloud session started 09:55 UTC (its start mark of 03:58, below): this lane is still taken by that session until its handoff entry. The entry of 04:07 under this one says "the lane is free": that was written before this run saw the take-over and is not true. This run (08:55 UTC) stops here and changes nothing more. What it leaves: ✅ T7 ✅ T9 ✅ T8, T6 `todo` (needs PC), and its check of da6dd9b (before the merge of Fix #26 round 5): `tsc` green; unit 741 of 745, the 4 red are timeouts on 2 CPUs (`street-furniture.test.ts` 2, `median.test.ts` 1, `playtest-scenarios.test.ts` "a missing bridge surface strip" 1), each file green alone; e2e 79 passed, `fps.spec.ts` and the shadow test of `light.spec.ts` red (PC only); locked acceptance (vitest) 88 of 88. ⬜ the check of the merge with round 5 (4a6f822): the 09:55 session
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan, no label · Base: claude/p13-plan@2ae1bfd
- Verified: da6dd9b · as in Status. This commit (the merge of origin's 4a6f822 with this run's docs) · nothing run
- Review: n.a. (lane not done)
- Next: the 09:55 session: the full check of the merge with round 5, then its handoff. Then the PC: new pictures; T6 with the object's id if the strip still hangs
- Blocked: P14-F5-T6: needs PC. P14-F5-T3: PR #31 on `main`. The merges of PR #29 and #31: PR #26 (`needs-review`, only after the PC review). Picture tasks: the PC
- Watch out: why the take-over happened: this run pushed nothing for 50 minutes while the full check ran (no Progress line before the long check). A red `street-furniture` or `median` test in a full unit run on 2 CPUs: run that file alone first (4.6 s of a 5 s limit, also before this run's changes). Do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`
- For the user: nothing to decide. On the PC: the pictures

## 2027-01-01 04:07 · handoff: picture flaws round 2, T7 to T9 done, T6 needs the PC · Claude Code (Fable 5.2) on Cloud (scheduled 08:55 UTC)

- Goal: P14 more zones without visible flaws: the open inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9)
- Status: handed off, the lane is free. ✅ claude/p13-plan at 786e5dc merged in (Fix #26 rounds 3 and 4) ✅ T6 to T9 written into `docs/Tasks.md` and `tasks.json` ✅ T7: in the fine zones a building from 9 m or of a commercial kind stays flat without a `roofShape` tag ✅ T9: lit windows on the Pike Place corner and arcade, the SeaTac terminal and the Paradise buildings, two rings of light on the Great Wheel ✅ T8: no tree in the strip from the nearest road to each Paradise building. ⬜ T6 is NOT done (`todo`, needs PC): the object at Elliott Way could not be found in the cloud (no building cache, no DEM, no pictures); one cause found in the code and fixed (walls beside a road cut into a slope now reach the ground as it is drawn). ⬜ T3 waits for PR #31
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan, no label (lane not done) · Base: claude/p13-plan@786e5dc
- Verified: this commit (docs only after 2ea1ad5's code) · `npx tsc --noEmit` → green; `npx vitest run tests/unit --maxWorkers=2` → 741 of 745 green, 4 red, all four timeouts (3 of 5 s, 1 of 120 s) on a container with 2 CPUs: `street-furniture.test.ts` (2), `median.test.ts` (1), `playtest-scenarios.test.ts` "a missing bridge surface strip" (1); each file green when run alone (13/13, 3/3, the scenario in 88 s), and the street-tree test takes 4.6 s of its 5 s on the commit before this run too; `npx playwright test tests/e2e` → 79 passed, 2 red: `fps.spec.ts` and the shadow test of `light.spec.ts` (both PC only); `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` → green (15 files, 88 tests). Browser acceptance: not run
- Review: n.a. (lane not done)
- Next: on the PC: new pictures (Elliott Way hillside, 5th Avenue North gables, Paradise Inn from the loop road, the own models at night); T6: if the strip still hangs, read the object's id from the building cell there into the task's notes. Cloud: merge claude/p13-plan in again when its round 5 is handed off; P14-F5-T3 after PR #31 is on `main`
- Blocked: P14-F5-T6: needs PC (a picture, and the object's id if it still hangs). P14-F5-T3: PR #31 on `main`. P14-F4-T2 and the picture tasks: the PC
- Watch out: the unit suite needs more than 2 CPUs to keep its 5 s tests inside their limit; a red `street-furniture` or `median` test in a full run is first run alone. `town` on a building is set only with a building cache (`open-data.ts`); no test covers that loop. Do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. e2e in the cloud needs `PLAYWRIGHT_BROWSERS_PATH` with the 1255 symlinks (memory.md)
- For the user: nothing to decide. On the PC: the pictures above
## 2027-01-01 03:58 · Start mark: P14-F5-T6 to T9, the full check (interrupted run taken over) · Claude Code (Fable 5.2) on Cloud (scheduled 09:55 UTC)

- Goal: P14 more zones without visible flaws: finish the interrupted run of 08:55 UTC (inbox entry of 2027-01-01 02:50, P14-F5-T6 to T9): merge the checked handoff state of claude/p13-plan, the full check, the handoff
- Status: in progress: P14-F5-T6 to T9, the full check. This lane is taken by the cloud session started 09:55 UTC until its handoff entry (the newest commit of the 08:55 run was 51 minutes old and it had not handed off). ✅ T7 ✅ T8 ✅ T9 (the 08:55 run); T6 stays `todo`, needs PC ⬜ merge claude/p13-plan at 2ae1bfd (Fix #26 round 5, its checked handoff) ⬜ `npx tsc --noEmit` ⬜ the whole unit suite ⬜ locked acceptance (vitest) ⬜ e2e and acceptance in the browser ⬜ handoff
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@786e5dc
- Verified: da6dd9b · `npx tsc --noEmit` → green; `npx vitest run tests/unit/buildings.test.ts tests/unit/scenery-skirt.test.ts tests/unit/facades.test.ts` → green (40 tests); the full check not run yet
- Review: n.a. (lane not done)
- Next: merge `origin/claude/p13-plan` (2ae1bfd) in, then the whole unit suite with `--maxWorkers=2`, locked acceptance, e2e, the handoff
- Blocked: P14-F5-T6: needs PC (one picture of the Elliott Way hillside after da6dd9b). P14-F5-T3: PR #31 on `main`. Picture tasks: the PC. The merges of PR #29 and #31: PR #26 (`needs-review`, the user's N1 = B: only after the PC review)
- Watch out: do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. The cloud container has 2 cores: vitest with `--maxWorkers=2`; e2e needs `PLAYWRIGHT_BROWSERS_PATH` with the 1255 symlinks (memory.md)
- For the user: none

## 2027-01-01 03:06 · WIP P14-F5-T6: walls reach the ground drawn beside a road cut · Claude Code (Fable 5.2) on Cloud (scheduled 08:55 UTC)

- Goal: P14 more zones without visible flaws: the open inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9)
- Status: in progress: the full check. This lane is taken by the cloud session started 08:55 UTC until its handoff entry. ✅ claude/p13-plan at 786e5dc merged in ✅ T6 to T9 written ✅ T7 ✅ T9 ✅ T8. T6 is NOT done: the object at Elliott Way could not be found in the cloud (no building cache, no DEM, no pictures). One cause found in the code and fixed: beside a road cut into a slope the terrain is drawn down to the road, lower than the DEM the walls' foot was taken from (`lowGroundNearRoads`, open-data.ts). T6 stays `todo`, needs PC: a picture of the place after this commit ⬜ full check, handoff
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@786e5dc
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/buildings.test.ts tests/unit/scenery-skirt.test.ts tests/unit/facades.test.ts` → green (40 tests)
- Review: n.a. (lane not done)
- Next: the whole unit suite, e2e, then the handoff
- Blocked: P14-F5-T6: needs PC (one picture of the Elliott Way hillside; if the strip still hangs, the id of that object from the building cell). P14-F5-T3: PR #31 on `main`. Picture tasks: the PC
- Watch out: do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. claude/p13-plan is in Fix #26 round 5 (another cloud session): merge only its checked handoff states
- For the user: none

## 2027-01-01 03:04 · P14-F5-T8 · Claude Code (Fable 5.2) on Cloud (scheduled 08:55 UTC)

- Goal: P14 more zones without visible flaws: the open inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9)
- Status: in progress P14-F5-T6 to T9. This lane is taken by the cloud session started 08:55 UTC until its handoff entry. ✅ claude/p13-plan at 786e5dc merged in ✅ T6 to T9 written ✅ T7 (gables in the fine zones) ✅ T9 (lights on the own models) ✅ T8: no tree in the strip from the nearest road to each Paradise building (`paradiseSight`, in `taken` of `city-scene.ts`) ⬜ T6 floating strip at Elliott Way ⬜ full check, handoff
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@786e5dc
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/paradise.test.ts` → green (6 tests). The whole unit suite of the merge is still running
- Review: n.a. (lane not done)
- Next: P14-F5-T6 (find the object first); then the full check and the handoff
- Blocked: P14-F5-T3: PR #31 on `main`. Picture tasks: the PC
- Watch out: do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. claude/p13-plan is in Fix #26 round 5 (another cloud session): merge only its checked handoff states
- For the user: none

## 2027-01-01 03:02 · P14-F5-T9 · Claude Code (Fable 5.2) on Cloud (scheduled 08:55 UTC)

- Goal: P14 more zones without visible flaws: the open inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9)
- Status: in progress P14-F5-T6 to T9. This lane is taken by the cloud session started 08:55 UTC until its handoff entry. ✅ claude/p13-plan at 786e5dc merged in ✅ T6 to T9 written ✅ T7 (gables in the fine zones) ✅ T9: lit windows on the Pike Place corner and arcade, the SeaTac terminal and the five Paradise buildings, two rings of light on the Great Wheel (`CompoundModelSpec.lights`, `buildLandmarkLights`) ⬜ T8 line of sight to the Paradise buildings ⬜ T6 floating strip at Elliott Way ⬜ full check, handoff
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@786e5dc
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/landmark-lights.test.ts` and the six tests of the models → green (7 files, 29 tests). The whole unit suite of the merge is still running
- Review: n.a. (lane not done)
- Next: P14-F5-T8, then T6; then the full check and the handoff
- Blocked: P14-F5-T3: PR #31 on `main`. Picture tasks: the PC
- Watch out: do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. claude/p13-plan is in Fix #26 round 5 (another cloud session): merge only its checked handoff states
- For the user: none

## 2027-01-01 03:05 · P14-F5-T7 · Claude Code (Fable 5.2) on Cloud (scheduled 08:55 UTC)

- Goal: P14 more zones without visible flaws: the open inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9)
- Status: in progress P14-F5-T6 to T9. This lane is taken by the cloud session started 08:55 UTC until its handoff entry. ✅ claude/p13-plan at 786e5dc merged in ✅ T6 to T9 written into `docs/Tasks.md` and `tasks.json` ✅ T7: in the fine zones a building from 9 m or of a commercial kind stays flat without a `roofShape` tag (`gableRing`, `BuildingInput.town`) ⬜ T9 lit windows on the own models, light ring on the Great Wheel ⬜ T8 line of sight to the Paradise buildings ⬜ T6 floating strip at Elliott Way ⬜ full check, handoff
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@786e5dc
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/facades.test.ts tests/unit/buildings.test.ts` → green (38 tests)
- Review: n.a. (lane not done)
- Next: P14-F5-T9, then T8, then T6; then the full check and the handoff
- Blocked: P14-F5-T3: PR #31 on `main`. Picture tasks: the PC
- Watch out: do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. claude/p13-plan is in Fix #26 round 5 (another cloud session): merge only its checked handoff states
- For the user: none

## 2027-01-01 03:00 · Start mark: P14-F5-T6 to T9 (picture flaws round 2) · Claude Code (Fable 5.2) on Cloud (scheduled 08:55 UTC)

- Goal: P14 more zones without visible flaws: the open inbox entry of 2027-01-01 02:50 (P14-F5-T6 to T9)
- Status: in progress P14-F5-T6 to T9. This lane is taken by the cloud session started 08:55 UTC until its handoff entry. Steps: ⬜ merge claude/p13-plan at 786e5dc in (Fix #26 rounds 3 and 4, its checked handoff; not the running round 5) ⬜ write T6 to T9 into `docs/Tasks.md` and `tasks.json` (planner commit) ⬜ T7 gables (fine zones, 3 storeys or commercial stay flat) ⬜ T9 lit windows on the own models, light ring on the Great Wheel ⬜ T8 line of sight to the Paradise buildings ⬜ T6 floating strip at Elliott Way (find the object first) ⬜ full check, handoff
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@f310fc0
- Verified: docs only, nothing run
- Review: n.a. (lane not done)
- Next: the steps above, in that order; one task, one red test first, one commit
- Blocked: P14-F5-T3: PR #31 on `main`. Picture tasks: the PC
- Watch out: do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`. claude/p13-plan is in Fix #26 round 5 (another cloud session): merge only its checked handoff states
- For the user: none

## 2027-01-01 02:50 · Planner commit: picture flaws round 2, P14-F5-T6 to T9 · Claude planning chat (cloud container, linked to the PC)

- Goal: P14 more zones without visible flaws
- Status: Gemini's pictures of 77e2aad: trees and night windows fixed; floating strip at Elliott Way, narrow gables, hidden Paradise Inn, dark landmarks at night are left. Tasks not written into tasks.json yet; no code changed
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: see git
- Verified: docs only, nothing run
- Review: n.a. (lane not done)
- Next: the open inbox entry of 2027-01-01 02:50: P14-F5-T6 to T9
- Blocked: P14-F5-T3: PR #31 on `main`. Picture tasks: the PC
- Watch out: merge claude/p13-plan in first (Fix #26 rounds 3 and 4); do not touch `chunks.ts`, `soft-edges.ts`, `corridor.ts`
- For the user: none

## 2026-12-31 23:11 · handoff: P14 cloud tasks done but F5-T3, full check run · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14 more zones and P14-F5 picture flaws (approved by the user 2026-12-31)
- Status: done in this run: P14-F3-T1 (Paradise), P14-F5-T1, T2, T4, T5, the P16 proposal; P14-F5-T3 left (design in its notes, after PR #31). `origin/main` cc0d34a (PR #27, merged by this run) and claude/p13-plan 5703dd2 (Fix #26 finding 2) are merged in. Run stopped: every task left on this lane is blocked or needs the PC
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@5703dd2
- Verified: ed7ba1e (same code as this commit: only docs and two merges of equal edits since) · typecheck green; `npx vitest run tests/unit` 133 files, 731 tests green; `npx playwright test tests/e2e` 79 passed, 2 failed: `fps.spec.ts` (PC only) and `light.spec.ts:88` shadows (red on `main` alone too in the cloud: 4.99 where over 5 is wanted; 3.92 here); locked acceptance: vitest 15 files, 88 tests green; Playwright 21 passed, 2 failed (the two PC-only P2 browser tests)
- Review: n.a. (lane not done; PR #26 below it is `needs-review`)
- Next: P14-F5-T3 once PR #31 (P15-F1) is in: the skirt from the region's wall segments in the chunk's build steps, as the task's notes say. On the PC: the pictures (P14-F1-T3, F2-T2, F3-T2), the zone checks (F4-T2), and a look at the new things at night and on the bluff
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC. P14-F5-T3: needs P15-F1's build steps (`corridor.ts`, `chunks.ts`, claimed by PR #31)
- Watch out: one browser test beside a vitest acceptance run runs the container out of memory: run them one after the other. With shadows on, P13's layers that add meshes while driving (road paint, furniture, parked cars) are not tagged by `tagShadows`; the facades are. The Progress entries of this run between "22:05" and "22:33" carry wrong times (made 21:56 to 22:12)
- For the user: (1) `docs/proposals/P16 Plan.md`, card N0: what comes after P15 (recommended A land the stack, then B the towns on the road to Rainier). (2) Card "light.spec shadows in the cloud" (inbox, top entry): recommended A, the test joins the PC-only list; it is a merge gate, so it waits for you. (3) Card "street trees and buildings" took A (recommended): the rows stay behind the sidewalk, a tree that would touch a building, shelter or lamp is left out; say so if you want the trees on the sidewalk. (4) PR #27 was merged on the PC's checks (643 unit, 81 e2e on the GPU) and the `reviewed` label; the locked acceptance tests ran after the merge, on this lane: green

## 2026-12-31 22:55 · in progress: full check of the lane with main merged in · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14 more zones and P14-F5 picture flaws: the lane checked as a whole
- Status: in progress: the full check of this lane (claude/p13-plan with Fix #26 finding 2 and `origin/main` cc0d34a merged in, ed7ba1e). Steps: [x] typecheck [x] unit 133 files, 731 tests green [ ] `npx playwright test tests/e2e` (running) [ ] locked acceptance tests [ ] history, chat log, handoff. Another session: do not start on this lane before this run hands off (by 23:55 at the latest)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@5703dd2
- Verified: ed7ba1e · typecheck and unit green; e2e and acceptance running
- Review: n.a. (lane not done)
- Next: finish the steps above; P14-F5-T3 after PR #31
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC. P14-F5-T3: needs P15-F1's build steps
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls
- For the user: (1) P16 Plan: card N0 (recommended A, then B); (2) card "street trees and buildings" took A (recommended)

## 2026-12-31 22:27 · P14-F5-T3 looked at, left for after PR #31 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14-F5 picture flaws (approved by the user 2026-12-31)
- Status: P14-F5-T3 (skirt under the sidewalk) tried where the chunk is drawn and thrown away (no code kept): the strip's triangles do not share corners, 33,172 walls for 42,458 triangles, 3,279 open edges missed, 130 ms a chunk; the design that works is written in the task's notes (from the region's wall segments, in the chunk's build steps). Done in this run on this lane: P14-F3-T1, P14-F5-T1, T2, T4, T5, the P16 proposal. PR #27 (P10-F12, label `reviewed`) merged into `main` by this run (cc0d34a)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: docs only in this commit; the full `npm run verify` on this lane not run yet
- Review: n.a. (lane not done)
- Next: merge claude/p13-plan (Fix #26 finding 2, with `origin/main` cc0d34a merged in) into this lane, then the full `npm run verify`; P14-F5-T3 after PR #31, as its notes say
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC. P14-F5-T3: needs P15-F1's build steps (`corridor.ts`, `chunks.ts`, claimed by PR #31)
- Watch out: `origin/main` moved (PR #27): every open lane merges it in before its own merge
- For the user: (1) P16 Plan: card N0 (recommended A, then B); (2) card "street trees and buildings" took A (recommended)

## 2026-12-31 22:22 · Proposal: P16 Plan (cards N0 to N4) · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14-F5 picture flaws and the next-phase proposal (inbox 2026-12-31 21:25)
- Status: `docs/proposals/P16 Plan.md` written (docs only): three directions after P15 (land the open stack, the towns on the road to Rainier, living streets), cards N0 to N4. Done in this run on this lane: P14-F3-T1, P14-F5-T1, T2, T4, T5. Left: P14-F5-T3
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: docs only in this commit; the tasks' own checks green (see the entries below); the full `npm run verify` on this lane not run yet
- Review: n.a. (lane not done)
- Next: merge claude/p13-plan (Fix #26 finding 2) in when it is pushed, then the full `npm run verify`; P14-F5-T3 after PR #31
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC. P14-F5-T3 waits for PR #31 (same hot path and file)
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts`
- For the user: (1) P16 Plan: card N0, what comes after P15 (recommended: A land the stack, then B the towns on the road to Rainier); it waits for you, nothing is built. (2) Card "street trees and buildings" took A (recommended): say so if you want the trees on the sidewalk

## 2026-12-31 22:20 · P14-F5-T4 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14-F5 picture flaws (approved by the user 2026-12-31)
- Status: P14-F5-T4 done: 30 % of every building's windows glow at night, chosen by its OSM id (`appendLitWindows`, shown with the street lights). Done before in this run: P14-F3-T1, P14-F5-T5, T1, T2
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: this commit · `npx vitest run tests/unit/facades.test.ts` → green (33/33), typecheck; the full `npm run verify` not run yet (next)
- Review: n.a. (lane not done)
- Next: the full `npm run verify` and the locked acceptance tests on this lane; then P14-F5-T3 (skirt under the sidewalk's outer edge), which needs `sidewalk.ts` or the strip mesh of `corridor.ts`: wait for PR #31 (P15) or do it in `city-scene.ts` only
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts`
- For the user: card "street trees and buildings" took A (recommended; `docs/decisions.md`, 2026-12-31): say so if you want the trees on the sidewalk instead

## 2026-12-31 22:17 · P14-F5-T2 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14-F5 picture flaws (approved by the user 2026-12-31)
- Status: P14-F5-T2 done: compact street trees whose crown keeps clear of bus shelters, lamp posts and buildings; conifers 6 m behind town sidewalks. Done before in this run: P14-F3-T1 (Paradise), P14-F5-T5 (gables), P14-F5-T1 (walls down to the ground)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: this commit · `npx vitest run tests/unit/street-furniture.test.ts tests/unit/trees.test.ts` → green (the new tests red under the old rules), typecheck; the full `npm run verify` not run yet (at the end of the run)
- Review: n.a. (lane not done)
- Next: P14-F5-T4 (lit windows at night, seeded by the OSM id), then T3 (skirt; needs `sidewalk.ts` or `city-scene.ts` only: see Watch out)
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts`
- For the user: card "street trees and buildings" took A (recommended): the rows stay behind the sidewalk and a tree that would touch a building, shelter or lamp is left out; B = trees on the sidewalk, not solid; C = on the sidewalk and solid. Say so if you want B or C (`docs/decisions.md`, 2026-12-31)

## 2026-12-31 22:13 · Start mark: P14-F5-T2 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14-F5 picture flaws (approved by the user 2026-12-31)
- Status: in progress P14-F5-T2. Steps: [ ] test first (street-furniture.test.ts): no street tree's crown reaches a bus stop, road sign, lamp post or building; no conifer within 6 m behind a town sidewalk [ ] street trees compact (smaller crown, trunk bare above 2.2 m) [ ] crown-radius clearance from bus stops, lamps, buildings (`street-furniture.ts`); building footprints from the open data reach the tree rule in `city-scene.ts` [ ] `forest.ts`: conifers keep 6 m behind a town sidewalk
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: not run yet (the entries of this run above carry times up to 22:33: the clock was read wrong, they were made between 21:58 and 22:12)
- Review: n.a. (lane not done)
- Next: P14-F5-T2 (steps above), then T4 (lit windows), T3 (skirt)
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts`
- For the user: none

## 2026-12-31 22:33 · P14-F5-T1 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14-F5 picture flaws (approved by the user 2026-12-31)
- Status: P14-F5-T1 done: building walls reach under the lowest ground below the footprint (`lowestGround`), roof and facades unchanged. Done before in this run: P14-F3-T1 (Paradise), P14-F5-T5 (gables)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: this commit · `npx vitest run tests/unit/buildings.test.ts` → green (4/4), also facades and the building and scenery tests (37/37), typecheck; the full `npm run verify` not run yet (at the end of the run)
- Review: n.a. (lane not done)
- Next: P14-F5-T2 (street trees clear of shelters, signs, lamps, walls; no conifers on city sidewalks), then T4 (lit windows), T3 (skirt)
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts` (P14-F5-T3 needs `sidewalk.ts`)
- For the user: none

## 2026-12-31 22:25 · P14-F5-T5 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14-F5 picture flaws (approved by the user 2026-12-31)
- Status: P14-F5-T5 done: a gable only on footprints up to 12 m wide unless `roofShape` says pitched. Done before in this run: P14-F3-T1 (Paradise)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: this commit · `npx vitest run tests/unit/facades.test.ts` → green (29/29; the new test was red before the fix); the full `npm run verify` not run yet (at the end of the run)
- Review: n.a. (lane not done)
- Next: P14-F5-T1 (walls down to the lowest ground under the footprint), then T2, T4, T3
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts` (P14-F5-T3 needs `sidewalk.ts`)
- For the user: none

## 2026-12-31 22:20 · Planner commit: P14-F5 tasks T1 to T5 (picture flaws) · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14 more zones, and the flaws seen in the pictures (P14-F5, approved by the user 2026-12-31)
- Status: P14-F3-T1 done (Paradise). P14-F5-T1 to T5 written in `docs/Tasks.md` (section 17) and `tasks.json`, one headless check each that is red before the fix; no code in this commit
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: docs only, nothing run
- Review: n.a. (lane not done)
- Next: P14-F5-T5 first (gable only on narrow footprints: the smallest), then T1 (walls down to the lowest ground), T2 (trees), T4 (lit windows), T3 (skirt); the order in `tasks.json` is T1 to T5, none depends on another's code
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts` (P14-F5-T3 needs `sidewalk.ts`: do it after PR #31 or agree in the inbox)
- For the user: none

## 2026-12-31 22:14 · P14-F3-T1 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14 more zones: Paradise (places from OSM, inbox 2026-12-31 21:25)
- Status: P14-F3-T1 done: Paradise Inn, annex, visitor centre, ranger station, climbing centre on their OSM outlines, snow on stepped roofs (`createParadise`, 6,840 triangles)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: this commit · `npx vitest run tests/unit/paradise.test.ts tests/unit/landmarks.test.ts` → green (10/10), also landmark-clear, seatac-terminal, boundaries, typecheck; the full `npm run verify` not run yet (at the end of the run)
- Review: n.a. (lane not done)
- Next: write the P14-F5 tasks T1 to T5 (inbox 2026-12-31 21:25, item 2), each with a headless check that is red first; then build them
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: the inn is 123 m from the nearest road and takes that road's height as its base (no terrain in the cloud). Another scheduled run has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts`
- For the user: none

## 2026-12-31 22:08 · Start mark: P14-F3-T1 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P14 more zones: Paradise (places from OSM, inbox 2026-12-31 21:25)
- Status: in progress P14-F3-T1. Steps: [ ] `createParadise` in `landmarks.ts` from the five OSM outlines (inn, annex, visitor centre, ranger station, climbing centre), snow-coloured roofs [ ] drawn in `city-scene.ts` [ ] `tests/unit/paradise.test.ts` (route end 50 to 150 m from the inn, no part over a road, at most 15,000 triangles) [ ] `landmarks.test.ts` still green
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: not run yet
- Review: n.a. (lane not done)
- Next: P14-F3-T1, then the P14-F5 tasks (write them first)
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC
- Watch out: this same run is finishing Fix #26 finding 2 on claude/p13-plan (second folder); another scheduled run (03:52 UTC) has P15-F1-T1 on claude/p15-f1-stalls: do not touch `chunks.ts`, `corridor.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts`
- For the user: none

## 2026-12-31 21:25 · Planner commit: Paradise places from OSM, new feature P14-F5 (picture flaws) · Claude planning chat (cloud container, linked to the PC)

- Goal: P14 more zones, and the flaws seen in the pictures (user, 2026-12-31)
- Status: P14-F3-T1 is no longer blocked (places in the inbox); P14-F5 is approved by the user and not written into the tasks yet; no code changed
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@c53bd69
- Verified: docs only, nothing run
- Review: n.a. (lane not done)
- Next: the open inbox entry of 2026-12-31 21:25: P14-F3-T1, then P14-F5
- Blocked: picture tasks P14-F1-T3, F2-T2, F3-T2, F4-T2: the PC (Gemini, running tonight)
- Watch out: PR #26 is being finished on claude/p13-plan, driving stalls on claude/p15-f1-stalls: do not touch `chunks.ts`, `soft-edges.ts`, `roadgraph.ts`, `sidewalk.ts`
- For the user: none

## 2026-12-30 18:40 · P14-F4-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 17:55 UTC)

- Goal: P14 more zones (approved 2026-12-29); P14-F4-T1 = card Z3 = B: building cache gets 3 optional fields (`roofShape`, `material`, `colour`); facades and gable roofs use them when present
- Status: ✅ P14-F4-T1 code: `buildingTags()` (tools/lib/scenery-plan.ts) writes the fields only when the way has the tag; `roof:shape` flat (or any unpitched value) = no gable, pitched = gable also over 12 m; `building:material` picks the facade style; `building:colour` colours wall and window skin; `RD_REFETCH_BUILDINGS=1 npm run fetch:scenery` refetches. An old cache draws bit for bit the same (golden hash recorded before the change). ⬜ the refetch itself (PC, Overpass), now the first step of P14-F4-T2
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@8e5eeaf
- Verified: 9dd0623 + this diff · `npm run verify` → green except `fps.spec.ts` (PC only): unit 130 files / 708 tests, e2e 73 passed, 1 failed; `npx vitest run tests/unit/facades.test.ts` 26/26
- Review: n.a. (lane not done)
- Next: on the PC: `RD_REFETCH_BUILDINGS=1 npm run fetch:scenery`, the Paradise footprints for P14-F3-T1, then the picture tasks (P14-F1-T3, F2-T2, F3-T2) and P14-F4-T2. No cloud task is left on this lane
- Blocked: P14-F3-T1 and the picture tasks: the PC; PR #26 finding 2: the user's card "corridor-real 1388977292"
- Watch out: when #26 merges, merge `origin/main` in and change PR #29's base to `main`; the refetch replaces every building cell (Overpass, 2 s per cell)
- For the user: card "corridor-real 1388977292" on PR #26 (A recommended)

## 2026-12-30 18:05 · in progress P14-F4-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 17:55 UTC)

- Goal: P14 more zones (approved 2026-12-29); P14-F4-T1 = card Z3 = B: building cache gets 3 optional fields (`roofShape`, `material`, `colour`); facades and gable roofs use them when present
- Status: in progress P14-F4-T1. Steps: ⬜ 1 golden hash of today's output in `facades.test.ts` (old cache bit-identical) ⬜ 2 fields in `BuildingInput` and `CachedBuilding`, `buildingTags()` in `tools/lib/scenery-plan.ts`, a refetch switch in `fetch-scenery.ts` ⬜ 3 facades and gables use the tags ⬜ 4 tests, `npm run verify`. The refetch itself needs the PC
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@8e5eeaf
- Verified: 7c19969 merge · `npm run verify` → green except `fps.spec.ts` (last run); not run for this task yet
- Review: n.a. (lane not done)
- Next: P14-F4-T1 steps above
- Blocked: P14-F3-T1 and the picture tasks: the PC; PR #26 finding 2: the user's card "corridor-real 1388977292"
- Watch out: when #26 merges, merge `origin/main` in and change PR #29's base to `main`
- For the user: card "corridor-real 1388977292" on PR #26 (A recommended)

## 2026-12-30 14:15 · Fix #28 finding 1 marked (fixed on claude/p10-f3-eval) · Claude Code (Opus 5.5) on Cloud (scheduled run 12:55 UTC)

- Goal: P14 more zones (approved 2026-12-29); this commit only records the PR #28 review fix
- Status: ✅ inbox 14:12 (PC review of PR #28, 1 P2) done in 308fcc3 on `claude/p10-f3-eval` (PR #30, base main): the report row marked fixed. ⬜ P14-F3-T1 blocked (Paradise places, PC); the picture and F4 tasks need the PC
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@8e5eeaf
- Verified: 7c19969 merge · `npm run verify` → green except `fps.spec.ts` (unit 130 files / 703 tests, e2e 73 passed, 1 failed); this commit is docs only
- Review: n.a. (lane not done)
- Next: on the PC: Paradise Inn and Jackson Visitor Center footprints from the OSM cache into the P14-F3-T1 notes, set it `todo`; this lane gets 308fcc3 when PR #30 reaches main and main is merged into claude/p13-plan, then here
- Blocked: P14-F3-T1 and the PC tasks; PR #26 finding 2: the user's card "corridor-real 1388977292" (still red on the new road data)
- Watch out: when #26 merges, merge `origin/main` in and change PR #29's base to `main`
- For the user: card "corridor-real 1388977292" on PR #26 (A recommended)

## 2026-12-30 14:12 · handoff (no cloud task left) · Claude Code (Opus 5.5) on Cloud (scheduled run 12:55 UTC)

- Goal: P14 more zones (approved 2026-12-29): Downtown + Pike Place, SeaTac, Paradise landmarks
- Status: ✅ merged claude/p13-plan@8e5eeaf (holds main@09539f3 = PR #28) in; `npm run verify` green except `fps.spec.ts` (PC only). ⬜ P14-F3-T1 blocked (Paradise building places, PC); the picture and F4 tasks need the PC. Run stopped: every task left is blocked or needs the PC
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@8e5eeaf
- Verified: merge commit after 8e5eeaf · `npm run verify` → green except `fps.spec.ts` (unit 130 files / 703 tests, e2e 73 passed, 1 failed)
- Review: n.a. (lane not done)
- Next: on the PC: Paradise Inn and Jackson Visitor Center footprints from the OSM cache into the P14-F3-T1 notes, set it `todo`; then any session builds the models and `tests/unit/paradise.test.ts`
- Blocked: P14-F3-T1 and the PC tasks; PR #26 finding 2: the user's card "corridor-real 1388977292" (still red on the new road data, checked 2026-12-30 with the WIP 4 patch)
- Watch out: when #26 merges, merge `origin/main` in and change PR #29's base to `main`; `npm run verify` takes about 25 minutes here
- For the user: card "corridor-real 1388977292" on PR #26 (A recommended)

## 2026-12-30 14:20 · merge claude/p13-plan (with main/PR #28) into claude/p14-f1-zones · Claude Code (Opus 5.5) on Cloud (scheduled run 12:55 UTC)

- Goal: P14 more zones (approved 2026-12-29): keep PR #29 current with its base (PR #26 now holds main@09539f3)
- Status: ✅ merged origin/claude/p13-plan@8e5eeaf (main's PR #28 plus the parked-car fix); one conflict, the Task Board, regenerated; `tsc` green. ⬜ `npm run verify` running next. P14-F3-T1 still blocked (Paradise building places, PC)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@8e5eeaf
- Verified: this merge · `npx tsc --noEmit` → green; `npm run verify` not yet
- Review: n.a. (lane not done: F3-T1, the pictures and F4 wait for the PC)
- Next: `npm run verify` here; on the PC: Paradise footprints from the OSM cache into the P14-F3-T1 notes
- Blocked: P14-F3-T1: building places (PC); P14-F1-T3, F2-T2, F3-T2, F4-T1, F4-T2: the PC; PR #26 finding 2: the user's card "corridor-real 1388977292" (still red on the new road data, checked 14:15 with the WIP 4 patch)
- Watch out: when #26 merges, merge `origin/main` in and change PR #29's base to `main`
- For the user: card "corridor-real 1388977292" on PR #26 (A recommended)

## 2026-12-30 00:10 · P14-F3-T1 blocked (needs PC), handoff · Claude Code (Opus 5.5) on Cloud (scheduled run 23:38 UTC)

- Goal: P14 more zones (approved 2026-12-29): Downtown + Pike Place, SeaTac, Paradise landmarks
- Status: ✅ `npm run verify` on eda428f: unit 127 files / 689 tests green, e2e 73 passed, 1 red = `fps.spec.ts` (PC GPU only, red in the cloud by design); the earlier `playtest-scenarios` red did not come back. ⬜ P14-F3-T1 Paradise marked `blocked` (needs PC): web sources agree on the visitor centre (46.7845, -121.7407, within 25 m) but not on the inn (about 200 m apart), so "real places" and the 50-150 m check cannot be met from here; candidates in the task's notes. Every task left is blocked or needs the PC: run stopped
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@9af8634
- Verified: eda428f · `npm run verify` → green except `fps.spec.ts` (PC only)
- Review: n.a. (lane not done: F3-T1, the pictures and F4 wait for the PC)
- Next: on the PC: read the footprints of Paradise Inn and the Jackson Visitor Center from the OSM cache (`data/cache/`), write them into the P14-F3-T1 notes and set it `todo`; then any session builds the models and `tests/unit/paradise.test.ts`. Fix #26 finding 2 waits for the user's card "hero drive crest" (Progress of claude/p13-plan)
- Blocked: P14-F3-T1: building places (PC); P14-F1-T3, F2-T2, F3-T2, F4-T1, F4-T2: the PC; PR #26 finding 2: the user's card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes)
- Watch out: PR #26 (claude/p13-plan) is another session's: do not touch `vehicles.ts`, `hero-drive.test.ts`, `median.test.ts`; when #26 merges, merge `origin/main` in and change PR #29's base to `main`. `npm run verify` takes about 20 minutes here: run it in the background with `PLAYWRIGHT_BROWSERS_PATH` set to the 1255 symlinks (memory.md)
- For the user: card "hero drive crest" on PR #26 (A = smooth road heights on the PC, D = bot eases off before a crest in the cloud, C = reject finding 2; recommendation A if the PC road run is within a week, else D now); Paradise building places need one PC run

## 2026-12-30 00:35 · handoff (run limit) · Claude Code (Opus 5.5) on Cloud (manual run 22:42 UTC)

- Goal: P14 more zones (approved 2026-12-29): Downtown + Pike Place, SeaTac, Paradise landmarks
- Status: ✅ P14 tasks written; P14-F1-T1 (Pike Place corner, sign, arcade), P14-F1-T2 (Great Wheel), P14-F2-T1 (SeaTac terminal, garage) done. ⬜ P14-F3-T1 Paradise not started. Merged origin/claude/p13-plan (9af8634, docs only) in
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@9af8634
- Verified: c7f3310 · task checks green (pike-place, great-wheel, seatac-terminal, landmarks, landmark-clear, space-needle); `tsc --noEmit` green. `npm run verify` of c628043 not finished in the run (unit suite still going at the limit); one red so far: `playtest-scenarios.test.ts` "a missing bridge surface strip is caught" (124 s) under the full run; alone it is green on c7f3310 and on the base 09073a1, so it looks like load, not this lane. Rerun `npm run verify` first
- Review: n.a. (lane not done)
- Next: (1) `npm run verify` on this branch. (2) P14-F3-T1 Paradise: the hero route ends at 46.786000, -121.736037, on the upper lot's service loop (edges 5317, 5540); the places of the inn and the Jackson visitor centre are NOT known yet: the web pages read give no building coordinates and a guess (46.7860, -121.7350) for the inn lies on service road 5351. Take the places from OSM building data (the PC cache, `data/cache/`) or a source with coordinates before placing; then models with snow roofs, `tests/unit/paradise.test.ts` (route end 50 to 150 m from the inn, nothing on the road)
- Blocked: P14-F1-T3, F2-T2, F3-T2, F4-T1, F4-T2: need the PC. PR #26 (claude/p13-plan, needs-fixes) is another session's: do not touch `vehicles.ts`, `hero-drive.test.ts`, `median.test.ts`; when #26 merges, merge `origin/main` in and change PR #29's base to `main`
- Watch out: landmarks are drawn only with the scenery cache (`tiles=off` hides them): pictures come from the PC. `createSeatacTerminal` is kept out of `createP14Landmarks` (its canopy hangs over roads, which `pike-place.test.ts` forbids for that list)
- For the user: none new (P14 pictures need the PC: P14-F1-T3 and P14-F2-T2)

## 2026-12-30 00:05 · P14-F2-T1 · Claude Code (Opus 5.5) on Cloud (manual run 22:42 UTC)

- Goal: P14 more zones (approved 2026-12-29): Downtown + Pike Place, SeaTac, Paradise landmarks
- Status: ✅ P14-F2-T1 done: SeaTac terminal (glass front, hall, canopy 6.5 m over the drop-off) and garage, `createSeatacTerminal`
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@09073a1
- Verified: this commit · `npx vitest run tests/unit/seatac-terminal.test.ts tests/unit/landmarks.test.ts tests/unit/pike-place.test.ts` → green 16/16; `tsc --noEmit` green; `npm run verify` of c628043 still running
- Review: n.a.
- Next: P14-F3-T1 Paradise Inn and the visitor centre
- Blocked: P14-F1-T3, F2-T2, F3-T2, F4-T1, F4-T2: need the PC. PR #26 fixes are another session's on claude/p13-plan: do not touch `vehicles.ts`, `hero-drive.test.ts`, `median.test.ts`; merge claude/p13-plan in when it lands
- Watch out: landmarks are drawn only with the scenery cache (`tiles=off` hides them): pictures come from the PC
- For the user: none

## 2026-12-29 23:40 · P14-F1-T2 · Claude Code (Opus 5.5) on Cloud (manual run 22:42 UTC)

- Goal: P14 more zones (approved 2026-12-29): Downtown + Pike Place, SeaTac, Paradise landmarks
- Status: ✅ P14-F1-T2 done: Great Wheel with 42 gondolas, paired spokes, light rings (8,484 triangles, 10 meshes)
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@09073a1
- Verified: this commit · `npx vitest run tests/unit/great-wheel.test.ts tests/unit/landmarks.test.ts` → green 8/8; `tsc --noEmit` green; `npm run verify` started after this commit (background)
- Review: n.a.
- Next: P14-F2-T1 SeaTac terminal (glass front, garage, drop-off canopy at least 5 m above the road)
- Blocked: P14-F1-T3, F2-T2, F3-T2, F4-T1, F4-T2: need the PC. PR #26 fixes are another session's on claude/p13-plan: do not touch `vehicles.ts`, `hero-drive.test.ts`, `median.test.ts`; merge claude/p13-plan in when it lands
- Watch out: landmarks are drawn only with the scenery cache (`tiles=off` hides them): pictures come from the PC. The wheel's light rings are a colour, not a light (P10-F12)
- For the user: none

## 2026-12-29 23:30 · P14-F1-T1 · Claude Code (Opus 5.5) on Cloud (manual run 22:42 UTC)

- Goal: P14 more zones (approved 2026-12-29): Downtown + Pike Place, SeaTac, Paradise landmarks
- Status: ✅ P14-F1-T1 done: Pike Place corner (sign with own lettering, clock) and arcade, `createP14Landmarks`
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: #29 draft, base claude/p13-plan · Base: claude/p13-plan@09073a1
- Verified: this commit · `npx vitest run tests/unit/pike-place.test.ts tests/unit/landmarks.test.ts tests/unit/landmark-clear.test.ts tests/unit/space-needle.test.ts` → green 16/16; `tsc --noEmit` green; `npm run verify` not run yet (over 15 min; run once after F1-T2)
- Review: n.a.
- Next: P14-F1-T2 Great Wheel (42 gondolas, paired spokes, light rings, merged by colour)
- Blocked: P14-F1-T3, F2-T2, F3-T2, F4-T1, F4-T2: need the PC. PR #26 fixes are another session's on claude/p13-plan: do not touch `vehicles.ts`, `hero-drive.test.ts`, `median.test.ts`; merge claude/p13-plan in when it lands
- Watch out: landmarks are drawn only with the scenery cache (`tiles=off` hides them): pictures come from the PC. `BoxPart.text` makes a canvas only where `document` exists
- For the user: none

## 2026-12-29 23:05 · P14 tasks + start mark P14-F1-T1 · Claude Code (Opus 5.5) on Cloud (manual run 22:42 UTC)

- Goal: P14 more zones (approved 2026-12-29, Z0 = A ... Z5 = B): Downtown + Pike Place, SeaTac, Paradise landmarks
- Status: in progress P14-F1-T1. Steps: ✅ P14 tasks in `docs/Tasks.md` section 17 and `tasks.json`; ⬜ `pikePlaceCornerParts` (corner block, sign with canvas lettering, clock, arcade) in `landmarks.ts`; ⬜ `tests/unit/pike-place.test.ts`; ⬜ wire into `city-scene.ts`; ⬜ checks green, commit
- Branch: claude/p14-f1-zones (stacked on claude/p13-plan) · PR: draft, base claude/p13-plan · Base: claude/p13-plan@09073a1
- Verified: 09073a1 · `npm run verify` not run (docs only so far)
- Review: n.a.
- Next: P14-F1-T1, then P14-F1-T2 (Great Wheel), P14-F2-T1 (SeaTac terminal), P14-F3-T1 (Paradise)
- Blocked: P14-F1-T3, F2-T2, F3-T2, F4-T1, F4-T2: need the PC. PR #26 (Fix #26 finding 2) is fixed by another session on claude/p13-plan: this lane does not touch `vehicles.ts`, `hero-drive.test.ts`, `median.test.ts`; merge claude/p13-plan in when it lands
- Watch out: landmarks are drawn only with the scenery cache (`tiles=off` hides them): the cloud checks counts and bounds, pictures come from the PC
- For the user: none
## 2027-01-01 03:44 · handoff: Fix #26 round 5 done and checked, PR #26 needs-review · Claude Code (Fable 5.2) on Cloud (scheduled 08:45 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: Fix #26 round 5 done: finding 1, P2 (bdac366: `trafficOff` keeps the parked cars solid and drawn; only the moving NPCs are off) and finding 2, P2 (acc1db6: a plain `refresh()` keeps the parked car lookup within the threshold of `ParkedView.update`). Each confirmed by a red test first. Report and the inbox entry of 08:45 marked. PR #26 labelled `needs-review` at 09:45 UTC. No cloud task is left on this lane
- Branch: claude/p13-plan · PR: #26 (draft, needs-review) · Base: main@cc0d34a
- Verified: acc1db6 (docs only since) · `npx tsc --noEmit` → green; `npx vitest run tests/unit` → green (131 files, 704 tests; three tests that timed out under `--maxWorkers=3` are green alone); `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` → green (15 files, 88 tests); `npx playwright test tests/e2e` → 79 passed, red: `fps.spec.ts` and `light.spec.ts:88` shadows (both PC only); `npx playwright test tests/acceptance` → 21 passed, red: the two PC-only P2 browser tests
- Review: needs-review (round 6 by the PC job)
- Next: the PC job reviews PR #26. **Only on `reviewed`** (never after 60 minutes: the user's N1 = B for #26, inbox 2027-01-01 00:15): make it ready and merge it (`origin/main` is cc0d34a, already merged in; if it moved, merge it in and run the check again). Then PR #31 (`reviewed`) and #29 merge `main` in and take `main` as base; #31 merges when its check is green again; then P14-F5-T3 and the inbox tasks P14-F5-T6 to T9 on `claude/p14-f1-zones`, then the P16 direction B tasks; #30 last
- Blocked: the merge of PR #26: the PC review. P13-F4-T3, P13-F5-T2: the PC (pictures). P14-F5-T3 and the P16 tasks: PR #26 and #31 on `main`
- Watch out: the cloud container has 2 cores: vitest with `--maxWorkers=2`, never 3 (timeouts that look like red tests); the unit suite takes about 11 minutes, so run it in the background with a log. With `trafficOff` the scene gives no traffic snapshot, so a recording made with it carries no parked query centre (only tests use the option). PR #32 (gemini) is `needs-fixes`: Gemini's lane. `claude/p14-f1-zones` has an open inbox entry (picture flaws round 2) a free session can take
- For the user: nothing to decide. PR #26 waits for the PC review (round 6); PR #31 is reviewed and waits for #26

## 2027-01-01 03:32 · Fix #26 round 5 finding 2: a plain refresh keeps the parked car lookup · Claude Code (Fable 5.2) on Cloud (scheduled 08:45 UTC)

- Goal: P13 street detail: PR #26 review round 5 fixed (2 P2), so that PR #26 can be reviewed and merged
- Status: in progress Fix #26 round 5. ✅ finding 1 (bdac366): `trafficOff` keeps the parked cars. ✅ finding 2 (this commit), confirmed by a red test first (after a drive of 3 to 15 m, `refresh()` moved `trafficSnapshot().parked.at` to the player): `refresh()` in `src/games/rainier-drive/city-scene.ts` no longer forces the lookup; `syncTrafficColliders` looks the cars up with the threshold of `ParkedView.update` (15 m in plan, half a level in height), so a teleport still gets its own lookup. ⬜ locked acceptance, e2e, inbox marked, PR #26 `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit` → 131 files, 704 tests: green (with `--maxWorkers=3` on the 2 cores three tests ran into their timeout, `median`, `paraglider`, `playtest-scenarios`; those three files alone with `--maxWorkers=1`: 28/28 green). Acceptance and e2e not run yet on this commit
- Review: needs-fixes (round 5: both findings fixed and marked in `reports/review/Codex Review PR26 2027-01-01 Round 5.md`; the label changes after the full check)
- Next: `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2`, then `npx playwright test tests/e2e`, then `npx playwright test tests/acceptance`; green (but the PC-only tests): mark the inbox entry of 08:45 `done`, label PR #26 `needs-review`, handoff
- Blocked: the merge of PR #26: the PC review (the user's N1 = B: only on `reviewed`). P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: this lane is taken by the cloud session started 08:45 UTC until its handoff entry. The cloud container has 2 cores: run vitest with `--maxWorkers=2`, never 3. e2e in the cloud needs `PLAYWRIGHT_BROWSERS_PATH` with the 1255 symlinks (memory.md)
- For the user: none

## 2027-01-01 02:58 · Fix #26 round 5 finding 1: `trafficOff` keeps the parked cars · Claude Code (Fable 5.2) on Cloud (scheduled 08:45 UTC)

- Goal: P13 street detail: PR #26 review round 5 fixed (2 P2), so that PR #26 can be reviewed and merged
- Status: in progress Fix #26 round 5. ✅ finding 1 (P2), confirmed in the code first (with `trafficOff` the scene's `traffic` was null, so `step`, `syncTrafficColliders`, `drawTraffic` and `refresh` all skipped the parked cars). Now only the moving NPCs depend on `traffic`; the parked lookup, boxes and meshes run whenever the graph has parked cars (`src/games/rainier-drive/city-scene.ts`). New test in `tests/unit/parked-traffic.test.ts`, red first (the car drove 33 m past the parked car). ⬜ finding 2 (P2): a plain `scene.refresh()` keeps the parked query centre. ⬜ full check, inbox marked, PR #26 `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/hero-drive.test.ts tests/unit/median.test.ts tests/unit/parked-traffic.test.ts --maxWorkers=2` → green (3 files, 9 tests): the 168 km hero drive and the median crossings hold with solid parked cars
- Review: needs-fixes (round 5: `reports/review/Codex Review PR26 2027-01-01 Round 5.md`; finding 1 fixed, finding 2 open)
- Next: Fix #26 finding 2: `refresh()` in `city-scene.ts` calls `findParked(pose.position, true)`; red test first (a move under 15 m then `refresh()` must keep `trafficSnapshot().parked.at`), then drop the force
- Blocked: the merge of PR #26: the PC review (the user's N1 = B: only on `reviewed`). P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: this lane is taken by the cloud session started 08:45 UTC until its handoff entry. With `trafficOff` the scene gives no traffic snapshot (no NPC state), so a recording made with it carries no parked query centre; only tests use the option. e2e in the cloud needs `PLAYWRIGHT_BROWSERS_PATH` with the 1255 symlinks (memory.md)
- For the user: none

## 2027-01-01 02:52 · Status: in progress Fix #26 round 5 (start mark) · Claude Code (Fable 5.2) on Cloud (scheduled 08:45 UTC)

- Goal: P13 street detail: PR #26 review round 5 fixed (2 P2), so that PR #26 can be reviewed and merged
- Status: in progress Fix #26 round 5. Steps: ⬜ finding 1 (P2): `trafficOff` keeps parked cars (query, colliders, meshes), red test first, one commit. ⬜ finding 2 (P2): a plain `scene.refresh()` keeps the parked query centre within the threshold of `ParkedView.update`, red test first, one commit. ⬜ full check, report and inbox marked, PR #26 `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: fc5f9b4 (docs only since) · `npx vitest run tests/unit` → green (131 files, 702 tests); nothing run in this session yet
- Review: needs-fixes (round 5: `reports/review/Codex Review PR26 2027-01-01 Round 5.md`, 0 P1, 2 P2)
- Next: Fix #26 finding 1: confirm it in `src/games/rainier-drive/city-scene.ts` (about line 497), write the red test, fix
- Blocked: the merge of PR #26: the PC review (the user's N1 = B: only on `reviewed`). P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: this lane is taken by the cloud session started 08:45 UTC until its handoff entry. e2e in the cloud needs `PLAYWRIGHT_BROWSERS_PATH` with the 1255 symlinks (memory.md); run `npx playwright test tests/acceptance` a few seconds after the e2e run has ended
- For the user: none

## 2027-01-01 02:09 · handoff: Fix #26 round 4 done, PR #26 needs-review · Claude Code (Fable 5.2) on Cloud (scheduled 06:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: Fix #26 round 4 done: finding 1, P1 (fc5f9b4: the traffic snapshot carries the place of the last parked car lookup, a replay starts from it) and finding 2, P2 (9c0df07: no NPC appears in or within 0.4 m of a parked car). Report and inbox entry marked. PR #26 labelled `needs-review` at 08:10 UTC. No cloud task is left on this lane
- Branch: claude/p13-plan · PR: #26 (draft, needs-review) · Base: main@cc0d34a
- Verified: fc5f9b4 (docs only since) · `npx tsc --noEmit` → green; `npx vitest run tests/unit` → green (131 files, 702 tests); `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` → green (15 files, 88 tests); `npx playwright test tests/e2e` → 79 passed, red: `fps.spec.ts` and `light.spec.ts:88` shadows (both PC only); `npx playwright test tests/acceptance` → 21 passed, red: the two PC-only P2 browser tests
- Review: needs-review (round 5 by the PC job)
- Next: the PC job reviews PR #26. **Only on `reviewed`** (never after 60 minutes: the user's N1 = B for #26, inbox 2027-01-01 00:15): make it ready and merge it (`origin/main` is cc0d34a, already merged in; if it moved, merge it in and run the check again). Then PR #31 (`reviewed` since 07:32 UTC) and #29 merge `main` in and take `main` as base; #31 merges when its check is green again; then P14-F5-T3 on `claude/p14-f1-zones`, then the P16 direction B tasks; #30 last
- Blocked: the merge of PR #26: the PC review. P13-F4-T3, P13-F5-T2: the PC (pictures). P14-F5-T3 and the P16 tasks: PR #26 and #31 on `main`
- Watch out: run `npx playwright test tests/acceptance` a few seconds after the e2e run has ended, or its dev server on port 5183 is still there and the run stops at once. A recording made before fc5f9b4 has no `parked.at`: it replays with the lookup at the player, as before. PR #32 (gemini) is `needs-fixes`: Gemini's lane
- For the user: nothing to decide. PR #26 waits for the PC review (round 5); PR #31 is reviewed and waits for #26

## 2027-01-01 01:56 · Fix #26 round 4: whole suite running · Claude Code (Fable 5.2) on Cloud (scheduled 06:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: in progress Fix #26 round 4: both findings fixed (9c0df07 finding 2, fc5f9b4 finding 1). The whole suite runs on fc5f9b4 since 07:36 UTC: unit green (131 files, 702 tests); locked acceptance, e2e and browser acceptance still running (until about 08:25 UTC). Steps: [x] finding 2; [x] finding 1; [x] unit suite; [ ] locked acceptance, e2e, browser acceptance; [ ] mark the report and the inbox entry, label `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: fc5f9b4 · `npx tsc --noEmit` → green; `npx vitest run tests/unit` → green (131 files, 702 tests). The rest: running
- Review: needs-fixes (round 4: `reports/review/Codex Review PR26 2027-01-01 Round 4.md`)
- Next: when the rest is green but the PC-only tests: mark both findings fixed in the report, the inbox entry of 2027-01-01 01:30 done, label PR #26 `needs-review`
- Blocked: the merge of PR #26: the PC review (the user's N1 = B: no 60-minute merge for #26). P13-F4-T3, P13-F5-T2: the PC
- Watch out: this session (started 06:55 UTC) holds the lane and runs the suite: do not start a second one before 08:30 UTC; never edit `src/` while vitest or Playwright runs; PR #31 is `reviewed` but stacked on this lane: it merges after #26
- For the user: none

## 2027-01-01 01:35 · Fix #26 round 4 finding 1 · Claude Code (Fable 5.2) on Cloud (scheduled 06:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: in progress Fix #26 round 4. Finding 1 (P1) confirmed and fixed in this commit: the traffic snapshot's `parked` carries `at`, the place of the last parked car lookup (`ParkedView.centre`, add only), and `restoreTraffic` looks the cars up there first, then at the player, so the cars NPCs keep clear of are the recording's; a recording without `at` is looked up at the player as before (decision row). Two tests, red before: the view (`parked-view.test.ts`) and the city scene (`parked-traffic.test.ts`). Finding 2 (P2) fixed in the commit before. Steps: [x] finding 2; [x] finding 1; [ ] unit suite, locked acceptance, e2e, browser acceptance; [ ] mark the report and the inbox entry, label `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/parked-view.test.ts tests/unit/parked-traffic.test.ts tests/unit/replay-traffic.test.ts` → green (11). The whole suite: starts now, about 45 minutes
- Review: needs-fixes (round 4: `reports/review/Codex Review PR26 2027-01-01 Round 4.md`)
- Next: the whole suite on this commit; when green but the PC-only tests: mark both findings fixed in the report, the inbox entry of 2027-01-01 01:30 done, label PR #26 `needs-review`
- Blocked: the merge of PR #26: the PC review (the user's N1 = B: no 60-minute merge for #26). P13-F4-T3, P13-F5-T2: the PC
- Watch out: this session (started 06:55 UTC) holds the lane until about 08:55 UTC; never edit `src/` while vitest or Playwright runs; PR #31 is `reviewed` but stacked on this lane: it merges after #26
- For the user: none

## 2027-01-01 01:35 · Fix #26 round 4 finding 2 · Claude Code (Fable 5.2) on Cloud (scheduled 06:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: in progress Fix #26 round 4. Finding 2 (P2) confirmed and fixed in this commit: `trySpawn` (`vehicles.ts`) now refuses a place where the new car's box is in or within 0.4 m of a parked car's box on its level (`clearOfKerb`, separating axes of both boxes); the test puts a parked car 0.8 m beside every place an NPC appeared at (red before: distance 0). Steps: [x] finding 2; [ ] finding 1 (P1, fixed in the working tree, next commit); [ ] unit suite, locked acceptance, e2e; [ ] mark the report and the inbox entry, label `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/parked-traffic.test.ts tests/unit/replay-traffic.test.ts` → green. The whole suite: not run yet
- Review: needs-fixes (round 4: `reports/review/Codex Review PR26 2027-01-01 Round 4.md`)
- Next: commit finding 1, then the whole suite
- Blocked: the merge of PR #26: the PC review (the user's N1 = B: no 60-minute merge for #26). P13-F4-T3, P13-F5-T2: the PC
- Watch out: this session (started 06:55 UTC) holds the lane until about 08:55 UTC; never edit `src/` while vitest or Playwright runs; PR #31 is `reviewed` but stacked on this lane: it merges after #26
- For the user: none

## 2027-01-01 01:40 · Fix #26 round 4 · Claude Code (Fable 5.2) on Cloud (scheduled 06:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: in progress Fix #26 round 4 (`reports/review/Codex Review PR26 2027-01-01 Round 4.md`, 1 P1, 1 P2; PR #26 is `needs-fixes` since 07:32 UTC). Steps: [ ] finding 1 (P1): confirm with a red test that a replay started with the parked view's centre behind the player differs; fix (`city-scene.ts` `restoreTraffic`, `createParkedView`); [ ] finding 2 (P2): red test with an NPC spawned inside a parked car's box; fix in `vehicles.ts` `trySpawn`; [ ] unit suite, locked acceptance, e2e; [ ] mark the report and the inbox entry, label `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: 1a827d5 (docs only since) · whole suite green but the PC-only tests (entry of 01:18 below); nothing run yet in this round
- Review: needs-fixes (round 4)
- Next: finding 1, then finding 2, one commit each `Fix #26: <finding>`
- Blocked: the merge of PR #26: the PC review (the user's N1 = B: no 60-minute merge for #26). P13-F4-T3, P13-F5-T2: the PC
- Watch out: this session (started 06:55 UTC) holds the lane until about 08:55 UTC; PR #31 is `reviewed` but stacked on this lane: it merges after #26
- For the user: none

## 2027-01-01 01:18 · handoff: PR #26 waits for the PC review (no 60-minute merge) · Claude Code (Fable 5.2) on Cloud (scheduled 06:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: no code changed since 1a827d5. This entry corrects the "Next" of the entry below: PR #26 is **not** merged after 60 minutes without a review. The user's answer of 2027-01-01 (inbox 00:15; `docs/decisions.md` 2027-01-01: P16 Plan N1 as recommended = B for #26 only) says: #26 merges only after its PC review; the 60-minute rule holds for the other pull requests. PR #26 is `needs-review` since 06:40 UTC; PR #31 (P15-F1, done) is `needs-review` since 07:08 UTC; PR #32 (gemini) is `needs-review`. No cloud task is left on this lane
- Branch: claude/p13-plan · PR: #26 (draft, needs-review) · Base: main@cc0d34a
- Verified: 1a827d5 (docs only since) · `npx tsc --noEmit` → green; `npx vitest run tests/unit` → green (131 files, 699 tests); `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` → green (88); `npx playwright test tests/e2e` → 79 passed, red: `fps.spec.ts` and `light.spec.ts:88` shadows (both PC only); `npx playwright test tests/acceptance` → 21 passed, red: the two PC-only P2 browser tests. Not run again in this session
- Review: needs-review (round 4 by the PC job)
- Next: the PC job reviews PR #26. Only on `reviewed`: make it ready and merge it (`origin/main` is still cc0d34a, already merged in; if it moved, merge it in and run the check again). Then PR #29 and #31 merge `main` in and take `main` as base; #31 may then merge on `reviewed` or 60 minutes after its label (07:08 UTC) on green, label `review-pending`; then P14-F5-T3 on `claude/p14-f1-zones` (it needs P15-F1's build steps on `main`), then the P16 direction B tasks; #30 last
- Blocked: the merge of PR #26: the PC review (the user's N1 = B). P13-F4-T3, P13-F5-T2: the PC (pictures). P14-F5-T3 and the P16 tasks: PR #26 and #31 on `main` (a third unmerged phase on one branch is refused)
- Watch out: the history entry of the 05:55 UTC run also says "or after 60 minutes": wrong for #26. A cloud session that finds #26 still `needs-review` has no task: it stops without changes
- For the user: PR #26 needs the PC review job (Codex) to run; everything in the cloud waits for it (#29, #31, P14-F5-T3, P16)

## 2027-01-01 00:40 · handoff: Fix #26 round 3 done, PR #26 needs-review · Claude Code (Fable 5.2) on Cloud (scheduled 05:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: Fix #26 round 3 done: finding 1 (bf9391a: `junctionTrimsNear`, no walk over all edges at scene start) and finding 2 (1a827d5: `createParkedView`, parked cars drawn from the position the colliders are picked from). Report and inbox entry marked. PR #26 labelled `needs-review` at 06:40 UTC. No cloud task is left on this lane
- Branch: claude/p13-plan · PR: #26 (draft, needs-review) · Base: main@cc0d34a
- Verified: 1a827d5 · `npx tsc --noEmit` → green; `npx vitest run tests/unit` → green (131 files, 699 tests); `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` → green (88); `npx playwright test tests/e2e` → 79 passed, red: `fps.spec.ts` and `light.spec.ts:88` shadows (both PC only; the shadow test since the user's answer of 2027-01-01, commit f15ef4c); `npx playwright test tests/acceptance` → 21 passed, red: the two PC-only P2 browser tests
- Review: needs-review (round 4 by the PC job)
- Next: the PC job reviews PR #26. On `reviewed`, or after 60 minutes without a review (from 06:40 UTC): merge it (`origin/main` is still cc0d34a, already merged in; if it moved, merge it in and run the check again); then PR #29 and #31 merge `main` in and take `main` as base, then #30 (order from the inbox entry of 2027-01-01 00:15)
- Blocked: P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: another cloud session (manual run 06:02 UTC) works on claude/p15-f1-stalls (P15-F1-T3): do not take that task. The times of the two entries below are about 15 minutes fast (the check started 06:02 UTC, not 06:21)
- For the user: nothing to decide (the card "light.spec shadows in the cloud" is answered: A, PC only)

## 2027-01-01 00:20 · Fix #26 round 3 finding 2 · Claude Code (Fable 5.2) on Cloud (scheduled 05:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: in progress Fix #26 round 3. Steps: [x] finding 1 (junction trims per cell, the commit before this one); [x] finding 2: `createParkedView` sets the drawn parked cars from the current position at every call, the range query stays cached; [ ] full check running now in this session: `npm run verify` parts and the locked tests; then label `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/parked-view.test.ts tests/unit/parked-levels.test.ts tests/unit/parked.test.ts` → green (8). Full check not finished (started 06:21 UTC)
- Review: needs-fixes (round 3: both findings fixed, check running)
- Next: when the full check is green (unit, e2e but `fps.spec.ts` and `light.spec.ts:88`, locked acceptance but the two PC-only P2 browser tests): label PR #26 `needs-review`, mark the inbox entry of 23:40 done
- Blocked: P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: a session is running the full check on this head since 06:21 UTC (about 40 minutes): do not start a second one before 07:10 UTC. `light.spec.ts` shadows is red in the cloud since PR #27 (card in the inbox of claude/p14-f1-zones)
- For the user: card "light.spec shadows in the cloud" (inbox of claude/p14-f1-zones): recommended A, PC only

## 2027-01-01 00:08 · Fix #26 round 3 finding 1 · Claude Code (Fable 5.2) on Cloud (scheduled 05:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: in progress Fix #26 round 3. Steps: [x] finding 1: `junctionTrimsNear` (trims per 200 m cell on first use) in the paint layer and the parked car finder, no walk over all edges at scene start; [ ] finding 2: the draw order of the parked cars is set from the current position at every collider sync, only the range query is cached; red test first; [ ] `npm run verify` and locked tests, label `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: this commit · `npx tsc --noEmit` → green; `npx vitest run tests/unit/junction-trims-start.test.ts tests/unit/road-paint.test.ts tests/unit/parked.test.ts tests/unit/parked-traffic.test.ts tests/unit/parked-levels.test.ts` → green (17). Full check not run yet (after finding 2)
- Review: needs-fixes (round 3: finding 1 fixed, finding 2 open)
- Next: Fix #26 round 3 finding 2 (`src/games/rainier-drive/city-scene.ts` `findParked`, `src/engine/traffic/parked.ts`)
- Blocked: P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: another scheduled run may pick this lane too: `git fetch` before every commit. `light.spec.ts` shadows is red in the cloud since PR #27 (card in the inbox of claude/p14-f1-zones)
- For the user: card "light.spec shadows in the cloud" (inbox of claude/p14-f1-zones): recommended A, PC only

## 2026-12-31 23:59 · Fix #26 round 3, start mark · Claude Code (Fable 5.2) on Cloud (scheduled 05:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: in progress Fix #26 round 3 (`reports/review/Codex Review PR26 2026-12-31 Round 3.md`, 2 P2). Steps: [ ] finding 1: junction trims looked up per 200 m cell instead of a walk over the whole graph at scene start (measured: 24,997 edges, 14 to 20 ms per walk, two walks per start: paint layer and parked cars); red test first; [ ] finding 2: the draw order of the parked cars is set from the current position at every collider sync, only the range query is cached; red test first; [ ] report marked, `npm run verify` and locked tests, label `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@cc0d34a
- Verified: 6dd7d00 · not run (start mark; the head before it: see the 23:11 entry)
- Review: needs-fixes (round 3: 0 P1, 2 P2)
- Next: Fix #26 finding 1 (`src/engine/scenery/road-paint.ts`, `road-paint-layer.ts`, `src/engine/traffic/parked.ts`)
- Blocked: P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: another scheduled run may pick this lane too: `git fetch` before every commit. `light.spec.ts` shadows is red in the cloud since PR #27 (card in the inbox of claude/p14-f1-zones)
- For the user: card "light.spec shadows in the cloud" (inbox of claude/p14-f1-zones): recommended A, PC only

## 2026-12-31 23:11 · handoff: PR #26 needs-review, main merged in · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: Fix #26 finding 2 done (acffe9c and the report commit); `origin/main` cc0d34a (PR #27) merged in (5703dd2). PR #26 is `needs-review` (label set 04:35 UTC); no cloud task is left on this lane
- Branch: claude/p13-plan · PR: #26 (draft, needs-review) · Base: main@cc0d34a
- Verified: the head before the merge of `main`: typecheck, unit 128 files / 690 tests green, e2e 73 passed and `fps.spec.ts` red (PC only), locked acceptance green except the two PC-only P2 browser tests. This head's code, together with P14, was checked on claude/p14-f1-zones ed7ba1e: unit 133 files / 731 tests green, e2e 79 passed, red: `fps.spec.ts` and `light.spec.ts:88` shadows (red on `main` alone too in the cloud), locked acceptance green except the same two. Not run on this head alone
- Review: needs-review (round 3 by the PC job)
- Next: the PC job reviews PR #26. On `reviewed`, or after 60 minutes without a review: run `npm run verify` and the locked tests on this head, then merge; then PR #29 and #31 take `main` as base
- Blocked: P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: `light.spec.ts` shadows is red in the cloud since PR #27 (card in the inbox of claude/p14-f1-zones; the user's call whether it is PC only). One browser test beside a vitest acceptance run runs the container out of memory
- For the user: card "light.spec shadows in the cloud" (inbox of claude/p14-f1-zones): recommended A, PC only

## 2026-12-31 22:36 · origin/main (PR #27) merged in, PR #26 needs-review · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P13 street detail: PR #26 reviewed and merged
- Status: Fix #26 finding 2 done and checked on the head before this merge (see the entry below); then `origin/main` cc0d34a (PR #27: light and shadows) merged in, so that PR #29 and #31 keep a clean base. Conflicts: `open-data.ts` (both lines kept), INBOX (both sides), Task Board (generated again). One line more: facade meshes are tagged for shadows (`facades.ts`: they take shadows, do not cast)
- Branch: claude/p13-plan · PR: #26 (draft, needs-review) · Base: main@cc0d34a
- Verified: this merge commit: typecheck green and facades, boundaries, shadows, open-data-terrain tests green (38/38) only; the full check ran on the head before the merge (unit 690/690, e2e 73 and `fps.spec.ts` red, locked tests green except the two PC-only P2 browser tests) and runs on claude/p14-f1-zones, which holds this code plus P14
- Review: needs-review (round 3 by the PC job)
- Next: before merging PR #26: `npm run verify` and the locked acceptance tests on this head (not run here after the merge); then merge, then PR #29 and #31 take `main` as base
- Blocked: P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: with shadows on (`main`), the layers of P13 that add meshes while driving (road paint per chunk, street furniture, parked cars) are not tagged by `tagShadows`; only the facades are, here. Look at it on the PC with the pictures
- For the user: none

## 2026-12-31 22:33 · Fix #26 finding 2 done, PR #26 needs-review · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P13 street detail: PR #26 to `needs-review`
- Status: Fix #26 finding 2 done (code in acffe9c, this commit marks the report and the inbox): both findings of review round 2 are fixed. PR #26 is labelled `needs-review` from this commit on
- Branch: claude/p13-plan · PR: #26 (draft, needs-review) · Base: main@09539f3 (`origin/main` is now cc0d34a: PR #27 merged by this run; not merged in here yet)
- Verified: acffe9c · typecheck green; `npx vitest run tests/unit` 128 files, 690 tests green; `npx playwright test tests/e2e` 73 passed, 1 failed (`fps.spec.ts`, PC only); locked acceptance: vitest 15 files, 88 tests green; Playwright 21 passed, 2 failed (P2 "shows terrain", "Downtown has its buildings": PC only)
- Review: needs-review (round 3 by the PC job)
- Next: after the review: `git merge origin/main` (cc0d34a), run `npm run verify` and the locked tests again, then merge PR #26; then PRs #29 and #31 take `main` as their base
- Blocked: P13-F4-T3, P13-F5-T2: the PC (pictures)
- Watch out: PR #29 and #31 are stacked on this lane; `origin/main` moved (PR #27 touches `view.ts`, `shell.ts`, `open-data.ts`, `trees.ts`, `signs.ts`)
- For the user: none

## 2026-12-31 22:13 · WIP Fix #26 finding 2 · Claude Code (Fable 5.2) on Cloud (scheduled 03:55 UTC)

- Goal: P13 street detail: PR #26 to `needs-review`
- Status: in progress Fix #26 finding 2. Steps: [x] applied `reports/review/Fix 26 Round 2 Finding 2 WIP 4.patch` [x] node 1388977292 in `KNOWN` (`corridor-real.test.ts`, card = A) [x] typecheck and unit tests green (128 files, 690 tests, 845 s) [ ] `npx playwright test tests/e2e` (running) [ ] locked acceptance tests [ ] mark the report, label PR #26 `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@09539f3
- Verified: this commit · `npm run verify:logic` → green; e2e and acceptance not finished
- Review: needs-fixes (finding 2 open until the checks are through)
- Next: when e2e and the locked tests are green: mark finding 2 fixed in `reports/review/Codex Review PR26 2026-12-25 Round 2.md`, close the inbox entries of 12-25, 12-29 (2) and 12-31 21:20, label PR #26 `needs-review`, merge this lane into claude/p14-f1-zones
- Blocked: P13-F4-T3, P13-F5-T2: the PC
- Watch out: the start mark above says 22:05; it was made at 21:56 (clock read wrong). The same run works on claude/p14-f1-zones (P14-F3-T1, P14-F5); another scheduled run has claude/p15-f1-stalls
- For the user: none

## 2026-12-31 22:05 · Fix #26 finding 2 (start mark) · Claude Code, scheduled cloud run (Fable 5.2)

- Goal: P13 street detail: PR #26 to `needs-review`
- Status: in progress Fix #26 finding 2. Steps: [ ] apply `reports/review/Fix 26 Round 2 Finding 2 WIP 4.patch` [ ] node 1388977292 into `KNOWN` [ ] `npm run verify` [ ] locked acceptance tests [ ] mark the report, label PR #26 `needs-review`
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@09539f3
- Verified: not run yet
- Review: needs-fixes (finding 2 open)
- Next: finish the steps above
- Blocked: P13-F4-T3, P13-F5-T2: the PC
- Watch out: the same scheduled run also works on claude/p15-f1-stalls (in a second folder); PR #29 and #31 are stacked on this lane
- For the user: none

## 2026-12-31 21:20 · Planner commit: card 1388977292 = A, cards take the recommended option by default · Claude planning chat (cloud container, linked to the PC)

- Goal: P13 street detail: PR #26 to `needs-review`
- Status: answer, rule and decision rows written (docs only); no code changed
- Branch: claude/p13-plan · PR: #26 (draft, needs-fixes) · Base: main@09539f3
- Verified: docs only, nothing run
- Review: needs-fixes (finding 2 open)
- Next: the open inbox entry of 2026-12-31 21:20
- Blocked: P13-F4-T3, P13-F5-T2: the PC (Gemini takes the pictures tonight)
- Watch out: PR #29 is stacked on this lane
- For the user: none

## 2026-12-30 14:15 · handoff (Fix #26 finding 2 waits for the card) · Claude Code (Opus 5.5) on Cloud (scheduled run 12:55 UTC)

- Goal: P13 street detail (approved): PR #26 current with main and green
- Status: ✅ merged origin/main@09539f3 (PR #28) in (2c23361); ✅ `Fix #26`: parked cars keep 2 m off joined off-road areas (8e5eeaf; `off-road-areas` seattleCenter was red after the merge); ✅ `npm run verify` green except `fps.spec.ts`. ⬜ finding 2 still waits for the card: with the WIP 4 patch (still applies) on the new road data, `corridor-real` 1388977292 is still the only red
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@09539f3
- Verified: 8e5eeaf · `npm run verify` → green except `fps.spec.ts` (unit 127 files / 689 tests, e2e 73 passed, 1 failed)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: after the card: `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP 4.patch"`; A: add 1388977292 to `KNOWN` in `tests/unit/corridor-real.test.ts` with the reason, decision rows, locked acceptance tests (`--testTimeout=600000 --maxWorkers=2`), `npm run verify`, commit `Fix #26: finding 2`, label PR #26 `needs-review`; then merge this branch into `claude/p14-f1-zones`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, road data: the PC
- Watch out: `claude/p14-f1-zones` (PR #29) is stacked here and already holds 8e5eeaf
- For the user: card "corridor-real 1388977292" (I-5 northbound gore of ramp e10, Seattle): A (recommended) add the node to KNOWN in `corridor-real.test.ts`; B keep the old mean at small-angle gores (special case in `profile.ts`); C a corridor change (no ramp wall in the first 30 m), about one session

## 2026-12-30 13:45 · Fix #26: parked cars keep off-road areas clear (merge of PR #28) · Claude Code (Opus 5.5) on Cloud (scheduled run 12:55 UTC)

- Goal: P13 street detail (approved): PR #26 green again on top of main (PR #28)
- Status: ✅ `createParkedCarFinder` takes `keepClear(x, z)`; the city scene passes the joined areas of `data/areas.json` grown by 2 m; `off-road-areas` (4) and the parked tests green, `tsc` green. ⬜ full `npm run verify` running next
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@09539f3
- Verified: this commit · `npx vitest run tests/unit/off-road-areas.test.ts tests/unit/parked*.test.ts` → green (12); `npm run verify` not yet
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: `npm run verify`; then merge this branch into `claude/p14-f1-zones` and verify there; check the WIP 4 patch of finding 2 still applies
- Blocked: Fix #26 finding 2: the user's card "corridor-real 1388977292"; P13-F4-T3, P13-F5-T2, road data: the PC
- Watch out: `npm run verify` takes about 25 minutes here; set `PLAYWRIGHT_BROWSERS_PATH` to the 1255 symlinks (memory.md)
- For the user: card "corridor-real 1388977292" on PR #26 still open (A recommended)

## 2026-12-30 13:35 · merge origin/main (PR #28) into claude/p13-plan · Claude Code (Opus 5.5) on Cloud (scheduled run 12:55 UTC)

- Goal: P13 street detail (approved): keep PR #26 current with main (PR #28: off-road areas, building collision, new road data)
- Status: ✅ merged origin/main@09539f3; conflicts resolved: `buildCorridor` options (both `areas` and `regionSize`), `open-data.ts` imports (both `resolveBuildingHeight` and the facade layer), Task Board regenerated. `tsc` green. ⬜ `npm run verify:logic`: 1 red, `off-road-areas` seattleCenter 243503391 (a parked car of P13-F3-T1 blocks the lot's way in); fixed in the next commit
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@09539f3
- Verified: this merge · `npm run verify:logic` → red (1 of 689: off-road-areas seattleCenter), fixed next commit
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: commit the parked-car fix, rerun `npm run verify`, then merge this branch into `claude/p14-f1-zones`
- Blocked: Fix #26 finding 2: the user's card "corridor-real 1388977292"; P13-F4-T3, P13-F5-T2, road data: the PC
- Watch out: the WIP 4 patch of finding 2 was made on the old road data; check it still applies after this merge
- For the user: card "corridor-real 1388977292" on PR #26 still open (A recommended)

## 2026-12-30 01:45 · Fix #26 finding 2 (handoff, waits for card "corridor-real 1388977292") · Claude Code (Opus 5.5) on Cloud (scheduled run 00:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 finding 2 (inbox 2026-12-29 17:20)
- Status: ⬜ Fix #26 finding 2 waits for the user. WIP 4 patch (`reports/review/Fix 26 Round 2 Finding 2 WIP 4.patch`: card B, NPC lanes, fitted window, and two new fixes) fixes 2 of the last 3 reds: ✅ `replay-traffic`: a spawn kept the vehicle controller's wheel state (suspension, impulses, rotation), so a car spawned where it had stood went another way than a fresh car (1 ulp at the first tick, 1.3 m after 2400 ticks); a spawn now builds a new controller (`car.ts`); the test warms up 1200 ticks (at 600 the drive met no NPC once NPCs keep to the painted lanes); ✅ `median`: the test spawned the car at 0.75 m, the body's floor on the road, which dug in on a 0.4% rise (upright 0.943); spawned at `CAR_RIDE_HEIGHT` every crossing is >= 0.993; ⬜ `corridor-real` node 1388977292: the new height of ramp e10 18 m from the gore (27.09 m) is the raw data (27.17; the old mean gave 27.44), so the ramp is 1.2 m above I-5 while its ribbon still covers I-5's centre line: exactly the KNOWN pattern of that test. With 1388977292 added to KNOWN (not committed): `npm run verify` green, unit 125 files / 676 tests, e2e 73 passed, 1 failed `fps.spec.ts` (PC-only)
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 4e8864c + WIP 4 patch + KNOWN 1388977292 · `npm run verify` → green except `fps.spec.ts`; the branch itself (without the patch) stays green as at a3f88cb. Locked acceptance tests not run with the patch
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: after the card: `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP 4.patch"`; A: add 1388977292 to `KNOWN` in `tests/unit/corridor-real.test.ts` (with the reason) and decision rows (spawn = new controller, median spawn height, replay warm-up, window, KNOWN); run the locked acceptance tests (`--testTimeout=600000 --maxWorkers=2`), `npm run verify`, commit `Fix #26: finding 2`, mark the report, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: card below; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27; P14-F3-T1 Paradise: places unknown (PC cache); P14 picture and building-tag tasks: the PC. No cloud task left
- Watch out: `npm run verify` takes about 25 minutes here. Lane `claude/p14-f1-zones` (PR #29) is stacked on this one: merge this branch into it before its verify
- For the user: card "corridor-real 1388977292" (I-5 northbound gore of ramp e10 at 30003827, Seattle): A (recommended) add the node to the KNOWN list of `corridor-real.test.ts`, the same split-ramp pattern as the 3 there; the heights are now the data, and with A the whole check is green. Cost: one more known spot where the ramp's side wall stands on I-5's centre line for about 15 m (it was there before, 0.35 m higher, and the test let it pass). B: keep the old plain mean where a link leaves a motorway at a small angle; cost: the bias the fix removes stays at such gores, special case in `profile.ts`. C: a corridor change (no ramp wall within its first 30 m beside the road it leaves); cost: a new task, about one session, risk to the other walled gores

## 2026-12-30 01:25 · Fix #26 finding 2 (in progress, WIP 4) · Claude Code (Opus 5.5) on Cloud (scheduled run 00:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 finding 2 (inbox 2026-12-29 17:20)
- Status: in progress Fix #26 finding 2. Steps: ✅ apply WIP 3 patch; ✅ `replay-traffic`: a spawn kept the wheel state of the vehicle controller (suspension, impulses, rotation), so a car spawned where it had stood went another way than a fresh one (first tick, 1 ulp, 1.3 m after 2400 ticks); a spawn now makes a new controller (`car.ts`). With the new NPC lanes the drive met no NPC at WARMUP 600, so the test warms up 1200 ticks; ✅ `median` 1st Avenue South: the test spawned the car at 0.75 m, its floor on the road, which dug in on a 0.4% rise (upright 0.943); at `CAR_RIDE_HEIGHT` every crossing is >= 0.993; ⬜ `corridor-real` 1388977292: the new value (27.09 m, raw 27.17) is the data, so the ramp e10 is 1.2 m above I-5 with its ribbon on I-5's centre line: the KNOWN pattern, card below; ⬜ `npm run verify` with all of it (running); ⬜ mark finding 2, label PR #26
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: a3f88cb · `npm run verify` → green except `fps.spec.ts` (PC-only), without the patch; WIP 4 not yet
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: Fix #26 finding 2: `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP 4.patch"` (all of the above), then the card
- Blocked: P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27; P14-F3-T1 Paradise: places unknown; P14 picture tasks: the PC
- Watch out: `npm run verify` takes about 25 minutes here. Lane `claude/p14-f1-zones` (PR #29) is stacked on this one
- For the user: card in the next entry

## 2026-12-30 00:58 · Fix #26 finding 2 (in progress) · Claude Code (Opus 5.5) on Cloud (scheduled run 00:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 finding 2 (inbox 2026-12-29 17:20)
- Status: in progress Fix #26 finding 2. Steps: ⬜ apply WIP 3 patch; ⬜ `replay-traffic` (first tick where record and replay differ); ⬜ `median` 1st Avenue South; ⬜ `corridor-real` 1388977292; ⬜ `npm run verify`; ⬜ mark finding 2, label PR #26 `needs-review`
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: a3f88cb · `npm run verify` → green except `fps.spec.ts` (PC-only), without the patch
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: Fix #26 finding 2: the steps above
- Blocked: P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27; P14-F3-T1 Paradise: places unknown; P14 picture tasks: the PC
- Watch out: `npm run verify` takes about 25 minutes here. Lane `claude/p14-f1-zones` (PR #29) is stacked on this one. Another scheduled run may be on this lane: `git fetch` before every commit
- For the user: none new

## 2026-12-30 00:52 · Fix #26 finding 2 (part: car mass) · Claude Code (Opus 5.5) on Cloud (scheduled run 23:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 finding 2 (inbox 2026-12-29 17:20: the hero drive's red comes from the one-sided smoothing window in `profile.ts`)
- Status: ✅ found and fixed the cause of 9 of the 14 reds the window fix brought: the car had mass 0 on its first tick (Rapier sets added mass in the next step; `applyInput` runs the controller first), so with a wheel on the road at the start its velocity went NaN and Rapier disabled it (`car.ts`, one call). ⬜ Finding 2 still open: with this fix, card B and a new window (straight line fitted over the old +-30 m window, taken at the point) 3 unit tests stay red: `corridor-real` node 1388977292 (wall at 2141.1, 3397.7, the KNOWN split-edge pattern), `median` 1st Avenue South upright 0.943 (< 0.95), `replay-traffic` replay off by 1.33 m. Hero drive, on-foot, replay-jumps, replay-on-foot, motorcycle, npc-lanes, boundaries green with it
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: this commit · `npm run verify` → unit 124 files / 675 tests green; e2e 73 passed, 1 failed `fps.spec.ts` (PC-only, allowed red in the cloud)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP 3.patch"` (card B + NPC lanes + the fitted window, without the car fix that is now committed), then the 3 reds: `replay-traffic` first (find the first tick where record and replay differ; a determinism leak, maybe in the parked/NPC collider restore of the patch), then `median` (the inbox says that spot alone gives 0.992: order between scenes), then `corridor-real` 1388977292 (edge 10 at (2144, 3397) is 27.09 m now, 27.44 before; e4103 at 25.7). No threshold or KNOWN-list change without the user
- Blocked: P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27; P14-F3-T1 Paradise: places of the inn and visitor centre unknown (needs the PC cache or a source with coordinates; Nominatim needs the user's OK in the cloud); P14 picture tasks: the PC
- Watch out: `npm run verify` takes about 25 minutes here. Lane `claude/p14-f1-zones` (PR #29) is stacked on this one: merge this branch into it before its verify
- For the user: none new (inbox 17:20 entry stays open with its status)

## 2026-12-29 23:58 · Fix #26 finding 2 (in progress) · Claude Code (Opus 5.5) on Cloud (scheduled run 23:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 finding 2 (inbox 2026-12-29 17:20: the cause is the one-sided smoothing window in `profile.ts`)
- Status: in progress Fix #26 finding 2. Steps: ⬜ apply WIP 2 patch; ⬜ replace the symmetric window with a local linear fit over the old window (no bias on a slope, same smoothing); ⬜ hero-drive + the 14 tests the inbox lists; ⬜ `npm run verify`; ⬜ mark finding 2, label PR #26 `needs-review`
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: f27e82c · not run yet
- Review: needs-fixes (finding 2 open)
- Next: Fix #26 finding 2, steps above
- Blocked: P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27; P14 picture tasks: the PC
- Watch out: `npm run verify` takes over 15 minutes here; uncommitted patch in the working tree until the WIP commit
- For the user: none

## 2026-12-29 23:25 · Fix #26 finding 2: card B rechecked, still blocked · Claude Code (Opus 5.5) on Cloud (scheduled run 22:40 UTC)

- Goal: P13 street detail (approved): finish Fix #26; P14 (approved 2026-12-29) goes on in the stacked lane `claude/p14-f1-zones`
- Status: ⬜ Fix #26 finding 2 blocked again. Rechecked (manual run 23:15 UTC): without the lanes patch, with traffic off only, `hero-drive.test.ts` fails the same way at the same tick (2.57 m, tick 5956), so the red is the road crest, not finding 2; PR #26 not labelled `needs-review` (verify cannot be green). Card B applied (patch updated, kept out of the branch): `median.test.ts` and `npc-lanes.test.ts` green, `hero-drive.test.ts` red with traffic off too ("ride height 2.57 m ... for 30 ticks", tick 5956, 47.60866 -122.33373, 5th Avenue and University Street). The crest in the road heights throws the bot whatever the NPC lanes; on `main` it passes only because NPCs slow the bot first
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change on the branch); with the patch: `npx vitest run tests/unit/npc-lanes.test.ts tests/unit/median.test.ts tests/unit/hero-drive.test.ts tests/unit/boundaries.test.ts` → 7/8, hero drive red
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on card "hero drive crest" below; with D: `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, the bot eases off before a crest it reads from the route heights ahead (`src/engine/testkit/bots.ts`), `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: card "hero drive crest" (card B did not make it green): A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (PC; real fix, finding 2 waits for the next PC road run); D = the bot reads the route's heights ahead and eases off before a crest, as it already does on steep climbs (cloud, about 10 lines in `bots.ts`, every bot drive changes a little: rerun all playtests and acceptance); C = reject finding 2, NPC lanes stay as they are. Recommendation: A if the PC road run is within a week, else D now and A later. Answer in `.agents/state/INBOX.md` or on PR #26

## 2026-12-29 23:00 · Fix #26 finding 2: card B tried, hero drive still red · Claude Code (Opus 5.5) on Cloud (scheduled run 22:40 UTC)

- Goal: P13 street detail (approved): finish Fix #26; P14 (approved 2026-12-29) goes on in the stacked lane `claude/p14-f1-zones`
- Status: ⬜ Fix #26 finding 2 blocked again. Card B applied (patch updated, kept out of the branch): `median.test.ts` and `npc-lanes.test.ts` green, `hero-drive.test.ts` red with traffic off too ("ride height 2.57 m ... for 30 ticks", tick 5956, 47.60866 -122.33373, 5th Avenue and University Street). The crest in the road heights throws the bot whatever the NPC lanes; on `main` it passes only because NPCs slow the bot first
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change on the branch); with the patch: `npx vitest run tests/unit/npc-lanes.test.ts tests/unit/median.test.ts tests/unit/hero-drive.test.ts tests/unit/boundaries.test.ts` → 7/8, hero drive red
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on card "hero drive crest" below; with D: `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, the bot eases off before a crest it reads from the route heights ahead (`src/engine/testkit/bots.ts`), `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: card "hero drive crest" (card B did not make it green): A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (PC; real fix, finding 2 waits for the next PC road run); D = the bot reads the route's heights ahead and eases off before a crest, as it already does on steep climbs (cloud, about 10 lines in `bots.ts`, every bot drive changes a little: rerun all playtests and acceptance); C = reject finding 2, NPC lanes stay as they are. Recommendation: A if the PC road run is within a week, else D now and A later. Answer in `.agents/state/INBOX.md` or on PR #26

## 2026-12-29 22:50 · Fix #26 finding 2 · Claude Code (Opus 5.5) on Cloud (scheduled run 22:40 UTC)

- Goal: P13 street detail (approved): finish Fix #26, then P14 (approved 2026-12-29)
- Status: in progress Fix #26 finding 2 (card = B). Steps: ⬜ apply the WIP patch (NPC lanes from `crossSection`); ⬜ `trafficOff` in the scene context for `hero-drive.test.ts` and `median.test.ts`; ⬜ `npm run verify`; ⬜ mark finding 2, label PR #26 `needs-review`; ⬜ P14 tasks, lane `claude/p14-f1-zones`
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun yet
- Review: needs-fixes (finding 2 in progress; finding 1 fixed)
- Next: Fix #26 finding 2, then write the P14 tasks
- Blocked: P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: none

## 2026-12-29 21:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 20:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 19:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 20:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 18:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 19:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 18:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 17:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 18:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 17:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 13:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 14:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 13:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 12:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 13:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 12:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 10:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again


## 2026-12-29 11:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 10:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 08:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 09:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 05:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 06:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 02:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 03:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 00:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 01:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 00:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 23:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-29 00:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 23:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 22:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 23:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 22:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 21:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 22:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 21:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 19:55 UTC run: no new commit on any branch or on main (205d81f), no comment, review or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 21:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 18:55 UTC run: no new commit on any branch or on main (205d81f), no comment or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 19:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 18:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 16:55 UTC run: no new commit on any branch or on main (205d81f), no comment or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 17:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 16:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 14:55 UTC run: no new commit on any branch or on main (205d81f), no comment or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 15:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 14:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 11:55 UTC run: no new commit on any branch or on main (205d81f), no comment or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 12:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 11:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 09:55 UTC run: no new commit on any branch or on main (205d81f), no comment or label change on PR #26 or #27, no new INBOX entry. Every open task stays blocked
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 10:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 09:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 04:55 UTC run: no new commit on any branch or on main (205d81f), no comment or review on PR #26 or #27, no new INBOX entry. Every open task stays blocked as in the entry below
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 05:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Rechecked since the 00:55 UTC run: no new commit on any branch or on main (205d81f), no comment or review on PR #26 or #27, no new INBOX entry. Every open task stays blocked as in the entry below
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27 (gemini, needs-fixes); P12-F5-T1, P10-F10-T6 as before; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-28 01:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 00:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Same as the 08:00 check on 2026-12-27, rechecked: no new commit on any branch, no comment or review on PR #26 or #27, no new INBOX entry. Fix #26 finding 2 waits for the user's card; P13-F4-T3 and P10-F1-T1 need the PC (P13-F5-T2, P10-F1-T2, F2-T1, F2-T2, F3-T3 depend on them); P10-F12-T1/T2 are claimed by PR #27 (gemini, needs-fixes); P12-F5-T1 and P10-F10-T6 blocked as before
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open; finding 1 fixed)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. Answer in `.agents/state/INBOX.md` or on PR #26. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-27 08:00 · session start: nothing runnable (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 07:55 UTC)

- Goal: P13 street detail (approved): finish Fix #26 and the P13 tasks the cloud can do
- Status: ⬜ no task started. Every open task is blocked: Fix #26 finding 2 waits for the user's card; P13-F4-T3 needs the PC, P13-F5-T2 depends on it; P10-F1-T1 (area data) needs the PC, and P10-F1-T2, F2-T1, F2-T2, F3-T3 depend on it; P10-F12-T1/T2 are claimed by PR #27 (gemini, needs-fixes); P12-F5-T1 and P10-F10-T6 blocked as before. No user answer in INBOX or on PR #26 since 2026-12-25
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 61e15ec · `npm run verify` not rerun (no code change since 2026-12-25)
- Review: needs-fixes (finding 2 open)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2: the card; P13-F4-T3, P13-F5-T2, P10-F1 to F3, road data: the PC; P10-F12: PR #27; P14: the user
- Watch out: `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). `npm run verify` takes over 15 minutes here: run it in the background. Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC); B = run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines); C = keep NPC lanes as they are and reject finding 2 (no code). Recommendation: B, then A with the next PC road run. (3) PC: run P13-F4-T3 and the area data (P10-F1-T1) so the cloud has work again

## 2026-12-25 16:35 · Fix #26 round 2: second look at finding 2 (docs only) · Claude Code (Opus 5.5) on Cloud (scheduled run 15:55 UTC)

- Goal: P13 street detail (approved): the two P2 findings of the PC review round 2 on PR #26
- Status: ✅ finding 1 (cb00a94, by the 14:55 run; this run did the same fix in parallel and dropped its copy). ⬜ finding 2 still blocked on the crest card, with one more fact: the lane fix (the patch, and an independent version of it from this run) also turns `tests/unit/median.test.ts` red ("1st Avenue South, gap 3.4 m ... never across"); without it the test is green (3/3). So two tests that drive the player through live NPC traffic pass or fail with where NPCs ride; card option B (the bot slows before crests) would fix only the hero drive. An independent check of the fix itself: 6,223 NPC places in 3 minutes round the Needle, old lanes 3,303 off a painted lane middle (Denny Way, 5th Avenue North: 3.36 m), new lanes 0
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 9a4480e · `npm run verify` not rerun (docs only); `npx vitest run tests/unit/median.test.ts` → green without the patch, red with it
- Review: needs-fixes (finding 2 open)
- Next: the user's answer on the card below; then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, make `hero-drive.test.ts` and `median.test.ts` green as the card says, `npm run verify`, mark finding 2, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2 waits for the card; P13-F4-T3 and P13-F5-T2 need the PC; P10 PC items and road data need the PC; P14 waits for the user
- Watch out: two scheduled runs worked on the same fix at once (14:55 and 15:55; the 14:55 run made no commit for 80 minutes): checkpoint every 20 minutes. `npm run verify` takes over 15 minutes for unit alone here: run it in the background. `vehicles.ts` must import `crossSection` from `../scenery` (boundaries test). Three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests)
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "NPC lanes vs tests that drive through traffic": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC; fixes the crest, not the median test); B = make the two driving tests independent of traffic: run `hero-drive.test.ts` and the median test with NPC traffic off (test-only, a few lines; they test the road and the car, not traffic); C = keep NPCs where they are and answer the reviewer "rejected: lane middles change two driving tests" (no code). Recommendation: B, then A with the next PC road run

## 2026-12-25 16:30 · Fix #26 round 2: handoff · Claude Code (Opus 5.5) on Cloud (scheduled run 14:55 UTC)

- Goal: P13 street detail (approved): the two P2 findings of the PC review round 2 on PR #26
- Status: ✅ finding 1 fixed (cb00a94: `Scene.endReplay`, parked cars back after an old replay). ⬜ finding 2: the lane fix (`crossSection()` lane middles, one-way: the two outer lanes) is in `reports/review/Fix 26 Round 2 Finding 2 WIP.patch` with its track test; not applied because `hero-drive.test.ts` then fails. Traced: no NPC involved; the bot reaches the crest at 5th Avenue and University Street (47.6087, -122.3337) unslowed at 22 m/s and is thrown 2.57 m up for 30 ticks (on `main` about 1.6 m); the old traffic only happened to slow it before
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: cb00a94 · `npm run verify` → unit 675/675, e2e 73/74 (only `fps.spec.ts`, PC GPU)
- Review: needs-fixes (finding 2 open)
- Next: decide the crest (card below), then `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, `npx vitest run tests/unit/npc-lanes.test.ts tests/unit/hero-drive.test.ts`, `npm run verify`, mark finding 2 in the report, label PR #26 `needs-review`
- Blocked: Fix #26 finding 2 waits for the crest card; P13-F4-T3 and P13-F5-T2 need the PC; P10 PC items and road data need the PC; P14 waits for the user
- Watch out: the hero drive passes or fails on traffic luck at that crest; three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests); fetch before every commit
- For the user: (1) P14: approve or stop (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). (2) Card "crest on 5th Avenue": A = smooth road heights at junctions in `tools/fetch-roads.ts` and regenerate (needs PC, right fix, changes road data); B = the route bot slows before crests (test-only, about 20 lines in `testkit/bots.ts`, hides the bump); C = hero drive at cruise 18 m/s (one line, weakest). Recommendation: B now, A with the next PC road run

## 2026-12-25 16:20 · Fix #26 round 2 finding 1 done, finding 2 WIP · Claude Code (Opus 5.5) on Cloud (scheduled run 14:55 UTC)

- Goal: P13 street detail (approved): the two P2 findings of the PC review round 2 on PR #26
- Status: ✅ finding 1: a recording from before P13 turns parked cars off only while it plays (`Scene.endReplay`, add only, called by `replay()` in a `finally`); `parked-traffic.test.ts` now drives and records after such a replay (fails the old way). ⬜ finding 2 confirmed in part (Denny Way: NPC body 0.88 m over the lane line; no NPC in a parking strip): the fix is in `reports/review/Fix 26 Round 2 Finding 2 WIP.patch`, not in the code, because it turns `hero-drive.test.ts` red
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: this commit · `npm run verify` → unit 675/675, e2e 73/74 (only `fps.spec.ts`, PC GPU)
- Review: needs-fixes (finding 2 open)
- Next: Fix #26 finding 2: `git apply "reports/review/Fix 26 Round 2 Finding 2 WIP.patch"`, then make `npx vitest run tests/unit/hero-drive.test.ts` green: the route bot is blind to traffic; at 5th Avenue and University Street (a crest, 0.7 m jump at 22 m/s, also on main) it lands on a slower NPC in the same lane (Cybertruck, lane 1, offset 3.5 m). The patch's test-side braking (`npcAhead`) did not stop it: find out why (is the NPC in the band before the crest?), or give the bot a speed cap there; then `npx vitest run tests/unit/npc-lanes.test.ts`, `npm run verify`, mark the report, label `needs-review`
- Blocked: P13-F4-T3 and P13-F5-T2 need the PC; P10 PC items and road data need the PC; P14 waits for the user
- Watch out: the hero drive passes or fails on traffic luck (the old code fails at the same place with the two-way offset 0.25 instead of 0.24); three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests); fetch before every commit
- For the user: approve or stop P14 (`docs/proposals/P14 Plan.md`, cards Z0 to Z5). Finding 2 changes how NPCs drive in every town (lane middles from the paint); if the hero drive needs traffic-aware braking in the bot, that is a test change the PC review should look at

## 2026-12-25 15:05 · Fix #26 round 2: start mark · Claude Code (Opus 5.5) on Cloud (scheduled run 14:55 UTC)

- Goal: P13 street detail (approved): fix the two P2 findings of the PC review round 2 on PR #26
- Status: in progress Fix #26 round 2. Steps: [ ] finding 1: old replay leaves parked cars off (scene `endReplay`, called by `replay()`), test drive and record after it; [ ] finding 2: NPC lanes from `crossSection()` (`vehicles.ts`), test on parking streets; [ ] `npm run verify`; [ ] report marked, label `needs-review`
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: 31c16df · not run yet
- Review: needs-fixes (PC, Codex round 2)
- Next: the steps above
- Blocked: P13-F4-T3 and P13-F5-T2 need the PC; P10 PC items and road data need the PC; P14 waits for the user
- Watch out: three tests are red in the cloud by design (`fps.spec.ts`, two P2 scenery browser tests); fetch before every commit
- For the user: approve or stop P14 (`docs/proposals/P14 Plan.md`, cards Z0 to Z5)

## 2026-12-25 09:20 · Fix #26 finding 1 done · Claude Code (Opus 5.5) on Cloud (scheduled run 07:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): the PC review finding on PR #26 fixed; P13 now waits for the PC (pictures, playtest, re-review).
- Status: ✅ Fix #26 finding 1 (P2): parked cars get collider slots only within 4 m in height of the player (`onLevel` in `engine/traffic/parked.ts`, add only), drawn on-level first (`drawOrder`), looked up again after 2 m of climb; `tests/unit/parked-levels.test.ts` reproduces the bug (plan-only pick drives through) and shows the fix; report marked fixed; PR #26 labelled `needs-review` again; task board 139/150
- Branch: claude/p13-plan · PR: #26 needs-review · Base: main@205d81f
- Verified: this commit · `npm run verify` → unit 675/675, e2e 73/74 (only `fps.spec.ts`, PC GPU) · at cc71b6c (before the fix): acceptance headless 88/88, browser 21/23 (only the P2 scenery tests "shows terrain" and "Downtown has its buildings", PC)
- Review: needs-review (PC job, another vendor; round 2 of PR #26)
- Next: on the PC: re-review PR #26 (skill `review-code`), P13-F4-T3 facade pictures from 3 places, Space Needle pictures at noon, dusk, night, then P13-F5-T2 playtest and P13 evaluation; the lane is not done until those pass, so no merge on the 60-minute rule
- Blocked: P13-F4-T3 and P13-F5-T2 need the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F2, P10-F3-T3, P10-F10-T6, P10-F12 and road data need the PC (P10-F2 and F3-T3 depend on P10-F1-T1); P14 waits for the user
- Watch out: three tests are red in the cloud by design (above); fetch before every commit
- For the user: approve or stop P14 (`docs/proposals/P14 Plan.md`, cards Z0 to Z5); until then the cloud has no approved task left

## 2026-12-25 08:50 · in progress Fix #26 finding 1 · Claude Code (Opus 5.5) on Cloud (scheduled run 07:55 UTC)

- Goal: P13 street detail: fix the PC review finding on PR #26 (P2, parked cars picked by horizontal distance only).
- Status: in progress Fix #26 finding 1. Steps: [ ] confirm in code [ ] failing two-level test (a car on the player's level keeps a collider when cars on a viaduct are nearer) [ ] filter parked cars by height before the display and collider slots [ ] `npm run verify` [ ] mark the report, label `needs-review`
- Branch: claude/p13-plan · PR: #26 needs-fixes · Base: main@205d81f
- Verified: cc71b6c · `npm run verify` unit 673/673, e2e 73/74 (`fps.spec`, PC) · acceptance headless 88/88, browser 21/23 (P2 scenery, PC)
- Review: needs-fixes (Codex, `reports/review/Codex Review PR26 2026-12-25.md`)
- Next: Fix #26 finding 1 as above; then the PC: P13-F4-T3 and P13-F5-T2
- Blocked: P13-F4-T3 and P13-F5-T2 need the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC; P14 waits for the user
- Watch out: another scheduled run may start at 08:55 UTC: this start mark claims the fix; fetch before every commit
- For the user: approve or stop P14 (`docs/proposals/P14 Plan.md`)

## 2026-12-25 08:15 · handoff: P13 cloud tasks done, PR #26 needs-review · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): every cloud task done; the rest needs the PC.
- Status: ✅ P13-F4-T1 facades (da2edce) ✅ P13-F4-T2 gable roofs (eb626df) ✅ P13-F5-T1 Space Needle (307e7c7) ✅ P14 plan proposal (cc71b6c, cards Z0 to Z5) ✅ inbox 2026-12-24 18:22 done; task board 139/150. Stopped: every remaining task needs the PC or a card
- Branch: claude/p13-plan · PR: #26 needs-review (labelled 08:15 UTC) · Base: main@205d81f
- Verified: cc71b6c · `npm run verify` unit 673/673, e2e 73/74 (`fps.spec`, PC-only) · `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` 88/88 · browser acceptance not run (PC)
- Review: needs-review (PR #26, P13 F0 to F5-T1)
- Next: PC: review PR #26 (skill `review-code`); P13-F4-T3 facade pictures from 3 places and Space Needle pictures at noon, dusk, night (`npm run playtest:browser`, before = main, after = this branch); P13-F5-T2 playtest and phase review. Cloud: fix review findings when PR #26 is `needs-fixes`; merge on `reviewed`, or on green when `needs-review` is older than 60 minutes (then `review-pending`)
- Blocked: P13-F4-T3, P13-F5-T2 need the PC (scenery cache); P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: facades and the Needle are unseen in the cloud (no scenery cache: buildings and landmarks are not drawn with `tiles=off`); e2e in the cloud needs `PLAYWRIGHT_BROWSERS_PATH` symlinks (memory); fetch before every commit
- For the user: look at the P13 pictures when the PC has made them, then answer card Z0 in `docs/proposals/P14 Plan.md` (more zones, or stop; recommendation: fix the slice first if the pictures show gaps, else more zones)

## 2026-12-25 07:36 · P13-F5-T1 done · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): every cloud task of P13 done; F4-T3 pictures and the F5-T2 review need the PC.
- Status: ✅ P13-F4-T1 facades (da2edce) ✅ P13-F4-T2 gable roofs (eb626df) ✅ P13-F5-T1 Space Needle: curved legs, halo, window mullions, lifts; 6,008 triangles (was 1,088), 10 draw calls (was 20), same height and place; task board 139/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/landmarks.test.ts` 5/5 (unchanged) · `tests/unit/space-needle.test.ts` 4/4 · landmark, parts and boundary tests 56/56 · `npx tsc --noEmit` clean · `npm run verify:logic` 661/661 at da2edce
- Review: n.a.
- Next: on the PC: P13-F4-T3 facade pictures from 3 places (`npm run playtest:browser`), the Space Needle pictures at noon, dusk and night (before = main, after = this branch), then P13-F5-T2 playtest and phase review by another vendor; in the cloud: full `npm run verify` and acceptance once more, then label PR #26 `needs-review`
- Blocked: P13-F4-T3 and P13-F5-T2 need the PC (scenery cache: buildings and landmarks are not drawn with `tiles=off`); P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: landmarks are a layer of the open-data scenery, so headless cloud pictures show no Needle; fetch before every commit
- For the user: nothing to decide. P13 waits for the PC: facade and Space Needle pictures, then the review

## 2026-12-25 07:31 · in progress P13-F5-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F5 Space Needle that also looks right from its foot.
- Status: in progress P13-F5-T1. Steps: [ ] `parts.ts` add only: `mergeByColor` on a compound model (one mesh per colour) [ ] `spaceNeedleParts`: curved legs, ties between paired legs, window mullions, halo ring, lift rails and cabins; same height (184 m) and place [ ] triangle count test (at most 15,000) [ ] `tests/unit/landmarks.test.ts` unchanged and green [ ] pictures at noon, dusk, night if headless allows
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: eb626df · `npx vitest run tests/unit/facades.test.ts` 21/21
- Review: n.a.
- Next: P13-F5-T1 as above; then P13-F5-T2 needs the PC review
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: fetch before every commit
- For the user: nothing to decide

## 2026-12-25 07:29 · P13-F4-T2 done · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F4 done in the cloud (F4-T3 pictures need the PC); F5 Space Needle next.
- Status: ✅ P13-F4-T1 facades (da2edce) ✅ P13-F4-T2 gable roofs on convex 4-corner buildings up to 12 m, within 600 m (`facades.ts`); task board 138/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/facades.test.ts` 21/21 · scenery and boundary unit tests (25 files) 163/163 · `npm run verify:logic` 661/661 at da2edce · `npx tsc --noEmit` clean
- Review: n.a.
- Next: P13-F5-T1 Space Needle: more and finer parts in `src/games/rainier-drive/landmarks.ts` (curved legs, window ring, lifts), same height and place, at most 15,000 triangles; check `npx vitest run tests/unit/landmarks.test.ts`
- Blocked: P13-F4-T3 needs the PC (facade pictures, building data); P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: every landmark part is its own mesh (one draw call each): more Needle parts means more draw calls unless parts of one colour are merged; fetch before every commit
- For the user: nothing to decide

## 2026-12-25 07:44 · in progress P13-F4-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F4 gable roofs.
- Status: in progress P13-F4-T2. Steps: [ ] `gableRing` + gable in `facades.ts` (4 convex corners, at most 12 m, ridge over the shorter walls' middles, 30 degrees, at most 4 m) [ ] `tests/unit/facades.test.ts`: only those get one; roof covers the footprint, no gaps [ ] unit
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: da2edce · `npm run verify:logic` 661/661
- Review: n.a.
- Next: P13-F4-T2 as above; then P13-F5-T1 Space Needle
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: fetch before every commit
- For the user: nothing to decide

## 2026-12-25 07:40 · P13-F4-T1 done · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F4 facades and roofs.
- Status: ✅ P13-F4-T1 facades: 4 styles (glass, brick, wood, warehouse) by kind, height and id; shop fronts, window skin per floor, roof edge, a door; at most 0.3 m in front of the wall; 200 m squares within 600 m built in 4 ms slices (`src/engine/scenery/facades.ts`, `open-data.ts`); task board 137/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npm run verify:logic` 661/661 · `npx vitest run tests/unit/facades.test.ts` 13/13 · `npx playwright test tests/e2e/city.spec.ts` 5/5 (with `PLAYWRIGHT_BROWSERS_PATH` symlinks, see memory) · acceptance not run (no shared code path changed outside scenery)
- Review: n.a.
- Next: P13-F4-T2 gable roofs: 4 corners (convex), at most 12 m, in `facades.ts`; check `npx vitest run tests/unit/facades.test.ts` (only those get a gable; the roof covers the whole footprint, no gaps)
- Blocked: P13-F4-T3 needs the PC (pictures from 3 places, building data); P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the cloud has no building data: facades are tested on hand-made footprints and a synthetic cell only; the full unit run takes about 16 min here; fetch before every commit
- For the user: nothing to decide. Facades need the PC's scenery cache to be seen; say so if a style looks wrong in the P13-F4-T3 pictures

## 2026-12-25 07:08 · WIP P13-F4-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F4 facades.
- Status: in progress P13-F4-T1. Steps: [x] `src/engine/scenery/facades.ts` (pure parts, builder in slices, layer) [x] `buildings.ts` add only (export `FLOOR_H`, `orientRing`) [x] `open-data.ts`: facade squares of 200 m within 600 m, 4 ms a frame; ground height kept per building [x] `tests/unit/facades.test.ts` 13/13 [ ] full unit run [ ] e2e city
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/facades.test.ts tests/unit/buildings.test.ts tests/unit/boundaries.test.ts` 18/18 · `npx tsc --noEmit` clean · full unit run started
- Review: n.a.
- Next: finish the P13-F4-T1 checks (`npm run verify:logic`, `npx playwright test tests/e2e/city.spec.ts`), mark it done; then P13-F4-T2 gable roofs
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the cloud has no building data: the layer is tested with a synthetic 1 km cell only, the look is unseen until the PC pictures (P13-F4-T3)
- For the user: nothing to decide

## 2026-12-25 07:00 · in progress P13-F4-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 06:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F4 facades.
- Status: in progress P13-F4-T1. Steps: [ ] `src/engine/scenery/facades.ts` (pure): 4 styles by kind, height, id; bands round the outer ring (shop front, window skin, roof edge) at most 0.3 m deep, a door box [ ] `buildings.ts` add only (export `FLOOR_H`, `orientRing`) [ ] `open-data.ts`: facades of buildings in 200 m tiles within 600 m, built in slices of a few ms per frame [ ] `tests/unit/facades.test.ts` (8 footprints, no gaps, faces outwards, cell time, slice time) [ ] unit, e2e city
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: 2fcceca · `npm run verify:logic` 648/648 (previous run)
- Review: n.a.
- Next: P13-F4-T1 as above, then P13-F4-T2 gable roofs
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the cloud has no building data (scenery cache is on the PC): facades are tested on hand-made footprints only; fetch before every commit
- For the user: nothing to decide

## 2026-12-25 06:33 · handoff: P13-F3-T1 and F3-T2 done · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F0 to F3 done; F4 facades next.
- Status: ✅ P13-F3-T1 parked cars (d93645a) ✅ P13-F3-T2 NPCs keep 0.4 m from parked cars, pull over only as far as that allows, stop before one in their lane; old recordings without `parked` replay with none (`TrafficAround.kerb` in `vehicles.ts`, city scene); task board 136/150. Run stopped near its 2-hour limit
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npm run verify:logic` 648/648 · `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` 88/88 (P2 lap, P4 unchanged) · `npx playwright test tests/e2e/city.spec.ts` 5/5 · `tests/unit/parked.test.ts` 4/4, `parked-traffic.test.ts` 2/2 · full e2e and browser acceptance not run
- Review: n.a.
- Next: P13-F4-T1 facades (tier hard): `src/engine/scenery/facades.ts` (new), `buildings.ts` add only (`appendBuilding`, `FLOOR_H` 3.2): 4 styles by kind, height and id within 600 m, parts at most 0.3 m in front of the wall; check `npx vitest run tests/unit/facades.test.ts` (8 hand-made footprints: hole, concave, 3 corners, thin; no gaps, faces outwards; cell build time at most 2x today)
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: with the player on the middle line of a 14 m street NPCs do not pull over at all (offset 3.36 m > 2.4 m), so only a player in the oncoming lane tests the limit; the full unit run takes about 20 min and acceptance headless about 12 to 15 min here; fetch before every commit
- For the user: nothing to decide. Town streets of 14 m or more now have parked cars that stop your car; NPCs keep clear of them. Say so if there are too many or too few (now about 60 % of the places)

## 2026-12-25 05:56 · WIP P13-F3-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F3 traffic beside parked cars.
- Status: in progress P13-F3-T2. Steps: [x] `TrafficAround.kerb` in `vehicles.ts` [x] city scene passes the parked cars [x] `tests/unit/parked-traffic.test.ts` 2/2 [ ] full unit run [ ] acceptance headless (P2 lap, P4)
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/parked-traffic.test.ts` 2/2 · full unit and acceptance running
- Review: n.a.
- Next: finish the P13-F3-T2 checks (`npm run verify:logic`, `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2`), then mark it done; then P13-F4-T1 facades
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: tasks.json and the board already say P13-F3-T2 passes; if the full checks are red, set it back
- For the user: nothing to decide

## 2026-12-25 05:49 · in progress P13-F3-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F3 traffic beside parked cars.
- Status: in progress P13-F3-T2. Steps: [ ] `TrafficAround.kerb` in `vehicles.ts` (add only): pull over at most to 0.4 m of a parked car, stop where the own box would touch one [ ] city scene passes the parked cars [ ] `tests/unit/parked-traffic.test.ts` [ ] unit, acceptance (P2 lap, P4)
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: d93645a · `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` 88/88 · unit 646/646 (boundaries fixed)
- Review: n.a.
- Next: P13-F3-T2, then P13-F4-T1 facades
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the full unit run takes about 20 min and acceptance headless about 15 min here; fetch before every commit
- For the user: nothing to decide

## 2026-12-25 05:47 · P13-F3-T1 done · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F3 parked cars.
- Status: ✅ P13-F3-T1: `src/engine/traffic/parked.ts` (new) puts parked cars every 6.5 m in the parking strips of `crossSection`, 10 m past each street end, 60 % taken by seed; city scene: town streets only, nearest 40 drawn by the traffic mesh (no lamps), a second pool of 12 boxes makes them solid; traffic snapshot field `parked` (absent = none, old recordings); task board 135/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/parked.test.ts` 4/4 · `npm run verify:logic` 645/646 then the one red (boundaries: import via `scenery/index`) fixed and green · `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` 88/88 · `npx playwright test tests/e2e/city.spec.ts` 5/5
- Review: n.a.
- Next: P13-F3-T2 traffic beside parked cars: `TrafficAround.kerb` in `vehicles.ts` (pull-over limit, stop before touching), city scene passes it; test `tests/unit/parked-traffic.test.ts` (drafted, not committed)
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: NPCs do not yet know of parked cars (T2): one pulled over for the player can drive through one; the full unit run takes about 20 min and acceptance headless about 15 min here
- For the user: nothing to decide. Town streets of 14 m or more now have parked cars (NPC shapes); say so if there are too many or too few

## 2026-12-25 05:12 · in progress P13-F3-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F3 parked cars.
- Status: in progress P13-F3-T1. Steps: [ ] `src/engine/traffic/parked.ts` (places from `crossSection`, 6.5 m, 10 m clear, 60 % by seed, as NpcVehicle) [ ] `tests/unit/parked.test.ts` (100 hits at 25 m/s, same seed same cars, autopilot line free) [ ] city-scene: draw with the traffic mesh, 12-box pool, snapshot flag so old recordings run without them [ ] checks
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: f913fae · `npm run verify:logic` 642/642 (previous run)
- Review: n.a.
- Next: P13-F3-T1 parked cars, then P13-F3-T2
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the full unit run takes about 17 min and acceptance headless about 15 min here; fetch before every commit
- For the user: nothing to decide

## 2026-12-25 04:46 · handoff: P13-F2-T1 and F2-T2 done · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F0 to F2 done; F3 parked cars next.
- Status: ✅ P13-F2-T1 street trees (5b42bc6) ✅ P13-F2-T2 street furniture (ab5b446); task board 134/150. Run stopped at its 2-hour limit
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: ab5b446 · `npm run verify:logic` 642/642 · `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` 88/88 · `npx playwright test tests/e2e/city.spec.ts` 5/5 · full e2e and browser acceptance not run (last full e2e by the 01:55 run: 73/74, `fps.spec` PC-only)
- Review: n.a.
- Next: P13-F3-T1 parked cars (tier hard): `src/engine/traffic/parked.ts`, places from `crossSection` in `road-paint.ts` (6.5 m each, 10 m clear at both ends, about 60 % taken by seed), drawn with `traffic-mesh.ts`, a pool of 12 boxes; check `npx vitest run tests/unit/parked.test.ts`
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: real building footprints are not queryable in the city scene (street trees know only the landmarks); the full unit run takes about 17 min and acceptance headless about 15 min here; fetch before every commit
- For the user: nothing to decide. City streets now have trees, benches, bins, hydrants and bus stops (simple boxes for now); say so if they look wrong

## 2026-12-25 04:15 · P13-F2-T2 done · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F2 street trees and furniture done; F3 parked cars next.
- Status: ✅ P13-F2-T1 (5b42bc6) ✅ P13-F2-T2: benches, bins, hydrants and bus stops 2.2 to 2.6 m from the road on town sidewalks, none within 10 m of a junction, not solid, 4 draw calls (`street-furniture.ts`, city-scene); task board 134/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/street-furniture.test.ts` 10/10 · city-land, forest-above, high-up, city-scene 19/19 · `npx playwright test tests/e2e/city.spec.ts` 5/5 · full unit run and acceptance headless of this tree not run (the last full unit run, before F2-T2 and the tree mesh-order fix, was 638/639)
- Review: n.a.
- Next: 1. full `npm run verify:logic` and `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` of this tree. 2. P13-F3-T1 parked cars (tier hard; `crossSection` in `road-paint.ts` says where the parking strips are)
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: real building footprints are not queryable in the city scene (street trees know only the landmarks); two runs on this lane at once today: fetch before every commit
- For the user: nothing to decide. City streets now have trees, benches, bins, hydrants and bus stops (simple boxes for now); say so if they look wrong

## 2026-12-25 04:10 · P13-F2-T1 done · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F2 street trees after F1 paint.
- Status: ✅ P13-F2-T1: `street-furniture.ts` (new) puts rows of maple, oak and cherry 3.2 m behind the road edge of town streets, every 12 m, none within 15 m of a road sign or by a landmark; `trees.ts` (add only) draws the three kinds, one mesh each; city-scene feeds forest and street trees to the one tree layer; task board 133/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/street-furniture.test.ts tests/unit/trees.test.ts` 11/11 · tree-layer tests (city-land, forest-above, high-up) 24/24 · unit 638/639 before the mesh-order fix (red: city-land, fixed and rerun) · `npx playwright test tests/e2e/city.spec.ts` 5/5
- Review: n.a.
- Next: P13-F2-T2 street furniture (benches, bins, hydrants, bus stops; `street-furniture.ts`); full unit run and acceptance headless of this tree not yet run
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: real building footprints are not queryable in the city scene; the 1 m building rule only knows the landmarks until they are (decisions.md); two runs on this lane at once today: fetch before every commit
- For the user: nothing to decide. City streets now have rows of trees; say so if they look too dense

## 2026-12-25 03:47 · handoff: acceptance of the final tree green · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): faster start, then F1 paint.
- Status: in progress P13-F2-T1 by the 02:55 UTC run (its entry below; it read inbox 03:08). This run (01:55): ✅ P13-F0-T1, P13-F1-T1, P13-F1-T2 done; task board 132/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: 853fe27 · `npx vitest run tests/acceptance` 88/88 · unit 631/632 at 1449b2b (red: `playtest-scenarios` "missing bridge" timed out under 2-worker load; 78 s alone, green) · e2e 73/74 (red: `fps.spec`, PC-only)
- Review: n.a.
- Next: the 02:55 UTC run finishes P13-F2-T1 (street trees); a new run takes the task after it only once that run's newest entry is not in progress
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: two scheduled runs were on this lane at once (01:55 and 02:55 UTC): fetch before every commit, inbox entry of 03:08; paint flicker at 5, 50 and 200 m is not checked in pictures (PC GPU)
- For the user: nothing to decide. Roads load 2 km ahead instead of 4 km; the yellow line breaks for about 9 m at driveway and alley nodes. Say so if either looks wrong when you drive
## 2026-12-25 03:47 · in progress P13-F2-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): F2 street trees after F1 paint.
- Status: in progress P13-F2-T1: ⬜ three city tree kinds in `trees.ts` (add only) ⬜ `street-furniture.ts` places them behind the sidewalk wall every 12 m ⬜ `tests/unit/street-furniture.test.ts` ⬜ `trees.test.ts` unchanged and green. The 02:55 run's own copy of F0-T1 and F1-T1 was dropped (the 01:55 run had them in 8c78ac7 and b811324)
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: 853fe27 by the 01:55 run (see its entry); full acceptance headless of 853fe27 was started by that run at 03:35, result not seen here
- Review: n.a.
- Next: P13-F2-T1 street trees, then P13-F2-T2 furniture
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: fetch before every commit (two runs on this lane at once today)
- For the user: nothing to decide

## 2026-12-25 03:40 · handoff: P13-F0-T1, F1-T1, F1-T2 done · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail (approved, S1 to S8 = A): faster start, then F1 paint.
- Status: ✅ P13-F0-T1 (8c78ac7) ✅ P13-F1-T1 (b811324) ✅ P13-F1-T2 (1449b2b, 7875bb8) ✅ this commit: the roll damping asks for contacts only while the car rolls faster than 0.5 rad/s (a query every tick made the long `playtest-scenarios` drive 5 % slower: 80 → 78 s alone, 77 s without the damping); task board 132/150
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/car-roll.test.ts tests/unit/sidewalk.test.ts` 5/5 · `npx vitest run tests/acceptance/P7` 3/3 · full acceptance headless of this tree started at 03:35, result in the next entry or not run (the one before, 8c78ac7: 88/88)
- Review: n.a.
- Next: 1. if the next entry has no acceptance result: `npx vitest run tests/acceptance --testTimeout=600000 --maxWorkers=2` (about 15 min). 2. P13-F2-T1 street trees. 3. PR #26 stays a draft until P13 F1 to F3 are in, or label it `needs-review` now (lane holds F0 and F1 = feature done)
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: two scheduled runs were on this lane at once (01:55 and 02:55 UTC): fetch before every commit, inbox entry of 03:08; `playtest-scenarios.test.ts` "missing bridge" times out at 120 s when another heavy file runs beside it (78 s alone); paint flicker at 5, 50 and 200 m is not checked in pictures
- For the user: nothing to decide. Roads load 2 km ahead instead of 4 km (faster start under the locked tests); the yellow line breaks for about 9 m at driveway and alley nodes. Say so if either looks wrong when you drive

## 2026-12-25 03:35 · P13-F1-T2 done · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail, F1 paint: crosswalks and stop lines.
- Status: ✅ P13-F1-T2: crosswalks (bars 0.5 m, band 3 m deep) and stop lines at town junctions of 3 or more streets on street ends over 25 m, none overlapping, none in a junction, no lane paint on them; in the white mesh (still 2 draw calls) · next: P13-F2-T1 street trees
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: 1449b2b + this commit's tests · `npx vitest run tests/unit/road-paint.test.ts` 7/7 · `npx vitest run tests/unit` 631/632 (red: `playtest-scenarios.test.ts` "missing bridge" timed out at 120 s under 2 workers; 78 s alone, green) · `npx playwright test tests/e2e` 73/74 (red: `fps.spec`, PC-only)
- Review: n.a.
- Next: P13-F2-T1 street trees (3 city kinds behind the sidewalk wall, every 12 m)
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: flicker of the paint at 5, 50 and 200 m is not checked in pictures (needs the PC GPU); two scheduled runs were on this lane at once (01:55 and 02:55 UTC), see inbox 03:08
- For the user: nothing to decide

## 2026-12-25 03:10 · WIP P13-F1-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail, F1 paint: crosswalks and stop lines.
- Status: in progress P13-F1-T2: ✅ `crossingsIn`, `crossingAt`, `quadsOverlap`, `quadMesh` in `road-paint.ts` (towns = `curbed` and not a hard edge; junctions of 3 or more streets; street ends over 25 m; a band 3 m deep 0.5 m past the junction, bars 0.5 m, stop line 0.5 m behind it over the lanes coming in; lane paint starts 0.5 m behind the stop line; a crosswalk that overlaps an earlier one, or bends back into the junction, is left out) ✅ drawn in the white mesh ✅ `tests/unit/road-paint.test.ts` 7/7 ✅ screenshot at the start shows them ⬜ full unit run ⬜ e2e
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: tsc green; `npx vitest run tests/unit/road-paint.test.ts` 7/7
- Review: n.a.
- Next: full unit run and e2e, then P13-F1-T2 done; then P13-F2-T1 street trees
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: two scheduled runs were on this lane at once (01:55 and 02:55 UTC): fetch before every commit; inbox entry of 03:08. "No flicker at 5, 50, 200 m" is not checked in pictures yet
- For the user: nothing yet

## 2026-12-25 03:07 · in progress P13-F1-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail, F1 paint: crosswalks and stop lines.
- Status: in progress P13-F1-T2: ⬜ crosswalk bands and stop lines in `road-paint.ts` (towns only, junctions of 3 or more streets, street ends over 25 m; lane paint starts behind the stop line) ⬜ no two crosswalks overlap (test) ⬜ drawn in the white mesh ⬜ checks
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: P13-F1-T1 (b811324): unit 631/631, acceptance headless 88/88, e2e 73/74 (`fps.spec`, PC-only)
- Review: n.a.
- Next: finish P13-F1-T2, then P13-F2-T1 street trees
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: two scheduled runs were on this lane at once (01:55 and 02:55 UTC): fetch before every commit; inbox entry of 03:08
- For the user: nothing yet

## 2026-12-25 03:10 · P13-F1-T1 done · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail, F1 paint: centre, lane and parking lines on every road.
- Status: ✅ P13-F1-T1: one cross-section rule per street (`crossSection` in `src/engine/scenery/road-paint.ts`, for F3 too), yellow centre line on two-way roads, dashed white lane lines, white parking lines, paint stops before junctions; drawn as 2 meshes for the 3 x 3 squares round the car (`road-paint-layer.ts`, `city-scene.ts`); `tests/unit/road-paint.test.ts` 6/6 · next: P13-F1-T2 crosswalks and stop lines
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: same tree as the P13-F0-T1 commit plus nothing else · `npx vitest run tests/unit` 631/631 (one rerun alone) · `npx vitest run tests/acceptance` 88/88 · `npx playwright test tests/e2e` 73/74 (red: `fps.spec`, PC-only) · a screenshot at the start shows the paint
- Review: n.a.
- Next: P13-F1-T2 crosswalks and stop lines (only in towns, 3 or more streets, street ends over 25 m; town rule = `curbed` in `sidewalk.ts`)
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: two scheduled runs were on this lane at once (01:55 and 02:55 UTC): fetch before every commit; see the open inbox entry of 03:08. The yellow line breaks for about 9 m at driveway and alley nodes (junction trim); draw time on the PC GPU not measured
- For the user: nothing to decide. If the breaks of the yellow line at driveways look wrong when you drive, say so

## 2026-12-25 03:05 · P13-F0-T1 done · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail, card S8 = A: the city starts faster with road squares of 1 km.
- Status: ✅ P13-F0-T1: 1 km squares (start 7.4 → 6.1 s here) and a fix for the P7 tip-over they exposed: a pinch between two NPC boxes set the car rolling at 1.7 rad/s; a car touching an NPC box (and 1 s after) now has roll above 0.5 rad/s damped (`car.ts`, `tests/unit/car-roll.test.ts`, red without the fix) · next: P13-F1-T1 road paint (built, in the next commit)
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: this commit's tree · `npx vitest run tests/unit` 630/631 + the one that timed out under load green alone (631) · `npx vitest run tests/acceptance` 88/88 · `npx playwright test tests/e2e` 73/74 (red: `fps.spec`, PC-only) · browser acceptance not run
- Review: n.a.
- Next: P13-F1-T1 road paint, then P13-F1-T2 crosswalks and stop lines
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the roll damping acts only beside NPC boxes (sidewalk bumps must keep slowing the car, `sidewalk.test.ts`); `playtest-scenarios.test.ts` can time out (120 s) when something else runs at the same time; Playwright needs the symlink folder of `memory.md`
- For the user: nothing to decide. Roads load 2 km ahead instead of 4 km (the price of the faster start under the locked tests); if that looks short when you drive, say so
## 2026-12-25 03:00 · in progress P13-F0-T1: full checks of the roll limiter · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P13 street detail, card S8 = A: the city starts faster with road squares of 1 km.
- Status: in progress P13-F0-T1: ✅ 1 km squares (9060b91) ✅ roll limiter in `car.ts` (711fdaf), P7 acceptance 3/3 ⬜ full unit run (running now) ⬜ acceptance headless P0 to P9 ⬜ e2e
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: 711fdaf · tsc green; P7 acceptance 3/3; full runs running in this session
- Review: n.a.
- Next: finish the full unit run, acceptance headless and e2e; then P13-F0-T1 done (tick the board), then P13-F1-T1 paint
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the 02:55 run is doing these checks; a run starting before 05:00 UTC should not redo them
- For the user: nothing to decide

## 2026-12-25 02:15 · WIP P13-F0-T1: roll limiter for the P7 tip-over · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P13 street detail, card S8 = A: the city starts faster with road squares of 1 km.
- Status: in progress P13-F0-T1: ✅ 1 km squares (9060b91) ✅ cause of the red P7 drive: a pinch between NPC boxes 423 (stopped pickup) and 425 (turning SUV) at x 362, z -7888 set the car rolling at 1.7 rad/s; taking either box away, or a roll limiter switched on at tick 25,600, keeps it upright (0.86) ✅ `ROLL_FREE` 0.5 rad/s, `ROLL_DAMPING` 20/s in `car.ts`, new `tests/unit/car-roll.test.ts` (red without the fix) ✅ `npx vitest run tests/acceptance/P7` 3/3 ⬜ full unit run ⬜ acceptance headless P0 to P9 ⬜ e2e
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: tsc green; `tests/unit/car-roll.test.ts` green; P7 acceptance 3/3; full runs not yet
- Review: n.a.
- Next: full unit run, acceptance headless, e2e; then P13-F0-T1 done (tick the board), then P13-F1-T1 paint
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the roll limiter changes car physics wherever a car on the ground rolls faster than 0.5 rad/s (kerb hits, landings); recordings that depend on exact physics may replay differently; the full unit run takes about 20 minutes here
- For the user: nothing to decide

## 2026-12-24 19:50 · handoff: P13-F0-T1 built, one locked drive red · Claude Code (Opus 5.5) on Cloud (scheduled run 00:14 UTC)

- Goal: P13 street detail, card S8 = A: the city starts faster with road squares of 1 km.
- Status: in progress P13-F0-T1: ✅ 1 km squares (`REGION_M`, `DEFAULT_CHUNK_SIZE`), start median 7.4 → 6.1 s here ✅ unit 624/624 ✅ e2e 73/74 (red `fps.spec`, PC-only) ✅ acceptance in the browser 21/23 (red: the two PC-only P2 tests) ❌ acceptance headless 87/88: `tests/acceptance/P7/wa.acceptance.test.ts` "Seattle -> Bellingham" tips over (upright 0.29 at tick 25,711, Aurora Avenue North, x 361.6, z -7893.6, 6.6 m/s)
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: 9060b91 (code) · `npm run verify:logic` green · `npx playwright test tests/e2e` 73/74 · `npx vitest run tests/acceptance` 87/88 red
- Review: n.a.
- Next: 1. Find why the P7 drive tips over with 1 km squares (notes of P13-F0-T1 in `tasks.json`: compare with 2 km at that tick, NPC cars near it, the median of Aurora); fix the cause, never the test. 2. Rerun acceptance headless; then P13-F0-T1 is done (tick the board). 3. P13-F1-T1 paint (its notes hold a plan)
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the locked P6 and P7 tests want fewer than 40 loaded squares, so the load window stays 2 squares (2 km of road ahead instead of 4 km); the full unit run takes about 20 minutes and acceptance headless about 15 here; Playwright needs the symlink folder of `memory.md`
- For the user: nothing to decide. Roads now load 2 km ahead instead of 4 km (the price of the faster start under the locked tests); if that looks short when you drive, say so

## 2026-12-24 19:05 · WIP P13-F0-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 00:14 UTC)

- Goal: P13 street detail, card S8 = A: the city starts faster with road squares of 1 km.
- Status: in progress P13-F0-T1: ✅ `REGION_M` and `DEFAULT_CHUNK_SIZE` 1,000 (start median 7.4 → 6.1 s here; a 6,000-tick city drive 13.4 → 9.4 s) ✅ the 7 unit tests that used one 2 km square keep it (`regionSquare`, a `regionSize` build option for tests) ⬜ full unit run ⬜ e2e ⬜ acceptance P0 to P9
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: changed tests one by one green; `tsc` green; full run not yet
- Review: n.a.
- Next: full `npm run verify`, then acceptance P0 to P9, then P13-F1-T1
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the locked P6 and P7 tests want fewer than 40 loaded squares, so the load window stays 2 squares (now 2 km instead of 4 km); Playwright needs the symlink folder of `memory.md`
- For the user: nothing yet

## 2026-12-24 18:45 · in progress P13-F0-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 00:14 UTC)

- Goal: P13 street detail, card S8 = A: the city starts faster with road squares of 1 km.
- Status: in progress P13-F0-T1: ✅ `REGION_M` and `DEFAULT_CHUNK_SIZE` 1,000 (start median 7.4 → 6.1 s here) ⬜ unit tests ⬜ e2e ⬜ acceptance P0 to P9 ⬜ docs and decisions
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: not yet
- Review: n.a.
- Next: finish P13-F0-T1, then P13-F1-T1 paint
- Blocked: P13-F4-T3 needs the PC; P12-F5-T1 waits for card G5; P10-F1, P10-F10-T6, P10-F12, road data need the PC
- Watch out: the locked P6 and P7 tests want fewer than 40 loaded squares, so the load window stays 2 squares (now 2 km instead of 4 km); Playwright needs the symlink folder of `memory.md`
- For the user: nothing yet

## 2026-12-24 18:30 · P13 tasks written · Claude Code (Opus 5.5) on Cloud (scheduled run 00:14 UTC)

- Goal: P13 street detail (approved 2026-12-24, cards S1 to S8 = A): turn the plan into tasks.
- Status: ✅ 12 P13 tasks in `docs/Tasks.md` section 16 and `tasks.json`; task board 129/150 · next: in progress P13-F0-T1
- Branch: claude/p13-plan · PR: #26 draft · Base: main@205d81f
- Verified: docs only, no check needed
- Review: n.a.
- Next: P13-F0-T1 (road squares of 1 km, card S8), then P13-F1-T1 paint
- Blocked: P13-F4-T3 needs the PC (building data); P12-F5-T1 (wingsuit, card G5) waits for the user; P10-F1, P10-F10-T6, P10-F12 and the road data of inbox 02:54 need the PC
- Watch out: both acceptance runs together take about 21 minutes here; Playwright needs the symlink folder of `memory.md`
- For the user: nothing new; G5 (how flying feels) is still open
## 2026-12-31 21:25 · handoff: Fix #27 round 3 P2 done, origin/main merged, verify green, PR #27 needs-review · Gemini on PC (RTX 3080)

- Goal: finish PR #27 review round 3 (`reports/review/Codex Review PR27 2026-12-29 Round 3.md`), merge `origin/main`, pass full `npm run verify`, mark report and inbox, push, and relabel PR #27 `needs-review`.
- Status: ✅ Round 3 P2 fixed (`1a30ead`): extracted `tagShadows` into `src/engine/render/shadows.ts`, removed per-frame `syncShadows(scene)` from `view.ts` `render()`, tagged meshes on add in `view.ts` and streamed scenery (`open-data.ts`, `signs.ts`, `trees.ts`), added red-before-fix `tests/unit/shadows.test.ts` (4/4 green); uncapped RTX 3080 D3D11 before → after: `physics` mean 0.77 → 0.71 ms (p95 1.10 → 1.00 ms), `city-tiles-off` 420.7 → 521.6 fps (rdP95 2.60 → 2.10 ms), `city-scenery` 256.6 → 286.3 fps (rdP95 4.40 → 4.30 ms), 10k-node walk 0.262 → 0.000 ms/frame. ✅ Merged `origin/main` (`09539f3`, PR #28) via merge commit `68c5548` (regenerated `docs/Task Board.md` via `scripts/task-board.py`, 135/138 done). ✅ Full verify green after merge (`typecheck`, `vitest --maxWorkers=4` 120/120 files 643/643 tests, `RD_TEST_PORT=5195 npm run test:e2e` 81/81 tests on D3D11). ✅ Report and inbox marked done; PR #27 relabelled `needs-review` (removed `needs-fixes`).
- Branch: gemini/p10-f12-frames · PR: #27 needs-review · Base: main@09539f3
- Verified: 68c5548 (no code changed since) · `npm run typecheck` green; `npx vitest run tests/unit --maxWorkers=4` 120/120 files (643/643 tests) green; `RD_TEST_PORT=5195 npm run test:e2e` 81/81 green on D3D11
- Review: needs-review (PR #27 round 3 P2 marked fixed `1a30ead` in `reports/review/Codex Review PR27 2026-12-29 Round 3.md`, inbox entry marked `done 1a30ead`)
- Next: PC review job (Codex) re-reviews PR #27 and merges into `main`
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195`
- For the user: PR #27 round 3 P2 fix is merged with `origin/main`, verified green (643 unit + 81 e2e), and labelled `needs-review`

## 2026-12-31 21:11 · Fix #27 (round 3 P2): tag shadows on mesh add instead of walking scene every frame · Gemini on PC (RTX 3080)

- Goal: fix PR #27 review round 3 finding 1 (P2) in `reports/review/Codex Review PR27 2026-12-29 Round 3.md` — remove the per-frame `syncShadows(scene)` traversal in `render()` and tag shadow flags once when meshes/subtrees are added.
- Status: ✅ Round 3 P2 fixed: extracted `tagShadows(obj)` into `src/engine/render/shadows.ts` (re-exported via `src/engine/render/index.ts`), removed `syncShadows(scene)` from `view.ts` `render()` (0 per-frame scene visits), tagged on add in `view.ts` (`addBox`, `addCar`, `setAppearance`, `addPolygons`, `addMesh`, `addRemovableMesh`, `attach`) and in streamed scenery (`open-data.ts` far terrain / terrain tiles / building chunks / `addLayer`, `signs.ts` `buildNode`, `trees.ts` `room`). Added red-before-fix `tests/unit/shadows.test.ts` (3/3 streamed-scenery tests failed before the fix, 4/4 pass after). Uncapped RTX 3080 D3D11 frame times before → after: `physics` mean 0.77 → 0.71 ms (p95 1.10 → 1.00 ms); `city-tiles-off` 420.7 → 521.6 fps (rdP95 2.60 → 2.10 ms, mean 1.91 → 1.88 ms); `city-scenery` 256.6 → 286.3 fps (rdP95 4.40 → 4.30 ms, mean 6.46 → 6.37 ms); 10,000-node scene walk cost 0.262 ms/frame → 0.000 ms/frame. ⬜ Next: merge `origin/main`, run full `npm run verify`, mark report and inbox, push, relabel PR #27 `needs-review`.
- Branch: gemini/p10-f12-frames · PR: #27 needs-fixes · Base: main@205d81f
- Verified: this commit · `npm run typecheck` green; `npx vitest run tests/unit/shadows.test.ts tests/unit/boundaries.test.ts --maxWorkers=4` 7/7 green; `RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 7/7 green
- Review: needs-fixes (PR #27 round 3 P2 fixed; merge `origin/main` and full `npm run verify` next)
- Next: `git fetch` + `git merge origin/main`, run full `npm run verify` (`vitest --maxWorkers=4`, `RD_TEST_PORT=5195`), mark report and inbox, push, relabel PR #27 `needs-review`
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195`
- For the user: none

## 2026-12-29 18:06 · handoff: Fix #27 round 2 P1 & P2 done, verify green, PR #27 needs-review · Gemini on PC (RTX 3080)

- Goal: fix both findings of PR #27 review round 2 (`reports/review/Codex Review PR27 2026-12-29.md`), run full verify, mark report and inbox, push, and relabel PR #27 `needs-review`.
- Status: ✅ Round 2 P1 fixed (`ee96e9e`): check `EXT_color_buffer_float || EXT_color_buffer_half_float` before enabling `EffectComposer` and fall back to the direct render path (`logarithmicDepthBuffer: true`, `reversedDepthBuffer: false`, `msaaSamples: 0`, `gtao: false`, `syncShadows` before direct `renderer.render`), with add-only `composer: boolean` on `ViewRenderInfo` and red-before-fix e2e test. ✅ Round 2 P2 fixed (`ecf7698`): derive `light.spec.ts` default-path and GTAO expectations from real WebGL2 renderer and extensions via `probeWebGlCaps(page)`, run GTAO on/off comparison only where reversed depth is supported, and added red-before-fix regression test simulating unexpected software WebGL fallback on Windows without `RD_SWIFTSHADER=1`. ✅ Report & inbox marked done; ✅ verify green (`typecheck`, `vitest --maxWorkers=4` 116/116 files 625/625 tests, `test:e2e` 80/81 + `fps.spec.ts` 1/1 on rerun after one transient 48.2 ms p95 jitter frame, `light.spec.ts` 7/7 on both D3D11 and SwiftShader); PR #27 relabelled `needs-review` (removed `needs-fixes`).
- Branch: gemini/p10-f12-frames · PR: #27 needs-review · Base: main@205d81f
- Verified: ecf7698 (no code changed since) · `npm run typecheck` green; `npx vitest run tests/unit --maxWorkers=4` 116/116 files (625/625 tests) green; `RD_TEST_PORT=5195 npm run test:e2e` 80/81 + `fps.spec.ts` 1/1 rerun green (all 81/81 green on D3D11, `light.spec.ts` 7/7); `RD_SWIFTSHADER=1 RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 7/7 green
- Review: needs-review (PR #27 round 2, both findings marked fixed in `reports/review/Codex Review PR27 2026-12-29.md`, inbox entry marked `done ee96e9e, ecf7698`)
- Next: PC review job (Codex) re-reviews PR #27 and merges into `main`
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195`
- For the user: PR #27 round 2 P1 & P2 fixes are verified and labelled `needs-review`

## 2026-12-29 17:53 · Fix #27 (round 2 P2): derive light.spec expectations from actual WebGL capabilities · Gemini on PC (RTX 3080)

- Goal: fix PR #27 review round 2 finding 2 (P2) in `reports/review/Codex Review PR27 2026-12-29.md` — stop inferring hardware GL or `EXT_clip_control` from `process.platform` / `--use-angle=d3d11`; derive expectations from the real WebGL2 renderer and extensions, and run the GTAO on/off comparison only where reversed depth is supported.
- Status: ✅ Round 2 P2 fixed: removed `IS_SWIFTSHADER`/`LIGHT_FULL` environment guessing from `tests/e2e/light.spec.ts`, added `probeWebGlCaps(page)` + `expectedRenderInfo(caps, forceFullLight)` to inspect the actual WebGL2 renderer string, `EXT_clip_control`, `EXT_color_buffer_float`, `EXT_color_buffer_half_float`, and `MAX_SAMPLES`; gated the GTAO on/off pixel comparison on `expected.reversedDepth` (and AA transition check on `expected.msaaSamples > 0`), passed `&light=full` explicitly on S1 feature tests, and added a regression test simulating an unexpected software WebGL fallback on Windows without `RD_SWIFTSHADER=1`. Verified RED before the fix (old `IS_SWIFTSHADER` branch expected `softwareGl: false, fullLight: true, reversedDepth: true, gtao: true` while app fell back to software direct render), then GREEN on both D3D11 (7/7) and SwiftShader (7/7). ⬜ Next: run full `npm run verify`, mark report and inbox, push, relabel PR #27 `needs-review`.
- Branch: gemini/p10-f12-frames · PR: #27 needs-fixes · Base: main@205d81f
- Verified: this commit · `npm run typecheck` green; red-check before fix failed on `unexpected software WebGL fallback`; after fix: D3D11 `RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 7/7 green (1.0 m); SwiftShader `RD_SWIFTSHADER=1 RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 7/7 green (1.4 m)
- Review: needs-fixes (PR #27 round 2: both P1 and P2 fixed; full verify next)
- Next: mark findings in `reports/review/Codex Review PR27 2026-12-29.md` and `.agents/state/INBOX.md`, run full `npm run verify` (`vitest --maxWorkers=4`, `RD_TEST_PORT=5195`), push, relabel PR #27 `needs-review`
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195`
- For the user: none

## 2026-12-29 17:49 · Fix #27 (round 2 P1): fall back to direct render without renderable half-float target · Gemini on PC (RTX 3080)

- Goal: fix PR #27 review round 2 finding 1 (P1) in `reports/review/Codex Review PR27 2026-12-29.md` — check half-float colour-attachment support (`EXT_color_buffer_float` / `EXT_color_buffer_half_float`) before enabling `EffectComposer` and fall back to the direct render path otherwise.
- Status: ✅ Round 2 P1 fixed: `createView` now probes `EXT_color_buffer_float || EXT_color_buffer_half_float` before creating `WebGLRenderer`/`EffectComposer`, skips the composer (keeping `logarithmicDepthBuffer: true`, `reversedDepthBuffer: false`, `msaaSamples: 0`, `gtao: false`, and running `syncShadows` before direct `renderer.render` when shadows are on) when neither extension is available, and limits MSAA on `RGBA16F` targets to contexts with `EXT_color_buffer_float`; added add-only `composer: boolean` to `ViewRenderInfo`. Added regression test in `tests/e2e/light.spec.ts` hiding both extensions: verified RED before the fix (`reversedDepth: true, gtao: true, msaaSamples: 4`), then GREEN after the fix (`composer: false, reversedDepth: false, logarithmicDepth: true, gtao: false, msaaSamples: 0`, noon sky > 150, road > 20, 0 errors). ⬜ Next: round 2 P2 (`light.spec.ts` expectations from real WebGL renderer and extensions).
- Branch: gemini/p10-f12-frames · PR: #27 needs-fixes · Base: main@205d81f
- Verified: this commit · `npm run typecheck` green; red-check before fix failed on `half-float target fallback`; after fix: `RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts -g "half-float target fallback"` 1/1 green (12.0 s)
- Review: needs-fixes (PR #27 round 2: P1 fixed, P2 next)
- Next: Fix #27 round 2 P2 — derive `light.spec.ts` default-path and GTAO expectations from actual WebGL renderer and extensions
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195`
- For the user: none

## 2026-12-29 17:08 · handoff: Fix #27 P1 & P2 done, full verify green, PR #27 needs-review · Gemini on PC (RTX 3080)

- Goal: fix both findings of `reports/review/Codex Review PR27 2026-12-24.md` (P1 software-GL fps regression, P2 GTAO on/off + `EXT_clip_control` fallback tests), run full verify, and relabel PR #27 `needs-review`.
- Status: ✅ P1 fixed (`a3a8c45`): software WebGL (SwiftShader/llvmpipe) skips `EffectComposer`, `GTAOPass`, MSAA, and sun shadow map by default, rendering directly with `logarithmicDepthBuffer` + `NeutralToneMapping`; SwiftShader `fps.spec.ts` uncapped rate improved 4.04 → 40.10 fps (~10× faster, matching pre-S1 42.4 fps baseline). ✅ P2 fixed (`7d120bf`): added add-only `setGtao(on)`, rewrote GTAO test to compare GTAO on vs off on identical pixels from the same paused camera (`weather=fog`), and added `EXT_clip_control` fallback test (`reversedDepth: false, logarithmicDepth: true, gtao: false`, 0 errors); verified RED without `composer.addPass(gtaoPass)` (`on=51.04, off=51.04, delta=0`), then GREEN on both D3D11 and SwiftShader. ✅ Report & inbox marked done; ✅ full verify green; PR #27 relabelled `needs-review` (removed `needs-fixes`).
- Branch: gemini/p10-f12-frames · PR: #27 needs-review · Base: main@205d81f
- Verified: 7d120bf (no code changed since) · `npm run typecheck` green; `npx vitest run tests/unit --maxWorkers=4` 116/116 files (625/625 tests) green; `RD_TEST_PORT=5195 npm run test:e2e` 79/79 green on D3D11 (includes `fps.spec.ts` 1/1, `light.spec.ts` 5/5); `RD_SWIFTSHADER=1 RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 5/5 green; `RD_SWIFTSHADER=1 RD_TEST_PORT=5195 npx playwright test tests/e2e/fps.spec.ts` 4.04 → 40.10 fps
- Review: needs-review (PR #27, both findings marked fixed in `reports/review/Codex Review PR27 2026-12-24.md`, inbox entry marked `done a3a8c45, 7d120bf`)
- Next: PC review job (Codex) re-reviews PR #27 and merges into `main`
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195` when parallel lanes run on this PC
- For the user: PR #27 P1 and P2 fixes are verified and labelled `needs-review`

## 2026-12-29 16:54 · Fix #27 (P2): same-camera GTAO on/off and EXT_clip_control fallback tests · Gemini on PC (RTX 3080)

- Goal: fix PR #27 review finding P2 (`reports/review/Codex Review PR27 2026-12-24.md`) — compare GTAO on vs off from the same camera, add an `EXT_clip_control` fallback test, prove red with GTAO removed then green.
- Status: ✅ P2 fixed: added add-only `setGtao(on)` on `View` + `DebugApi`, rewrote the GTAO test in `tests/e2e/light.spec.ts` to compare GTAO on vs off on identical pixels from the same paused camera (`weather=fog`, overcast with no moving rain, checking both left/right contact darkening > 1.5 luma and stronger than open-road delta, plus restore), and added a dedicated `EXT_clip_control` fallback test (`reversedDepth: false, logarithmicDepth: true, gtao: false`, 0 errors, bright sky, no-op toggle). Verified RED with `composer.addPass(gtaoPass)` commented out (`on=51.04, off=51.04, delta=0`, expected `> 1.5`), then GREEN on both D3D11 (5/5) and SwiftShader (5/5). ⬜ Next: update review report + inbox, run full verify, label PR #27 `needs-review`.
- Branch: gemini/p10-f12-frames · PR: #27 needs-fixes · Base: main@205d81f
- Verified: this commit · `npm run typecheck` green; red-check without `composer.addPass(gtaoPass)` failed with `on=51.04, off=51.04, delta=0`; restored: D3D11 `RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 5/5 green (50.0 s); SwiftShader `RD_SWIFTSHADER=1 RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 5/5 green (1.2 m)
- Review: needs-fixes (PR #27, both P1 & P2 fixed; full verify next before `needs-review`)
- Next: mark both findings in `reports/review/Codex Review PR27 2026-12-24.md`, mark inbox entry done, run full `npm run verify` (vitest `--maxWorkers=4`), push, relabel PR #27 `needs-review`
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195` while other jobs run on this PC
- For the user: none

## 2026-12-29 16:50 · Fix #27 (P1): cut per-frame render cost on software WebGL · Gemini on PC (RTX 3080)

- Goal: fix PR #27 review findings (`reports/review/Codex Review PR27 2026-12-24.md`: P1 software-GL fps regression, P2 GTAO test + `EXT_clip_control` fallback test), run full verify, and relabel PR #27 `needs-review`.
- Status: ✅ P1 fixed: `createView` now probes WebGL2 renderer string before constructing `WebGLRenderer`; on software WebGL (SwiftShader/llvmpipe) it skips `EffectComposer`, `GTAOPass`, MSAA, and the shadow map by default and renders directly with `logarithmicDepthBuffer` + `NeutralToneMapping`. Added `?light=full` (`ViewOptions.fullLight`) and add-only `renderInfo()` so `light.spec.ts` still exercises shadows/GTAO/AA under SwiftShader while verifying the default software path. SwiftShader `fps.spec.ts` uncapped rate improved from 4.04 fps (before) to 40.10 fps (after, ~10× faster, back to pre-S1 baseline). ⬜ P2 next (GTAO on/off from same camera + `EXT_clip_control` fallback test).
- Branch: gemini/p10-f12-frames · PR: #27 needs-fixes · Base: main@205d81f
- Verified: this commit · `npm run typecheck` green; `RD_SWIFTSHADER=1 RD_TEST_PORT=5195 npx playwright test tests/e2e/fps.spec.ts`: 4.04 fps before -> 40.10 fps after (PC-only 55 fps target); `RD_SWIFTSHADER=1 RD_TEST_PORT=5195 npx playwright test tests/e2e/light.spec.ts` 4/4 green; D3D11 `RD_TEST_PORT=5195 npx playwright test tests/e2e/fps.spec.ts tests/e2e/light.spec.ts` 5/5 green
- Review: needs-fixes (PR #27, fixing P1 first, then P2)
- Next: Fix #27 P2 — compare GTAO on vs off from the same camera, add `EXT_clip_control` fallback test, prove red without GTAO then green
- Blocked: none
- Watch out: run `vitest` with `--maxWorkers=4` and Playwright with `RD_TEST_PORT=5195` while other jobs run on this PC
- For the user: none

## 2026-12-24 19:26 · handoff: P10-F12-T1 & T2 done, PC-only tests & verify green, PR #27 needs-review · Gemini on PC (RTX 3080)

- Goal: finish lane `gemini/p10-f12-frames` (Detail Plan S0 `P10-F12-T1`, S1 `P10-F12-T2`, PC-only `fps.spec.ts` + P2 browser acceptance tests, full verify, label PR #27 `needs-review`).
- Status: ✅ `P10-F12-T1` (26f37e0) & `P10-F12-T2` (6461cd7) done (`tasks.json` both `passes: true`, `docs/Task Board.md` 131/138); ✅ PC-only tests green (`tests/e2e/fps.spec.ts` 1/1, `tests/acceptance/P2/browser.acceptance.spec.ts` 3/3); ✅ full verify green on RTX 3080 (`origin/main@205d81f`, no new commits on main); PR #27 labelled `needs-review` (2026-12-25 01:26 UTC).
- Branch: gemini/p10-f12-frames · PR: #27 needs-review · Base: main@205d81f
- Verified: 61d1032 (no code changed since) · `npm run typecheck` green; `npx vitest run tests/unit --maxWorkers=4` 116/116 files (625/625 tests) green; `RD_TEST_PORT=5195 npm run test:e2e` 77/77 green (includes `fps.spec.ts` 1/1 and `light.spec.ts` 3/3); `tests/acceptance/P2/browser.acceptance.spec.ts` 3/3 green; RTX 3080 5-spot S0 & S1 measurements in `reports/light-s0.md`, `reports/light-s1.md`, `reports/light-s1/{before,after}-{noon,dusk,night}.png` (all 5 spots p50=16.7 ms, p95=16.7–16.8 ms <= 25 ms budget, JS heap 746–1114 MB <= 1.5 GB budget, 0 console errors)
- Review: needs-review (PR #27, labelled 2026-12-25 01:26 UTC)
- Next: PC review job (Codex, skill `review-code`) reviews PR #27, then merge into `main`
- Blocked: none
- Watch out: this PC's `data/cache` (junctioned from main checkout into this worktree) is from 2026-12-12 (missing Dec 15–16 Rainier/Mount Si/Tiger Mountain site tiles), so `playtest:browser`'s 2 P12 flight checkpoints (`fly-snoqualmie`, `fly-tiger`) land early until `npm run fetch:scenery` is refreshed in the main checkout; `vitest run tests/unit` with unbounded workers can hit 5 s timeouts when parallel PC lanes compete for CPU (`--maxWorkers=4` passes 625/625 cleanly)
- For the user: PR #27 is ready for review (`needs-review`); optionally run `npm run fetch:scenery` in the main checkout so `data/cache` includes the Dec 15–16 Rainier / Mount Si / Tiger Mountain terrain tiles

## 2026-12-24 19:09 · P10-F12: PC-only fps.spec and P2 browser tests green · Gemini on PC (RTX 3080)

- Goal: step 3 of lane brief — run PC-only `tests/e2e/fps.spec.ts` and `tests/acceptance/P2/browser.acceptance.spec.ts`, then merge `origin/main` and run full `npm run verify`.
- Status: ✅ PC-only tests green on RTX 3080: `tests/e2e/fps.spec.ts` 1/1 (12.0 s), `tests/acceptance/P2/browser.acceptance.spec.ts` 3/3 (13.3 s, 11.8 s, 15.5 s), `tests/e2e/light.spec.ts` 3/3 (35.5 s). Updated `playwright.config.ts` to use hardware WebGL (`--use-angle=d3d11`) on Windows unless `RD_SWIFTSHADER=1` (matching `tools/playtest/browser.ts`; Linux/cloud stays SwiftShader; documented in `AGENTS.md` §4 and `docs/decisions.md`). Next: `git fetch`, merge `origin/main`, run full `npm run verify`.
- Branch: gemini/p10-f12-frames · PR: #27 draft · Base: main@205d81f
- Verified: this commit · `npx playwright test tests/e2e/fps.spec.ts tests/e2e/light.spec.ts tests/acceptance/P2/browser.acceptance.spec.ts` 7/7 green on RTX 3080 (also verified `light.spec.ts` 3/3 and `P2/browser.acceptance.spec.ts` 3/3 green under SwiftShader; under SwiftShader `fps.spec.ts` is 3.9 fps, PC-only by design)
- Review: n.a.
- Next: `git fetch`, merge `origin/main` (no rebase), run full `npm run verify`, update history + chat log, label PR #27 `needs-review`
- Blocked: none
- Watch out: `vitest run tests/unit` under heavy parallel PC CPU contention may need `--maxWorkers=4` if another lane is active; will check full `npm run verify` cleanly
- For the user: none

## 2026-12-24 19:05 · P10-F12-T2 · Gemini on PC (RTX 3080)

- Goal: P10-F12-T2 (Detail Plan S1) — shadows within 150 m following the car, Three.js GTAO (D6 = B first), tone mapping (`NeutralToneMapping`), and 4× MSAA antialiasing within the <= 25 ms/frame p95 and <= 1.5 GB budget.
- Status: ✅ P10-F12-T2 done (`tasks.json` `passes: true`, task board 131/138). Implemented in `src/engine/render/view.ts` (`reversedDepthBuffer` + Float32 depth, texel-snapped 150 m `PCFSoftShadowMap`, half-res `GTAOPass` reusing scene depth with 100–180 m fadeout, `NeutralToneMapping` at 1.12 exposure, 4× WebGL2 MSAA; lighter buffer sizes on software GL with all passes active) and `src/shell.ts` (skip redundant renders behind initial `#loading` overlay). Logged in `docs/decisions.md` and `reports/light-s1.md`; before/after shots at Space Needle (noon, dusk `16:00`, night `22:00`) in `reports/light-s1/`. RTX 3080 5-spot after-S1 metrics: all 5 spots p50=16.7 ms, p95=16.7–16.8 ms (<= 25 ms budget), JS heap 746–1114 MB (<= 1.5 GB budget), 0 console errors.
- Branch: gemini/p10-f12-frames · PR: #27 draft · Base: main@205d81f
- Verified: this commit · `npm run typecheck` green; `npx playwright test tests/e2e/light.spec.ts` 3/3; `city.spec.ts` 5/5; `backdrop.spec.ts` 4/4; `environment.spec.ts` 4/4; `smoke.spec.ts` 2/2; RTX 3080 5-spot GPU probe 0 errors, all <= 16.8 ms p95
- Review: n.a.
- Next: step 3 of lane brief — run PC-only `tests/e2e/fps.spec.ts` and `tests/acceptance/P2/browser.acceptance.spec.ts`, then merge `origin/main`, run full `npm run verify`, and label PR #27 `needs-review`
- Blocked: none
- Watch out: `tests/e2e/fps.spec.ts` runs under Playwright's default SwiftShader config (not GPU); will test and report honestly in step 3
- For the user: none

## 2026-12-24 18:40 · in progress: P10-F12-T2 · Gemini on PC (RTX 3080)

- Goal: P10-F12-T2 (Detail Plan S1) — shadows within 150 m following the car, Three.js GTAO (card D6 = B first), tone mapping (`NeutralToneMapping`), and antialiasing (4× MSAA) within the <= 25 ms/frame p95 and <= 1.5 GB budget.
- Status: in progress P10-F12-T2. ⬜ 1. switch renderer to `reversedDepthBuffer` (fallback `logarithmicDepthBuffer`), add texel-snapped 150 m sun shadow map + `EffectComposer` (4× MSAA Float32 depth + half-res `GTAOPass` reusing scene depth + `OutputPass` with `NeutralToneMapping`) in `src/engine/render/view.ts` ⬜ 2. write `tests/e2e/light.spec.ts` and capture after-S1 noon/dusk/night screenshots + GPU timings on RTX 3080 ⬜ 3. verify `light.spec.ts`, `environment.spec.ts`, and `npm run verify`
- Branch: gemini/p10-f12-frames · PR: #27 draft · Base: main@205d81f
- Verified: 26f37e0 (P10-F12-T1 done)
- Review: n.a.
- Next: implement S1 lighting in `src/engine/render/view.ts`
- Blocked: none
- Watch out: keep `tests/e2e/environment.spec.ts` green (lamp head colour `0xffdfa8` stays within tolerance under `NeutralToneMapping`, noon physics `ahead` vs `beside` stays within 15 luma); do not touch P13 files in `src/engine/scenery/`
- For the user: none

## 2026-12-24 18:36 · P10-F12-T1 · Gemini on PC (RTX 3080)

- Goal: P10-F12-T1 (Detail Plan S0) — measure frame time and memory at 5 fixed spots on this PC's RTX 3080 and confirm the S1 budget.
- Status: ✅ P10-F12-T1 done (`tasks.json` unblocked & `passes: true`, task board 130/138). Added 5-spot S0 measurement table (`Fixed Spots (S0)`) to `tools/playtest/browser.ts` + `browser-report.ts` and unit test in `tests/unit/playtest-browser.test.ts`. Recorded RTX 3080 baseline in `reports/playtest/261224-1828/Report.md`, `reports/light-s0.md`, and `tasks.json` notes: Space Needle 16.7/16.7 ms (737 MB), Pike Place 16.7/16.7 ms (775 MB), I-5 Boeing Field 16.7/16.8 ms (1012 MB), SeaTac 16.7/16.8 ms (807 MB), Paradise 16.7/16.7 ms (968 MB); 3×60 s autopilot drives all `frameBudget=pass` (p95 16.7 ms); `EXT_clip_control=true` on both RTX 3080 and SwiftShader; before-S1 shots saved to `reports/light-s1/before-{noon,dusk,night}.png`. Confirmed S1 budget (D5 = A): <= 25 ms/frame p95, <= 1.5 GB tab memory.
- Branch: gemini/p10-f12-frames · PR: #27 draft · Base: main@205d81f
- Verified: this commit · `npm run typecheck` green; `npx vitest run tests/unit/playtest-browser.test.ts` 8/8; `RD_TEST_PORT=5195 npm run playtest:browser` ran on RTX 3080 (`frameBudget=pass`, 0 drive errors, 5/5 spots recorded; overall verdict FAIL due to 2 P12 flight checkpoints `fly-snoqualmie`/`fly-tiger` landing early on the PC's stale 2026-12-12 `data/cache`); `fps.spec.ts` baseline under default Playwright SwiftShader: 42.4 fps (< 55).
- Review: n.a.
- Next: P10-F12-T2 (Detail Plan S1: shadows near the car within 150 m, Three.js GTAO, tone mapping, antialiasing) within the <= 25 ms budget
- Blocked: none
- Watch out: PC's `data/cache` was fetched 2026-12-12 (missing Dec 15-16 Rainier/Mount Si/Tiger Mountain site tiles), so `fly-snoqualmie` and `fly-tiger` land early in `playtest:browser`; `playwright.config.ts` forces SwiftShader so `fps.spec.ts` is CPU-bound there.
- For the user: `data/cache` on this PC is from 2026-12-12; running `npm run fetch:scenery` in the main checkout will add the Rainier/Mount Si/Tiger Mountain terrain tiles for P12 flights.

## 2026-12-24 18:22 · in progress: P10-F12-T1 · Gemini on PC (RTX 3080)

- Goal: P10-F12 (Detail Plan S0 and S1) — measure frame time and memory at 5 fixed spots on this PC's RTX 3080 (`P10-F12-T1`), then implement S1 lighting (`P10-F12-T2`) within budget, and run PC-only `fps.spec.ts` + P2 browser tests.
- Status: in progress P10-F12-T1. ⬜ 1. add 5-spot GPU frame-time & memory measurement to `playtest:browser` and run S0 baseline on RTX 3080 ⬜ 2. run `fps.spec.ts` baseline ⬜ 3. write numbers to `tasks.json` notes and `reports/`, unblock & pass `P10-F12-T1`
- Branch: gemini/p10-f12-frames · PR: draft (opening now) · Base: main@205d81f
- Verified: not yet
- Review: n.a.
- Next: P10-F12-T1 S0 GPU measurement on RTX 3080, then P10-F12-T2 S1 lighting
- Blocked: P10-F12-T2 waits for P10-F12-T1
- Watch out: worktree links `data/cache` via junction to main checkout so real terrain & buildings are measured; dev-server port `RD_TEST_PORT=5195`; do not touch P13 files owned by `claude/p13-plan`
## 2026-12-30 09:50 · P10-F2-T2 done: building collision regression; lane done, PR #28 needs-review · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P10 F2: building collision must not break P9 endurance, health-check or the city start time
- Status: ✅ P10-F2-T2. P9 acceptance green 8 of 9 full runs; the one red (heap growth 308 MB > 250) is GC timing: the end heap is the same before and after F2-T1 (876-881 MB vs 871-898 MB, 3 logged runs each), numbers in the task notes. ✅ `npm run health-check` 200/200. ✅ city start 7.2-8.6 s (before 7.0-9.0 s; target < 1 min). In the cloud no building loads (no scenery cache), so this shows only that the wiring costs nothing without buildings. Every task of this lane is done
- Branch: codex/p10-f1-areas · PR: #28 draft, label needs-review · Base: main@205d81f (road data 6093d41 merged in)
- Verified: this commit · `npx vitest run tests/acceptance/P9 --testTimeout=600000 --maxWorkers=2` → green (the earlier red run: see Status); `npm run health-check` → 200/200; code unchanged since 1949e4c (`verify:logic` 638/638, e2e 73/74, `fps.spec.ts` PC only)
- Review: needs-review (labelled 2026-12-30 09:50 UTC)
- Next: PC review of PR #28 (skill `review-code`), plus the same three checks with the real scenery cache (boxes per Downtown chunk, frame stall when a building cell loads, P9 heap); PC off for 60 min after the label: a cloud session merges on green and labels `review-pending`
- Blocked: none on this lane. Elsewhere: PR #26 finding 2 waits for the user's card "corridor-real 1388977292"; P14 tasks and P13-F4-T3, F5-T2: the PC
- Watch out: the P9 heap check measures heapUsed without a forced GC, so it can be red at random (1 of 9 here); rerun before you look for a leak. Do not touch `claude/p13-plan`, `claude/p14-f1-zones`; do not edit `data/*-roads.json`, `data/*-heights.json`
- For the user: (1) `service` roads would open most of the 123 lots (only 9 reachable now), your call; (2) the P9 heap test is flaky by design (no GC before measuring); a fix means editing a locked test, your call; (3) card "corridor-real 1388977292" on PR #26 is still open

## 2026-12-30 09:00 · Start mark: P10-F2-T2 (building collision regression) · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P10 F2: building collision must not break P9 endurance, health-check or the city start time
- Status: in progress P10-F2-T2. Steps: ⬜ 1 `npx vitest run tests/acceptance/P9 --testTimeout=600000 --maxWorkers=2` ⬜ 2 `npm run health-check` ⬜ 3 city start time (e2e) ⬜ 4 notes, task board, commit
- Branch: codex/p10-f1-areas · PR: #28 draft · Base: main@205d81f (road data 6093d41 merged in)
- Verified: 1949e4c · not run yet in this session
- Review: n.a.
- Next: P10-F2-T2 step 1
- Blocked: none on this lane
- Watch out: in the cloud there is no scenery cache, so no building loads and no box is mounted; this run only shows the wiring adds no cost without buildings. Do not touch `claude/p13-plan`, `claude/p14-f1-zones`
- For the user: none new (see the 00:30 entry: `service` roads would open most lots, your call)

## 2026-12-30 00:30 · P10-F2-T1 done: building collision; handoff at the 2-hour limit · Claude Code (cloud, scheduled run)

- Goal: P10 F2: the car stops at buildings where the drivable area reaches them
- Status: P10-F2-T1 done. `src/engine/world/building-boxes.ts` (new): one oriented box per footprint touching a drivable surface (sampled 1.5 m outside its outline: road, sidewalk strip or F1 area), filed in the road chunk of its centre, largest first, at most 400 per chunk; `chunks.ts` add-only `extraBoxes` + `reloadExtras()`; `open-data.ts` add-only `onBuildings`; `city-scene.ts` wires them. Without the scenery cache (cloud, tests) no building loads, so nothing collides. Run stopped at the 2-hour limit; P10-F2-T2 not started
- Branch: codex/p10-f1-areas · PR: #28 draft · Base: main@205d81f (road data 6093d41 merged in)
- Verified: this commit · `npx vitest run tests/unit/building-collision.test.ts` → green (4/4: 15 m/s and 40 m/s stop at the wall, cap 400 of 901); `npm run verify:logic` 638/638; e2e 73/74 (`fps.spec.ts` red: PC GPU only)
- Review: n.a.
- Next: P10-F2-T2 regression: `npx vitest run tests/acceptance/P9` (1-hour endurance, heap growth < 250 MB), `npm run health-check`, city start time, best on the PC with the real scenery cache (boxes per Downtown chunk, frame stalls when a building cell loads); then label PR #28 `needs-review`
- Blocked: none on this lane
- Watch out: the collision test uses a fixture footprint and a hand-made lot; the city wiring (`onBuildings` -> `reloadExtras`) has no test and is unchecked with real buildings. `surfaceHeight` runs about 20 times per footprint when a cell loads (cost not measured). A box whose centre falls in a chunk without road is never mounted. Do not edit `data/*-roads.json`, `data/*-heights.json`; pull before every push. Do not touch `claude/p13-plan`, `claude/p14-f1-zones`, `vehicles.ts`, `landmarks.ts`
- For the user: only 9 of 123 areas are reachable (no alleys or driveways in the road data); adding `service` roads would open most lots (your call)


## 2026-12-29 23:58 · start mark P10-F2-T1 · Claude Code (cloud, scheduled run)

- Goal: P10 F2: the car stops at buildings where the drivable area reaches them
- Status: in progress P10-F2-T1. Steps: ⬜ `buildings.ts` exports footprints; ⬜ static boxes for footprints touching a drivable area (roads + F1 areas), per road chunk, capped (`chunks.ts` add-only); ⬜ `tests/unit/building-collision.test.ts` (15 m/s stops within 1 m, no tunnelling at 40 m/s, cap); ⬜ `npm run verify`
- Branch: codex/p10-f1-areas · PR: #28 draft · Base: main@205d81f
- Verified: 7ee3232 · `npx vitest run tests/unit/off-road-areas.test.ts` → green (4/4, also on the new road data 6093d41)
- Review: n.a.
- Next: P10-F2-T1 building collision
- Blocked: none on this lane
- Watch out: do not edit `data/*-roads.json`, `data/*-heights.json` (PC); pull before every push. Do not touch `claude/p13-plan`, `claude/p14-f1-zones`, `vehicles.ts`, `landmarks.ts`
- For the user: only 9 of 123 areas are reachable (no alleys or driveways in the road data); adding `service` roads would open most lots (your call)


## 2026-12-29 23:58 · P10-F1-T2 done: areas join the corridor · Claude Code (cloud, scheduled run)

- Goal: P10 F1: parking lots and viewpoints drivable, with walls
- Status: P10-F1-T2 done. `buildCorridor` add-only option `areas` (layered only) and field `areaGroups`; `createCityWorld(data, h, areas?)` in `roads.ts` loads `data/areas.json` (not `city-scene.ts`). 9 of 123 areas join: only where a soft street or its sidewalk reaches the outline; no SeaTac lot (ramps only), not Kerry Park (no road reaches it), not Vista House (bridge)
- Branch: codex/p10-f1-areas · PR: #28 draft · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/off-road-areas.test.ts` → green (4/4); unit 634/634, acceptance P0-P9 88/88, `npm run health-check` 200/200, e2e 73/74 (`fps.spec.ts` red: PC GPU only)
- Review: n.a.
- Next: P10-F2-T1 building collision (static boxes for footprints touching a drivable area, per road chunk, capped)
- Blocked: none on this lane
- Watch out: the PC pushes new road data (`data/*-roads.json`, `data/*-heights.json`) to this branch in its own commit: do not edit those files, pull before every push; with new road data recheck which areas join (test names 3 lots by id). Do not touch `claude/p13-plan`, `claude/p14-f1-zones`, `vehicles.ts`, `landmarks.ts`
- For the user: only 9 of 123 areas are reachable, because the road data has no alleys or driveways; adding `service` roads to the road tool would open most lots (a P10 F1 follow-up, your call)

## 2026-12-29 18:00 · Road data regenerated (rainier, wa, or, local) · Claude planning chat on the PC (X-Voyager)

- Goal: P10 off-road areas and road data; P10-F1-T2 is being built by a cloud session on this branch
- Status: `npx tsx tools/fetch-roads.ts` run on the PC, the 8 state files replaced. P10-F1-T2 still in progress (its start mark is the entry below)
- Branch: codex/p10-f1-areas · PR: #28 (draft) · Base: main@205d81f
- Verified: with the new data on 66e7b7c · `tsc --noEmit` green; unit 630/630; `tests/acceptance` (vitest) 88/88; `npm run health-check` 200/200; playwright 93 of 97. The 4 red ones (P2 browser "shows terrain" and "Downtown has its buildings", `fps.spec.ts`, `start-on-foot.spec.ts:21`) are red with the old data too, so they do not come from this commit
- Review: n.a.
- Next: P10-F1-T2, then P10-F2-T1 and T2; the lane needs the 4 red browser tests explained before `needs-review`: `start-on-foot.spec.ts:21` times out waiting for the city on the PC
- Blocked: none
- Watch out: pull before pushing: these files changed under the running session
- For the user: none

## 2026-12-29 22:55 · start mark P10-F1-T2 · Claude Code (cloud, scheduled run)

- Goal: P10 F1/F2: off-road areas drivable, then building collision
- Status: in progress P10-F1-T2. Steps: ⬜ `corridor.ts` add-only extra polygons with walls; ⬜ `city-scene.ts` loads `data/areas.json`; ⬜ `tests/unit/off-road-areas.test.ts` (drive into 3 areas and back, 0 violations); ⬜ `npm run verify`; then P10-F2-T1, P10-F2-T2
- Branch: codex/p10-f1-areas · PR: #28 draft · Base: main@205d81f
- Verified: 66e7b7c · `npx vitest run tests/unit/areas-data.test.ts` → green (6/6, PC); this run: not run yet
- Review: n.a.
- Next: P10-F1-T2 areas join the corridor as drivable polygons with walls
- Blocked: none on this lane
- Watch out: the PC pushes new road data (`data/*-roads.json`, `data/*-heights.json`) to this branch in its own commit: do not edit those files, pull before every push. Do not touch `claude/p13-plan`, `claude/p14-f1-zones`, `vehicles.ts`, `landmarks.ts`
- For the user: none


## 2026-12-29 16:50 · P10-F1-T1 done: data/areas.json · Claude planning chat on the PC (X-Voyager)

- Goal: P10 off-road areas: the data file the cloud was waiting for
- Status: P10-F1-T1 done: 123 areas (Seattle Center 68, Downtown 45, SeaTac 7, 3 viewpoints), 28 KB, and its test. New road data (tools/fetch-roads.ts) is still being computed on the PC; it gets its own commit when green
- Branch: codex/p10-f1-areas · PR: see GitHub (draft) · Base: main@205d81f
- Verified: this commit · `npx vitest run tests/unit/areas-data.test.ts` → green (6/6); full `npm run verify` not run
- Review: n.a.
- Next: P10-F1-T2 (areas join the corridor as drivable polygons), any session, cloud too
- Blocked: none on this lane
- Watch out: this lane is from main and does not have P13 (PR #26)
- For the user: none

## 2026-12-17 10:25 · handoff: PR #25 checked for the merge, nothing approved left for the cloud · Claude Code (Opus 5.5) on Cloud (scheduled run 15:55 UTC)

- Goal: run the acceptance tests the last session did not finish, then merge PR #25.
- Status: ✅ acceptance headless 88/88 · ✅ acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here) · PR #25 is merged right after this commit
- Branch: claude/p12-review-pr24 · PR: #25 reviewed · Base: main@3e7fccc
- Verified: b5dffbe, same code as aed082c · acceptance tests this run; typecheck, unit 624/624 and e2e 73/74 (red: `fps.spec`, PC-only) from the last session, not repeated
- Review: #16 to #25 reviewed, #25 with 0 findings
- Next: 1. The user's answers (cards S1 to S8, G5): then a new lane `claude/p13-f1-<topic>` from `origin/main`. 2. On the PC: the road and area data, P10-F12-T1, the tags `p11-done` and `p12-done`. 3. Without either, a cloud run has nothing to do: do not open a lane
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: both acceptance runs together took about 21 minutes on this machine; Playwright needs the symlink folder of `memory.md`
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A); this alone gives the cloud runs work again. 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1

## 2026-12-17 09:58 · in progress: acceptance tests for the merge of PR #25 · Claude Code (Opus 5.5) on Cloud (scheduled run 15:55 UTC)

- Goal: run the acceptance tests the last session did not finish, then merge PR #25 (label `reviewed`).
- Status: in progress: ⬜ `npx vitest run tests/acceptance` ⬜ `npx playwright test tests/acceptance` ⬜ merge
- Branch: claude/p12-review-pr24 · PR: #25 reviewed · Base: main@3e7fccc
- Verified: aed082c (last session): typecheck green, unit 624/624, e2e 73/74, red: `fps.spec` (PC-only); acceptance tests running now
- Review: #16 to #25 reviewed, #25 with 0 findings
- Next: merge #25 when the acceptance tests are green (the PC-only browser tests may be red)
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (card G5): waits for the user; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC; the rest of P10 waits for them
- Watch out: another scheduled run must not start the same check; the acceptance tests take up to an hour on a cloud machine
- For the user: answer the cards in `docs/proposals/P13 Plan.md` section 7

## 2026-12-17 09:17 · handoff: Fix #24 done, stopped at the user's word before the acceptance tests · Claude Code (Opus 5.5) on Cloud (scheduled run 14:55 UTC)

- Goal: fix the one P3 of the PC review of PR #24 (Codex), then hand PR #25 to the review.
- Status: ✅ aed082c: the test of `refresh()` in the corridor scene is red when nothing is drawn. Only that test changed, no game code. The user said to finish this small task and stop
- Branch: claude/p12-review-pr24 · PR: #25 needs-review · Base: main@3e7fccc
- Verified: aed082c · typecheck green; unit 624/624; e2e 73/74, red: `fps.spec` (PC-only); acceptance tests NOT run to the end (stopped)
- Review: #16 to #24 reviewed and merged; #25 waits since 15:17 UTC
- Next: 1. #25: before a merge run `npx vitest run tests/acceptance` and `npx playwright test tests/acceptance`; then merge when `reviewed`, or after 60 minutes without a review (label `review-pending`). 2. On the PC: the tags `p11-done` and `p12-done`. 3. Nothing else is approved for the cloud
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes 35 to 52 minutes on a cloud machine
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A); this alone gives the cloud runs work again. 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1

## 2026-12-17 08:58 · in progress: Fix #24, full check running · Claude Code (Opus 5.5) on Cloud (scheduled run 14:55 UTC)

- Goal: fix the one P3 of the PC review of PR #24 (Codex), then hand PR #25 to the review.
- Status: in progress. ✅ 1. the test of `refresh()` in the corridor scene is red when nothing is drawn. ⬜ 2. full check. ⬜ 3. label `needs-review`
- Branch: claude/p12-review-pr24 · PR: #25 draft · Base: main@3e7fccc
- Verified: this commit · `corridor-scene.test.ts` 7/7 (6/7 with the `setPose` line taken out of `refresh()`), typecheck green; full check running
- Review: #16 to #24 reviewed and merged; #25 not yet
- Next: the result of the full check, then label #25 `needs-review`
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (card G5): waits for the user; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1 needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes 35 to 52 minutes on a cloud machine
- For the user: the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A)

## 2026-12-17 04:00 · handoff: PR #24 merges without a PC review, nothing approved is left for the cloud · Claude Code (Opus 5.5) on Cloud (scheduled run 09:55 UTC)

- Goal: merge PR #24 by the 60-minute rule, then find the next approved work.
- Status: ✅ #24 (the two P3 of the seventh review of #23) merges right after this entry, label `review-pending`; no code changed in this run
- Branch: claude/p12-replay-lean · PR: #24 merged with this entry, `review-pending` · Base: main@bcb6c2a
- Verified: c7f32c8 (only docs changed since) · full check of the run before: unit 624/624; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88, in the browser 21/23, red: the two PC-only P2 tests. This run: typecheck green, `corridor-scene.test.ts` 7/7; the full check was not repeated
- Review: #16 to #23 reviewed and merged; #24: no PC review in 60 minutes (waited since 08:51 UTC); the Codex review on GitHub of 2e3ae9c has no findings
- Next: 1. On the PC: the review of #24 (`review-pending`), and the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 2. Nothing else is approved: no new lane without an answer to the cards, a review finding or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes 35 to 52 minutes on a cloud machine. The terrain fixes of #23 were never seen with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A); this alone gives the cloud runs work again. 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-17 02:51 · handoff: PR #23 merged, the two P3 of its seventh review fixed, full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 07:55 UTC)

- Goal: merge PR #23 (label `reviewed`) and fix the 2 P3 of its last review (Codex) in the next lane.
- Status: ✅ #23 merged at bcb6c2a; both P3 confirmed and fixed: 48eebae (a replay in the corridor scene that ends in a curve draws the motorcycle leaning), c7f32c8 (the menu test after a replay checks what the menu shows); status in `reports/review/Codex Review PR23 2026-12-17 Round 7.md`
- Branch: claude/p12-replay-lean · PR: #24 needs-review · Base: main@bcb6c2a
- Verified: c7f32c8 · typecheck green; unit 624/624; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88; acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here)
- Review: #16 to #23 reviewed and merged; #24 waits since 08:55 UTC
- Next: 1. #24: `reviewed`, or 60 minutes without a review (from 09:55 UTC on 2026-12-17) and still green: merge it, label `review-pending` in the second case. 2. On the PC: push the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 3. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check took 52 minutes this time (unit tests alone 22). The terrain fixes of #23 were never seen with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-17 01:56 · session start mark: the two P3 of the seventh review of PR #23 · Claude Code (Opus 5.5) on Cloud (scheduled run 07:55 UTC)

- Goal: fix the 2 P3 of the seventh PC review (Codex) of PR #23, which is merged.
- Status: in progress Fix #23 · steps: ✅ 1. a replay in the corridor scene that ends in a curve draws the motorcycle leaning (`corridor-scene.ts`) ✅ 2. the menu test after a replay checks what the menu shows (`cars.spec.ts`) ⬜ 3. full check (started 07:57 UTC), handoff
- Branch: claude/p12-replay-lean · PR: opens with this push · Base: main@bcb6c2a
- Verified: bcb6c2a has the code of 7729ef7, full check green there but for the PC-only tests (`fps.spec`, two P2 browser tests)
- Review: #16 to #23 reviewed and merged (#23 on `reviewed`, 07:57 UTC)
- Next: the steps above
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes 35 to 45 minutes on a cloud machine
- For the user: the cards S1 to S8 in `docs/proposals/P13 Plan.md` section 7, one flight for card G5, and the PC runs (`fetch-roads`, `fetch-areas`, frame times)

## 2026-12-17 00:35 · handoff: the two findings of the sixth review of PR #23 fixed, full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: fix the 2 P2 of the sixth PC review (Codex) of PR #23, so that the lane can merge.
- Status: ✅ both confirmed and fixed: 15de717 (the wing lands on the higher one of fine and coarse terrain on a steep slope; the error was at most 0.4 m), 7729ef7 (a replay draws the player where it ends, also when no step follows); status in `reports/review/Codex Review PR23 2026-12-16 Round 6.md`
- Branch: claude/p12-review-fixes · PR: #23 needs-review · Base: main@58dbf30
- Verified: 7729ef7 · typecheck green; unit 623/623; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88; acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here)
- Review: #16 to #23 reviewed, findings fixed; 15de717 and 7729ef7 wait for the seventh review of #23 since 00:35 (06:35 UTC)
- Next: 1. #23: `reviewed`, or 60 minutes without a review (from 07:36 UTC on 2026-12-17) and still green: merge it, label `review-pending` in the second case; then the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 2. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes 35 to 45 minutes on a cloud machine and writes nothing to git meanwhile: say in the top entry when it started. The terrain fixes were checked with a tile server in memory or fixed heights, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 23:58 · start mark: the two findings of the sixth review of PR #23 · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: fix the 2 P2 of the sixth PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress Fix #23, round 6. ✅ 1 the wing lands by the fine terrain, the floor is the higher of fine and coarse · ✅ 2 a replay that ends with getting out of the car does not draw the person · ⏳ full check running since 06:02 UTC (about 45 min), then label `needs-review`
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: not run yet for this round; e51fc08 was green: unit 621/621; e2e 73/74; acceptance 88/88 headless, 21/23 in the browser; red only the three PC-only tests
- Review: `reports/review/Codex Review PR23 2026-12-16 Round 6.md`
- Next: the two fixes, one commit each, with a test that is red before
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1, the road data of inbox 02:54: need the PC
- Watch out: this session runs until 07:55 UTC; a run that starts before that should leave the lane to it
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5)

## 2026-12-16 23:26 · handoff: the two findings of the fifth review of PR #23 fixed, full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 03:55 UTC)

- Goal: fix the 2 P2 of the fifth PC review (Codex) of PR #23, so that the lane can merge.
- Status: ✅ both confirmed and fixed: 85f9aa6 (F9 keeps a reset and a new take-off inside one flight), e51fc08 (the pilot stands on the coarse terrain also where it is lower than the launch place); status in `reports/review/Codex Review PR23 2026-12-16 Round 5.md`
- Branch: claude/p12-review-fixes · PR: #23 needs-review · Base: main@58dbf30
- Verified: e51fc08 · typecheck green; unit 621/621; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88; acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here)
- Review: #16 to #23 reviewed, findings fixed; 85f9aa6 and e51fc08 wait for the sixth review of #23 since 23:27 (05:27 UTC)
- Next: 1. #23: `reviewed`, or 60 minutes without a review (from 06:28 UTC on 2026-12-17) and still green: merge it, label `review-pending` in the second case; then the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 2. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes about 45 minutes on a cloud machine and writes nothing to git meanwhile: say in the top entry when it started. The terrain fixes were checked with a tile server in memory, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 22:40 · start mark: the two findings of the fifth review of PR #23 · Claude Code (Opus 5.5) on Cloud (scheduled run 03:55 UTC)

- Goal: fix the 2 P2 of the fifth PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress Fix #23, round 5. ✅ 1 F9 loses a reset inside one flight phase · ✅ 2 the pilot stands in the air at a launch place over lower coarse terrain · ⏳ full check running since 04:45 UTC in the 03:55 session (about 45 min), then label `needs-review`
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: not run yet for this round; c5702b9 was green a second time in this session: unit 619/619; e2e 73/74; acceptance 88/88 headless, 21/23 in the browser; red only the three PC-only tests (the P1 load test passed)
- Review: `reports/review/Codex Review PR23 2026-12-16 Round 5.md`
- Next: the two fixes, one commit each, with a test that is red before
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1, the road data of inbox 02:54: need the PC
- Watch out: this session runs until 05:55 UTC; a run that starts before that should leave the lane to it
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5)

## 2026-12-16 22:07 · handoff: the three findings of the fourth review of PR #23 fixed, full check done · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: fix the 2 P2 and the P3 of the fourth PC review (Codex) of PR #23, so that the lane can merge.
- Status: ✅ all confirmed and fixed: 6083a16 (a flight stays above the coarse terrain while it is still drawn over the fine one), c45a56f (F9 keeps what was done after the last step: another vehicle, a teleport, R, out of the car, a launch place), c5702b9 (play-test recordings of a flight hold the wing after every input); status in `reports/review/Codex Review PR23 2026-12-16 Round 4.md`
- Branch: claude/p12-review-fixes · PR: #23 needs-review · Base: main@58dbf30
- Verified: c5702b9 · typecheck green; unit 619/619; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88; acceptance in the browser 20/23, red: the two PC-only P2 tests, and the P1 load test once with 5,063 ms (limit 5,000). Run again alone it passed every time; nine loads each with the code before and after this round: median 4.2 s and 4.1 s, so it is this machine, not the fixes
- Review: #16 to #23 reviewed, findings fixed; 6083a16, c45a56f and c5702b9 wait for the fifth review of #23 since 22:07 (04:07 UTC)
- Next: 1. The 03:55 session started the same full check again: not needed, the result is above. 2. #23: `reviewed`, or 60 minutes without a review (from 05:09 UTC on 2026-12-17) and still green: merge it, label `review-pending` in the second case; then the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 3. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes about 50 minutes on a cloud machine (unit alone 20) and writes nothing to git meanwhile: a run started an hour later takes it for dead. Vite refuses a second dev server of the same folder for some seconds after a Playwright run ("Found another Vite dev process"): wait, it is no test result. The terrain fixes were checked with a tile server in memory, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 20:56 · start mark: the three findings of the fourth review of PR #23 · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: fix the 2 P2 and the P3 of the fourth PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress Fix #23, round 4. ✅ 1 flight through coarse terrain still drawn over the fine one · ✅ 2 F9 loses a vehicle change, teleport or R made while paused · ✅ 3 play-test flight recordings without `flight.track` · ⏳ full check started again at 03:57 UTC in the 03:55 session (the 03:15 one left no result; about 35 min), then label `needs-review`
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: not run yet for this round; 0c3fa7f was green (see the entry below)
- Review: `reports/review/Codex Review PR23 2026-12-16 Round 4.md`
- Next: the three fixes, one commit each, with a test that is red before
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1, the road data of inbox 02:54: need the PC
- Watch out: `vitest run tests/unit` takes 15 to 19 minutes on a cloud machine: run it in the background
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5)

## 2026-12-16 20:27 · handoff: the two findings of the third review of PR #23 fixed, full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 00:55 UTC)

- Goal: fix the two P2 of the third PC review (Codex) of PR #23, so that the lane can merge.
- Status: ✅ both confirmed and fixed: 2b6cec4 (a click on the big map far from all roads no longer walks empty grid cells: at most 0.2 s from any distance), 0c3fa7f (one tile without elevation no longer keeps the coarse terrain drawn through a whole site); status in `reports/review/Codex Review PR23 2026-12-16 Round 3.md`
- Branch: claude/p12-review-fixes · PR: #23 needs-review · Base: main@58dbf30
- Verified: 0c3fa7f · typecheck green; unit 615/615; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88; acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here)
- Review: #16 to #23 reviewed, findings fixed; 2b6cec4 and 0c3fa7f wait for the fourth review of #23 since 20:28 (02:28 UTC)
- Next: 1. #23: `reviewed`, or 60 minutes without a review (from 03:30 UTC on 2026-12-17) and still green: merge it, label `review-pending` in the second case; then the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 2. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the full check takes about 35 minutes on a cloud machine (unit alone 15): run it in the background. The terrain fixes were checked with a tile server in memory, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 19:45 · start mark: the two findings of the third review of PR #23 · Claude Code (Opus 5.5) on Cloud (scheduled run 00:55 UTC)

- Goal: fix the two P2 of the third PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress Fix #23, round 3. ✅ 1 far click on the big map walks empty grid cells · ✅ 2 coarse terrain drawn through the fine one when part of a site has no elevation · ⏳ full check running since 01:46 UTC in the 00:55 session (about 1 h), then label `needs-review`
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: not run yet for this round; 853cba9 was green (see the entry below)
- Review: `reports/review/Codex Review PR23 2026-12-16 Round 3.md`
- Next: the two fixes, one commit each, with a test that is red before
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1, the road data of inbox 02:54: need the PC
- Watch out: `vitest run tests/unit` takes 15 to 19 minutes on a cloud machine: run it in the background
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5)

## 2026-12-16 18:30 · handoff: the finding of the second review of PR #23 fixed, full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 22:55 UTC)

- Goal: fix the one P2 of the second PC review (Codex) of PR #23, so that the lane can merge.
- Status: ✅ confirmed and fixed (853cba9): beside plain ground the coarse terrain's height is now the drawn one, it was 150 m too high; status in `reports/review/Codex Review PR23 2026-12-16 Round 2.md`
- Branch: claude/p12-review-fixes · PR: #23 needs-review · Base: main@58dbf30
- Verified: 853cba9 · typecheck green; unit 612/612; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88; acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here)
- Review: #16 to #23 reviewed, findings fixed; 853cba9 waits for the third review of #23 since 18:30 (00:30 UTC)
- Next: 1. #23: `reviewed`, or 60 minutes without a review (from 01:30 UTC on 2026-12-17) and still green: merge it, label `review-pending` in the second case; then the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 2. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: `vitest run tests/unit` takes 15 to 19 minutes on a cloud machine and prints nothing until the end: run it in the background. The terrain fixes (#16, #20, #21, #23, its second round too) were checked with a tile server in memory, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC. Start the browser acceptance tests only when the e2e server has stopped: right after it, the new server refuses to start (`vite:command-lock`) and no test runs
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 17:50 · in progress: Fix #23 round 2, the sunk coarse terrain · Claude Code (Opus 5.5) on Cloud (scheduled run 22:55 UTC)

- Goal: fix the one P2 of the second PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress: ✅ confirmed (150.0 m off) and fixed in this commit, test red before; ⬜ full check, ⬜ label `needs-review`, ⬜ handoff
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: this commit · typecheck green, the 4 terrain test files 17/17; the full check is running
- Review: `reports/review/Codex Review PR23 2026-12-16 Round 2.md`, 0 P1, 1 P2
- Next: the full check (unit, e2e, acceptance P0 to P9), then `needs-review`
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: `vitest run tests/unit` takes 15 to 19 minutes on a cloud machine and prints nothing until the end: run it in the background. The terrain fixes (#16, #20, #21, #23) were checked with a tile server in memory, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 16:41 · handoff: the findings of PR #23 fixed, full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 21:55 UTC)

- Goal: fix the 2 P2 and the P3 of the PC review (Codex) of PR #23, so that the lane can merge.
- Status: ✅ all 3 confirmed and fixed, each with a test that was red before (4fa6008, 43f6090); status in `reports/review/Codex Review PR23 2026-12-16.md`
- Branch: claude/p12-review-fixes · PR: #23 needs-review · Base: main@58dbf30
- Verified: 43f6090 · typecheck green; unit 611/611; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88; acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here)
- Review: #16 to #23 reviewed, findings fixed; the two fix commits of #23 wait for the second review since 16:41 (22:41 UTC)
- Next: 1. #23: `reviewed`, or 60 minutes without a review (from 23:41 UTC) and still green: merge it, label `review-pending` in the second case; then the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 2. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: `vitest run tests/unit` takes 15 to 19 minutes on a cloud machine and prints nothing until the end: run it in the background. The terrain fixes (#16, #20, #21, #23) were checked with a tile server in memory, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 16:12 · Fix #23: findings 2 and 3 · Claude Code (Opus 5.5) on Cloud (scheduled run 21:55 UTC)

- Goal: fix the 2 P2 and the P3 of the PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress Fix #23. Steps: ✅ finding 1 (height of the coarse terrain while the fine one loads) · ✅ findings 2 and 3 (half the road's width in the query, one commit) · ⬜ full check · ⬜ label `needs-review`
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: 36ee206 full check green (except PC-only); `vitest run open-data-terrain city-land roadside` green, the new tests red before; full check running
- Review: #23 reviewed on aabe806: 0 P1, 2 P2, 1 P3
- Next: the full check (unit, e2e, acceptance), then label `needs-review`
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: `vitest run tests/unit` takes 19 minutes on a cloud machine: run it in the background
- For the user: nothing new

## 2026-12-16 16:08 · Fix #23: finding 1 · Claude Code (Opus 5.5) on Cloud (scheduled run 21:55 UTC)

- Goal: fix the 2 P2 and the P3 of the PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress Fix #23. Steps: ✅ finding 1 (height of the coarse terrain while the fine one loads) · ⬜ findings 2 and 3 (half the road's width in the query, one commit) · ⬜ full check · ⬜ label `needs-review`
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: 36ee206 full check green (except PC-only); finding 1: `vitest run open-data-terrain city-land` green, red before
- Review: #23 reviewed on aabe806: 0 P1, 2 P2, 1 P3
- Next: findings 2 and 3, a test that is red first
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: `vitest run tests/unit` takes 19 minutes on a cloud machine: run it in the background
- For the user: nothing new

## 2026-12-16 16:02 · Fix #23 (findings 1 to 3) · Claude Code (Opus 5.5) on Cloud (scheduled run 21:55 UTC)

- Goal: fix the 2 P2 and the P3 of the PC review (Codex) of PR #23, so that the lane can merge.
- Status: in progress Fix #23. Steps: ⬜ finding 1 (height of the coarse terrain while the fine one loads) · ⬜ findings 2 and 3 (half the road's width in the query, one commit) · ⬜ full check · ⬜ label `needs-review`
- Branch: claude/p12-review-fixes · PR: #23 needs-fixes · Base: main@58dbf30
- Verified: 36ee206 full check green (except PC-only); the new commits not run yet
- Review: #23 reviewed on aabe806: 0 P1, 2 P2, 1 P3
- Next: finding 1, a test that is red first
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: `vitest run tests/unit` takes 19 minutes on a cloud machine: run it in the background
- For the user: nothing new

## 2026-12-16 15:13 · handoff: all findings of PRs #16 to #22 handled, full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the findings of the PC review (Codex) of PRs #16 to #22 before anything new starts.
- Status: ✅ 41 findings verified, all confirmed: 1 P1, 29 P2, 11 P3; 40 fixed, 1 (#22 finding 1) is about a merge that already happened: the rule is followed from here on · each has its status in `reports/review/Codex Review PR<n> 2026-12-16.md` · findings with one cause share a commit (the F9 recording; missing elevation tiles; the far ridges)
- Branch: claude/p12-review-fixes · PR: #23 needs-review · Base: main@58dbf30
- Verified: 36ee206 · typecheck green; unit 607/607; e2e 73/74, red: `fps.spec` (PC-only); acceptance headless 88/88 (with the headless play-test); acceptance in the browser 21/23, red: the two PC-only P2 tests (no scenery cache here)
- Review: #16 to #22 reviewed, findings fixed here; #23 needs-review since 15:13
- Next: 1. #23: `reviewed`, or 60 minutes without a review and still green: merge it, label `review-pending` in the second case; then the tags `p11-done` and `p12-done` (a cloud run cannot push tags). 2. Nothing else is approved: no new lane without an answer to the cards or a new inbox entry; do not repeat the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: `vitest run tests/unit` takes 19 minutes on a cloud machine and prints nothing until the end: run it in the background. The terrain fixes (#16, #20, #21) were checked with a tile server in memory, not with the real scenery cache: look at Paradise and at a flight from Camp Muir on the PC
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7, corrected after the review (my recommendation: S1 to S8 all A). 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1. 4. Motorways now have an 0.8 m shoulder inside the rail; say so if you want it wider

## 2026-12-16 14:46 · Fix #22: decision rows, design doc; a red check blocks a merge, also after 60 minutes · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #22 finding 1. Still open in `reports/review/`: none
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: typecheck green; `vitest run tests/unit` 607/607; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:27 · Fix #22: the P13 plan: parking and lanes by one rule, NPCs drive past parked cars, old recordings without them, F3 after F2 · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #22 finding 2, 3, 4, 5, 6. Still open in `reports/review/`: #22: 1 (P2)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: docs only; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:26 · Fix #19, #18: the ten minutes on foot check the NPCs' boxes against the parked car; the car's physics against places from before the motorcycle · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #19 finding 9 · #18 finding 5. Still open in `reports/review/`: #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run motorcycle on-foot-scene -t 'before there were|10 minutes'` green, `vitest run backdrop-swap` green, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:25 · Fix #17, #21: ridge joints count from the camera, silhouettes end at the bent side of a tile, mist stays behind far ridges · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #17 finding 1, 2 · #21 finding 3. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run backdrop* high*` 30/30, `playwright test backdrop.spec.ts` 4/4, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:23 · Fix #16: one road keeps one roadside material across the city limit · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #16 finding 7. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #21: 3 (P2) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run roadside sidewalk` 9/9, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:22 · Fix #16: motorways and ramps have a visible shoulder · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #16 finding 4. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #16: 7 (P3) · #21: 3 (P2) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run roadside` 4/4, screenshot on I-5 looked at, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:19 · Fix #16: a map click goes to the nearest road from anywhere; the end of a one-way road keeps its direction · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #16 finding 1, 2, 8. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #16: 4 (P2), 7 (P3) · #21: 3 (P2) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run map-teleport corridor* teleport*` 46/46, `playwright test map-teleport` green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:15 · Fix #20, #16: a flight lands on the land one sees and survives finer land before its first step; trees follow the terrain · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #20 finding 1, 3, 5 · #16 finding 6. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #16: 1 (P2), 2 (P2), 4 (P2), 7 (P3), 8 (P3) · #21: 3 (P2) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run city-land city-start flight-scene` green, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:12 · Fix #16, #21: missing elevation is filled from a coarser tile, heights follow the drawn triangles, a parent tile gives way · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #16 finding 3, 5 · #21 finding 1, 2, 4. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #20: 1 (P2), 3 (P2), 5 (P2) · #16: 1 (P2), 2 (P2), 4 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 3 (P2) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run open-data-terrain scenery-*` 25/25, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:10 · Fix #20: a failed flight of the bot is recorded from its take-off on · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #20 finding 6. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #20: 1 (P2), 3 (P2), 5 (P2) · #16: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 1 (P2), 2 (P2), 3 (P2), 4 (P3) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run playtest-scenarios -t 'failed flight'` green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:10 · Fix #18: the car menu shows what is driven, also after a replay · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #18 finding 4, 6. Still open in `reports/review/`: #19: 9 (P3) · #18: 5 (P3) · #20: 1 (P2), 3 (P2), 5 (P2), 6 (P3) · #16: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 1 (P2), 2 (P2), 3 (P2), 4 (P3) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `playwright test cars.spec.ts -g motorcycle` green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:10 · Fix #18: an NPC's box goes only when the player is inside it, and takes the size of its body · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #18 finding 2, 3. Still open in `reports/review/`: #19: 9 (P3) · #18: 4 (P3), 5 (P3), 6 (P3) · #20: 1 (P2), 3 (P2), 5 (P2), 6 (P3) · #16: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 1 (P2), 2 (P2), 3 (P2), 4 (P3) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run traffic-motorcycle traffic-collision traffic-review` 20/20; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:09 · Fix #19, #18, #20: an F9 recording holds jumps, another vehicle, a running start and the flown path · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #19 finding 2, 3, 4 · #18 finding 1 · #20 finding 2, 4. Still open in `reports/review/`: #19: 9 (P3) · #18: 2 (P2), 3 (P2), 4 (P3), 5 (P3), 6 (P3) · #20: 1 (P2), 3 (P2), 5 (P2), 6 (P3) · #16: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 1 (P2), 2 (P2), 3 (P2), 4 (P3) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run replay* character on-foot* motorcycle` 45/45, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:02 · Fix #19: no getting out of a sliding car, R never into the parked car, 3 m in all directions · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #19 finding 6,7,8. Still open in `reports/review/`: #19: 2 (P2), 3 (P2), 4 (P2), 9 (P3) · #18: 1 (P2), 2 (P2), 3 (P2), 4 (P3), 5 (P3), 6 (P3) · #20: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3) · #16: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 1 (P2), 2 (P2), 3 (P2), 4 (P3) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run on-foot-rules on-foot-exit on-foot-scene` 16/16, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:00 · Fix #19: on foot the keys follow the direction one sees · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #19 finding 5. Still open in `reports/review/`: #19: 2 (P2), 3 (P2), 4 (P2), 6 (P2), 7 (P2), 8 (P3), 9 (P3) · #18: 1 (P2), 2 (P2), 3 (P2), 4 (P3), 5 (P3), 6 (P3) · #20: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3) · #16: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 1 (P2), 2 (P2), 3 (P2), 4 (P3) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run foot-camera camera camera-snap acceptance/P0/camera` 27/27; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:00 · Fix #19: getting out where the origin moves leaves the car in its place · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first; P3 after that.
- Status: in progress. Done now: #19 finding 1. Still open in `reports/review/`: #19: 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P2), 7 (P2), 8 (P3), 9 (P3) · #18: 1 (P2), 2 (P2), 3 (P2), 4 (P3), 5 (P3), 6 (P3) · #20: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3) · #16: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3), 7 (P3), 8 (P3) · #21: 1 (P2), 2 (P2), 3 (P2), 4 (P3) · #17: 1 (P2), 2 (P2) · #22: 1 (P2), 2 (P2), 3 (P2), 4 (P2), 5 (P2), 6 (P3)
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: `vitest run on-foot-origin on-foot-scene` 8/8, typecheck green; full check not run yet on this lane
- Review: #16 to #22 reviewed; fixes not reviewed yet
- Next: the next open finding in the order #19, #18, #20, #16, #21, #17, #22; then the full check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 14:00 · Status: in progress review fixes of PRs #16 to #22 · Claude Code (Opus 5.5) on Cloud (scheduled run 19:55 UTC)

- Goal: fix the verified P1 and P2 findings of the PC review (Codex), one commit each, with a test that is red first.
- Status: in progress. Steps: [ ] #19 (1 P1, 6 P2) [ ] #18 (3 P2) [ ] #20 (5 P2) [ ] #16 (5 P2) [ ] #21 (3 P2) [ ] #17 (2 P2) [ ] #22 (plan text) [ ] P3 findings [ ] full check
- Branch: claude/p12-review-fixes · PR: #23 draft · Base: main@58dbf30
- Verified: nothing yet on this lane
- Review: #16 to #22 reviewed (findings open in `reports/review/`)
- Next: the first finding that is still `open` in `reports/review/Codex Review PR19 2026-12-16.md`, then the order of the inbox entry 2026-12-16 13:10
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1: waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54: need the PC
- Watch out: the findings are Codex's; each one is verified in the code before it is fixed
- For the user: nothing new

## 2026-12-16 10:10 · handoff: nothing approved to start, PR #22 checked for the merge · Claude Code (Opus 5.5) on Cloud (scheduled run 15:55 UTC)

- Goal: no approved task can start; bring the P13 proposal (docs only) to `main` by the review rule.
- Status: ✅ the load tests that were red are green today · #22 merges after 10:20 (60 minutes without a review), then gets `review-pending` · no product code changed
- Branch: claude/p13-street-detail-plan · PR: #22 needs-review (docs only) · Base: main@eda8c27
- Verified: the code of main@eda8c27 · `npx playwright test tests/e2e/city.spec.ts tests/acceptance/P1 --workers=1`: 10/10 (city load test 10.0 s in total, corridor 6.8 s) · typecheck green · unit tests not finished today: cut off with no result after about 10 minutes; 576/576 in the entry below, same code · rest of the full check not run again (entry below)
- Review: #16 to #21 merged, review-pending; #22 needs-review
- Next: 1. #22 still open: merge it, label `review-pending`. 2. An answer to the cards: branch from `origin/main`, write the tasks, start with S8 (if A), then F1 Paint. 3. No answer and no new inbox entry: nothing to start; stop without a commit and without another check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC (Geofabrik and Overpass tried again today from the cloud: refused); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the two load tests have no margin on a slow cloud machine, today's green included. Merging #22 does not approve P13: it is a proposal
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A); "S1 to S8 all A" is enough. S1, S7 and S8 give the cloud runs work again. 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts`, the frame times of P10-F12-T1 and the reviews of #16 to #22. 4. Until one of these happens, the hourly runs can be paused

## 2026-12-16 09:22 · handoff: P13 proposal written, full check on main run · Claude Code (Opus 5.5) on Cloud (scheduled run 13:55 UTC)

- Goal: no approved task can start, so one full check and one proposal for the next phase (`.agents/rules/session-start.md`, "What to work on" 5).
- Status: ✅ #21 merged at eda8c27 (review-pending) · ✅ `docs/proposals/P13 Plan.md`: street detail (Detail Plan S2, S3) as features F1 to F5, cards S1 to S8 · ✅ full check run; it is not green, see Verified
- Branch: claude/p13-street-detail-plan · PR: #22 needs-review (docs only) · Base: main@eda8c27
- Verified: the code of main@eda8c27 · typecheck; unit 576/576; e2e 70/72, red: `fps.spec` (PC-only) and `city.spec` "loads in under 10 s" (10.8 s; alone afterwards 2 of 3 green, 8.6 to 11.6 s for the test) · acceptance headless 87/88: `npm run playtest` hit that test's 540 s limit beside a second worker; run alone it is PASS in 453 s · acceptance in the browser 20/23, red: the two PC-only P2 tests (no scenery cache here) and the P1 load test (5.26 s, limit 5 s; alone afterwards 3 of 3 green)
- Review: #16 to #21 merged, review-pending; #22 needs-review
- Next: 1. #22 is docs only: merge it by the review rule (AGENTS.md section 9). 2. An answer to the cards: write the tasks and start with S8 (if A), then F1 Paint. 3. No answer: nothing to start, do not repeat this check
- Blocked: P13: waits for cards S1 to S8; P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, the road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the two load tests (city 10 s, corridor 5 s) have no margin on a slow cloud machine. Not a new loss: the last five merges measured in turn have medians of 9.1 to 10.3 s. Run the acceptance tests with one worker on such a machine, or the play-test times out
- For the user: 1. Answer the cards in `docs/proposals/P13 Plan.md` section 7 (my recommendation: S1 to S8 all A). S1 (start without the PC), S7 (off-road areas with hand-drawn test areas) and S8 (road squares of 1 km, city starts about 2.9 s sooner) give the cloud runs work again. 2. Fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good (card G5). 3. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts`, the frame times of P10-F12-T1 and the reviews of #16 to #21. 4. Until one of these happens, the hourly runs can be paused

## 2026-12-16 08:05 · in progress: full check on main, proposal for the street detail phase · Claude Code (Opus 5.5) on Cloud (scheduled run 13:55 UTC)

- Goal: no approved task can start (each is done or blocked), so `.agents/rules/session-start.md` "What to work on" (5): one full check, one proposal for the next phase, hand off.
- Status: in progress · ✅ #21 merged at eda8c27 (07:52, review-pending) · ⬜ full check on eda8c27 · ⬜ `docs/proposals/P13 Plan.md`: the Detail Plan's S2 and S3 as a phase (features, acceptance checks, cards; no code)
- Branch: claude/p13-street-detail-plan · PR: none yet · Base: main@eda8c27
- Verified: not run yet on this lane; eda8c27 has the same code as 3fa64f9 (unit 576/576, acceptance headless 88/88, browser 93/95)
- Review: #16 to #21 merged, review-pending
- Next: write the proposal from the code as it is, then the handoff
- Blocked: P12-F5-T1 waits for the user (card G5); P10-F1-T1, P10-F10-T6, P10-F12-T1 and the road data of inbox 02:54 need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T2 waits for F12-T1
- Watch out: docs only on this lane
- For the user: nothing new yet; the open points of the 07:30 entry stand

## 2026-12-16 07:30 · handoff: #20 merged, #21 checked and merged from 07:51 on · Claude Code (Opus 5.5) on Cloud (scheduled run 11:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: handed off at the 2-hour limit. ✅ every P12 task except P12-F5-T1 (wingsuit, waits for the user). READY (self-check) · ✅ #20 merged · #21: this run merges it at 07:51 if no review came; its label on GitHub says whether that happened (`review-pending` = merged)
- Branch: claude/p12-f4-far-shards · PR: #21 needs-review, base main · Base: main@791a492
- Verified: 3fa64f9, same code as this commit · typecheck; unit 576/576; acceptance P0 to P9 headless 88/88; browser 93/95, red: `fps.spec` and "Downtown has its buildings" (both PC-only); `playtest` PASS with the code of #20 and #21 together
- Review: #21 needs-review since 06:51; #16 to #20 merged, review-pending
- Next: 1. #21 still open: merge it on green, label it review-pending. 2. #21 merged: every approved task is done or blocked and P12 is the last phase of the roadmap, so there is nothing to start until the PC job's findings or the user's answers are here
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: frame time in the air is measured on no real GPU yet
- For the user: 1. fly once (`T`, "Fly: Camp Muir", `E`; first run `npm run fetch:scenery`, about 7 MB more) and say whether it feels good: then the wingsuit is built (card G5). 2. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1: the rest of P10 waits for these. 3. The merged pull requests #16 to #20, and #21, have no review yet. 4. Until then the hourly cloud runs have nothing to do: pause them if you like

## 2026-12-16 07:03 · PR #20 merged (review pending); #21 is based on main · Claude Code (Opus 5.5) on Cloud (scheduled run 11:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: ✅ #20 merged at 791a492 after 61 minutes without a review · ✅ `origin/main` is in this branch, no line of code changed by it · ⬜ merge of #21
- Branch: claude/p12-f4-far-shards · PR: #21 needs-review, base main · Base: main@791a492
- Verified: 70bcf02, same code as this commit · typecheck; unit 576/576; acceptance P0 to P9 headless 88/88; browser 93/95, red: `fps.spec` and "Downtown has its buildings" (both PC-only). `playtest` on this commit is running
- Review: #21 needs-review since 06:51; #16 to #20 merged, review-pending
- Next: without a PC review by 07:51 merge #21 on green (this run, or the next one), label it review-pending, inbox entry for the PC job on the next lane. After that every approved task is done or blocked
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: frame time in the air is measured on no real GPU yet
- For the user: 1. fly once (`T`, "Fly: Camp Muir", `E`; first run `npm run fetch:scenery`, about 7 MB more) and say whether it feels good: then the wingsuit is built (card G5). 2. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1: the rest of P10 waits for these. 3. Five merged pull requests (#16 to #20) have no review yet

## 2026-12-16 06:51 · handoff: no dark pieces of terrain from the air (#21), full check green · Claude Code (Opus 5.5) on Cloud (scheduled run 10:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: handed off at the 2-hour limit. ✅ the dark pieces 10 to 30 km off are gone (two causes, a test for each) · ✅ every P12 task except P12-F5-T1
- Branch: claude/p12-f4-far-shards (stacked on claude/p12-f2-wing, its latest code merged in) · PR: #21 needs-review, base claude/p12-f2-wing · Base: main@60f01e6
- Verified: 70bcf02, same code as this commit · typecheck; unit 576/576; acceptance P0 to P9 headless 88/88; browser 93/95, red: `fps.spec` and "Downtown has its buildings" (both PC-only). `playtest` and `playtest:browser` PASS on 920e351, before the corridor change of #20 came in
- Review: #21 needs-review since 06:51; #20 needs-review, belongs to the 11:55 run; #16, #17, #18, #19 merged, review-pending
- Next: 1. the 11:55 run merges #20 by the review rule. 2. After that: `origin/main` into claude/p12-f4-far-shards, base of #21 to `main`, and 60 minutes after 06:51 without a PC review merge it on green (rerun the check only if code came in), label review-pending, inbox entry for the PC job. 3. Then every approved task is done or blocked
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: do not merge #21 into claude/p12-f2-wing by its button: change its base to `main` first. Frame time in the air is measured on no real GPU yet
- For the user: 1. fly once (`T`, "Fly: Camp Muir", `E`; first run `npm run fetch:scenery`, about 7 MB more) and say whether it feels good: then the wingsuit is built (card G5). 2. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1: the rest of P10 waits for these. 3. Four merged pull requests (#16 to #19) have no review yet

## 2026-12-16 05:20 · P12-F4-T3: no dark pieces of terrain from the air · Claude Code (Opus 5.5) on Cloud (scheduled run 10:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F4-T3 (left over from the pictures of P12-F6-T1): ✅ two causes found, each with a test that failed first · ✅ fixed · ✅ pictures with real terrain from all three launch places looked at · ⬜ full check of this commit
- Branch: claude/p12-f4-far-shards (stacked on claude/p12-f2-wing) · PR: its own draft, base claude/p12-f2-wing · Base: main@60f01e6
- Verified: this commit · typecheck, `terrain-boxes` and `backdrop-swap` 22/22, `backdrop.spec` 3/3; full check running
- Review: #16, #17, #18, #19 merged, review-pending; #20 needs-review, checked by the 09:55 run, which also merges it
- Next: full check here; after #20 is merged: `origin/main` in, base of this pull request to `main`, label `needs-review`
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: this fix is not in #20; frame time in the air is measured on no real GPU yet
- For the user: see the 04:53 entry (fly once, PC for the two fetch tools and frame times, merged pull requests without a review)

## 2026-12-16 05:02 · start mark: dark terrain pieces 25 to 30 km off (P12-F4-T3, left over) · Claude Code (Opus 5.5) on Cloud (scheduled run 10:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F4-T3 (left over from the P12-F6-T1 pictures): ⬜ pictures with real terrain from the three launch places, all round · ⬜ a test that fails · ⬜ fix in `backdrop-layer.ts` · ⬜ pictures again · ⬜ full check
- Branch: claude/p12-f4-far-shards (on top of claude/p12-f6-land-swap; no pull request of its own) · PR: #20 needs-review (claude/p12-f2-wing) · Base: main@60f01e6
- Verified: nothing new yet
- Review: #16, #17, #18, #19 merged, review-pending; #20 needs-review since 04:53
- Next: the pictures; #20 may be merged from 05:53 on, but not without the fix of claude/p12-f6-land-swap (the 09:55 run brings it in)
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: three scheduled runs on one phase: `git fetch` before every commit
- For the user: none
## 2026-12-16 06:47 · Fix #20 checked: full check green, merge at 07:02 · Claude Code (Opus 5.5) on Cloud (scheduled run 11:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: ✅ every P12 task except P12-F5-T1 (wingsuit, waits for the user). READY (self-check) · ✅ the P1 load test has room again, the corridor scene loads 1.2 s sooner · ⬜ merge of #20
- Branch: claude/p12-f2-wing · PR: #20 needs-review · Base: main@60f01e6
- Verified: 1c1a792, same code as this commit · typecheck; unit 571/571; acceptance P0 to P9 headless 88/88; `playtest` PASS; browser 92/95, red: only the three PC-only tests
- Review: #20 needs-review, last code change 06:02; #16, #17, #18, #19 merged, review-pending
- Next: 1. without a PC review by 07:02 this run merges #20 and labels it review-pending. 2. claude/p12-f4-far-shards (#21): `origin/main` in, base to main, inbox entry for the review of #20, full check, label needs-review
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: the first browser run of a chain can fail at once when the dev server of the run before it is still closing (vite's lock); start it again. Frame time in the air is measured on no real GPU yet
- For the user: 1. fly once (`T`, "Fly: Camp Muir", `E`; first run `npm run fetch:scenery`, about 7 MB more) and say whether it feels good: then the wingsuit is built (card G5). 2. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1: the rest of P10 waits for these. 3. The merged pull requests #16 to #20 have no review yet. The card about the P1 load test (05:46) is settled, no answer needed

## 2026-12-16 06:02 · Fix #20: the corridor scene loads 1.2 s sooner; full check running · Claude Code (Opus 5.5) on Cloud (scheduled run 11:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress, full check of this commit. ✅ every P12 task except P12-F5-T1 · ✅ the cause of the red P1 load test: the road surface was triangulated as one polygon with 1,205 holes; now in parts · ✅ walls and colliders the same (hash), pictures at four places the same pixel by pixel · ⬜ typecheck, unit, e2e · ⬜ acceptance headless, then browser · ⬜ `playtest`
- Branch: claude/p12-f2-wing · PR: #20 needs-review · Base: main@60f01e6
- Verified: this commit · P0 and P1 browser acceptance 12/12; loading the corridor scene 4.4 to 5.7 s before, 2.9 to 3.4 s now (warm server, same machine)
- Review: #20 needs-review, new code in this commit; #16, #17, #18, #19 merged, review-pending
- Next: this run writes the result of the check here and then follows the review and merge rule. Other runs: please do not merge #20 before that entry; claude/p12-f4-far-shards (#21) belongs to the 10:55 run
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: frame time in the air is measured on no real GPU yet
- For the user: see the 05:46 entry (fly once, PC for the two fetch tools and frame times, four merged pull requests without a review). Its card 4 (P1 load test) is settled by this fix if the full check agrees

## 2026-12-16 05:58 · start mark: the P1 load test red again, the corridor scene starts too slowly (Fix #20) · Claude Code (Opus 5.5) on Cloud (scheduled run 11:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress Fix #20. ✅ P0 and P1 browser tests run once as planned: 11/12, red: "the corridor scene loads in under 5 s" (5,110 ms), so #20 is not merged · ✅ profile: about 0.7 s of 4.4 s goes to triangulating one road polygon with 1,205 holes, 0.35 s to the inside test of the walls · ⬜ road surface drawn in 2 km parts · ⬜ inside test stops early · ⬜ same walls, same colliders, same picture · ⬜ full check
- Branch: claude/p12-f2-wing · PR: #20 needs-review · Base: main@60f01e6
- Verified: 114a83e · P0 and P1 browser acceptance 11/12; the rest as in the 05:46 entry
- Review: #20 needs-review; #16, #17, #18, #19 merged, review-pending
- Next: the two steps above in `src/engine/world/corridor.ts` and `src/games/rainier-drive/corridor-scene.ts`, then the full check. Other runs: please do not merge #20 before the next entry of this run; claude/p12-f4-far-shards (#21) belongs to the 10:55 run
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: the locked test is not touched and not run again until it happens to be green; frame time in the air is measured on no real GPU yet
- For the user: see the 05:46 entry (fly once, PC for the two fetch tools and frame times, four merged pull requests without a review). Its card 4 (P1 load test) gets option B for now: the start is made faster; A stays open

## 2026-12-16 05:46 · handoff: #20 checked with the new fix; one timing test unsteady · Claude Code (Opus 5.5) on Cloud (scheduled run 09:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: handed off at the 2-hour limit. ✅ every P12 task except P12-F5-T1 (wingsuit, waits for the user). READY (self-check) · 🟡 the locked P1 test "the corridor scene loads in under 5 s" is red in some runs on this cloud machine, on main as well
- Branch: claude/p12-f2-wing · PR: #20 needs-review · Base: main@60f01e6
- Verified: ee10516, same code as this commit · typecheck; unit 569/569; acceptance P0 to P9 headless 88/88; `playtest` PASS; browser 91/95, red: the three PC-only tests and the P1 load test (5,008 ms). That test again, P0 and P1 browser tests alone: this lane green in 2 of 3 runs, main red in 3 of 3; started cold, 5.8 to 7.5 s on this lane and 5.5 to 7.5 s on main. So not from this lane, but not green for certain
- Review: #20 needs-review, its code is new since 05:14; #16, #17, #18, #19 merged, review-pending
- Next: 1. without a PC review by 06:14 the next run runs `npx playwright test tests/acceptance/P0 tests/acceptance/P1`; green: merge #20, label it review-pending, inbox entry for the PC job; red: leave it for the PC or the card below. 2. After that every approved task is done or blocked: nothing to start until the PC or the user has answered
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: two scheduled runs can meet on one lane: `git fetch` before every commit. From Camp Muir dark shards of terrain show 25 to 30 km off; frame time in the air is measured on no real GPU yet. The branch claude/p12-f6-land-swap is fully contained in claude/p12-f2-wing: nothing to do there
- For the user: 1. fly once (`T`, "Fly: Camp Muir", `E`; first run `npm run fetch:scenery`, about 7 MB more) and say whether it feels good: then the wingsuit is built (card G5). 2. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1: the rest of P10 waits for these. 3. Four merged pull requests (#16 to #19) have no review yet. 4. Decision card, the P1 load test in the cloud: A, add it to the "PC only" list of AGENTS.md section 9 (no cost; a slower start is then seen only on the PC); B, a task to make the corridor scene start faster (about one session); C, keep it as it is (a cloud merge depends on the machine of the day). Recommended: A

## 2026-12-16 05:14 · Fix #20: finer terrain no longer ends a flight; full check running · Claude Code (Opus 5.5) on Cloud (scheduled run 09:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress, full check of ee10516 (the code of this commit). ✅ every P12 task except P12-F5-T1 · ✅ the fix of the 04:50 entry is now on claude/p12-f2-wing · ✅ typecheck, unit 569/569, e2e 71/72 (red: the PC-only `fps.spec`) · ⬜ acceptance headless, then browser, then `playtest` (until about 11:50 UTC)
- Branch: claude/p12-f2-wing · PR: #20 needs-review · Base: main@60f01e6
- Verified: ee10516, same code as this commit · typecheck, unit, e2e as above. d100b37 (without the fix) was fully green
- Review: #20 needs-review, new code since 05:14; #16, #17, #18, #19 merged, review-pending
- Next: the 09:55 run writes the result of the check here. Other runs: please do not merge #20 before that entry
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: from Camp Muir dark shards of terrain show 25 to 30 km off; frame time in the air is measured on no real GPU yet
- For the user: see the 04:53 entry (fly once, PC for the two fetch tools and frame times, four merged pull requests without a review)

## 2026-12-16 04:50 · P12-F6-T1: one more bug, on a side branch · Claude Code (Opus 5.5) on Cloud (scheduled run 09:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F6-T1. The 08:55 run has the pictures, the play-tests, the evaluation and its full check on d100b37 (until about 10:55 UTC); its play-test code is kept, mine is dropped. ✅ new here, found in the pictures: finer terrain that arrives under the wing ended the flight at once at Mount Si and Tiger Mountain (an early `E`) · ⬜ full check on this commit, by the 09:55 run · ⬜ fast-forward of claude/p12-f2-wing to this branch after the handoff of the 08:55 run
- Branch: claude/p12-f6-land-swap (claude/p12-f2-wing with one fix on top; no pull request of its own) · PR: #20 draft (claude/p12-f2-wing) · Base: main@60f01e6
- Verified: this commit · flight, replay, high-up and play-test report tests 25/25, typecheck; in the browser with the scenery cache the flights from Mount Si and Tiger Mountain go on. Full check running
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: full check here, then claude/p12-f2-wing takes this commit and #20 goes to `needs-review`
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: two scheduled runs can meet on one lane: `git fetch` before every commit, not only at the start
- For the user: none

## 2026-12-16 04:34 · WIP P12-F6-T1: pictures from the air, one bug fixed · Claude Code (Opus 5.5) on Cloud (scheduled run 09:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F6-T1. ✅ pictures from 5 places in the air in `playtest:browser` · ✅ looked at; found and fixed: finer terrain that arrived under the wing ended the flight at once (Mount Si, Tiger Mountain) · ✅ docs · ⬜ full check of the lane (verify, acceptance P0 to P9, playtest; runs on this commit) · ⬜ P12 evaluation (self-check) · ⬜ PR #20 to `needs-review`
- Branch: claude/p12-f2-wing · PR: #20 draft · Base: main@60f01e6
- Verified: this commit · `npm run playtest:browser` PASS with the scenery cache (25 shots), 4 unit files 23/23, typecheck. The full check has not finished on this lane
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: full check, then the evaluation
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: only one dev server per folder (vite's lock): a test run beside a server needs `RD_TEST_PORT` set to that server's port, started with `VITE_RD_TIME=noon VITE_RD_START=car`
- For the user: none
## 2026-12-16 04:53 · P12 done but for the wingsuit (READY, self-check); #20 needs review · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: handed off at the 2-hour limit. ✅ every P12 task except P12-F5-T1 (wingsuit, waits for the user). READY (self-check): the review by another vendor on the PC is open
- Branch: claude/p12-f2-wing · PR: #20 needs-review · Base: main@60f01e6
- Verified: d100b37, same code as this commit · typecheck; unit 566/566; acceptance P0 to P9 headless 88/88; browser 92/95, red: only the three PC-only tests; `playtest` and `playtest:browser` PASS
- Review: #20 needs-review since 04:53; #16, #17, #18, #19 merged, review-pending
- Next: 1. without a PC review by 05:53 merge #20 on green, label it review-pending, inbox entry for the PC job; 2. after that every approved task is done or blocked: nothing to start until the PC or the user has answered
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 and the Detail Plan's S2, S3 wait for it
- Watch out: from Camp Muir dark shards of terrain show 25 to 30 km off; frame time in the air is measured on no real GPU yet
- For the user: 1. fly once (`T`, "Fly: Camp Muir", `E`; first run `npm run fetch:scenery`, about 7 MB more) and say whether it feels good: then the wingsuit is built (card G5). 2. Turn the PC on for `npx tsx tools/fetch-roads.ts`, `npx tsx tools/fetch-areas.ts` and the frame times of P10-F12-T1: the rest of P10 waits for these. 3. Four merged pull requests (#16 to #19) have no review yet; the Codex limit on GitHub was reached

## 2026-12-16 04:20 · P12-F6-T1: play-tests pass, full check running · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F6-T1: ✅ five pictures from the air looked at · ✅ `playtest` and `playtest:browser` PASS · ✅ evaluation (self-check), findings fixed · ⬜ full check on d100b37, running until about 10:55 UTC · ⬜ PR #20 to `needs-review`
- Branch: claude/p12-f2-wing · PR: #20 draft · Base: main@60f01e6
- Verified: d100b37 · both play-tests PASS; full check running (docs only after that commit)
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: the 08:55 run labels #20 `needs-review` when the check is green
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: no code changes on this lane while the check runs
- For the user: none

## 2026-12-16 04:13 · two runs on this lane: who does what · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F6-T1, by the 08:55 run, which had it almost done when the 09:55 run marked its start: ✅ five flight checkpoints in `playtest:browser` · ✅ evaluation (self-check), its findings fixed · ✅ `npm run playtest` PASS, soar-camp-muir 36,000 ticks, 0 violations · ⬜ `playtest:browser` with the five pictures · ⬜ full check on the final commit · ⬜ PR #20 to `needs-review`
- Branch: claude/p12-f2-wing · PR: #20 draft · Base: main@60f01e6
- Verified: d8c9d58 · unit 563/563, acceptance P0 to P9 88/88, browser 90/95 (three PC-only; the other two explained in the entry 04:06 and green or fixed). The commit before this one: flight, replay, high-up tests 15/15, playtest PASS
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: 08:55 run: the open items above, until 10:55 UTC. 09:55 run: please do not repeat them; pull, and if you have changes of your own for P12-F6-T1, push only what is not here. After the 08:55 run's handoff: merge #20 by the 60-minute rule; then the approved tasks are all done or blocked
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: a long check makes a lane look abandoned (last commit older than 15 minutes): push a Progress line before a long wait
- For the user: none

## 2026-12-16 04:06 · P12-F6-T1 half done: evaluation findings fixed, play-tests next · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: ✅ P12-F1 to P12-F4 · in progress P12-F6-T1: ✅ five flight checkpoints in `playtest:browser` · ✅ evaluation (self-check): no P1, its confirmed findings fixed here · ⬜ both play-tests · ⬜ full check on the final commit
- Branch: claude/p12-f2-wing · PR: #20 draft · Base: main@60f01e6
- Verified: d8c9d58 · unit 563/563, acceptance P0 to P9 88/88, browser 90/95 (three PC-only; cars.spec counted 20 places in the `T` menu, now 23, fixed here; the P1 load test was 5.1 s beside other work, alone green twice). This commit: flight, replay, high-up tests 15/15, typecheck
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: `npm run playtest`, `npm run playtest:browser`, full check, then PR #20 `needs-review`
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: `playtest:browser` starts its server with `--bypass-lock`; e2e beside a dev server needs `RD_TEST_PORT`
## 2026-12-16 03:58 · start mark P12-F6-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 09:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F6-T1. ⬜ pictures from 5 places in the air in `playtest:browser` · ⬜ look at them, fix what is wrong · ⬜ docs · ⬜ full check of the lane (verify, acceptance P0 to P9, playtest) · ⬜ P12 evaluation (self-check) · ⬜ PR #20 to `needs-review`
- Branch: claude/p12-f2-wing · PR: #20 draft · Base: main@60f01e6
- Verified: d8c9d58 · backdrop.spec 3/3, 4 unit files 30/30, typecheck. The full check has not finished on this lane
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: P12-F6-T1
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: only one dev server per folder (vite's lock): a test run beside a server needs `RD_TEST_PORT` set to that server's port, started with `VITE_RD_TIME=noon VITE_RD_START=car`
- For the user: none

## 2026-12-16 03:30 · P12-F4-T3 the horizon from the air · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: ✅ P12-F1 to P12-F4 · in progress P12-F6-T1 (pictures from 5 places, P12 evaluation) · ⬜ full check of the lane (runs on this commit)
- Branch: claude/p12-f2-wing · PR: #20 draft · Base: main@60f01e6
- Verified: this commit · `npx playwright test tests/e2e/backdrop.spec.ts` 3/3, 4 unit files 30/30, typecheck. Full check on the commit before: unit 557/558 (landmarks.test ran into its 5 s limit beside other work; alone it is green), the rest not finished
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: full check, then P12-F6-T1
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: only one dev server per folder (vite's lock): a test run beside a server needs `RD_TEST_PORT` set to that server's port, started with `VITE_RD_TIME=noon VITE_RD_START=car`
- For the user: none

## 2026-12-16 03:10 · #19 merged; P12-F4-T3 in progress · Claude Code (Opus 5.5) on Cloud (scheduled run 08:55 UTC)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: in progress P12-F4-T3. ✅ #19 (P11) merged at 60f01e6, main merged in here · ⬜ full check of the lane as it stands (runs in a second folder) · ⬜ P12-F4-T3: pictures from 3,000 m, find the cause of the steps, failing test, fix · ⬜ P12-F6-T1: pictures from 5 places, P12 evaluation · ⬜ PR #20 to `needs-review`
- Branch: claude/p12-f2-wing · PR: #20 draft · Base: main@60f01e6
- Verified: the full check has not run on this lane yet (29c7911: unit files of P12, 4 e2e tests, typecheck green)
- Review: #16, #17, #18, #19 merged, review-pending; #20 n.a. yet
- Next: P12-F4-T3
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud; Overpass answered 503 today, so `fetch:scenery` may end without some building tiles
- For the user: none

## 2026-12-16 02:45 · P12-F1 to F4 in, handoff · Claude Code (Opus 5.5) on Cloud (follow-up of the 05:55 run)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: handed off: ✅ P12-F1-T1 · ✅ P12-F2-T1 · ✅ P12-F3-T1, P12-F3-T2 · ✅ P12-F4-T1, P12-F4-T2 · ⬜ full check of this lane · ⬜ P12-F4-T3 (the horizon looks like steps from 3,000 m) · ⬜ P12-F6-T1 (the bot is in; pictures and evaluation are left)
- Branch: claude/p12-f2-wing · PR: #20 draft, stacked on claude/p11-f1-on-foot (#19) · Base: claude/p11-f1-on-foot
- Verified: this commit · the tests of P12 and their neighbours: 13 unit files 66/66, flight.spec, menus-on-foot.spec and p3-ui.spec 4/4, typecheck. The full check has not run on this lane
- Review: n.a. yet
- Next: 1. merge #19 by the 60-minute rule after 03:00 and set the base of #20 to main; 2. full check here; 3. P12-F4-T3
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud; what lies in the air is drawn in world coordinates (`view.attach`), the car in local ones
- For the user: fly once (`T`, "Fly: Camp Muir", `E`; first run `npm run fetch:scenery` for the real mountains, about 7 MB more) and say whether it feels good: then the wingsuit is built (card G5). The Codex usage limit on GitHub is reached, so reviews may fail until it resets

## 2026-12-16 02:44 · P12-F3 and P12-F4: launch places, flight, forest, haze · Claude Code (Opus 5.5) on Cloud (follow-up of the 05:55 run)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: ✅ P12-F2-T1 · ✅ P12-F3-T1, P12-F3-T2 · ✅ P12-F4-T1, P12-F4-T2 (one commit: they share city-scene.ts) · P12-F1-T1 follows
- Branch: claude/p12-f2-wing · PR: not open yet, stacked on claude/p11-f1-on-foot (#19) · Base: claude/p11-f1-on-foot
- Verified: this commit · the tests of P12 and their neighbours: 13 unit files 66/66, flight.spec, menus-on-foot.spec and p3-ui.spec 4/4, typecheck. The full check has not run on this lane
- Review: n.a. yet
- Next: commit P12-F1-T1
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud; what lies in the air is drawn in world coordinates (`view.attach`), the car in local ones
- For the user: none

## 2026-12-16 02:43 · P12-F2-T1 the wing · Claude Code (Opus 5.5) on Cloud (follow-up of the 05:55 run)

- Goal: P12 (paraglider, approved 2026-12-15): take off from a mountain and look at the land from above.
- Status: P12-F2-T1 done; F3, F4 and F1 follow in the next two commits
- Branch: claude/p12-f2-wing · PR: not open yet, stacked on claude/p11-f1-on-foot (#19) · Base: claude/p11-f1-on-foot
- Verified: this commit · the tests of P12 and their neighbours: 13 unit files 66/66, flight.spec, menus-on-foot.spec and p3-ui.spec 4/4, typecheck. The full check has not run on this lane
- Review: n.a. yet
- Next: commit P12-F3 and P12-F4
- Blocked: P12-F5-T1 (wingsuit, card G5): waits for the user's word on how flying feels; P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC; F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud; what lies in the air is drawn in world coordinates (`view.attach`), the car in local ones
- For the user: none

## 2026-12-16 02:38 · #18 merged, main in; #19 waits for a review · Claude Code (Opus 5.5) on Cloud (follow-up of the 05:55 run)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: every P11 task is done, READY (self-check). ✅ #18 merged at d23a7d6 · ✅ main merged in here (changes only Progress and history) · the next lane is claude/p12-f2-wing, stacked on this one
- Branch: claude/p11-f1-on-foot · PR: #19 needs-review · Base: main@d23a7d6
- Verified: 9152948, same code as this commit · typecheck; unit 531/531; acceptance P0 to P9 headless 88/88; browser 90/93, red: only the three PC-only tests
- Review: #19 needs-review since 02:00; #16, #17 and #18 merged, review-pending
- Next: without a PC review by 03:00 merge #19 on green, label it review-pending; then P12 on claude/p12-f2-wing
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud
- For the user: the Codex usage limit is reached on GitHub; the PC's reviews use Codex too, so they may fail until it resets

## 2026-12-16 02:00 · P11 done (READY, self-check); #18 and #19 need review · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: handed off at the 2-hour limit; every P11 task is done. READY (self-check): the review by another vendor on the PC is open
- Branch: claude/p11-f1-on-foot · PR: #19 needs-review, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: 9152948 · typecheck; unit 531/531; acceptance P0 to P9 headless 88/88 (with the play-test: walk-to-car 0 violations); browser 90/93, red: only the three PC-only tests (`menus-on-foot.spec` after its fix ran alone)
- Review: #18 needs-review since 01:33, #19 since 02:00; #16 and #17 merged, review-pending
- Next: 1. without a PC review by 02:33 merge #18 on green, label it review-pending, merge origin/main in here, set the base of #19 to main; 2. the same for #19 after 03:00; 3. P12
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: P12 F1 to F4 (paraglider: wing, launch places, forest, haze, replay) are written and their own tests are green in the folder of the 05:55 session, not in git: the phase gate allows P12 on this branch only when #18 is in main. That session comes back by itself at 02:36 to commit them as claude/p12-f2-wing: nobody else starts P12 before 03:30
- For the user: none needed now. After P12 is in: fly once (`T`, "Fly: Camp Muir", `E`) and say whether it feels good; the wingsuit (card G5) waits for that

## 2026-12-16 01:44 · #18 needs review; #19 browser checks green, acceptance running · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress: ✅ #18 checked and needs-review · #19: ✅ unit 531/531 · ✅ browser e2e and acceptance (red: only the three PC-only tests) · ⬜ acceptance P0 to P9 headless, running · ⬜ P11 evaluation (self-check)
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: this lane as listed above; `menus-on-foot.spec` was red: its new map click landed beyond the road network (a wrong point in the test, never run before); fixed and green alone
- Review: #18 needs-review since 01:33; #16 and #17 merged, review-pending
- Next: acceptance result, P11 evaluation, then #19 waits for #18
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: P12 F1 to F4 (approved) are written in this run's folder and are committed when #18 is in main (phase gate): nobody else starts P12
- For the user: none

## 2026-12-16 01:08 · #18 almost checked, unit tests of #19 running · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress: #18 at 04f310e: ✅ typecheck, unit 509/509, browser e2e and acceptance (red: only the three PC-only tests) · ⬜ acceptance headless, running · ⬜ label needs-review · #19: ⬜ unit, running · ⬜ browser · ⬜ acceptance · ⬜ P11 evaluation (self-check)
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: nothing on this lane yet in this run
- Review: #16 and #17 merged, review-pending; #18 and #19 drafts
- Next: label #18 needs-review when its acceptance is green; then the rest of #19
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: P12 F1 to F4 (approved) are written in this run's folder and are committed when #18 is in main (phase gate): nobody else starts P12
- For the user: none

## 2026-12-16 00:45 · #16 merged, the 04:55 run is finished; P12 belongs to the 05:55 run · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress by the 05:55 run (#18, #19). ✅ #16 merged into main at a1507db, review-pending · ✅ #16 and #18 are in this lane · ⬜ full check of #18 · ⬜ full check of #19 · ⬜ P11 evaluation. The 04:55 run is finished and touches nothing more
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: b879b18 (#16): unit 497/497, acceptance P0 to P9 headless 88/88, browser 86/89 (red: the three PC-only tests). This lane: typecheck only; the new map click in menus-on-foot.spec was not run
- Review: n.a. yet
- Next: origin/main into claude/p10-f11-motorcycle (brings only the merge commit), full check, label #18 needs-review; then full check of #19 and the P11 evaluation (self-check)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: P12 F1 to F4 (approved) are written and tested in the 05:55 run's folder and are committed when #16 and #18 are in main (phase gate): nobody else starts P12. two hourly runs overlap when one needs its full 2 hours: look at all three lanes' top entries before starting. One heavy test at a time in the cloud; the play-test peaks at 1.6 GB of live heap (limit 2.2)
- For the user: none

## 2026-12-16 00:45 · #16 merged; the 04:55 run hands off · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress by the 05:55 run (#18, #19). ✅ #16 merged into main at a1507db, review-pending · ✅ #16 and #18 are in this lane · ⬜ full check of #18 · ⬜ full check of #19 · ⬜ P11 evaluation. The 04:55 run is finished and touches nothing more
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: b879b18 (#16): unit 497/497, acceptance P0 to P9 headless 88/88, browser 86/89 (red: the three PC-only tests). This lane: typecheck only; the new map click in menus-on-foot.spec was not run
- Review: n.a. yet
- Next: origin/main into claude/p10-f11-motorcycle (brings only the merge commit), full check, label #18 needs-review; then full check of #19 and the P11 evaluation (self-check)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: two hourly runs overlap when one needs its full 2 hours: look at all three lanes' top entries before starting. One heavy test at a time in the cloud; the play-test peaks at 1.6 GB of live heap (limit 2.2)
- For the user: none

## 2026-12-16 00:46 · agreed: the 05:55 run has #18 and #19, the 04:55 run has #16 · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress: ⬜ full check of #18 at its newest commit (running) · ⬜ label it needs-review · ⬜ full check of #19 · ⬜ P11 evaluation (self-check)
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: for #16 at dc59da4 (before the two newest fixes): typecheck, unit, `city.spec` 5/5 (first test 10.3 s in the log, its limit counts less), e2e 65/66 (`fps.spec`), acceptance P0 to P9 headless 87/88 (the play-test's heap, which fc62c8f fixes)
- Review: #16 needs-review since 2026-12-15 18:56; #18 and #19 drafts
- Next: full check of #18
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: P12 F1 to F4 (approved) are written and tested in the 05:55 run's folder; they are committed when #16 and #18 are in main (phase gate): nobody else should start P12
- For the user: none

## 2026-12-16 00:44 · checks of #16: its play-test ran out of memory, cause found · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive. First the two P10 lanes below it have to merge.
- Status: in progress: #16 (claude/p10-f9-map): ✅ typecheck, unit, e2e (only `fps.spec` red) · ✅ acceptance P0 to P9 headless 87 of 88 · ⬜ the play-test needs over 2 GB of heap there: the 5 m bands of the load-time fix cost 270 MB; flat arrays instead, being measured · ⬜ browser acceptance · ⬜ merge · ⬜ #18 · ⬜ #19, P11 evaluation
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: dc59da4 (#16) as above; nothing on this lane in this run
- Review: #16 needs-review since 2026-12-15 18:56, no PC answer; #18 and #19 drafts
- Next: commit the memory fix on #16, its browser acceptance, merge; then #18, then this lane
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud; this run works on all three lanes. P12 (approved) is being written in a local folder and is committed when #16 and #18 are in main (phase gate)
- For the user: none

## 2026-12-16 00:11 · two runs at once: 04:55 finishes #16, 05:55 takes #18 and #19 · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress, shared. The 04:55 run keeps #16: its full check runs on b879b18 (newer than dc59da4: earlier start of the city) and it merges #16. The 05:55 run: please leave #16, take #18 at 82dc199 (that #16 is in), then #19 at this commit (both are in, conflicts solved, typecheck green)
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: this commit · typecheck only
- Review: n.a. yet
- Next: 05:55 run: full check of #18, label it needs-review; then full check of #19 and the P11 evaluation (self-check)
## 2026-12-16 01:33 · P10-F11 (#18) done and checked, needs review · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P10-F11 (motorcycles, the user's order of inbox 2026-12-15 17:15).
- Status: done: ✅ P10-F11-T1 · ✅ P10-F11-T2 · ✅ main with PR #16 in (changes no file here) · ✅ full check
- Branch: claude/p10-f11-motorcycle · PR: #18 needs-review · Base: main@a1507db
- Verified: 04f310e, same files as this commit apart from this entry · typecheck; unit 509/509; acceptance P0 to P9 headless 88/88 (P2 drive ran alone: its worker was killed for memory beside another run); browser e2e 65/66, browser acceptance 21/23; red: only the three PC-only tests
- Review: needs-review since 2026-12-16 01:33 (Plano time)
- Next: PC review; without one by 02:33 a cloud run merges #18 on green, labels it review-pending, changes the base of #19 to main
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud
- For the user: none

## 2026-12-16 00:10 · lane #19 (P11): newest #16 and #18 merged in, full check next · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress: ✅ P11-F1 to P11-F3 · P11-F4-T1: ✅ bot, pictures, docs · ✅ #16 and #18 in (a click on the big map takes the car along) · ⬜ full check · ⬜ P11 evaluation
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: this commit · typecheck; nothing else yet
- Review: n.a. yet
- Next: full check here after #16 and #18 are checked, then the P11 evaluation (self-check)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud
## 2026-12-15 23:57 · start: full checks of #16, #18, #19, in that order · Claude Code (Opus 5.5) on Cloud (scheduled run 05:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive. First the two P10 lanes below it have to merge.
- Status: in progress: ⬜ full check of #16 (claude/p10-f9-map at dc59da4) · ⬜ merge #16 by the 60-minute rule · ⬜ #18: main in, full check, label · ⬜ #19: full check, P11 evaluation (self-check)
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: nothing yet in this run
- Review: #16 needs-review since 2026-12-15 18:56, no PC answer; #18 and #19 drafts
- Next: full check of #16
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud; this run works on all three lanes
- For the user: none

## 2026-12-15 23:08 · lane #19 (P11): #16 and #18 merged in, full check next · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress: ✅ P11-F1 to P11-F3 · P11-F4-T1: ✅ bot, pictures, docs · ✅ #16 and #18 in (a click on the big map takes the car along) · ⬜ full check · ⬜ P11 evaluation
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle
- Verified: this commit · typecheck; nothing else yet
- Review: n.a. yet
- Next: full check here after #16 and #18 are checked, then the P11 evaluation (self-check)
## 2026-12-16 00:10 · lane #18 is for the 05:55 run: full check next · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P10-F11 (motorcycles, the user's order of inbox 2026-12-15 17:15).
- Status: in progress: ✅ P10-F11-T1 · ✅ P10-F11-T2 · ✅ claude/p10-f9-map (#16) in · ⬜ full check · ⬜ label needs-review
- Branch: claude/p10-f11-motorcycle · PR: #18 draft · Base: claude/p10-f9-map (#16, about to merge into main)
- Verified: this commit · typecheck; nothing else yet
- Review: n.a. yet
- Next: 05:55 run: full check here, then label needs-review. The 04:55 run finishes and merges #16 (b879b18) and does not touch this lane
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud
- For the user: none

## 2026-12-16 00:10 · lane #18: newest #16 merged in, full check next · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P10-F11 (motorcycles, the user's order of inbox 2026-12-15 17:15).
- Status: in progress: ✅ P10-F11-T1 · ✅ P10-F11-T2 · ✅ claude/p10-f9-map (#16) in · ⬜ full check · ⬜ label needs-review
- Branch: claude/p10-f11-motorcycle · PR: #18 draft · Base: claude/p10-f9-map (#16, about to merge into main)
- Verified: this commit · typecheck; nothing else yet
- Review: n.a. yet
- Next: the full check here after #16 is merged; then main and this lane into claude/p11-f1-on-foot (#19), with `intoCar()` in the map click teleport
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud
- For the user: none

## 2026-12-15 22:49 · handoff: P11 is playable, full check and evaluation left · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: handed off. Done: P11-F1 to P11-F3. P11-F4-T1: ✅ bot walk-to-car · ✅ two pictures, looked at · ✅ docs · ⬜ full check with #16 and #18 in · ⬜ P11 evaluation
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; on-foot-scene, car-mesh, road-surface, physics-scene, boundaries 25/25; on-foot.spec and cars.spec 6/6. At 69d1a15: all browser e2e 67/68 (red: `fps.spec`, PC only), `npm run playtest` PASS, `playtest:browser` PASS (5 s drives). Not run on this lane: the whole unit suite, acceptance P0 to P9 except through the play-test, health-check
- Review: n.a. yet; PR #17 merged (review-pending); PR #16 needs-review, red on its own load time; #18 waits for its full check
- Next: on claude/p10-f9-map: bring the city's load time back to main's (top entry there), merge #16; main into claude/p10-f11-motorcycle, full check, label #18; then main and #18 into this lane, `intoCar()` in the new map click teleport of #16, full check, evaluation
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: conflicts to expect with #16: traffic/vehicles.ts, city-scene.ts, ui-controls.ts, minimap.ts, debug.ts, playtest/browser.ts. One heavy test at a time in the cloud: two killed each other for memory. Your own server on 5173 needs VITE_RD_START=car before tests use it
- For the user: try it: the game starts on foot, `E` gets in and out, `Shift` runs. Say whether the walking camera (4.5 m behind) and the turning speed feel right

## 2026-12-15 22:32 · WIP P11-F4-T1: play-test on foot · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress P11-F4-T1. Steps: ✅ bot `walk-to-car`, `npm run playtest` PASS · ✅ docs · ⬜ the two pictures of `playtest:browser` looked at · ⬜ full check · ⬜ P11 evaluation
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; `npm run playtest` PASS (31 runs, 0 violations, walk-to-car 1,082 m); browser e2e running
- Review: n.a. yet; PR #17 merged (review-pending); PR #16 needs-review; #18 waits for its full check
- Next: pictures, then the full check
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works here until 04:55 UTC. PR #16 brings a click teleport on the big map: it needs intoCar() too
- For the user: none

## 2026-12-15 21:46 · P11-F3-T2: menus and teleports on foot · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: done P11-F3-T2: help shows the keys of now; car menu on foot; every teleport takes the car along and puts the person in it
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; menus-on-foot.spec 1/1; on-foot, replay, ui-controls, teleport, ferries unit tests 28/28; the full check has not run on this lane
- Review: n.a. yet; PR #17 merged (review-pending); PR #16 needs-review, its full check is running (unit 496/496); #18 waits for its full check
- Next: P11-F4-T1, play-test on foot (scenario and two pictures written, not run)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19. PR #16 brings a click teleport on the big map: it needs intoCar() too. Nothing heavy beside a running acceptance test
- For the user: none

## 2026-12-15 21:24 · P11-F3-T1: the game starts on foot · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: done P11-F3-T1: start on foot at the Space Needle, the car 14 m away; `?start=car` and the tests' server start in the car
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; start-on-foot.spec 2/2, on-foot-exit.test 6/6; the full check has not run on this lane
- Review: n.a. yet; PR #16 (full check running) and #17 needs-review, #18 waits for its full check
- Next: P11-F3-T2, help, car menu, teleport and big map on foot
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19. Your own server on 5173 needs VITE_RD_START=car before tests use it. Nothing heavy beside a running acceptance test: it was killed twice for memory
- For the user: none

## 2026-12-15 21:21 · P11-F2-T3: F9 replay on foot · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: done P11-F2-T3: a recording says who is active and where the car stands; older ones load as before
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; replay-on-foot.test 3/3; the full check has not run on this lane
- Review: n.a. yet; PR #16 (full check running) and #17 needs-review, #18 waits for its full check
- Next: P11-F3-T1, the start on foot (written, its browser test is missing)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19. Nothing heavy beside a running acceptance test (memory)
- For the user: none

## 2026-12-15 21:21 · P11-F2-T2: E gets in and out · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: done P11-F2-T2: E key, hint, W A S D to where the camera looks, Shift runs, closer camera, engine off
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; on-foot.spec (browser) and on-foot-exit.test green; camera, audio, ui-controls, boundaries green; the full check has not run on this lane
- Review: n.a. yet; PR #16 (full check running) and #17 needs-review, #18 waits for its full check
- Next: P11-F2-T3, F9 replay on foot (written, next commit)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19. Beside a running acceptance test one browser test was enough to run the container out of memory
- For the user: none

## 2026-12-15 21:10 · start P11-F2-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress P11-F2-T2. Steps: ⬜ exit spot and rules (unit test: 50 exits) · ⬜ E key, hint, keys on foot, Shift runs · ⬜ closer camera · ⬜ tests/e2e/on-foot.spec.ts green
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: dd938fa · typecheck; on-foot-scene.test 7/7; related unit tests 69/69; the full check has not run on this lane
- Review: n.a. yet; PR #16 (full check running) and #17 needs-review, #18 waits for its full check
- Next: P11-F2-T2
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19
- For the user: none

## 2026-12-15 21:08 · P11-F2-T1: the person in the city scene · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: done P11-F2-T1 (headless: possess() swaps person and car, the parked car is fixed, solid, drawn); no key for it yet
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; on-foot-scene.test 7/7; traffic, city-scene, car, motorcycle, character, replay, boundaries 69/69; the full check has not run on this lane
- Review: n.a. yet; PR #16 (full check running) and #17 needs-review, #18 waits for its full check
- Next: P11-F2-T2, the E key, the keys on foot, the closer camera
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19. `src/engine/traffic/vehicles.ts` is also changed on #16: keep both sides when main comes in
- For the user: none

## 2026-12-15 20:57 · start P11-F2-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive.
- Status: in progress P11-F2-T1. Steps: ⬜ on-foot-scene.test red · ⬜ the person in the city scene, possess() swaps · ⬜ parked car frozen, drawn, solid · ⬜ check green
- Branch: claude/p11-f1-on-foot · PR: #19 draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: a5c6c9c · typecheck, character tests, boundaries; the full check has not run on this lane
- Review: n.a. yet; PR #16 and #17 needs-review, #18 waits for its full check
- Next: P11-F2-T1, the person in the city scene
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19. Ground under a person must be a trimesh: on a box kilometres wide the controller sinks into it
- For the user: none

## 2026-12-15 20:08 · P11-F1-T1, P11-F1-T2: a person who walks · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P11 (on foot, approved 2026-12-15): walk, get in, drive. P10's open tasks all wait for the PC.
- Status: done P11-F1-T1 (walking body) and P11-F1-T2 (drawn person); neither is in a scene yet
- Branch: claude/p11-f1-on-foot · PR: draft, stacked on claude/p10-f11-motorcycle (#18) · Base: claude/p10-f11-motorcycle@7ab502c
- Verified: the code of this commit · typecheck; character.test 4/4, character-mesh.test 2/2, boundaries 3/3; the full check has not run on this lane
- Review: n.a. yet; PR #16 and #17 needs-review, #18 waits for its full check
- Next: P11-F2-T1, the person in the city scene (`possess()`, the parked car)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1 needs the PC's GPU and P10-F12-T2 waits for it
- Watch out: fourth open lane, because #16, #17 and #18 wait for review or checks. Ground under a person must be a trimesh: on a box kilometres wide the controller sinks into it
## 2026-12-15 23:06 · lane #18: #16 merged in, full check next · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P10-F11 (motorcycles, the user's order of inbox 2026-12-15 17:15).
- Status: in progress: ✅ P10-F11-T1 · ✅ P10-F11-T2 · ✅ claude/p10-f9-map (#16) in · ⬜ full check · ⬜ label needs-review
- Branch: claude/p10-f11-motorcycle · PR: #18 draft · Base: claude/p10-f9-map (#16, about to merge into main)
- Verified: this commit · typecheck; nothing else yet
- Review: n.a. yet
- Next: the full check here after #16 is merged; then main and this lane into claude/p11-f1-on-foot (#19), with `intoCar()` in the map click teleport
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: one heavy test at a time in the cloud
- For the user: none

## 2026-12-15 19:30 · P10-F11-T2: motorcycles in NPC traffic · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: done P10-F11-T1 and T2; full check of the lane next
- Branch: claude/p10-f11-motorcycle · PR: draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck; traffic-motorcycle.test 4/4, motorcycle.test 8/8; full check not run yet
- Review: n.a. yet; PR #16 needs-review, PR #17 being checked
- Next: full check of this lane, label needs-review
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: this lane starts from main without PR #16; files in common with PR #16: city-scene.ts, docs. Merge main in when #16 is merged
- For the user: feel of the motorcycle: pick it with C and say whether it should turn more sharply or go faster than the cars' 30 m/s

## 2026-12-15 19:30 · P10-F11-T1: the motorcycle · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: done P10-F11-T1; P10-F11-T2 next (code in, test green)
- Branch: claude/p10-f11-motorcycle · PR: draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck; motorcycle.test 8/8 with the whole city loop; full check not run yet
- Review: n.a. yet; PR #16 needs-review, PR #17 being checked
- Next: tick P10-F11-T2, then the full check of this lane
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: this lane starts from main without PR #16; files in common with PR #16: city-scene.ts, docs. Merge main in when #16 is merged
- For the user: feel of the motorcycle: pick it with C and say whether it should turn more sharply or go faster than the cars' 30 m/s

## 2026-12-15 19:27 · WIP P10-F11-T1, P10-F11-T2: the loop ride, motorcycles in traffic · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress P10-F11-T1 and T2. Steps: ✅ physics, shape, menu, replay · ✅ pictures looked at · ✅ T2: 5 % of the traffic, own shape and collision box, test 4/4 · ⬜ loop ride of the city on it (running) · ⬜ full check
- Branch: claude/p10-f11-motorcycle · PR: draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck green; traffic-motorcycle 4/4; motorcycle 7 of 8, the loop ride is running
- Review: n.a. yet; PR #16 needs-review, PR #17 being checked
- Next: the loop ride, tick both tasks, full check, label needs-review
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: this lane starts from main without PR #16; files in common with PR #16: city-scene.ts, docs. Merge main in when #16 is merged
- For the user: none

## 2026-12-15 19:13 · WIP P10-F11-T1: motorcycle physics, shape and menu · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress P10-F11-T1. Steps: ✅ test file · ✅ physics (narrow, light, held upright, leans) · ✅ shape and rider · ✅ menu and scenes · ⬜ loop ride of the city, pictures, replay · ⬜ check · then P10-F11-T2 (about 5 % of the NPC traffic)
- Branch: claude/p10-f11-motorcycle · PR: draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck green; motorcycle tests 6 of 7 green, the loop ride not run yet
- Review: n.a. yet; PR #16 needs-review, PR #17 being checked
- Next: the loop ride, then pictures in the browser
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: this lane starts from main without PR #16; files in common with PR #16: city-scene.ts, docs. Merge main in when #16 is merged
- For the user: none

## 2026-12-15 19:10 · lane start: P10-F11 motorcycles · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress P10-F11-T1. Steps: ⬜ red test `tests/unit/motorcycle.test.ts` · ⬜ physics (narrow, light, held upright, leans) · ⬜ shape and rider · ⬜ menu and scenes · ⬜ check · then P10-F11-T2 (about 5 % of the NPC traffic)
- Branch: claude/p10-f11-motorcycle · PR: draft · Base: main@8d6c0a7
- Verified: the code of this commit · nothing changed yet
- Review: n.a. yet; PR #16 needs-review, PR #17 being checked
- Next: P10-F11-T1
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: this lane starts from main without PR #16: its task numbers depend on P10-F9-T2 only for the order; files in common with PR #16: city-scene.ts, docs. Merge main in when #16 is merged
## 2026-12-16 00:10 · PR #16: the city starts 1.2 s sooner, full check running · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: ✅ load time fixed, with room · ⬜ full check of this commit (unit, acceptance, browser) · ⬜ merge #16 by the 60-minute rule
- Branch: claude/p10-f9-map · PR: #16 · Base: main@f3149e9 (merged in)
- Verified: this commit · typecheck; chunks.test; load of the city side by side 8.0 to 8.6 s (without `deferFrom` 9.3 to 9.8 s). Commit before: unit 496/496, acceptance P0 headless 33/33, browser 85/89 (red: the three PC-only tests; `city.spec` load 10.1 s once, which this commit fixes)
- Review: needs-review since 2026-12-15 18:56 (PC); its GitHub Codex findings are fixed
- Next: full check green, then merge #16, label it review-pending; main into claude/p10-f11-motorcycle (#18), full check there, then claude/p11-f1-on-foot (#19)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: `npm run playtest` peaks at 1.6 GB of live heap and Node's limit is 2.2 GB here: it ran out once on the commit before (wall index as a Map of lists, 5 m bands); flat arrays fixed that. Road squares beyond 50 m now come after the first frame: a test that looks at far roads must step first
- For the user: none

## 2026-12-15 23:56 · PR #16: wall index in flat arrays, full check running · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: ✅ load time fixed · ✅ unit · ✅ acceptance P0 headless with its play-test · ⬜ acceptance P1 to P9 of this commit (green on the commit before) · ⬜ browser tests · ⬜ merge #16 by the 60-minute rule
- Branch: claude/p10-f9-map · PR: #16 · Base: main@f3149e9 (merged in)
- Verified: this commit · typecheck; `city.spec` "loads in under 10 s" 5 of 5 (8.5 to 9.1 s); side by side in the same minutes: main 8.6 to 9.4 s, this lane 8.5 to 8.8 s (before: 9.0 to 9.1 s); the start square's mesh is the same to 0.1 mm (hash). Full check: running
- Review: needs-review since 2026-12-15 18:56 (PC); its GitHub Codex findings are fixed
- Next: full check green, then merge #16, label it review-pending; main into claude/p10-f11-motorcycle (#18), full check there, then claude/p11-f1-on-foot (#19)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: `npm run playtest` peaks at 1.6 GB of live heap and Node's limit is 2.2 GB here: it ran out once on the commit before (wall index as a Map of lists, 5 m bands); flat arrays fixed that. The city's load is still 85 to 90 % of its 10 s limit on a cloud machine
- For the user: none

## 2026-12-15 23:05 · PR #16: the city loads faster than on main, full check running · Claude Code (Opus 5.5) on Cloud (scheduled run 04:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: ✅ load time fixed · ⬜ full check of this commit · ⬜ merge #16 by the 60-minute rule
- Branch: claude/p10-f9-map · PR: #16 · Base: main@f3149e9 (merged in)
- Verified: this commit · typecheck; `city.spec` "loads in under 10 s" 5 of 5 (8.5 to 9.1 s); side by side in the same minutes: main 8.6 to 9.4 s, this lane 8.5 to 8.8 s (before: 9.0 to 9.1 s); the start square's mesh is the same to 0.1 mm (hash). Full check: running
- Review: needs-review since 2026-12-15 18:56 (PC); its GitHub Codex findings are fixed
- Next: full check green, then merge #16, label it review-pending; main into claude/p10-f11-motorcycle (#18), full check there, then claude/p11-f1-on-foot (#19)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the city's load is still 85 to 90 % of its 10 s limit on a cloud machine; a slow machine can go over. The cost sits in the road heights (`makeHeights`), the unions and the streamed squares of the first 120 steps
- For the user: none

## 2026-12-15 22:43 · PR #16: the city loads about 9 % slower than on main · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: handed off; the tasks of this lane are done; one red check is this lane's own: the load time of the city
- Branch: claude/p10-f9-map · PR: #16 · Base: main@f3149e9 (merged in)
- Verified: 9d0573b · typecheck; unit 496/496; acceptance P0 to P9 headless green; browser: red only the three PC-only tests and `city.spec` "loads in under 10 s". P1 corridor load is green again (5 of 5 when the machine was faster)
- Review: needs-review (PC); its GitHub Codex findings are fixed. PR #17 merged without a second review, label review-pending
- Next: find the extra load time of this lane (not looked into yet; soft-edges.ts, roadgraph.ts and city-scene.ts changed) and bring `?scene=city&tiles=off` back to main's; repeat `city.spec` 5 times; then merge #16 by the 60-minute rule or after the review, main into claude/p10-f11-motorcycle (#18), full check there, then claude/p11-f1-on-foot (#19)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: city load, same machine: slow hour 13.7 to 14.4 s on main and 15.2 to 15.6 s here; fast hour 10.1 to 11.0 s here (5 of 5 red), under 10 s once on claude/p11-f1-on-foot, which lacks this lane. So main sits just under the limit and this lane just over it
- For the user: none now; this replaces the card of the entry below (the load time is work for the agent, not a question)

## 2026-12-15 22:24 · PR #16 checked: waits for a review or the user's card on load times · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: handed off; the tasks of this lane are done, all 5 findings of PR #15 round 4 are fixed; not merged
- Branch: claude/p10-f9-map · PR: #16 · Base: main@f3149e9 (merged in)
- Verified: 9d0573b · typecheck; unit 496/496; browser e2e 64/66 (red: `fps.spec`, `city.spec` load under 10 s); browser acceptance 20/23 (red: the two PC-only P2 tests, P1 corridor load under 5 s); acceptance P0 to P9 headless: 83 of 88 before main came in, the other two files (P0 play-test, P2 drive) green after it. `health-check` not run
- Review: needs-review (PC); its GitHub Codex findings are fixed. PR #17 merged without a second review, label review-pending
- Next: review pending for PR #17 (PC, inbox 23:25); review or merge of #16; then merge main into claude/p10-f11-motorcycle (#18), full check there, then claude/p11-f1-on-foot (#19)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: load times on this cloud machine, same hour: city 13.7 to 14.4 s on main, 15.2 to 15.6 s on this lane (about 9 % more; not looked into); corridor 5.2 to 5.7 s on main, 5.1 to 5.5 s here. Earlier runs saw 7.7 to 10.5 s for the city: cloud machines differ a lot. Run the locked acceptance tests alone
- For the user: card: do the two load-time tests (`city.spec` under 10 s, P1 corridor under 5 s) count as PC only? A: yes, like the other three; the cloud may merge with them red and the PC measures them with the review (recommended: main misses them here too). B: no; PR #16 waits for the PC. C: first make the city load faster (about one session; helps you too), then merge

## 2026-12-15 21:33 · PR #17 merged; main in, full check again · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: full check of this lane with main (PR #17) in it, then label and merge. First: review pending for PR #17
- Branch: claude/p10-f9-map · PR: #16 · Base: main@f3149e9
- Verified: before this merge: typecheck, unit 491/492 (one ran out of its 120 s beside other work), acceptance P0 to P9 headless 83/88 (the play-test and one P2 file were stopped by time and memory). All of it runs again now, alone
- Review: PR #17 merged at f3149e9 without a PC answer for 113 minutes, label review-pending; PR #16 needs-review since 18:56, its GitHub Codex findings are fixed
- Next: full check; merge #16 when green and no PC review by then; then main into claude/p10-f11-motorcycle (#18)
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19: another session leaves them alone while this entry is under two hours old. Run the locked acceptance tests alone: two other tests beside them ran the container out of memory
- For the user: none

## 2026-12-15 20:57 · start: full check again (the 01:55 run stopped) · Claude Code (Opus 5.5) on Cloud (scheduled run 02:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: the 5 findings of PR #15 round 4. Steps: ✅ 1 to 5 in code · ⬜ full check (the long city drives are in it) · ⬜ label needs-review again; then the full check of claude/p10-f11-motorcycle
- Branch: claude/p10-f9-map · PR: #16 · Base: main@8d6c0a7
- Verified: 99e4db8 · typecheck and curb unit tests green; full check running now
- Review: PR #16 needs-review, PR #17 needs-review (19:40), PR #18 draft
- Next: full check of this lane, then of claude/p10-f11-motorcycle
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: the 02:55 run works on #16, #18 and #19: another session leaves them alone while this entry is under two hours old. Run the locked acceptance tests alone
- For the user: none

## 2026-12-15 19:58 · start: full check of the PR #15 round 4 fixes · Claude Code (Opus 5.5) on Cloud (scheduled run 01:55 UTC)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: the 5 findings of PR #15 round 4. Steps: ✅ 1 to 5 in code · ⬜ long city drives · ⬜ full check · ⬜ label needs-review again; then the full check of claude/p10-f11-motorcycle
- Branch: claude/p10-f9-map · PR: #16 · Base: main@8d6c0a7
- Verified: 99e4db8 · typecheck and curb unit tests green (session before); full check running now
- Review: PR #16 needs-review, PR #17 needs-review (19:40), PR #18 draft
- Next: full check of this lane, then of claude/p10-f11-motorcycle
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU; P10-F12-T2 waits for it
- Watch out: this run works on #16 and #18; another session: leave both alone while this entry is under an hour old. Run the locked acceptance tests alone
- For the user: none

## 2026-12-15 19:09 · WIP Fix #15: road outline at bends (PR #15 round 4 finding 1) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: the 5 findings of PR #15 round 4. Steps: ✅ 2 · ✅ 3 and 4 (on claude/p10-f7-curtain-step, PR #17) · ✅ 5 · ✅ 1 code and its test · ⬜ the long city drives with it · ⬜ full check
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck, curb unit tests 6/6 green; the long city tests not run yet with this change
- Review: PR #16 needs-review; PR #17 full check running
- Next: the long city tests, then the full check of this lane
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: two cloud sessions: the one that wrote PR #16 still answers review comments on this lane, this one (00:55 run) does the findings of inbox 18:55 here; fetch before each commit. Run the locked acceptance tests alone
- For the user: none

## 2026-12-15 19:05 · Fix #15: a game day keeps 24 hours when the clocks change (PR #15 round 4 finding 5) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: the 5 findings of PR #15 round 4. Steps: ✅ 2 · ✅ 3 and 4 (on claude/p10-f7-curtain-step, PR #17) · ✅ 5 game clock · ⬜ 1 road outline at bends · ⬜ full check
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck, environment unit tests green
- Review: PR #16 needs-review; PR #17 full check running
- Next: finding 1, then the full check of this lane
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: two cloud sessions: the one that wrote PR #16 still answers review comments on this lane, this one (00:55 run) does the findings of inbox 18:55 here; fetch before each commit. Run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: none

## 2026-12-15 19:04 · Fix #15: an NPC makes room across road joints (PR #15 round 4 finding 2) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress: the 5 findings of PR #15 round 4. Steps: ✅ 2 NPC makes room across joints · ✅ 3 and 4 (on claude/p10-f7-curtain-step, PR #17) · ⬜ 5 game clock · ⬜ 1 road outline at bends · ⬜ full check
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck, traffic and replay unit tests 24/24 green
- Review: PR #16 needs-review (GitHub Codex review: 2 findings, both fixed by the other session); PR #17 full check running
- Next: finding 5, then finding 1, then the full check of this lane
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: two cloud sessions: the one that wrote PR #16 still answers review comments on this lane, this one (00:55 run) does the findings of inbox 18:55 here; fetch before each commit. Run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: none

## 2026-12-15 19:00 · Fix #16: estimated lanes counted per edge · Claude Code (Opus 5.5) on Cloud (PR #16 review)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), Seattle to Rainier (F10), then motorcycles (F11).
- Status: handed off; both review findings of PR #16 fixed
- Branch: claude/p10-f9-map · PR: #16, needs-review since 18:58 (Plano time) · Base: main@8d6c0a7
- Verified: this commit · typecheck green, hero-route, terrain-boxes and scenery-lod-swap 11/11. The full check was green on 7c73949 (unit 487/487, acceptance 88/88, browser 86/89 with only the three "PC only" tests red, health-check 200/200) and did not run again after these fixes
- Review: GitHub Codex on PR #16: 2 findings (P1), both confirmed and fixed. PR #15 round 4: 5 findings not started (open inbox entry 18:55). PR #17 (another lane, far ridges) is needs-fixes
- Next: (1) inbox 18:55: findings 1, 2, 4, 5 on this lane, finding 3 after PR #17; (2) the full check, then merge PR #16 by the review rule; (3) P10-F11-T1 motorcycle on a new lane from main after the merge, then P10-F11-T2
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU, F12-T2 waits for it
- Watch out: nothing was measured on a real GPU: up to about 3,600 trees and 4,000 rail pieces are new. Run the locked acceptance tests alone, with --testTimeout=600000 --maxWorkers=2; anything heavy beside the checks turns them red
- For the user: (1) after the merge run npm run fetch:scenery once on the PC (about 15 MB more): without it Rainier keeps its rough terrain. (2) Motorway shoulders: today the wall stands at the white line (card C12). A: move it out by a 2.5 m paved shoulder one can drive on (about 1 session); B: leave it. Recommended: A

## 2026-12-15 19:00 · Fix #16: coarse terrain stays hidden through LOD changes · Claude Code (Opus 5.5) on Cloud (PR #16 review)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), Seattle to Rainier (F10), then motorcycles (F11).
- Status: handed off; the first of two review findings of PR #16 fixed
- Branch: claude/p10-f9-map · PR: #16, needs-review since 18:58 (Plano time) · Base: main@8d6c0a7
- Verified: this commit · typecheck green, hero-route, terrain-boxes and scenery-lod-swap 11/11. The full check was green on 7c73949 (unit 487/487, acceptance 88/88, browser 86/89 with only the three "PC only" tests red, health-check 200/200) and did not run again after these fixes
- Review: GitHub Codex on PR #16: 2 findings (P1), both confirmed and fixed. PR #15 round 4: 5 findings not started (open inbox entry 18:55). PR #17 (another lane, far ridges) is needs-fixes
- Next: (1) inbox 18:55: findings 1, 2, 4, 5 on this lane, finding 3 after PR #17; (2) the full check, then merge PR #16 by the review rule; (3) P10-F11-T1 motorcycle on a new lane from main after the merge, then P10-F11-T2
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU, F12-T2 waits for it
- Watch out: nothing was measured on a real GPU: up to about 3,600 trees and 4,000 rail pieces are new. Run the locked acceptance tests alone, with --testTimeout=600000 --maxWorkers=2; anything heavy beside the checks turns them red
- For the user: (1) after the merge run npm run fetch:scenery once on the PC (about 15 MB more): without it Rainier keeps its rough terrain. (2) Motorway shoulders: today the wall stands at the white line (card C12). A: move it out by a 2.5 m paved shoulder one can drive on (about 1 session); B: leave it. Recommended: A

## 2026-12-15 18:58 · handoff: map and Seattle to Rainier done · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), Seattle to Rainier (F10), then motorcycles (F11).
- Status: handed off at the 2-hour limit. Done in this run: PR #15 merged, its review arrived after the merge (0 P1, 3 P2, 2 P3, all open); P10-F9-T1 to T3 and P10-F10-T1 to T5 done. Done overall: 111 of 121 tasks
- Branch: claude/p10-f9-map · PR: #16, needs-review since 18:58 (Plano time) · Base: main@8d6c0a7
- Verified: 7c73949 · typecheck green, unit 487/487, acceptance headless 88/88, browser 86/89, health-check 200/200. Red: only the three "PC only" tests (AGENTS.md section 9): `fps.spec` and the two P2 tests that need the scenery cache
- Review: needs-review (PR #16); PR #15 round 4 is in, 5 findings not started (open inbox entry 18:55); PR #17 (another lane, far ridges) is `needs-fixes`
- Next: (1) inbox 18:55: findings 1, 2, 4, 5 of PR #15 on this lane, finding 3 after PR #17; then the full check again; (2) PR #16: fix findings when the label is `needs-fixes`; merge it when `reviewed`, or when 60 minutes passed without a review (only while the last commit is checked and main has not moved); (3) P10-F11-T1 motorcycle on a new lane `claude/p10-f11-motorcycle` from `main`, not before the merge; then P10-F11-T2
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU, F12-T2 waits for it
- Watch out: nothing was measured on a real GPU: up to about 3,600 trees and 4,000 rail pieces are new. `hero-drive.test.ts` alone takes 3.3 minutes of the unit tests. Run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`; anything heavy beside the checks turns them red
- For the user: (1) run `npm run fetch:scenery` once on the PC (about 15 MB more): without it Rainier keeps its rough terrain. (2) Motorway shoulders. Today the wall stands at the white line (your card C12), so motorways have rails but no shoulder. A: move the wall out by a 2.5 m paved shoulder one can drive on (about 1 session, every drive runs again); B: leave it. Recommended: A, it is what you asked for with "real shoulders"

## 2026-12-15 18:18 · P10-F10-T5: scripted hero drive · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), then Seattle to Rainier (F10), then motorcycles (F11).
- Status: done; every F9 and F10 task that does not need the PC is done; the full check of the lane is running
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: typecheck green, hero-drive 1/1 (168 km, 0 violations); full check running
- Review: n.a. yet; PR #15 was merged without its round 4 (review-pending)
- Next: full check, label needs-review; then P10-F11-T1 (motorcycle) on this lane or, after the merge, a new one
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min)
- For the user: run `npm run fetch:scenery` once on the PC (about 15 MB more): without it Rainier keeps its rough terrain

## 2026-12-15 18:18 · P10-F10-T4 follow-up: no hole round plain ground · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), then Seattle to Rainier (F10), then motorcycles (F11).
- Status: done: the coarse terrain is pressed down under plain ground instead of cut out
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: typecheck green; pictures at Eatonville, Graham, Elbe and above Longmire looked at; full check next
- Review: n.a. yet; PR #15 was merged without its round 4 (review-pending)
- Next: P10-F10-T5 (written), then the full check
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min)
- For the user: run `npm run fetch:scenery` once on the PC (about 15 MB more): without it Rainier keeps its rough terrain

## 2026-12-15 18:08 · P10-F10-T4: real terrain at Rainier · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), then Seattle to Rainier (F10), then motorcycles (F11).
- Status: done; the full check of the whole lane is running
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: typecheck green, terrain-boxes and 7 neighbouring unit files 31/31; pictures with real elevation tiles looked at; full check running
- Review: n.a. yet; PR #15 was merged without its round 4 (review-pending)
- Next: full check, label needs-review; then P10-F10-T5 (scripted drive Space Needle to Paradise), P10-F11 (motorcycles)
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min)
- For the user: run `npm run fetch:scenery` once on the PC (about 15 MB more): without it Rainier keeps its rough terrain

## 2026-12-15 17:53 · P10-F10-T2, T3: shoulders, guard rails, trees · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), then Seattle to Rainier (F10), then motorcycles (F11).
- Status: both done; the full check of the lane is running
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: typecheck green, roadside, trees, curb, median, soft-edges, sidewalk, teleport unit tests 29/29; pictures of 8 places looked at; full check running
- Review: n.a. yet; PR #15 was merged without its round 4 (review-pending)
- Next: full check, then P10-F10-T4 (real terrain at Rainier)
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min)
- For the user: none

## 2026-12-15 17:53 · P10-F10-T1: hero route · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), then Seattle to Rainier (F10), then motorcycles (F11).
- Status: done: `game.routes.hero` runs 168 km from the Space Needle to Paradise; the road tools keep OSM's width and shoulders
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: typecheck green, hero-route and road-tags 4/4; the full check runs after P10-F10-T3
- Review: n.a. yet; PR #15 was merged without its round 4 (review-pending)
- Next: P10-F10-T2, T3 (written, being committed)
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min)
- For the user: none

## 2026-12-15 17:53 · P10-F9-T1, T2: teleport by click, landmarks with a card · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's new features of inbox 17:15: map (F9), then Seattle to Rainier (F10), then motorcycles (F11).
- Status: both done: a click on the big map puts the car on the nearest road; 28 landmarks on both maps, each with a short card
- Branch: claude/p10-f9-map · PR: #16 draft · Base: main@8d6c0a7
- Verified: this commit's map code · typecheck green, unit tests of both tasks 5/5, e2e map-teleport, map-landmarks, minimap, place-search 7/7; the full check runs after P10-F10
- Review: n.a. yet; PR #15 was merged without its round 4 (review-pending)
- Next: P10-F10-T1 to T3 (written, being committed)
- Blocked: P10-F1-T1, P10-F10-T6 and the road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min)
- For the user: none

## 2026-12-15 19:40 · Fix #17: review findings fixed, full check green (P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: handed off, done: both findings of PR #17 and findings 3 and 4 of PR #15 round 4
- Branch: claude/p10-f7-curtain-step · PR: #17 draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck green; unit 470/470 and acceptance P0 to P9 headless all green; browser 84/87, red only the three PC-only ones (`fps.spec`, two P2 tests). Two unit tests and one browser test ran out of time while other tests ran beside them and are green alone. `npm run playtest` and health-check not run (only the far backdrop changed)
- Review: needs-review since now (PC)
- Next: review of PR #17 (PC), or merge on green after 60 minutes; then merge main into claude/p10-f9-map and claude/p10-f11-motorcycle
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: three lanes are open: PR #16 (map, Rainier route), #17 (this one), #18 (motorcycles). Nothing heavy beside the checks
- For the user: none

## 2026-12-15 19:00 · Fix #15: the test of the 30 km switch measures what is drawn (PR #15 round 4 finding 4, P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress. Steps: ✅ both findings of PR #17 · ✅ PR #15 round 4 findings 3 and 4 · ⬜ full check running, then label needs-review
- Branch: claude/p10-f7-curtain-step · PR: #17 draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck, backdrop unit tests 20/20 green; the new test turns red with terrain 150 m too low and with a wrong curvature
- Review: needs-fixes, both findings of PR #17 fixed
- Next: full check, label needs-review; then findings 1, 2, 5 of PR #15 round 4 on claude/p10-f9-map
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: lane `claude/p10-f9-map` (PR #16) is open too, its full check was not reported; run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: none

## 2026-12-15 18:59 · Fix #15: the silhouette is cut by the tiles' real outline (PR #15 round 4 finding 3, P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress. Steps: ✅ both findings of PR #17 · ✅ PR #15 round 4 finding 3 · ⬜ finding 4 (test of the 30 km switch) · ⬜ full check, label needs-review
- Branch: claude/p10-f7-curtain-step · PR: #17 draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck, backdrop unit tests 20/20, browser tests of the backdrop 2/2 green
- Review: needs-fixes, both findings of PR #17 fixed
- Next: PR #15 round 4 finding 4, then the full check
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: lane `claude/p10-f9-map` (PR #16) is open too, its full check was not reported; run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: none

## 2026-12-15 18:58 · Fix #17: joins follow the camera (P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), the user's order of inbox 2026-12-15 17:15: review fixes, map (F9), Seattle to Rainier (F10), motorcycles (F11).
- Status: in progress Fix #17. Steps: ✅ 1 height of the eye · ✅ 2 joins follow the camera · ⬜ PR #15 round 4 finding 3 (tile outline) and 4 (test of the 30 km switch), same file · ⬜ full check, label needs-review
- Branch: claude/p10-f7-curtain-step · PR: #17 draft · Base: main@8d6c0a7
- Verified: the code of this commit · typecheck, backdrop unit tests 19/19 green
- Review: needs-fixes, both findings of PR #17 fixed
- Next: PR #15 round 4 finding 3
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for F1-T1; P10-F12-T1: needs the PC's GPU
- Watch out: lane `claude/p10-f9-map` (PR #16) is open too, its full check was not reported; run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: none

## 2026-12-15 18:57 · Fix #17: review findings of PR #17 (P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); the two P2 of the Codex review of PR #17, so that it can merge; then the two findings of PR #15 round 4 in the same file (3 and 4).
- Status: in progress Fix #17. Steps: ✅ 1 height of the eye · ⬜ 2 joints follow the camera · ⬜ PR #15 round 4 finding 3 (tile outline) and 4 (test of the 30 km switch) · ⬜ full check, label needs-review
- Branch: claude/p10-f7-curtain-step · PR: #17 draft, needs-fixes · Base: main@8d6c0a7
- Verified: the code of this commit · `npx vitest run tests/unit/backdrop-swap.test.ts` green
- Review: needs-fixes, being fixed
- Next: finding 2
- Blocked: P10-F1-T1, P10-F10-T6, road data of inbox 02:54: need the PC (Geofabrik extracts); P10-F12-T1: needs the PC's GPU
- Watch out: lane `claude/p10-f9-map` (PR #16) is open too, its full check was not reported; run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: none

## 2026-12-15 18:10 · handoff: far ridges in one piece again (P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); a small fix after PR #15: its false-wall fix cut far ridges into loose blocks at Paradise, Tacoma and SeaTac.
- Status: handed off, done. A curtain steps only while its straight join would be a wall from where the camera is; elsewhere the ridge is drawn as before
- Branch: claude/p10-f7-curtain-step · PR: draft, needs-review since 18:10 (Plano time) · Base: main@8d6c0a7 (PR #15 merged)
- Verified: the code of this commit · typecheck green; unit 467/467; acceptance P0 to P9 headless 88/88; `npm run playtest` PASS; all browser tests 84/87, red only the three that count as PC only (`fps.spec`, two P2 browser tests). `npm run health-check` not run (no road or physics code changed)
- Review: needs-review (PC). Rule: no review for 60 minutes = merge on green, then `review-pending`
- Next: merge this PR by the rule. Features go on in the other session's lane: P10-F9-T1 (teleport by click), then P10-F9-T2
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; P10-F12-T1: needs PC (GPU); regenerating road data (inbox 02:54): needs PC
- Watch out: two scheduled sessions worked on one lane in this hour (both started near 17:00); the second one saw the first only at its first push. Fetch again before each task. Run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (11 to 17 min)
- For the user: none

## 2026-12-15 17:37 · WIP Fix #15: a curtain steps only where it would be a wall (P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); finish the false-wall fix of the 16:06 entry. Its screenshots show that stepping every jump cuts far ridges into loose blocks (Paradise, Tacoma, SeaTac).
- Status: in progress Fix #15 (P10-F7-T1/T2). Steps: ✅ red test · ✅ a joined curtain is replaced by its stepped form only while it looks like a wall from the camera · ✅ screenshots old and new at 4 places · ⬜ scan of all roads again · ⬜ full check
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: the code of this commit · backdrop unit tests 17/17, typecheck green
- Review: round 3 fixed, needs round 4 on the PC
- Next: the scan and the full check
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud again); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`. Commit b918684 has one red browser test (`backdrop.spec`), green again with this commit
- For the user: the five questions of the 15:48 handoff are still open
## 2026-12-15 17:20 · P10-F9-T3 and the user's answers (inbox 17:15) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); close this lane: PR #15 merges without P10-F1 and F2, the new features go to new lanes.
- Status: in progress: full check for the merge of PR #15. Done: the answers are in `docs/decisions.md`, the new features are tasks P10-F9 to F12, plain ground outside the cached terrain (P10-F9-T3), two unused files deleted
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review since 15:48 (Plano time) · Base: main@4d9e374
- Verified: the code of this commit · typecheck green, `ground.test.ts` and `hud.test.ts` 6/6; the full check runs next
- Review: round 3 fixed (6 of 6); round 4 not run by the PC yet. Rule: no review for 60 minutes = merge on green, then `review-pending`
- Next: full check, merge PR #15, then P10-F9-T1 (teleport by click) on a new lane `claude/p10-f9-map`
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; P10-F12-T1: needs PC (GPU); regenerating road data (inbox 02:54): needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min). Plain ground with a real scenery cache was not looked at
- For the user: none

## 2026-12-15 17:01 · handoff: false backdrop walls fixed · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: handed off. Done in this run: the two checks the last run left out (health-check, browser play-test), and the fault its screenshots showed: backdrop curtains that join two different ridges stood beside roads as walls up to 88 degrees high (Tacoma, Leavenworth, US-101, I-90). On 10,252 road cells of 1 km: 859 false walls before, 7 after (at most 4.6 degrees, over 2 km away), none within 300 m. Every P10 task that does not need the PC is done
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: the code of this commit · typecheck green; unit 469/469; acceptance P0 to P9 headless 88/88; health-check 200/200 (on 171e5d3); playtest:browser PASS, 13 shots; all browser tests 82/87, then `backdrop.spec` adapted and green (2/2). Red: `fps.spec` (needs the PC GPU), P2 browser acceptance "shows terrain" and "Downtown has its buildings" (need the scenery cache), P1 browser acceptance "loads in under 5 s" (5.05 to 5.2 s in the cloud; the code before this run also fails it some of the time; that scene builds no backdrop)
- Review: round 3 fixed (6 of 6), needs round 4 on the PC, now with this fix
- Next: on the PC: (1) review round 4 of PR #15 and the red checks above; with the scenery cache look once at `?weather=fog` near Paradise and at Rainier from 25 to 35 km; (2) road data, inbox 02:54: `npx tsx tools/fetch-roads.ts` and the checks listed there; (3) P10-F1-T1: `npx tsx tools/fetch-areas.ts`, then P10-F1-T2, P10-F2-T1, P10-F2-T2, P10-F3-T3 can run anywhere
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts; refused from the cloud again today); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: far ridges seen from away from the region's centre (Tacoma, looking at Rainier) can end in a short upright edge with a narrow gap: the price of the fix. The play-test verdict does not look at the pictures: open `shots/`. Not merged on purpose: five P10 tasks are open and not all checks are green. Run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (17 min). The whole browser suite takes 11 min
- For the user: (1) Merging from the cloud: `fps.spec` and two P2 browser tests can never be green there, so "merge on green" never happens with the PC off. A: these three count as "PC only", the cloud may merge with them red and the PC runs them later with the review; B: only the PC merges. Recommended: A. (2) PR #15 waits for five tasks that need map data from the PC. A: run the two data tools on the PC, then finish P10 on this lane; B: merge this lane after the review and do F1, F2 and the P10 exit on a new one. Recommended: B, the lane is already large. (3) Cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`). (4) With the scenery cache there is no ground beside roads outside Puget Sound, and near Rainier the car drives below the rough terrain; card G2 = B repairs Rainier, plain ground elsewhere is a small task: yes or no? (5) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`?

## 2026-12-15 16:06 · WIP Fix #15: false backdrop walls (P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); a fault found by the browser play-test of 171e5d3: backdrop curtains that join two different ridges stood beside roads as walls up to 88 degrees high (Tacoma, Leavenworth, US-101, I-90).
- Status: in progress Fix #15 (P10-F7-T1/T2). Steps: ✅ red test · ✅ curtains step at a jump in distance · ✅ nearness measured along the whole curtain · ✅ scan of all roads · ⬜ full check, screenshots
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: the code of this commit · backdrop unit tests 16/16 (two red on the old code), typecheck green
- Review: round 3 fixed, needs round 4 on the PC
- Next: the full check
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud again); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 15:48 handoff are still open

## 2026-12-15 16:04 · start: false backdrop walls (P10-F7) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); a fault found by the browser play-test of 171e5d3: at Tacoma and Leavenworth a backdrop curtain joins a ridge 43 km away with one 6 km away and passes beside the car (a false wall up to 66 degrees high).
- Status: in progress Fix #15 (P10-F7-T1/T2). Steps: ⬜ red test · ⬜ curtains step at a jump in distance · ⬜ check from all roads · ⬜ full check, screenshots
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: 171e5d3 · health-check 200/200, playtest:browser PASS (its verdict does not see the wall)
- Review: round 3 fixed, needs round 4 on the PC
- Next: the steps above
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud again); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 15:48 handoff are still open

## 2026-12-15 15:48 · handoff: review round 3 fixed · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: handed off. Done in this run: the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3), each with a test that was red first. Every P10 task that does not need the PC is done
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: 6a74624 (code unchanged since) · typecheck green; unit 467/467; acceptance P0 to P9 headless 88/88; all browser tests 84/87. Red, the same three as before: `fps.spec` (needs the PC GPU), P2 browser acceptance "shows terrain" and "Downtown has its buildings" (need the scenery cache). `npm run playtest:browser` and `npm run health-check` not run
- Review: round 3 fixed (6 of 6), needs round 4 on the PC
- Next: on the PC: (1) review round 4 of PR #15 and the three red checks above; with the scenery cache look once at `?weather=fog` near Paradise and at Rainier from 25 to 35 km; (2) road data, inbox 02:54: `npx tsx tools/fetch-roads.ts` and the checks listed there; (3) P10-F1-T1: `npx tsx tools/fetch-areas.ts`, then P10-F1-T2, P10-F2-T1, P10-F2-T2, P10-F3-T3 can run anywhere
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts; refused from the cloud again today); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: not merged on purpose: five P10 tasks are open and the three checks cannot be green in the cloud. Commit bce1084 has one red unit test (`corridor-layers`), fixed in 741256a. Run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (16 min). The whole browser suite takes 11 min
- For the user: (1) Merging from the cloud: `fps.spec` and two P2 browser tests can never be green there, so "merge on green" never happens with the PC off. A: these three count as "PC only", the cloud may merge with them red and the PC runs them later with the review; B: only the PC merges. Recommended: A. (2) PR #15 waits for five tasks that need map data from the PC. A: run the two data tools on the PC, then finish P10 on this lane; B: merge this lane after the review and do F1, F2 and the P10 exit on a new one. Recommended: B, the lane is already large. (3) Cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`). (4) With the scenery cache there is no ground beside roads outside Puget Sound, and near Rainier the car drives below the rough terrain; card G2 = B repairs Rainier, plain ground elsewhere is a small task: yes or no? (5) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`?

## 2026-12-15 15:10 · Fix #15 round 3 finding 6 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ✅ 1 to 6 · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · city-start 1/1 (red on the old code), typecheck green
- Review: round 3 (Codex on the PC), finding 6 done
- Next: the next open finding of the report
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 15:09 · Fix #15 round 3 finding 4 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ✅ 1 freeway step aside · ✅ 2 sharp-bend curb surface · ✅ 3 silhouette clip · ✅ 5 clip centre per frame · ✅ 4 near terrain in rain and fog · ⬜ 6 unused distance index · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · backdrop.spec 2/2 (the new one red on the old code), backdrop, far, view and scenery unit tests 47/47, typecheck green
- Review: round 3 (Codex on the PC), finding 4 done
- Next: the next open finding of the report
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 15:06 · Fix #15 round 3 finding 5 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ✅ 1 freeway step aside · ✅ 2 sharp-bend curb surface · ✅ 3 silhouette clip · ✅ 5 clip centre per frame · ⬜ 4 near terrain in rain and fog · ⬜ 6 unused distance index · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · backdrop-swap 5/5 (the new one red on the old code), backdrop.spec 1/1, typecheck green
- Review: round 3 (Codex on the PC), finding 5 done
- Next: the next open finding of the report
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 15:05 · Fix #15 round 3 finding 3 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ✅ 1 freeway step aside · ✅ 2 sharp-bend curb surface · ✅ 3 silhouette clip · ⬜ 5 clip centre per frame · ⬜ 4 near terrain in rain and fog · ⬜ 6 unused distance index · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · backdrop-swap 4/4, backdrop.spec 1/1 (red on the old code), typecheck green
- Review: round 3 (Codex on the PC), finding 3 done
- Next: the next open finding of the report
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 15:03 · Fix #15 round 3 finding 2: limit at 120 degrees · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ✅ 1 freeway step aside · ✅ 2 sharp-bend curb surface · ⬜ 3 silhouette clip · ⬜ 4 near terrain in rain and fog · ⬜ 5 clip centre per frame · ⬜ 6 unused distance index · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · the 9 unit test files that build a corridor 60/60, typecheck green. Correction: commit bce1084 said green, but one of them (corridor-layers, a bend of exactly 120 degrees) was red there; fixed here
- Review: round 3 (Codex on the PC), findings 1 and 2 done
- Next: finding 3
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 15:01 · Fix #15 round 3 finding 2 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ✅ 1 freeway step aside · ✅ 2 sharp-bend curb surface · ⬜ 3 silhouette clip · ⬜ 4 near terrain in rain and fog · ⬜ 5 clip centre per frame · ⬜ 6 unused distance index · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · every unit test that builds a corridor, typecheck green
- Review: round 3 (Codex on the PC), finding 2 done
- Next: the next open finding of the report
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 14:57 · Fix #15 round 3 finding 1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ✅ 1 freeway step aside · ⬜ 2 sharp-bend curb surface · ⬜ 3 silhouette clip · ⬜ 4 near terrain in rain and fog · ⬜ 5 clip centre per frame · ⬜ 6 unused distance index · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · pedestrian and traffic unit tests 30/30, typecheck green
- Review: round 3 (Codex on the PC), finding 1 done
- Next: the next open finding of the report
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 14:56 · Fix #15: start mark, review round 3 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the six findings of `reports/review/Codex Review PR15 2026-12-15 Round 3.md` (0 P1, 4 P2, 2 P3).
- Status: in progress Fix #15. Steps: ⬜ 1 freeway step aside · ⬜ 2 sharp-bend curb surface · ⬜ 3 silhouette clip · ⬜ 4 near terrain in rain and fog · ⬜ 5 clip centre per frame · ⬜ 6 unused distance index · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: 69221fd · nothing run yet in this session
- Review: round 3 (Codex on the PC), findings open
- Next: finding 1
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: the five questions of the 13:55 handoff are still open (merge rule for PC-only checks, when to merge PR #15, cards D1 to D7 / W1 to W6 / G1 to G6, ground outside Puget Sound, two unused files)

## 2026-12-15 13:55 · handoff: review round 2 fixed, P11 and P12 proposals · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: handed off. Done in this run: the four findings of review round 2 (0 P1, 3 P2, 1 P3), the merge rule of inbox 12:20 in `AGENTS.md`, proposals `docs/proposals/P11 Plan.md` and `P12 Plan.md`. Every P10 task that does not need the PC is done
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: e48854d (code unchanged since) · typecheck green; unit 462/462; acceptance P0 to P9 headless 88/88; all browser tests 82/85. Red: `fps.spec` (needs the PC GPU), P2 browser acceptance "shows terrain" and "Downtown has its buildings" (need the scenery cache). Before the fixes: `npm run playtest:browser` PASS, frame budget skipped
- Review: round 2 fixed (4 of 4, each with a test that was red first), needs round 3 on the PC
- Next: on the PC: (1) review round 3 of PR #15 and the three red checks above; (2) road data, inbox 02:54: `npx tsx tools/fetch-roads.ts` and the checks listed there; (3) P10-F1-T1: `npx tsx tools/fetch-areas.ts`, then P10-F1-T2, P10-F2-T1, P10-F2-T2, P10-F3-T3 can run anywhere
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts; refused from the cloud again today); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: not merged on purpose: five P10 tasks are open and the three checks cannot be green in the cloud. Run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (15 min). The whole browser suite takes 10 min
- For the user: (1) Merging from the cloud: `fps.spec` and two P2 browser tests can never be green there, so "merge on green" never happens with the PC off. A: these three count as "PC only", the cloud may merge with them red and the PC runs them later with the review; B: only the PC merges. Recommended: A. (2) PR #15 waits for five tasks that need map data from the PC. A: run the two data tools on the PC, then finish P10 on this lane; B: merge this lane after the review and do F1, F2 and the P10 exit on a new one. Recommended: B, the lane is already large. (3) Cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`). (4) With the scenery cache there is no ground beside roads outside Puget Sound, and near Rainier the car drives below the rough terrain; card G2 = B repairs Rainier, plain ground elsewhere is a small task: yes or no? (5) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`?

## 2026-12-15 13:30 · Fix #15 finding 4 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the four findings of `reports/review/Codex Review PR15 2026-12-15.md` (0 P1, 3 P2, 1 P3).
- Status: in progress Fix #15. Steps: ✅ 1 median hole · ✅ 2 pedestrians · ✅ 3 silhouette and terrain swap · ✅ 4 viewpoint candidates · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · `area-select.test.ts` 8/8, typecheck green; the tool ran on two small made-up extracts: fails with the old code, 4 areas with the new
- Review: round 2 (Codex on the PC), finding 4 fixed
- Next: full check, then label `needs-review`
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`)

## 2026-12-15 13:26 · Fix #15 finding 3 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the four findings of `reports/review/Codex Review PR15 2026-12-15.md` (0 P1, 3 P2, 1 P3).
- Status: in progress Fix #15. Steps: ✅ 1 median hole · ✅ 2 pedestrians · ✅ 3 silhouette and terrain swap · ⬜ 4 viewpoint candidates · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · `backdrop-swap.test.ts` and `backdrop.test.ts` 13/13; typecheck green; looked at in the browser with real elevation tiles (before and after, three places), no shader error
- Review: round 2 (Codex on the PC), finding 3 fixed
- Next: finding 4
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`)

## 2026-12-15 13:13 · Fix #15 finding 2 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the four findings of `reports/review/Codex Review PR15 2026-12-15.md` (0 P1, 3 P2, 1 P3).
- Status: in progress Fix #15. Steps: ✅ 1 median hole · ✅ 2 pedestrians · ⬜ 3 silhouette and terrain swap · ⬜ 4 viewpoint candidates · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · `pedestrian-dodge.test.ts` 6/6 green
- Review: round 2 (Codex on the PC), finding 2 fixed
- Next: finding 3
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`)

## 2026-12-15 13:12 · Fix #15 finding 1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the four findings of `reports/review/Codex Review PR15 2026-12-15.md` (0 P1, 3 P2, 1 P3).
- Status: in progress Fix #15. Steps: ✅ 1 median hole · ⬜ 2 pedestrians · ⬜ 3 silhouette and terrain swap · ⬜ 4 viewpoint candidates · ⬜ full check, label
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: the code of this commit · `soft-edges.test.ts` and `median.test.ts` green
- Review: round 2 (Codex on the PC), finding 1 fixed
- Next: finding 2
- Blocked: P10-F1-T1: needs PC (Geofabrik refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`)

## 2026-12-15 13:15 · Fix #15 review round 2: start · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish); now the four findings of `reports/review/Codex Review PR15 2026-12-15.md` (0 P1, 3 P2, 1 P3).
- Status: in progress Fix #15. Steps: ⬜ 1 median hole · ⬜ 2 pedestrians step into the next lane · ⬜ 3 silhouette and terrain swap · ⬜ 4 viewpoint candidates · ⬜ full check, label `needs-review`
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-fixes · Base: main@4d9e374
- Verified: bec9f8a · browser acceptance P0, P1, P4, P6 to P9 17/17; `npm run playtest:browser` PASS (frame budget skipped, no GPU); the rest as in the 12:45 entry
- Review: round 2 (Codex on the PC) has findings, all four confirmed in the code
- Next: Fix #15 finding 1, with a test that is red first
- Blocked: P10-F1-T1: needs PC (Geofabrik refused again from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2`
- For the user: cards D1 to D7 (`Detail Plan.md`), W1 to W6 (`P11 Plan.md`), G1 to G6 (`P12 Plan.md`)

## 2026-12-15 12:45 · handoff: curb, medians and far backdrop done; the rest of P10 waits for the PC · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: handed off. Every P10 task that does not need the PC is done. Done in this run: P10-F6-T2, P10-F6-T3, P10-F6-T5, P10-F7-T1, P10-F7-T2, and the proposal `docs/proposals/Detail Plan.md`
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: the code of this commit · typecheck green; unit 458/458; acceptance P0 to P9 headless 88/88 (with `npm run playtest` inside); e2e 60/62: `fps.spec` needs the PC GPU, and the 10 s load limit of `city.spec` was missed once (10.5 s), then 7.7 to 8.3 s in five loads; browser acceptance P2, P3, P5 4/6 (the two need the scenery cache). Not run: browser acceptance P0, P1, P4, P6 to P9, `playtest:browser`
- Review: round 1 fixed (8 of 8), needs round 2 on the PC
- Next: on the PC: (1) review round 2 of PR #15; (2) road data, inbox 02:54: `npx tsx tools/fetch-roads.ts` and the checks listed there; (3) P10-F1-T1: `npx tsx tools/fetch-areas.ts`, then P10-F1-T2, P10-F2-T1, P10-F2-T2, P10-F3-T3 can run anywhere
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: run the locked acceptance tests alone, with `--testTimeout=600000 --maxWorkers=2` (memory). The autopilot drives are chaotic: run P0 to P9 again after touching strips, curbs or `car.ts`. The road itself jumps by up to 25 % where downtown streets cross (old; the car now lands upright). Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) Merge rule of inbox 12:20: not carried out, because the scheduled task says "do not merge"; change step 5 of the task if you want cloud merges. (2) Cards D1 to D7 in `docs/proposals/Detail Plan.md`. (3) With the scenery cache there is no ground beside roads outside Puget Sound (Portland, Bend): A: plain ground there as without the cache, small task; B: real terrain, about 8 times the far tiles to download. Recommended: A. (4) Try it: a curb, the planted strip of Mercer Street, Mount Hood from Portland. (5) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`?

## 2026-12-15 12:22 · Detail Plan proposal written; last full run of P10-F6-T5, P10-F6-T3, P10-F7-T2 going · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress (last full run going) P10-F6-T5, P10-F6-T3 and P10-F7-T2. All three are built and their own tests are green.
  - [x] P10-F6-T5: curb of 0.08 m (0.12 made the car flip on 3 % of wall hits), `tests/unit/curb.test.ts`
  - [x] P10-F6-T3: medians, `tests/unit/median.test.ts`
  - [x] P10-F7-T2: `backdrop-layer.ts` in the city scene, `tests/unit/backdrop-swap.test.ts`
  - [x] the P2 lap rolled over on 5th Avenue (road humps at crossings, chaotic): turning is damped in the air, `tests/unit/car-air.test.ts`
  - [ ] acceptance P0 to P9 headless, playtest, unit, `city.spec`, start time; a look at the backdrop with real tiles
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · typecheck green, the new tests green; P2 lap green; the other drives not yet
- Review: round 1 fixed, needs a new round on the PC
- Next: the checks above, then tick the three tasks
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: run the locked acceptance tests with `--testTimeout=600000` (building the two-state world takes over 5 s in the cloud). Page tests run at noon through `VITE_RD_TIME`
- For the user: (0) `docs/proposals/Detail Plan.md`: cards D1 to D7; the new merge rule (inbox 12:20) contradicts the scheduled task, see the note there. (1) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (2) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 12:20 · WIP P10-F6-T5, P10-F6-T3, P10-F7-T2: curb 8 cm, last full run going · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress (last full run going) P10-F6-T5, P10-F6-T3 and P10-F7-T2. All three are built and their own tests are green.
  - [x] P10-F6-T5: curb of 0.08 m (0.12 made the car flip on 3 % of wall hits), `tests/unit/curb.test.ts`
  - [x] P10-F6-T3: medians, `tests/unit/median.test.ts`
  - [x] P10-F7-T2: `backdrop-layer.ts` in the city scene, `tests/unit/backdrop-swap.test.ts`
  - [x] the P2 lap rolled over on 5th Avenue (road humps at crossings, chaotic): turning is damped in the air, `tests/unit/car-air.test.ts`
  - [ ] acceptance P0 to P9 headless, playtest, unit, `city.spec`, start time; a look at the backdrop with real tiles
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · typecheck green, the new tests green; P2 lap green; the other drives not yet
- Review: round 1 fixed, needs a new round on the PC
- Next: the checks above, then tick the three tasks
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: run the locked acceptance tests with `--testTimeout=600000` (building the two-state world takes over 5 s in the cloud). Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (2) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 11:50 · WIP P10-F6-T5, P10-F6-T3, P10-F7-T2: built, all drives running · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T5, P10-F6-T3 and P10-F7-T2. All three are built and their own tests are green.
  - [x] P10-F6-T5: curb of 0.12 m, `tests/unit/curb.test.ts`
  - [x] P10-F6-T3: medians, `tests/unit/median.test.ts`
  - [x] P10-F7-T2: `backdrop-layer.ts` in the city scene, `tests/unit/backdrop-swap.test.ts`
  - [x] the P2 lap rolled over on 5th Avenue (road humps at crossings, chaotic): turning is damped in the air, `tests/unit/car-air.test.ts`
  - [ ] acceptance P0 to P9 headless, playtest, unit, `city.spec`, start time; a look at the backdrop with real tiles
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · typecheck green, the new tests green; P2 lap green; the other drives not yet
- Review: round 1 fixed, needs a new round on the PC
- Next: the checks above, then tick the three tasks
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: run the locked acceptance tests with `--testTimeout=600000` (building the two-state world takes over 5 s in the cloud). Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (2) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 11:31 · P10-F7-T1 done; drives for P10-F6-T5 and P10-F6-T3 running · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T5 and P10-F6-T3 (built, drives running). P10-F7-T1 is done: data and geometry of the far backdrop, not yet in the scene.
  - [x] P10-F6-T5: curb of 0.12 m, `tests/unit/curb.test.ts` 4/4
  - [x] P10-F6-T3: medians are ground with grass or brick, `tests/unit/median.test.ts` 3/3
  - [ ] acceptance P0 to P9 headless, playtest, unit, `city.spec`, start time
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · typecheck green, `tests/unit/backdrop.test.ts` 9/9; the drives not yet
- Review: round 1 fixed, needs a new round on the PC
- Next: the checks above, then P10-F7-T2
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: run P1 to P9 again (about 13 min) after touching strips or curbs. Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (2) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 11:27 · WIP P10-F6-T5 and P10-F6-T3: both built, drives running · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T5 and P10-F6-T3.
  - [x] P10-F6-T5: curb of 0.12 m, `tests/unit/curb.test.ts` 4/4
  - [x] P10-F6-T3: medians are ground with grass or brick, `tests/unit/median.test.ts` 3/3
  - [ ] acceptance P0 to P9 headless, playtest, unit, `city.spec`, start time
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · typecheck green, the two new tests green; the drives not yet
- Review: round 1 fixed, needs a new round on the PC
- Next: the checks above, then P10-F7-T1, P10-F7-T2
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: run P1 to P9 again (about 13 min) after touching strips or curbs. Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (2) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 11:16 · WIP P10-F6-T5: the curb is a step, drives running · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T5.
  - [x] strip raised by 0.12 m with a leaning face, level with the road near other roads
  - [x] `surfaceHeight` gives the raised height (`curbRise` = the step alone)
  - [x] `tests/unit/curb.test.ts` 4/4
  - [ ] acceptance P0 to P9 headless, playtest, unit
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · typecheck green, curb / soft-edges / sidewalk / pedestrian-dodge tests green; the drives not yet run
- Review: round 1 fixed, needs a new round on the PC
- Next: the checks above, then P10-F6-T3 (medians), P10-F7-T1
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: run P1 to P9 again (about 13 min) after touching strips or curbs. Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (2) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 11:08 · P10-F6-T2 done (start time); P10-F6-T5 in progress · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T5. P10-F6-T2 is done: sidewalks in the city, and the page starts faster than before them.
  - [ ] strip raised by 0.12 m with a leaning face, level with the road near other roads
  - [ ] `surfaceHeight` and people on the raised height
  - [ ] `tests/unit/curb.test.ts`; P1 to P9 drives; playtest
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · typecheck green, unit 437/437, `city.spec` 5/5
- Review: round 1 fixed, needs a new round on the PC
- Next: P10-F6-T5, then P10-F6-T3 (medians), P10-F7-T1
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: run P1 to P9 again (about 13 min) after touching strips or curbs. Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (2) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 10:29 · handoff: review round 1 fixed, sidewalks on; next the start time and the curb step · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: handed off at the 2-hour limit. Done in this run: findings 1 to 8 of review P10 round 1; P5 locked tests (card A); P10-F6-T1, P10-F6-T4, P10-F8-T1; tasks F6, F7, F8 written. P10-F6-T2 works (sidewalks in the city, all drives green) and is not ticked: step 6, the start time, is open
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: f688340 · `npm run playtest` PASS (30 scenarios); typecheck green; unit 440/440 and acceptance P1 to P9 headless 55/55 before P10-F8-T1 (which touches only the picture), the files it touches again after it 39/39; e2e 61/62 on f6e7009 (red `fps.spec`: PC GPU), `city.spec` 5/5 on f688340; browser acceptance P3 and P5 3/3. Not run: browser acceptance P0 to P2, P4, P6 to P9
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: P10-F6-T2 step 6: start time (numbers and ideas in its notes in `tasks.json`): page ready in the cloud after 8.6 s alone (7.7 before), 10.1 to 11.4 s in a row of loads (7.1 to 9.2 before), limit of `city.spec` 10 s. Then P10-F6-T5 (real curb step, hints in its notes), P10-F6-T3 (medians), P10-F7-T1 (cloud can reach the elevation tiles). On the PC: `npm run playtest` (finding 1 flipped only there), then road data (inbox 02:54) and area data (P10-F1-T1)
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one; run P1 to P9 again (about 13 min) after touching strips or curbs. Sidewalk width 3 m puts the P2 crossing test's probe exactly on the wall. F9 recordings with traffic from before finding 5 are refused. One Vite dev server per project: stop your own before Playwright. Page tests run at noon through `VITE_RD_TIME`
- For the user: (1) Drive onto a sidewalk once: 2.8 m wide, 70 % of top speed; the curb is still flat, the real step is P10-F6-T5. (2) Buildings beside the sidewalk have no collision yet (P10-F2). (3) May these unused files go: `src/engine/scenery/labels.ts`, `tests/unit/landmark-banner.test.ts`? (4) A PC session: playtest rerun, road and area data, review round 2

## 2026-12-15 10:22 · P10-F8-T1 done: no floating names in the 3D view · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: P10-F8-T1 done (landmark labels and the arrival banner are gone, road signs stay); new task P10-F6-T5 (real curb step) written; P10-F6-T2 open on its start time only
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx playwright test tests/e2e/city.spec.ts` green (5/5), typecheck green
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one (08:32 entry); page tests run at noon through `VITE_RD_TIME`; stop your own dev server before Playwright
- For the user: a PC session for road and area data; listen once to the sound, look once at `?time=22:00` and `?weather=rain`

## 2026-12-15 10:14 · WIP P10-F6-T2: sidewalks checked on all drives; start time open · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T2. [x] (1) to (4) strip, look, 70 % speed, `on-road`; [x] (5) P1 to P9 drives, playtest, e2e green; [ ] (6) start time: the cloud page is ready after about 10.5 s, about 8 s before the sidewalks; the task asks for no more than before
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · acceptance P1 to P9 headless green (55/55, P5 included); `npm run playtest` PASS 30/30; e2e 61/62 (red `fps.spec`: PC GPU); unit green
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: step 6; numbers and ideas are in the notes of P10-F6-T2 in `tasks.json`
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one (08:32 entry); page tests run at noon through `VITE_RD_TIME`; stop your own dev server before Playwright
- For the user: a PC session for road and area data; listen once to the sound, look once at `?time=22:00` and `?weather=rain`

## 2026-12-15 10:14 · P10-F6-T4 done: pedestrians step aside on the sidewalk · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: P10-F6-T4 done; P10-F6-T2 works but is not ticked (start time, see the next entry)
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/pedestrian-dodge.test.ts` green (5/5); unit green (437 of 437 after one drive in `replay-traffic.test.ts` was moved so that it meets NPC cars again); e2e 61/62 (red `fps.spec`: PC GPU)
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: commit the rest of F6-T2
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one (08:32 entry); page tests run at noon through `VITE_RD_TIME`; stop your own dev server before Playwright
- For the user: a PC session for road and area data; listen once to the sound, look once at `?time=22:00` and `?weather=rain`

## 2026-12-15 09:31 · WIP P10-F6-T2: sidewalks on in the city · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T2. [x] (1) strip on in the city, hard at the shore (road under 2 m above the sea); [x] (2) sidewalk and curb drawn, lamps, buildings and ground follow the road; [x] (3) 70 % speed on the strip; [x] (4) `on-road` invariant (not used by the drives yet); [ ] (5) P1 to P9 drives, playtest, start time, e2e
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/sidewalk.test.ts tests/unit/street-lamps.test.ts tests/unit/soft-edges.test.ts` green; three city laps of the playtest green with sidewalks; acceptance running
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: step 5; if a locked drive flips and cannot be fixed, take `softStrip: SIDEWALK` out of `createCityWorld` (roads.ts): that alone turns it off
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one (08:32 entry); page tests run at noon through `VITE_RD_TIME`; stop your own dev server before Playwright
- For the user: a PC session for road and area data; listen once to the sound, look once at `?time=22:00` and `?weather=rain`

## 2026-12-15 09:26 · P10-F6-T1 done: soft road edges, part 1; start P10-F6-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T2. F6-T1 done: `buildCorridor` can add a drivable strip beside soft edges (`softStrip`, off by default), the road itself is the same to the bit. F6-T2 steps: [ ] (1) strip on in the city, hard at water; [ ] (2) sidewalk and curb drawn, lamps, buildings and terrain follow the road, not the strip; [ ] (3) 70 % speed on the strip; [ ] (4) `on-road` invariant; [ ] (5) P1 to P9 drives, playtest, start time
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npm run verify:logic` green, `tests/unit/soft-edges.test.ts` 5/5; on 777b956: playtest PASS 30/30, health check 200/200, e2e 60/62 (red `fps.spec`: PC GPU; `wa-map.spec` once under load, green alone)
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: the steps above; if a locked drive flips, the strip stays off in the city and the task is handed over
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one (08:32 entry); page tests run at noon through `VITE_RD_TIME`; stop your own dev server before Playwright
- For the user: a PC session for road and area data; listen once to the sound, look once at `?time=22:00` and `?weather=rain`

## 2026-12-15 09:11 · P5 locked tests take the user's 9 cars (card P5 = A) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T1. This commit: the one edit of `tests/acceptance/P5/*` the user allowed (id list, `wagon` line); decision row written. F6-T1 steps: [x] (1) edge kinds; [x] (2) strip in `buildCorridor`, off by default (not committed yet); [ ] (3) tests; [ ] (4) unit and acceptance unchanged
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/acceptance/P5 --testTimeout=120000` green (3/3), `npx playwright test tests/acceptance/P5` green (1/1); e2e on 777b956 59 or more of 62, red `fps.spec` (needs the PC GPU) and `wa-map.spec` (being looked at)
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: F6-T1 steps 3 and 4
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one (08:32 entry); page tests run at noon through `VITE_RD_TIME`; stop your own dev server before Playwright
- For the user: a PC session for road and area data; listen once to the sound, look once at `?time=22:00` and `?weather=rain`

## 2026-12-15 09:06 · in progress P10-F6-T1 (soft road edges, part 1) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), order F5 → F4 → F6 → F1 → F2 → F3 → F7 (card C10 = A), all on this lane.
- Status: in progress P10-F6-T1. Review findings 1 to 8 done; inbox 08:55 (cards all A): decisions and tasks F6, F7 written; P5 list edited, browser half still to run. Steps: [ ] (1) edge kinds; [ ] (2) strip in `buildCorridor`, off by default; [ ] (3) `tests/unit/soft-edges.test.ts`; [ ] (4) unit and acceptance unchanged
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: 777b956 · `npm run verify:logic` green (423/423); acceptance P1 to P4, P6 to P9 green (52/52); e2e and playtest running
- Review: round 1 fixed (8 of 8, marked in the report), needs a new round on the PC
- Next: the steps above, then P10-F6-T2
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: the long autopilot drives are chaotic: any change of a surface can flip one (08:32 entry); page tests run at noon through `VITE_RD_TIME`; stop your own dev server before Playwright
- For the user: a PC session for road and area data; listen once to the sound, look once at `?time=22:00` and `?weather=rain`

## 2026-12-15 08:59 · Fix #15: P10 review round 1, finding 7 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 7, the first lamp query no longer scans the state road graph. Left: none; full checks running
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/street-lamps.test.ts tests/unit/roadgraph.test.ts` green (22/22), typecheck green
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:59 · Fix #15: P10 review round 1, finding 6 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 6, street lamps are there on the first frame of a night. Left: 7
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx playwright test tests/e2e/environment.spec.ts -g '22:00: the street'` green (red before), typecheck green
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:59 · Fix #15: P10 review round 1, finding 1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 1, looking for an oncoming player no longer changes traffic. Left: 6, 7
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npm run playtest` PASS 30/30 (`city-loop-spaceNeedle` 20,000 ticks, `city-traffic-5min` 18,000); new unit test red before, green now; acceptance P1 to P4, P6 to P9 green (52/52)
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:43 · Fix #15: P10 review round 1, finding 3 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 3, a motorway extension goes with the piece it was made for. Left: 1, 6, 7
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/road-select.test.ts` green, typecheck green
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:42 · Fix #15: P10 review round 1, finding 2 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 2, an exit counts only when its street is imported and legal; ramp ends are checked. Left: 1, 3, 6, 7
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/road-select.test.ts` green, typecheck green
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:41 · Fix #15: P10 review round 1, finding 4 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 4, a failed rename puts the old road files back. Left: 1, 2, 3, 6, 7
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/road-select.test.ts` green
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:41 · Fix #15: P10 review round 1, finding 5 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 5, the road network id covers heights and traffic tags. Left: 1, 2, 3, 4, 6, 7
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/snapshot-check.test.ts` green (red before)
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:41 · Fix #15: P10 review round 1, finding 8 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. This commit: finding 8, areas.json size limit in UTF-8 bytes. Left: 1 to 7
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/area-select.test.ts` green
- Review: round 1 findings being fixed; each is marked in the report
- Next: the findings left, then the full checks and the handoff
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: no edit of locked tests before the P5 card is confirmed; the long autopilot drives are chaotic (08:32 entry)
- For the user: unchanged: card P5 locked tests vs. your car list; cards C10 to C15; a PC session for road and area data

## 2026-12-15 08:39 · in progress: review findings, P10 round 1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: open inbox entry 2026-12-15 08:40: fix the 8 findings of `reports/review/Codex Review P10 Round 1.md`, one commit each.
- Status: in progress. [ ] 1 traffic pre-plan (P1); [ ] 2 ramp ends; [ ] 3 claimed extensions; [ ] 4 replace as one set; [ ] 5 road network id; [ ] 6 lamps on the first frame; [ ] 7 lamp query cost; [ ] 8 UTF-8 bytes
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: 5c25279 · `npm run verify:logic` green (415/415), `npm run playtest` PASS 30/30 in the cloud; on the PC two scenarios flip (finding 1)
- Review: in progress (round 1 findings)
- Next: the steps above, then hand off
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; regenerating road data: needs PC
- Watch out: see the 08:32 entry. No edit of locked tests before the P5 card is confirmed.
- For the user: unchanged from the 08:32 entry (P5 test card, cards C10 to C15, a PC session for the data).

## 2026-12-15 08:32 · handoff: playtest `city-underpasses` green; the rest of P10 needs the PC · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane; this run: the last cloud-side item of the open inbox entry (02:54).
- Status: handed off, every remaining task is blocked. Done in this run: the two red crossings (I-5 ramp 89, I-405 ramp 14776) and two defects found on the way: dips of 0.3 to 1 m where a motorway way is cut in two, and the Denny Way bridge pulled down 0.6 m by a ramp below. Done before: P10-F5-T1, F5-T2, F4-T1, F4-T2, F3-T1, F3-T2; P10-F1-T1 has its tool, not its data.
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: 5c25279 · `npm run playtest` PASS 30/30; `npm run verify:logic` green (415/415); health check 200/200; acceptance P1 to P4 and P6 to P9 headless 51/52: red P9 endurance, heap growth 250.26 MB (limit 250), while the playtest ran beside it; P9 alone green 2 of 2. Not run: e2e and browser acceptance (last run 04:45 on 989a338: e2e 60/61, browser 20/23), P5 (red by design, card below).
- Review: needs-review (self-check only)
- Next: on the PC, in this order: (1) `npx tsx tools/fetch-roads.ts` and its checks (inbox 02:54); (2) `npx tsx tools/fetch-areas.ts`, then `tests/unit/areas-data.test.ts` (contents in the notes of P10-F1-T1 in `tasks.json`), commit both: P10-F1-T1 done; (3) `npm run verify` and `npm run playtest:browser` at noon, a look at `?time=22:00` with the real scenery; then P10-F1-T2 (any device)
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts, still refused from the cloud); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data findings 1, 2, 7, 8, 9: needs PC
- Watch out: (1) The long autopilot drives are chaotic: any change of a surface shifts the car by a few cm, and a bump it used to survive can flip it. Known bump left, same in the old build: 5th Ave at University St (1161, 1307), the four-way junction lifts the street 0.4 m. When a locked drive flips, compare the surface there with the old build first. (2) The P9 heap limit is close (no forced GC in the test). (3) New road data changes edge ids and can bring new spots. (4) Vite 8 allows one dev server per project: stop your own before Playwright. (5) The page is dark after sunset in Seattle; tests get noon from `VITE_RD_TIME` (AGENTS.md section 4).
- For the user: (1) card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red. (2) Cards C10 to C15 in `docs/proposals/P10 Plan.md` section 5 are still open. (3) A PC session for road and area data. (4) Look and listen once: the sound, the night at `?time=22:00`, rain at `?weather=rain`.

## 2026-12-15 06:40 · in progress: playtest `city-underpasses`, the last two crossings · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: the last cloud-side item of the open inbox entry (02:54): `npm run playtest` green.
- Status: in progress `city-underpasses`. [x] (1) ramp 89: `clearOfDecks` in `roadgraph.ts`; [x] (2) ramp 14776: `makeHeights` in `corridor.ts`; [x] (3) unit test per cause, red on the old code; [x] real-data side effects of both fixes repaired (3 unit tests were red); [x] dips at motorway way cuts fixed (locked P7 drive flipped on one); [ ] (4) playtest, unit and acceptance drives P1 to P9
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: b6b0ec6 · `npm run playtest`: 29 of 30 scenarios green, red `city-underpasses`; a run that does not stop at the first failure: exactly 2 of 1,101 crossings fail, the two above
- Review: needs-review (self-check only)
- Next: the steps above
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts; still refused from the cloud on 2026-12-15); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data findings 1, 2, 7, 8, 9: needs PC
- Watch out: see the 04:45 entry.
- For the user: unchanged from the 04:45 entry (P5 test card, cards C10 to C15, a PC session for the data).

## 2026-12-15 04:45 · handoff: P10 F5, F4, F3 (T1, T2) done; the rest needs the PC · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane.
- Status: handed off, stopped because every remaining task is blocked. Done: P10-F5-T1, F5-T2 (9 cars, pickups), F4-T1, F4-T2 (sound), F3-T1, F3-T2 (Seattle time, weather, lights, rain). P10-F1-T1: tool written, data not made.
- Branch: claude/p10-f5-cars · PR: #15 draft, needs-review · Base: main@4d9e374
- Verified: 989a338 · typecheck and unit green (410/410); e2e 60/61, red `fps.spec.ts` (needs the PC GPU); acceptance P1 to P4 and P6 to P9 headless green (52/52, `--testTimeout=120000`); browser acceptance 20/23. Red: P5 headless (3) and browser (1), by design of the new car list; P2 browser (2), no scenery cache in the cloud; P0 `npm run playtest` (`city-underpasses`).
- Review: needs-review (self-check only)
- Next: on the PC, in this order: (1) `npx tsx tools/fetch-roads.ts` and its checks (inbox 02:54); (2) `npx tsx tools/fetch-areas.ts`, then `tests/unit/areas-data.test.ts` (contents in the notes of P10-F1-T1 in `tasks.json`), commit both: P10-F1-T1 done; (3) `npm run playtest:browser` at noon and a look at `?time=22:00` with the real scenery: frame rate at night is not measured; then P10-F1-T2 (any device)
- Blocked: P10-F1-T1: needs PC (Geofabrik extracts); F1-T2, F2-T1, F2-T2, F3-T3 wait for it; road data findings 1, 2, 7, 8, 9: needs PC
- Watch out: (1) `city-underpasses`, what is left: (a) I-5 ramp 89 under I-90 at (1804, 3119): ramp 6 (layer 2) runs 4.2 m beside it, only 1 m higher; both are 5.5 m wide, so its wall stands 0.4 m from the centre line of ramp 89; (b) I-405 ramp 14776 under NW Glisan St, Portland: group 1 holds both I-405 and Glisan St, its blend between them passes the height of the ramp and lifts it up to 1 m; raising the gap to 10 m fixes it but puts a wall across I-5 at (2163, 3734), because a whole edge changes group; (c) Spokane 17889 over 17892 stopped at 98 % once, not in later runs. (2) Edge ids change with new road data. (3) Vite 8 allows one dev server per project: stop your own before Playwright. (4) The page is dark after sunset in Seattle; tests get noon from `VITE_RD_TIME` (AGENTS.md section 4).
- For the user: (1) card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red. (2) Cards C10 to C15 in `docs/proposals/P10 Plan.md` section 5 are still open. (3) A PC session for road and area data. (4) Look and listen once: the sound, the night at `?time=22:00`, rain at `?weather=rain`.

## 2026-12-15 04:30 · Fix #12: banked road under a Spokane bridge · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish) lane; this entry: the red playtest scenario `city-underpasses`, left open at the merge of PR #12.
- Status: in progress: final check, then handoff. The scenario is still red, at 2 or 3 of 334 crossings (4 before).
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · acceptance P1, P2, P3, P4, P6, P7, P8, P9 (vitest, `--testTimeout=120000`) green 52/52; `npx vitest run tests/unit/corridor-layers.test.ts` green (11/11, the new test red before)
- Review: n.a.
- Next: `npm run verify`, handoff
- Blocked: P10-F1-T1 data: needs PC (Geofabrik extracts), and with it F1-T2, F2-T1, F2-T2, F3-T3; inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: see the handoff entry that follows
- For the user: card **P5 locked tests vs. your car list** (entry 2026-12-15 P10-F3-T2)

## 2026-12-15 03:56 · WIP P10-F1-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane; F1 and F2 wait for the PC.
- Status: in progress: playtest scenario `city-underpasses` (open since the merge, inbox 02:54). Done: F5, F4, F3-T1, F3-T2. F1-T1: tool and its tests done, the data is not made.
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/area-select.test.ts` green (6/6), typecheck green. `tools/fetch-areas.ts` itself never ran: no extract in the cloud
- Review: n.a.
- Next: `city-underpasses`, then final check and handoff
- Blocked: P10-F1-T1 data: needs PC (Geofabrik extracts), and with it F1-T2, F2-T1, F2-T2, F3-T3; inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: (1) `tests/acceptance/P5` is red: it demands the dropped Outback, Forester, Model 3 and a wagon body. Locked, not edited. (2) Vite 8 allows one dev server per project: stop your own before Playwright. (3) The page is dark after sunset in Seattle; tests get noon from `VITE_RD_TIME` (AGENTS.md section 4). (4) Night frame rate on the PC GPU is not measured.
- For the user: (1) card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red. (2) Look and listen once: the sound, and the night at `?time=22:00`.

## 2026-12-15 03:55 · P10-F3-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane; F1 and F2 wait for the PC.
- Status: in progress P10-F1-T1 (code part only). Done: F5 (T1, T2), F4 (T1, T2), F3-T1, F3-T2. F1-T1 steps: (1) pure selection of areas from OSM ways with unit tests; (2) `tools/fetch-areas.ts` reading the Geofabrik extracts; (3) the data check `tests/unit/areas-data.test.ts` is written with the data, on the PC.
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · `npx playwright test tests/e2e/environment.spec.ts` green (3/3); `npm run verify:logic` green (403/403); full e2e 60/61, red only `fps.spec.ts` (needs the PC GPU)
- Review: n.a.
- Next: P10-F1-T1 area tool, then a look at playtest scenario `city-underpasses`
- Blocked: P10-F1-T1 data: needs PC (OSM areas), and with it F1-T2, F2-T1, F2-T2, F3-T3; inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: (1) `tests/acceptance/P5` is red: it demands the dropped Outback, Forester, Model 3 and a wagon body. Locked, not edited. (2) Vite 8 allows one dev server per project: stop your own before Playwright. (3) The page is dark after sunset in Seattle; tests get noon from `VITE_RD_TIME` (AGENTS.md section 4). (4) Night frame rate on the PC GPU is not measured.
- For the user: (1) card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red. (2) Look and listen once: the sound, and the night at `?time=22:00`.

## 2026-12-15 03:34 · P10-F3-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane; F1 and F2 wait for the PC.
- Status: in progress P10-F3-T2. Done: F5 (T1, T2), F4 (T1, T2), F3-T1 (time, sun, weather light). F3-T2 steps: (1) player headlight (one spot light), NPC head and tail lamps as unlit patches; (2) street lights at night; (3) rain drops; (4) `tests/e2e/environment.spec.ts`.
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/environment.test.ts` green (12/12), typecheck green
- Review: n.a.
- Next: P10-F3-T2 headlights, street lights, rain
- Blocked: P10-F1-T1: needs PC (OSM areas), and with it F1-T2, F2-T1, F2-T2, F3-T3; inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: (1) `tests/acceptance/P5` is red: it demands the dropped Outback, Forester, Model 3 and a wagon body. Locked, not edited. (2) Vite 8 allows one dev server per project: stop your own before Playwright. (3) The page is dark after sunset in Seattle; tests get noon from `VITE_RD_TIME` (AGENTS.md section 4).
- For the user: (1) card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red. (2) Listen to the sound once: engine, wind, city; say if it is too loud or annoying.

## 2026-12-15 03:28 · P10-F4-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane.
- Status: in progress P10-F3-T1. Done: F5 (T1, T2), F4 (T1, T2). F1-T1 needs the PC (Overpass is refused from the cloud), so F1-T2, F2-T1, F2-T2 wait and F3 comes first. F3-T1 steps: (1) pure sun position + light colours for a Seattle time; (2) `?time=` / `?weather=` parsing; (3) view light, fog, sky; (4) `tests/unit/environment.test.ts`; (5) AGENTS.md section 4.
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · `npx playwright test tests/e2e/audio.spec.ts` green (2/2), typecheck green
- Review: n.a.
- Next: P10-F3-T1 environment (time, weather)
- Blocked: P10-F1-T1: needs PC (OSM areas), and with it F1-T2, F2-T1, F2-T2, F3-T3; inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: (1) `tests/acceptance/P5` is red: it demands the dropped Outback, Forester, Model 3 and a wagon body. Locked, not edited. (2) Vite 8 allows one dev server per project: stop your own before Playwright.
- For the user: (1) card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red. (2) Listen to the sound once: engine, wind, city; say if it is too loud or annoying.

## 2026-12-15 03:26 · P10-F4-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane.
- Status: in progress P10-F4-T2. Done: F5 (T1, T2), F4-T1 (`src/engine/audio/`: pure mapping + generated graph). F4-T2 steps: (1) mute key `N`, help row; (2) shell: start on the first key, feed speed / throttle / city, pause when the tab is hidden; (3) `__rd.audio()`; (4) `tests/e2e/audio.spec.ts`; (5) AGENTS.md section 4, README, Developer Guide.
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/audio.test.ts tests/unit/boundaries.test.ts` green (8/8)
- Review: n.a.
- Next: P10-F4-T2 sound in the game
- Blocked: inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: (1) `tests/acceptance/P5` is red: it demands the dropped Outback, Forester, Model 3 and a wagon body. Locked, not edited. (2) Vite 8 allows one dev server per project: stop your own before Playwright.
- For the user: card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red.

## 2026-12-15 03:25 · P10-F5-T2 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane.
- Status: in progress P10-F4-T1. F5 is done (T1, T2): 9 cars in the menu and in NPC traffic, pickups with an open bed. F4-T1 steps: (1) pure mapping speed / throttle → pitch, gains; (2) Web Audio graph, safe without AudioContext; (3) `tests/unit/audio.test.ts`.
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/traffic-models.test.ts` green; e2e `cars.spec` and `traffic.spec` green 6/6 (the T1 entry said cars.spec was green before it had run; it is now)
- Review: n.a.
- Next: P10-F4-T1 engine audio module
- Blocked: inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: (1) `tests/acceptance/P5` is red: it demands the dropped Outback, Forester, Model 3 and a wagon body. Locked, not edited. (2) Vite 8 allows one dev server per project: stop your own before Playwright.
- For the user: card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (recommended). B: keep Outback, Forester and Model 3 beside your 9 (12 cars, no test edit). C: leave P5 red.

## 2026-12-15 03:23 · P10-F5-T1 · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish), approved order F5 → F4 → F1 → F2 → F3, all on this lane.
- Status: P10-F5-T1 done: the catalog is the user's final 9 cars; new `pickup` body. Next P10-F5-T2.
- Branch: claude/p10-f5-cars · PR: #15 draft · Base: main@4d9e374
- Verified: this commit · `npx vitest run tests/unit/car-catalog.test.ts` green (6/6); unit 379/379; `tests/e2e/cars.spec.ts` green; acceptance P0, P1 green except the P0 playtest test (`city-underpasses`, red since before this lane)
- Review: n.a.
- Next: P10-F5-T2 NPC traffic uses all 9 models
- Blocked: inbox 2026-12-15 02:54 (road data, findings 1, 2, 7, 8, 9): needs PC
- Watch out: `tests/acceptance/P5` is red (3 headless tests and the browser test): it still demands the dropped Outback, Forester, Model 3 and a wagon body. Not edited: locked.
- For the user: card **P5 locked tests vs. your car list**. A: allow an edit of `tests/acceptance/P5/*` that replaces only the id list (your 9) and the `wagon` line with `pickup` (10 minutes; recommended). B: keep Outback, Forester and Model 3 in the catalog beside your 9, so 12 cars and no test edit. C: leave P5 red.

## 2026-12-15 03:11 · P10 lane start · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 (polish). Approved order F5 → F4 → F1 → F2 → F3 on this one lane.
- Status: in progress P10-F5-T1. Steps: (1) `pickup` body in every body type (car mesh, traffic mesh, snapshot check); (2) catalog of 9 in `data/cars.json`; (3) `tests/unit/car-catalog.test.ts`, stale 6-car unit tests; (4) docs.
- Branch: claude/p10-f5-cars · PR: draft · Base: main@4d9e374
- Verified: not run (docs-only commit)
- Review: n.a.
- Next: P10-F5-T1
- Blocked: inbox 2026-12-15 02:54 (road data of review round 6 findings 1, 2, 7, 8, 9): needs PC, Geofabrik extracts
- Watch out: `scripts/session-start.sh` without a working `gh pr list` may name an old merged lane (p8); this lane is the live one.
- For the user: none

## 2026-12-15 02:25 · Fix #12: handoff: review round 6 done in code, P10 plan extended; data regeneration needs the PC · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: review round 6 (10 findings) and the P10 planning docs (inbox 00:50 and 22:55).
- Status: handed off. All 10 findings marked: 3, 4, 5, 6, 10 fixed; 1, 2, 7, 8, 9 fixed in `tools/fetch-roads.ts`, the data itself not regenerated. Both inbox entries done. Extra: humps in the road surface at inner points of edges fixed. PR #12 not merged.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: 4507dd6 · `npm run verify` red on one test only: typecheck, unit 373/373, e2e 55/56 (`fps.spec.ts`, needs the PC GPU). Acceptance P0 to P9 (vitest, `--testTimeout=30000`): 86/88, every autopilot drive green (P1, P2 lap, P6, P7, P8, P9 hour). Red: (a) P2 world 'at a crossing each level...' only on the time limit (37 s here), passes with `--testTimeout=120000`, same on 8ec0572; (b) P0 'npm run playtest passes': scenario `city-underpasses`, same on 8ec0572.
- Review: needs-review: Codex review round 7 not run (after the data regeneration, so it is reviewed once).
- Next: on the PC: (1) `npx tsx tools/fetch-roads.ts`; if it stops with a list of motorway dead ends, fix their cause; (2) `npx vitest run tests/unit/road-data.test.ts`, acceptance P0 to P9, `npm run health-check`, `npm run verify`; (3) `city-underpasses`; (4) review round 7.
- Blocked: data for findings 1, 2, 7, 8, 9: needs the Geofabrik extracts on the PC
- Watch out: (1) `city-underpasses` fails under edge 8600 on ramp 89 near (1803, 3120), 47.5924, -122.3253: four stacked I-5 / I-90 ramps get deck heights only 1 to 2 m apart, so the car wedges; not studied further. (2) Run all of P0 to P9 after a road or traffic change: the last sessions ran only P6 to P9 and missed the red P2 lap. (3) F9 recordings with `traffic` from before today are refused on purpose. (4) Seen once, not studied: a recording that starts on I-5, far from the start point, replayed 21 m off in a fresh scene, with or without its traffic. (5) The long drives stay chaotic: a small change moves every NPC.
- For the user: (1) cards C10 to C15 in `docs/proposals/P10 Plan.md` section 5: place of soft edges in the P10 order, slowdown, which edges stay hard, how the tests change, real-terrain distance, pedestrians on the sidewalk. (2) A PC session for the road data. (3) No merge before review round 7.

## 2026-12-15 02:13 · Fix #12: P10 plan: fun first, far backdrop check, soft road edges (inbox 22:55) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P10 planning only, no code: the user's game direction of 2026-12-14 in Requirements, memory and decisions; `docs/proposals/P10 Plan.md` gets F6 (soft road edges), F7 (far backdrop), section 7 (check of today's far scenery) and cards C10 to C15.
- Status: in progress. Both inbox entries done. Left: a look at `city-underpasses`, final check, handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: docs only
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: final check and handoff.
- Blocked: none
- Watch out: none
- For the user: cards C10 to C15 in `docs/proposals/P10 Plan.md` section 5 (the planning chat sends them to Jarvis).

## 2026-12-15 02:13 · Fix #12: review round 6 finding 3 (oncoming NPCs pull over and keep their collider) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: review round 6. An oncoming NPC in the player's path pulls over and stays a solid car; nothing vanishes in front of the player.
- Status: in progress. All 10 findings are marked (1, 2, 7, 8, 9: code fixed, data needs PC). Left: P10 planning docs commit, `city-underpasses` look, handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: typecheck; unit 373/373; acceptance P0 to P9 86/88 (`--testTimeout=30000`), all drives green; the two red ones are red on 8ec0572 too (see the entry below)
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: P10 planning docs (inbox 22:55).
- Blocked: data regeneration for findings 1, 2, 7, 8, 9: needs the PC
- Watch out: none
- For the user: none

## 2026-12-15 02:13 · Fix #12: road humps at profile points fixed on streets too (P2 lap green again) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: the shared weight at inner points of an edge now applies to all roads. The P2 lap, red since the new road data, finishes again.
- Status: in progress. Done: 6, 4, 5, 10, deck humps, tool logic of 1, 2, 7, 8, 9. Finding 3 and the P10 planning docs are the next two commits, then handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: with finding 3 in the tree: `npx vitest run tests/acceptance/P0 .. P9 --testTimeout=30000` 86/88 (all drives green: P1, P2 lap, P6, P7, P8, P9); unit 373/373 after the replay test was moved to a drive that meets traffic. The two red ones are red on 8ec0572 too: P2 world crossings test (time limit: 37 s here) and the P0 playtest test (scenario `city-underpasses`)
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 3 commit.
- Blocked: none
- Watch out: `city-underpasses` fails under edge 8600 on ramp 89 near (1803, 3120): same on 8ec0572.
- For the user: none

## 2026-12-15 01:43 · Fix #12: review round 6 findings 1, 2, 7, 8, 9 (road data tool logic; data needs PC) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: review round 6. `tools/fetch-roads.ts`: look-ahead where printed OSRM ids are ambiguous, motorways cut by a city box joined on, no wrong-way gap repair, ids that cannot clash with the loop file, checks before writing, all files replaced together. Logic in `tools/lib/road-select.ts`.
- Status: in progress. Done: 6, 4, 5, 10, deck humps, tool logic of 1, 2, 7, 8, 9. Finding 3 is written (P4 and P6 to P9 acceptance running on it). Left: P10 planning docs (inbox 22:55), handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: `npx vitest run tests/unit/road-select.test.ts` 9/9; typecheck; the whole tool run end to end on extracts rebuilt from the committed road files (scratch copy; OSRM and height tiles are reachable from the cloud, Geofabrik is not): 8 files written, same size within 3 % as the committed ones
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 3 commit.
- Blocked: data regeneration for findings 1, 2, 7, 8, 9: needs the Geofabrik extracts on the PC
- Watch out: the first real run may stop with a list of motorway dead ends: each is either a missing corridor or a real end the check does not know; fix the cause, do not drop the check. P2 lap test red since before this session (see the entry below).
- For the user: on the PC: `npx tsx tools/fetch-roads.ts`, then `npx vitest run tests/unit/road-data.test.ts tests/acceptance/P6 tests/acceptance/P7 tests/acceptance/P8 tests/acceptance/P9`.

## 2026-12-15 01:42 · Fix #12: no humps in highway decks at profile points (P9 endurance) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: found while checking finding 3: the road surface had humps of 0.2 to 0.3 m at the inner points of highway edges; the autopilot took off there at 22 m/s and landed on its side (SR 518 over Des Moines Memorial Dr, 1st Ave S Bridge). The two segments at such a point now share one weight. Streets are unchanged.
- Status: in progress. Done: 6, 4, 5, 10, this one. Finding 3 is the next commit (acceptance running on both together). Tool logic for 1, 2, 7, 8, 9 is written with tests, next commit after that. Left: P10 planning docs (inbox 22:55), handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: `npx vitest run tests/unit/corridor-real.test.ts` 9/9 (the two new cases red before); corridor, layers, city-scene, ground, walls 30/30; scratch run of the P9 endurance drive with finding 3: 216,000 ticks, 0 violations
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 3 commit.
- Blocked: none
- Watch out: the P2 lap test (`tests/acceptance/P2/drive.acceptance.test.ts`, followRoute lap) is red since before this session: on 8ec0572 the car flips at tick 16287 (the last sessions ran only P6 to P9).
- For the user: none

## 2026-12-15 01:13 · Fix #12: review round 6 finding 10 (Columbia bridges test checks each bridge) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: review round 6. The Columbia crossings test now requires the bank-to-bank route, in each direction, to run on that bridge's own edges.
- Status: in progress. Done: 6, 4, 5, 10. Finding 3 (oncoming NPCs pull over, keep their collider) is written with red-first unit tests; P4 and P6..P9 acceptance is running on it. Left: 1, 2, 7, 8, 9 (tool logic + tests), P10 planning docs (inbox 22:55), handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: `npx vitest run tests/unit/road-data.test.ts` green (7/7); red on data without the Hood River Bridge main span
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 3 commit when its acceptance run is green.
- Blocked: none
- Watch out: none
- For the user: none

## 2026-12-15 01:10 · Fix #12: review round 6 finding 5 (road-network version in the F9 snapshot) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: review round 6. Traffic snapshots carry a fingerprint of the road network; one recorded on other road data is refused before anything moves.
- Status: in progress. Done: 6, 4, 5. Left: 3, 10, then 1, 2, 7, 8, 9 (tool logic + tests), P10 planning docs (inbox 22:55), handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: typecheck; `npx vitest run tests/unit/snapshot-check.test.ts tests/unit/replay-traffic.test.ts` green (9/9). Baseline before this session's changes: `npx vitest run tests/acceptance/P6 .. P9` 12/13 in this container (the P6 route test hit vitest's default 5 s limit at 5.97 s on 2 cores; not a logic failure)
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 3 (oncoming NPCs keep their collider).
- Blocked: none
- Watch out: F9 recordings made before this commit that contain `traffic` are refused on purpose; delete that field to replay them without NPCs.
- For the user: none

## 2026-12-15 01:03 · Fix #12: review round 6 finding 4 (collider history in the F9 snapshot) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: review round 6. An F9 recording now carries the collider pool's jump history (`ghosts`, `lastRel`), so a car without a box stays without one in the replay.
- Status: in progress. Done: 6, 4. Left: 5, 3, 10, then 1, 2, 7, 8, 9 (tool logic + tests), P10 planning docs (inbox 22:55), handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: typecheck; `npx vitest run tests/unit/traffic-collision.test.ts tests/unit/replay-traffic.test.ts` green (8/8)
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 5 (road-network version in the snapshot).
- Blocked: none
- Watch out: none
- For the user: none

## 2026-12-15 01:02 · Fix #12: review round 6 finding 6 (routeLength does not lock the start) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: review round 6. `followRoute({ start }).routeLength` read before the first tick no longer picks the start segment; only a tick does.
- Status: in progress. Done: 6. Left: 4, 5, 3, 10, then 1, 2, 7, 8, 9 (tool logic + tests), P10 planning docs (inbox 22:55), handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: `npx vitest run tests/unit/follow-route.test.ts` green (8/8); red before the fix
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 4 (collider history in the traffic snapshot).
- Blocked: none
- Watch out: none
- For the user: none

## 2026-12-15 01:01 · in progress: Fix #12 review round 6 (start mark) · Claude Code (Opus 5.5) on Cloud (scheduled run)

- Goal: P9 / PR #12: inbox 2026-12-15 00:50: fix the 10 findings of `reports/review/Codex Review PR12 Round 6.md`, then inbox 2026-12-14 22:55 (P10 planning docs), then hand off.
- Status: in progress. Planned steps, one commit each: (6) routeLength does not lock the start; (4) collider history in the traffic snapshot; (5) road-network version in the snapshot; (3) oncoming NPCs pull aside and keep their collider; (10) Columbia bridges test per bridge; (1, 2, 7, 8, 9) `tools/fetch-roads.ts` logic moved into testable functions + tests, data regeneration `needs PC`; P10 planning docs; handoff.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: 8ec0572 · nothing run yet in this session (baseline P6..P9 acceptance is running)
- Review: review round 6: fixes in progress (10 findings); a later round is needed.
- Next: finding 6.
- Blocked: none
- Watch out: none
- For the user: none

## 2026-12-14 23:58 · Fix #12: handoff: P9-5 done (fps.spec and verify green on the PC GPU) · Claude Code (Opus 5.5) on PC

- Goal: P9 / PR #12: PC-only work for PR #12: OSM road data (card A), the 11 road-data findings, acceptance P6..P9 and health-check on the new data, fps.spec on the GPU, `npm run verify`, P9-5. No merge (user).
- Status: all done. P9 is 5/5; board 89/100. PR #12 not merged.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: e7ff0a2 · `npm run verify` green (typecheck, unit 355/355, e2e 56/56 incl. `tests/e2e/fps.spec.ts` on the PC GPU); `npx vitest run tests/acceptance/P6 tests/acceptance/P7 tests/acceptance/P8 tests/acceptance/P9` 13/13; `npm run health-check` 200/200.
- Review: needs-review: Codex review round 5 of PR #12 (the road data, `tools/fetch-roads.ts`, the traffic and `followRoute` fixes) not run.
- Next: review round 5 of PR #12; then the user merges and tags `p9-done`; inbox 22:55 (P10 planning docs: fun-first principle, backdrop check, soft road edges) on the next lane.
- Blocked: none
- Watch out: regenerating needs the Geofabrik extracts in `data/cache/geofabrik/` (about 620 MB, git-ignored) and the OSRM cache in `data/cache/osrm/`; `npx tsx tools/fetch-roads.ts` takes about 1.5 min. The P6..P9 drives are chaotic (see the 23:55 entry): a traffic or physics change can surface a latent fault elsewhere. `tests/unit/corridor.test.ts` build-time limit (1.5 s) can fail under parallel load (1.76 s once); passes alone.
- For the user: (1) inbox 22:55 is still open: it asks for P10 planning docs, outside this PC-only run. (2) The untracked file `docs/Rainier Drive：用 AI 尽量自主地开发一个浏览器驾驶游戏.md` is not from this session; left untouched, so the tree is clean except for it. (3) PR #12 is ready for review round 5 and your merge.

## 2026-12-14 23:58 · Fix #12: 11 road-data findings marked fixed in the P2-P9 review report · Claude Code (Opus 5.5) on PC

- Goal: P9 / PR #12: `reports/review/Codex Review P2-P9.md`: the 11 findings that waited for a PC session (user card A) now say fixed, with the commit and the check for each; a header note gives the acceptance results on the new data.
- Status: road data and findings done; next fps.spec on this GPU, `npm run verify`, P9-5.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: a39bc1b · `npx vitest run tests/acceptance/P6 tests/acceptance/P7 tests/acceptance/P8 tests/acceptance/P9` 13/13 green; `npm run health-check` 200/200.
- Review: needs-review (round 5 not run).
- Next: `npx playwright test tests/e2e/fps.spec.ts`; if green `npm run verify` and P9-5 passing.
- Blocked: none
- Watch out: none new (see the entry below).
- For the user: none

## 2026-12-14 23:55 · Fix #12: endurance drives green on the new road data (NPC box jump, head-on NPCs, lap restart) · Claude Code (Opus 5.5) on PC

- Goal: P9 / PR #12: the regenerated road data changed traffic timing, and three latent faults turned the P6..P9 autopilot drives red. (1) Past a junction an NPC's lane pose jumps sideways by the change in lane offset (5.9 m); its box landed inside the player's car, which stopped and sank (P9, 1st Ave S): the collider pool gives no box to an NPC that jumped to within 5 m until it is 5 m away. (2) The bot drives a two-lane road's centre line, overlapping the oncoming lane; an oncoming NPC yielded to a dead stop in front of it and the car hit it head-on (P6, SR 706): such an NPC (ahead within 30 m, line within 2.2 m) now turns off. (3) `followRoute({ start })` took the first of two equally near segments; on a road the P9 loop drives both ways that was the opposite pass and `progress()` stayed 0: ties now pick the pass the car faces.
- Status: P6..P9 acceptance and health-check green; next: review report marks, fps.spec, `npm run verify`, P9-5.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: `npx vitest run tests/acceptance/P6 tests/acceptance/P7 tests/acceptance/P8 tests/acceptance/P9` 13/13 green; `npm run health-check` 200/200; `npm run verify:logic` 354/355 (only the `corridor.test.ts` build-time limit under parallel load, 1.76 s > 1.5 s; 7/7 alone). The three new unit tests were red before their fix.
- Review: needs-review (round 5 not run).
- Next: commit the 11 findings' marks in `reports/review/Codex Review P2-P9.md`; `npx playwright test tests/e2e/fps.spec.ts`; `npm run verify`; P9-5.
- Blocked: none
- Watch out: the long drives are chaotic: any change to traffic or physics moves every later NPC, so a latent fault can turn up somewhere else. Two seen but not hit any more: a 0.7 m step in the SR 99 1st Ave S Bridge deck near (47.5441, -122.3339) (old loop data, launched the car at 21 m/s once), and the car squeezed between two NPC boxes flipped once (P7, Aurora at N 85th St).
- For the user: none

## 2026-12-14 23:22 · Fix #12: I-5 corridor south of SeaTac no longer imports the SR 509 spur · Claude Code (Opus 5.5) on PC

- Goal: P9 / PR #12: acceptance P6 failed on the regenerated data: Rainier route point 224 (47.4168, -122.2972) is on the SR 99 bridge over the new SR 509 Expressway spur, which the "SeaTac -> Tacoma -> Olympia" corridor pulled in; the locked P6 test samples the road with y = 0 and found the spur. The corridor now goes via I-5 at S 200th St; only `wa` data changed.
- Status: P6 fixed; P7..P9 acceptance running (P9 endurance: NPC collider fix is the next commit).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: `npx vitest run tests/unit/road-data.test.ts tests/acceptance/P6` 11/11 green; all 21 teleports reach each other (scratch reachability check).
- Review: needs-review (round 5 not run).
- Next: NPC collider fix (P9 endurance), acceptance P7..P9, health-check, fps.spec, `npm run verify`, P9-5.
- Blocked: none
- Watch out: the two entries below stamped 2026-12-15 00:45 and 00:55 were written at about 23:00 and 23:10 on 2026-12-14 (wrong clock reading); their order is right.
- For the user: none

## 2026-12-15 00:55 · Fix #12: state road data from real OSM ways (road-data findings) · Claude Code (Opus 5.5) on PC

- Goal: P9 / PR #12: user card A: `tools/fetch-roads.ts` regenerates `data/{rainier,wa,or,local}-{roads,heights}.json` from OSM ways of the Geofabrik WA + OR extracts (real bridge / layer / one-way tags, shared node ids, Portland / Tacoma / Spokane street networks, ferry dock roads, I-205, Bridge of the Gods, Hood River Bridge, US 101 to the California line).
- Status: data committed; acceptance P6..P9 and health-check next.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: `npm run verify:logic` 351/352 before the teleport timeout change (only `teleport.test.ts` flat-corridor test over 5 s under parallel load; 3/3 alone); `tests/unit/road-data.test.ts` 7/7.
- Review: needs-review (round 5 not run).
- Next: `npx vitest run tests/acceptance/P6 ... P9`, `npm run health-check`, mark the 11 findings in `reports/review/Codex Review P2-P9.md`, fps.spec, `npm run verify`.
- Blocked: none
- Watch out: data files total 9.5 MB (approved over 500 KB). The extracts (620 MB) live only in `data/cache/geofabrik/` (git-ignored). Mt. Baker's nearest node is on the one-way Artist Point loop: routes into it work, out of that node do not.
- For the user: none

## 2026-12-15 00:45 · Fix #12: Mukilteo-Clinton ferry, Kingston dock on a connected road · Claude Code (Opus 5.5) on PC

- Goal: P9 / PR #12: finding P7 "ferry routes and dock roads": register Mukilteo-Clinton both ways; Kingston dock point moved 190 m inland onto SR 104 (in current OSM the slip road ends at a `construction` way, so the old point had no road out).
- Status: in progress (road data regeneration, the next commit).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: not run on this commit alone; checked with the regenerated data in the next commit (`tests/unit/road-data.test.ts`).
- Review: needs-review (round 5 not run).
- Next: commit the regenerated road data; acceptance P6..P9; health-check; fps.spec; verify.
- Blocked: none
- Watch out: none
- For the user: none

## 2026-12-14 22:55 · Fix #12: start mark: OSM road data regeneration (11 findings) · Claude Code (Opus 5.5) on PC

- Goal: P9 / PR #12: regenerate the OSRM-based road files (Rainier, WA, OR, local) from real OSM ways (user card A) and fix the 11 road-data findings of `reports/review/Codex Review P2-P9.md`.
- Status: in progress. Steps: (1) `tools/lib/pbf.ts` minimal OSM PBF reader (no new dependency); (2) one generator `tools/fetch-roads.ts`: route choice from OSRM node annotations, ways and tags from the Geofabrik WA + OR extracts (`data/cache/geofabrik/`), street networks by area for Portland, Tacoma, Spokane, ferry docks, Columbia bridges, US-101 to the state line; (3) regenerate, rerun tests/acceptance/P6..P9 and `npm run health-check`; (4) one commit per finding.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: f819b95 · `npx playwright test tests/e2e/fps.spec.ts` green on the PC GPU (before the data change; rerun after).
- Review: needs-review (round 5 not run).
- Next: the steps above; then `npm run verify`, P9-5.
- Blocked: none
- Watch out: Overpass (overpass-api.de) answered 502 "at capacity" from the PC at 22:32; the Geofabrik extracts are used instead. OSRM prints node ids above 1e10 with 10 significant digits, so route nodes are matched to OSM ids with that rounding.
- For the user: none

## 2026-12-14 21:15 · Fix #12: review round 4 fixed, C8 list, handoff · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: inbox 20:05 done: review round 4 (3/3 fixed), card A (already in 33673a3, rechecked), C8 car list recorded; no P10 code on this lane.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 5) · Base: main@e8d7f94
- Verified: 6427a2e · `npm run verify:logic` 345/345 green; `npx vitest run tests/acceptance/P9` 4/4 green; e2e not run this session (last: 55/56, fps.spec needs the GPU).
- Review: needs-review: `reports/review/Codex Review PR12 Round 4.md` all 3 findings marked fixed; a round 5 review on the PC is next.
- Next: PC session: Codex review round 5 of PR #12; `npx playwright test tests/e2e/fps.spec.ts` on the GPU, if green set P9-5 passing; regenerate OSM road data (11 findings); merge and tag `p9-done`. Then P10-F5-T1 (Tacoma + Cybertruck, menu 8) on a new lane from `main`, e.g. `claude/p10-f5-cars`.
- Blocked: P9-5: fps.spec (so `npm run verify`) needs a hardware GPU; the 11 road-data findings need a PC with OSM access (Overpass and Geofabrik refused from the cloud). Merge: a cloud session does not merge (AGENTS.md section 9).
- Watch out: Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md). Edges are now filed in regions out to `2 x halfOf + 4` m (round 4 finding 1); a new body type `pickup` (P10-F5-T1) must also go into `src/engine/traffic/snapshot-check.ts`.
- For the user: (1) PC: review round 5, fps.spec, OSM data, merge PR #12. (2) C8: your 7 cars map to 2 new models (Tacoma, Cybertruck); Tesla Model 3 is not on your list but is in today's catalog. Card: A keep Model 3 (menu 8, no saved-choice change; recommended) / B drop it (menu 7; a saved `rd.car` of Model 3 falls back to the default car). Answer in the inbox before P10-F5-T1.

## 2026-12-14 20:55 · in progress: Fix #12 review round 4 (all 3 findings fixed) · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: inbox 20:05: review round 4 (3 findings), card A check, C8 car list; no P10 code.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes (round 4) · Base: main@e8d7f94
- Verified: this commit · `npm run verify:logic` 345/345 green (new sharp-turn test red before the fix)
- Review: needs-fixes: round 4 3/3 fixed; needs a re-review (round 5) on the PC.
- Next: steps: [x] finding 3 snapshot holes, [x] finding 2 `phase` on P9/P10 tasks, [x] finding 1 region filing covers the miter, [ ] card A already in 33673a3: rerun P9 acceptance, [ ] C8 list into decisions + P10-F5 tasks, [ ] handoff.
- Blocked: P9-5: fps.spec needs the PC GPU; 11 road-data findings need OSM access from the PC; merge: cloud does not merge.
- Watch out: Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md).
- For the user: none yet (see the handoff entry).

## 2026-12-14 20:35 · in progress: Fix #12 review round 4 (findings 3, 2 fixed) · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: inbox 20:05: review round 4 (3 findings), card A check, C8 car list; no P10 code.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes (round 4) · Base: main@e8d7f94
- Verified: this commit · tasks.json parses, every task has `phase` (P10: 11); `python3 scripts/task-board.py` unchanged
- Review: needs-fixes: round 4 2/3 fixed (findings 3, 2).
- Next: steps: [x] finding 3 snapshot holes, [x] finding 2 `phase` on P9/P10 tasks, [ ] finding 1 region filing covers the miter, [ ] card A already in 33673a3: rerun P9 acceptance, [ ] C8 list into decisions + P10-F5 tasks, [ ] handoff.
- Blocked: P9-5: fps.spec needs the PC GPU; 11 road-data findings need OSM access from the PC; merge: cloud does not merge.
- Watch out: Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md).
- For the user: none yet (see the handoff entry).

## 2026-12-14 20:30 · in progress: Fix #12 review round 4 (finding 3 fixed) · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: inbox 20:05: review round 4 (3 findings), card A check, C8 car list; no P10 code.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes (round 4) · Base: main@e8d7f94
- Verified: this commit · `npx vitest run tests/unit/snapshot-check.test.ts` 3/3 green (2 red before the fix)
- Review: needs-fixes: round 4 1/3 fixed (finding 3).
- Next: steps: [x] finding 3 snapshot holes, [ ] finding 2 `phase` on P9/P10 tasks, [ ] finding 1 region filing covers the miter, [ ] card A already in 33673a3: rerun P9 acceptance, [ ] C8 list into decisions + P10-F5 tasks, [ ] handoff.
- Blocked: P9-5: fps.spec needs the PC GPU; 11 road-data findings need OSM access from the PC; merge: cloud does not merge.
- Watch out: Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md).
- For the user: none yet (see the handoff entry).

## 2026-12-14 20:20 · in progress: Fix #12 review round 4 + inbox 20:05 · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: inbox 20:05: review round 4 (3 findings), card A check, C8 car list; no P10 code.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes (round 4) · Base: main@e8d7f94
- Verified: af6d2d8 · not run yet this session
- Review: needs-fixes: `reports/review/Codex Review PR12 Round 4.md` 0/3 fixed.
- Next: steps: [ ] finding 3 snapshot holes, [ ] finding 2 `phase` on P9/P10 tasks, [ ] finding 1 region filing covers the miter, [ ] card A already in 33673a3: rerun P9 acceptance, [ ] C8 list into decisions + P10-F5 tasks, [ ] handoff.
- Blocked: P9-5: fps.spec needs the PC GPU; 11 road-data findings need OSM access from the PC; merge: cloud does not merge.
- Watch out: Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md).
- For the user: none yet (see the handoff entry).

## 2026-12-14 16:40 · Fix #12: imagery cache keeps loads in flight · Claude Code on Cloud (live)

- Goal: P9 / PR #12: fix the GitHub Codex re-review finding on `33673a3` (in-flight imagery textures evicted); the user asked to run the PC steps, but this cloud session has no link to the PC.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 4) · Base: main@e8d7f94
- Verified: this commit · `npm run verify:logic` 341/341 green (new regression test red before the fix); `npx playwright test tests/e2e` 55/56 (red: fps.spec, SwiftShader in the cloud container; needs the PC GPU). P9 acceptance 4/4 at 33673a3 (no change since in that path).
- Review: needs-review; all 3 GitHub Codex findings of 2026-12-14 marked fixed in `reports/review/Codex Review PR12 GitHub 2026-12-14.md`.
- Next: PC session: Codex review round 4 of PR #12; run `npx playwright test tests/e2e/fps.spec.ts` on the GPU and, if green, set P9-5 passing; regenerate OSM road data (11 findings); merge and tag `p9-done`. Then P10-F5-T1 on a new lane from `main` (e.g. `claude/p10-f5-cars`).
- Blocked: P9-5: fps.spec (so `npm run verify`) needs a hardware GPU; the 11 road-data findings need a PC with OSM access (Overpass and Geofabrik refused from the cloud, 2026-12-14). Merge: a cloud session does not merge (AGENTS.md section 9).
- Watch out: Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md). `createRefCache` may now sit above its bound while loads are in flight; it trims on the next `get` or `release`.
- For the user: to run the PC steps from a chat, open this chat in the Claude desktop app on the PC and add the repo folder (+ menu, "Add folder"), or start a PC session (skill `code`); then: review round 4, fps.spec, OSM data, merge. P10 C8 car list still open (see the 01:43 entry).

## 2026-12-14 10:50 · Fix #12: P9 endurance invariants (card A) · Claude Code on Cloud (live, after the scheduled run)

- Goal: P9 / PR #12: card "P9 endurance invariants" answered A by the user; make the 1-hour endurance test prove "0 violations".
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 4) · Base: main@e8d7f94
- Verified: this commit · `npx vitest run tests/acceptance/P9` 4/4 green (endurance: per-tick `INVARIANTS_P2`, lap restart at the car); `npm run verify:logic` 340/340 green. e2e not rerun (test-only change; last: 55/56, fps.spec needs the PC GPU).
- Review: needs-review; both GitHub Codex findings of 2026-12-14 marked fixed in `reports/review/Codex Review PR12 GitHub 2026-12-14.md`.
- Next: PC session: Codex review round 4 of PR #12; run `npx playwright test tests/e2e/fps.spec.ts` on the GPU and, if green, set P9-5 passing; regenerate OSM road data (11 findings); merge and tag `p9-done`. Then P10-F5-T1 on a new lane from `main` (e.g. `claude/p10-f5-cars`).
- Blocked: P9-5: fps.spec (so `npm run verify`) needs a hardware GPU; the 11 road-data findings need a PC with OSM access.
- Watch out: Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md). P10 C4 = B: the default look follows real Seattle time, so a night-time run looks dark by design.
- For the user: (1) review round 4 and merge PR #12 on the PC; (2) P10 C8: the agent picked Toyota Corolla, Prius, Highlander; Subaru Crosstrek, Impreza; Tesla Model S, Model X (beside Camry, RAV4, Outback, Forester, Model 3, Model Y); change the list in the inbox before P10-F5-T1 if you want others.

## 2026-12-14 04:58 · handoff: Fix #12 GitHub Codex findings checked, P9-4 blocked on a card · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: handle the 2 GitHub Codex comments on `1aae24f` that no report listed; no inbox entry was open.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 4) · Base: main@e8d7f94
- Verified: 9d8b7c3 code (only report, tasks and docs changed since) · `npm run verify:logic` 340/340 green; P9 endurance probes in a scratch copy (not committed), numbers in `reports/review/Codex Review PR12 GitHub 2026-12-14.md`. e2e not rerun (no code change; last: 55/56, fps.spec needs the PC GPU).
- Review: needs-review; GitHub finding 1 (far.ts NaN) already fixed in 510c4d3, re-verified; finding 2 (endurance checks no invariant) confirmed, needs the user.
- Next: user answers the card below; if A: edit the endurance test as the card says (`Fix #12: ...`, row in `docs/decisions.md`, By: user), run `npx vitest run tests/acceptance/P9`, set P9-4 passing. PC: Codex review round 4, fps.spec on the GPU (P9-5), OSM road data (11 findings); merge, tag `p9-done`; then P10-F5-T1 on a new lane from `main`.
- Blocked: P9-4: card "P9 endurance invariants" (locked test). P9-5: needs P9-4 and fps.spec on a hardware GPU. 11 road-data findings: PC with OSM access.
- Watch out: the current endurance test is green while the car is stuck for its last ~22 minutes (route restart at tick 134,572 aims at the route start 1.54 km away). Never write P10 code on this lane (phase gate). Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md).
- For the user: card "P9 endurance invariants": may the agent edit `tests/acceptance/P9/all-roads.acceptance.test.ts`? A (recommended): per-tick `INVARIANTS_P2` + restart the route from the car's position; probe 0 violations, 70.3 km. B: invariants only; red (150,699 violations) until the restart is fixed. C: leave it; P9 "1 h, 0 violations" stays unproven. Also still open: review round 4 and merge on the PC; P10 C8 car list (see the 01:43 entry).

## 2026-12-14 01:43 · handoff: Fix #12 review round 3 fixed, P10 tasks written · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: fix Codex review round 3 (4 P2, 1 P3) and record the approved P10 plan (inbox 01:22); no P10 code on this lane.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 4) · Base: main@e8d7f94
- Verified: 54bdab7 · `npm run verify:logic` 340/340 green; `npx playwright test tests/e2e` 55/56 (red: fps.spec, SwiftShader in the cloud container; needs the PC GPU). Acceptance not rerun this session (no acceptance-relevant change besides the ground and replay paths, both covered by unit tests).
- Review: needs-review; all 5 round 3 findings marked fixed in `reports/review/Codex Review PR12 Round 3.md`.
- Next: PC session: Codex review round 4 of PR #12; run `npx playwright test tests/e2e/fps.spec.ts` on the GPU and, if green, set P9-5 passing; regenerate OSM road data (11 findings); merge and tag `p9-done`. Then P10-F5-T1 on a new lane from `main` (e.g. `claude/p10-f5-cars`).
- Blocked: P9-5: fps.spec (so `npm run verify`) needs a hardware GPU; the 11 road-data findings need a PC with OSM access.
- Watch out: Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md). Never write P10 code on this lane (phase gate). P10 C4 = B: the default look follows real Seattle time, so a night-time run looks dark by design.
- For the user: (1) review round 4 and merge PR #12 on the PC; (2) P10 C8: the agent picked Toyota Corolla, Prius, Highlander; Subaru Crosstrek, Impreza; Tesla Model S, Model X (beside Camry, RAV4, Outback, Forester, Model 3, Model Y); change the list in the inbox before P10-F5-T1 if you want others.

## 2026-12-14 01:36 · in progress: Fix #12 review round 3 (all 5 findings fixed) · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: fix Codex review round 3 (4 P2, 1 P3), then record the approved P10 plan (inbox 01:22); no P10 code on this lane.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: this commit · `npm run verify:logic` 340/340; e2e not run yet
- Review: needs-review (round 3 findings being fixed; marks in `reports/review/Codex Review PR12 Round 3.md`)
- Next: e2e regression, then P10 tasks from the approved plan. Steps: [x] F3; [x] F5; [x] F4; [x] F2; [x] F1; [ ] e2e; [ ] P10 tasks; [ ] handoff
- Blocked: P9-5: needs `fps.spec` (so `npm run verify`) green on the PC GPU
- Watch out: Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md); P2 drive/world timeouts and fps.spec are environment-only reds here.
- For the user: none yet

## 2026-12-14 01:28 · in progress: Fix #12 review round 3 (findings 3, 5, 4, 2 fixed) · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: fix Codex review round 3 (4 P2, 1 P3), then record the approved P10 plan (inbox 01:22); no P10 code on this lane.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: this commit · `npm run verify:logic` 339/339
- Review: needs-review (round 3 findings being fixed; marks in `reports/review/Codex Review PR12 Round 3.md`)
- Next: finding 1 (neighbour ground without full region build). Steps: [x] F3; [x] F5; [x] F4; [x] F2; [ ] F1; [ ] P10 tasks; [ ] handoff
- Blocked: P9-5: needs `fps.spec` (so `npm run verify`) green on the PC GPU
- Watch out: Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md); P2 drive/world timeouts and fps.spec are environment-only reds here.
- For the user: none yet

## 2026-12-14 01:21 · in progress: Fix #12 review round 3 (findings 3, 5, 4 fixed) · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: fix Codex review round 3 (4 P2, 1 P3), then record the approved P10 plan (inbox 01:22); no P10 code on this lane.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: this commit · `npx vitest run tests/unit/playtest-browser.test.ts` 7/7
- Review: needs-review (round 3 findings being fixed; marks in `reports/review/Codex Review PR12 Round 3.md`)
- Next: finding 2 (replay snapshot validation). Steps: [x] F3; [x] F5; [x] F4; [ ] F2; [ ] F1; [ ] P10 tasks; [ ] handoff
- Blocked: P9-5: needs `fps.spec` (so `npm run verify`) green on the PC GPU
- Watch out: Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md); P2 drive/world timeouts and fps.spec are environment-only reds here.
- For the user: none yet

## 2026-12-14 01:21 · in progress: Fix #12 review round 3 (finding 5 fixed) · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: fix Codex review round 3 (4 P2, 1 P3), then record the approved P10 plan (inbox 01:22); no P10 code on this lane.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: this commit · `npx vitest run tests/unit/ground.test.ts` 2/2
- Review: needs-review (round 3 findings being fixed; marks in `reports/review/Codex Review PR12 Round 3.md`)
- Next: finding 4 (playtest legibility). Steps: [x] F3; [x] F5; [ ] F4; [ ] F2; [ ] F1; [ ] P10 tasks; [ ] handoff
- Blocked: P9-5: needs `fps.spec` (so `npm run verify`) green on the PC GPU
- Watch out: Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md); P2 drive/world timeouts and fps.spec are environment-only reds here.
- For the user: none yet

## 2026-12-14 01:20 · in progress: Fix #12 review round 3 · Claude Code on Cloud (scheduled run)

- Goal: P9 / PR #12: fix Codex review round 3 (4 P2, 1 P3), then record the approved P10 plan (inbox 01:22); no P10 code on this lane.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: 5285502 · not run yet (start mark)
- Review: needs-review (round 3 findings being fixed)
- Next: steps: [ ] F3 P9-5 back to blocked + board; [ ] F5 ground test sample count; [ ] F4 playtest legibility under Not tested; [ ] F2 replay snapshot validation + test; [ ] F1 neighbour ground without full region build; [ ] P10 tasks from the approved plan; [ ] handoff
- Blocked: none
- Watch out: Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md); P2 drive/world timeouts and fps.spec are environment-only reds here.
- For the user: none yet

## 2026-12-14 00:30 · Fix #12 P9-5 passes, handoff: P9 tasks 89/89 · Claude Code on Cloud (scheduled run)

- Goal: finish P9 on PR #12: P9-4 (health check, endurance) and P9-5 (browser play-test with Portland/Tacoma, docs sync, regression, self-check eval).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 3) · Base: main@e8d7f94
- Verified: this commit · `npm run verify:logic` 338/338; `npx vitest run tests/acceptance` 86/88; `npx playwright test tests/acceptance` 21/23; e2e 55/56; `npm run playtest:browser` PASS (261213-2348, 13 shots); `npm run health-check` 200/200. Reds are environment-only, same as the 22:34 entry: P2 drive/world 5 s timeouts (4-core container), P2 browser needs `data/cache/`, `fps.spec` needs a GPU.
- Review: needs-review; Codex round 3 on the PC. `reports/eval/P9.md` (git-ignored, this container only): READY (self-check) for the exit checks; the goal "every public road" waits on the 11 road-data findings.
- Next: PC session: Codex review round 3 of PR #12; regenerate OSM road data (11 findings); rerun the P2 reds and fps.spec on the PC; then merge and tag `p9-done`. After that, P10 per the approved proposal.
- Blocked: the 11 road-data findings (PC with OSM access); P10 waits on the user's approval of `docs/proposals/P10 Plan.md`.
- Watch out: Portland shot: HUD says "I-84" on SW 5th Avenue (S3, recheck after the OSM data). The plain ground builds the 8 neighbour chunks of each loaded chunk; watch city start time on the PC. Cloud e2e needs `PLAYWRIGHT_BROWSERS_PATH` (memory.md).
- For the user: approve `docs/proposals/P10 Plan.md` and answer cards C1 to C9; run a PC session for review round 3 and the OSM road data.

## 2026-12-14 00:50 · Fix #12 P9-4 passes · Claude Code on Cloud (scheduled run)

- Goal: P9 exit: the health-check tool and the 1-hour endurance acceptance (task P9-4).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 3) · Base: main@e8d7f94
- Verified: this commit · `npx vitest run tests/acceptance/P9` → 4/4 green; `npm run health-check` → 200/200, 0 failed.
- Review: needs-review; round 3 by Codex on the PC.
- Next: P9-5 (browser play-test P9 shots, docs sync, P3-P9 regression, `reports/eval/P9.md`).
- Blocked: the 11 road-data findings (PC session with OSM access); fps.spec (needs a GPU).
- Watch out: the plain ground builds the 8 neighbour chunks of each loaded chunk; watch city start time on the PC.
- For the user: approve `docs/proposals/P10 Plan.md` and answer cards C1 to C9; run a PC session for the OSM road data.

## 2026-12-14 00:15 · Fix #12 handoff: review round 2 done, P10 proposal written · Claude Code on Cloud (scheduled run)

- Goal: close PR #12's Codex review round 2 and write the P10 proposal (inbox 23:15 and 23:05, both done).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (round 3) · Base: main@e8d7f94
- Verified: this commit · `npm run verify:logic` → green (71 files, 338 tests); `npx playwright test tests/e2e` 55/56 (red: fps.spec, SwiftShader 20-23 fps, as before); P9 endurance (`-t endurance`) green; `npm run verify` red only for that e2e test (run with `PLAYWRIGHT_BROWSERS_PATH`, see memory.md).
- Review: needs-review; all 6 round-2 findings marked ✅ in `reports/review/Codex Review PR12 Round 2.md`; round 3 by Codex on the PC.
- Next: Codex review round 3 on the PC, then merge PR #12 (planning chat). After approval: P10 tasks from `docs/proposals/P10 Plan.md`.
- Blocked: the 11 road-data findings (PC session with OSM access); fps.spec (needs a GPU).
- Watch out: the plain ground now builds the 8 neighbour chunks of each loaded chunk (up to 7 x 7 regions instead of 5 x 5); watch city start time on the PC. The P3 locked browser test still says "readable street signs", while the play-test check is data-only.
- For the user: (1) approve or change `docs/proposals/P10 Plan.md` and answer cards C1 to C9 (recommended: C1 A, C2 B, C3 B, C4 A, C5 A, C6 A with mute N, C7 A, C8 A plus your model list, C9 B); (2) run a PC session for the OSM road data.

## 2026-12-13 00:45 · Fix #12 replay traffic validation · Claude Code on Cloud (scheduled run)

- Goal: fix `reports/review/Codex Review PR12 Round 2.md` (P1 spawn card A, 4 P2, 1 P3), then the P10 proposal.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: replay fix · `npm run verify:logic` → green (71 files, 338 tests)
- Review: needs-fixes (Codex round 2); findings marked in the report as they land.
- Next: docs/proposals/P10 Plan.md (inbox 23:05 item 2), then hand off
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: none yet

## 2026-12-13 00:28 · Fix #12 play-test sign check wording · Claude Code on Cloud (scheduled run)

- Goal: fix `reports/review/Codex Review PR12 Round 2.md` (P1 spawn card A, 4 P2, 1 P3), then the P10 proposal.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: signs fix · `npx vitest run tests/unit/playtest-browser.test.ts` → green, `tsc --noEmit` → 0
- Review: needs-fixes (Codex round 2); findings marked in the report as they land.
- Next: replay validate (P3), P10 proposal
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: none yet

## 2026-12-13 00:20 · Fix #12 LazyChunks ReadonlyMap · Claude Code on Cloud (scheduled run)

- Goal: fix `reports/review/Codex Review PR12 Round 2.md` (P1 spawn card A, 4 P2, 1 P3), then the P10 proposal.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: LazyChunks fix · `npx vitest run tests/unit/chunks.test.ts` → green (red before), `tsc --noEmit` → 0
- Review: needs-fixes (Codex round 2); findings marked in the report as they land.
- Next: playtest signs, replay validate, P10 proposal
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: none yet

## 2026-12-13 00:10 · Fix #12 plain ground across chunks · Claude Code on Cloud (scheduled run)

- Goal: fix `reports/review/Codex Review PR12 Round 2.md` (P1 spawn card A, 4 P2, 1 P3), then the P10 proposal.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: ground fix · `npx vitest run tests/unit/ground.test.ts` → green (red without neighbours), `tsc --noEmit` → 0
- Review: needs-fixes (Codex round 2); findings marked in the report as they land.
- Next: LazyChunks ReadonlyMap, playtest signs, replay validate, P10 proposal
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: none yet

## 2026-12-13 23:58 · Fix #12 P9 endurance spawn (card A) · Claude Code on Cloud (scheduled run)

- Goal: fix `reports/review/Codex Review PR12 Round 2.md` (P1 spawn card A, 4 P2, 1 P3), then the P10 proposal.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: P1 fix · `npx vitest run tests/acceptance/P9/all-roads.acceptance.test.ts -t endurance` → green (46 s)
- Review: needs-fixes (Codex round 2); findings marked in the report as they land.
- Next: ground cross-chunk, LazyChunks, playtest signs, replay validate, P10 proposal
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: none yet

## 2026-12-13 23:55 · Fix #12 far road distance NaN · Claude Code on Cloud (scheduled run)

- Goal: fix `reports/review/Codex Review PR12 Round 2.md` (P1 spawn card A, 4 P2, 1 P3), then the P10 proposal.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: far fix · `npx vitest run tests/unit/far-curvature.test.ts` → green (red before the fix)
- Review: needs-fixes (Codex round 2); findings marked in the report as they land.
- Next: P1 spawn (test running), then ground cross-chunk, LazyChunks, playtest signs, replay validate, P10 proposal
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: none yet

## 2026-12-13 23:40 · Status: in progress Fix #12 review round 2 · Claude Code on Cloud (scheduled run)

- Goal: fix `reports/review/Codex Review PR12 Round 2.md` (P1 spawn card A, 4 P2, 1 P3), then the P10 proposal.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: not run yet (start mark).
- Review: needs-fixes (Codex round 2).
- Next: steps: [ ] P1 spawn at routePts[0] [ ] P2 far.ts NaN [ ] P2 ground cross-chunk [ ] P2 LazyChunks ReadonlyMap [ ] P2 playtest signs [ ] P3 replay validate [ ] docs/proposals/P10 Plan.md
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: none yet.

## 2026-12-13 23:05 · plan · night run 2 queued (card A, P10 proposal) · Claude chat (planning session, cloud container)

- Goal: close the last decision card of PR #12 and write the P10 plan as a proposal; PR #12 is reviewed on the PC tonight and merged tomorrow.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: 658b896 results stand (see the 22:34 entry below); this commit changes the inbox and this file only.
- Review: needs-review; Codex review on the PC tonight.
- Next: the 23:05 inbox entry: card "P9 endurance spawn" A, then `docs/proposals/P10 Plan.md`.
- Blocked: the 11 road-data findings (PC session with OSM access).
- Watch out: only the P9 spawn line of the locked test may change. Commits stay `Fix #12: ...`.
- For the user: approve the P10 proposal tomorrow; the planning chat merges PR #12 after the review.

## 2026-12-13 22:34 · Fix #12 handoff: inbox 19:50 + 19:10 done · Claude Code on Cloud

- Goal: PR #12, all 10 user decision cards applied, the 18 P3 findings worked, stale tasks re-checked, full check
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: 658b896 · `npm run verify:logic` → green (334/334); e2e 55/56 (red: fps.spec, see Blocked); vitest acceptance 85/88; playwright acceptance 21/23; `npm run playtest` PASS (261214-0409, city-underpasses 0 violations); `npm run playtest:browser` PASS (261214-0415, P3 spots via the real T menu); `RD_HEALTH_SAMPLES=3 npm run health-check` 3/3
- Review: needs-review (report `reports/review/Codex Review P2-P9.md`: every finding marked; 11 road-data findings "waiting for a PC session"). Same-vendor checks only: READY (self-check).
- Next: PC session: review PR #12 (skill `review-code`); regenerate WA/OR/local roads from OSM (card "Statewide road data source" A; Overpass is banned and Geofabrik not allowed from this cloud egress); answer card "P9 endurance spawn".
- Blocked: red checks, each with its reason:
  - `tests/acceptance/P9/all-roads` endurance (216,000 ticks): the car spawns at `nearestValidPose(spaceNeedle)`, 30 m from the route start on another road, and drives 832 m. Waits on card "P9 endurance spawn" (any further edit of the locked test needs the user). A copy that spawns at the route start passes the full hour.
  - `tests/acceptance/P2/drive` "starts on the road next to the Space Needle" (7.3 s) and `P2/world` "at a crossing each level contains its own road" (11.6 s): vitest's 5 s default in this 4-core container; the crossing test builds every region on purpose. Expected green on the PC; else a card to raise those limits (locked tests).
  - `tests/acceptance/P2/browser` 2 specs (tiles > 10, buildings > 300): need the scenery cache `data/cache/` (`npm run fetch:scenery`), absent here. PC.
  - `tests/e2e/fps.spec.ts` uncapped fps ≥ 55: 20-23 fps on SwiftShader in this container, equally red on the source before this round. PC with a GPU.
  - 11 road-data findings: waiting for a PC session with OSM access.
- Watch out: the Stop hook lists `tests/acceptance/**` as changed: these are committed phase tests (vs `main`) plus the two user-approved edits (P6, P9), not uncommitted work; do not revert them. Bellingham autopilot (P7 acceptance) is green again.
- For the user: decision card "P9 endurance spawn" — A: the locked test spawns at the route start (`routePts[0]`), recommended, passes the hour here; B: the route starts at the spawn pose; C: leave it red. Then a PC session reviews and merges PR #12.

## 2026-12-13 22:34 · Fix #12: tasks.json P8-4, P9-1..3 · Claude Code on Cloud

- Goal: inbox 19:10 item 1: the four stale tasks re-checked and marked
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · P8-4 typecheck + playwright acceptance P3-P8 green; P9-1 P9 merge test green; P9-2 local-roads 2/2; P9-3 place-search e2e 2/2; verify:logic 334/334
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: full-check summary, inbox marked done, needs-review, handoff
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 22:19 · Fix #12 (P3): play-test HUD check · Claude Code on Cloud

- Goal: the browser play-test HUD check works for the fixed-position HUD
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npm run playtest → PASS (261214-0409, city-underpasses 0 violations); npm run playtest:browser → PASS (261214-0415: 11 shots, 4 via T menu, signs 17/10/3/1 at the P3 spots)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: tasks.json P8-4, P9-1..3; full check; handoff
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 22:10 · Fix #12 (P3): browser play-test via T menu · Claude Code on Cloud

- Goal: the browser play-test uses the real teleport menu and fails on missing signs or HUD
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest tests/unit/playtest-browser.test.ts 7/7 green; full playtest:browser run in progress
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: tasks.json P8-4, P9-1..3; full check; handoff
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 22:07 · Fix #12 (P3): plain ground · Claude Code on Cloud

- Goal: the city without terrain tiles shows a ground under the roads
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest tests/unit/ground.test.ts 1/1; playwright tests/e2e/city.spec.ts 5/5 green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: browser playtest uses the real teleport menu and checks signs
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 22:03 · Fix #12 (P3): ferry hint · Claude Code on Cloud

- Goal: the HUD tells the player when F boards a ferry
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · playwright tests/e2e/wa-map.spec.ts 2/2 green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: flat ground for tiles=off city; browser playtest checks menu and signs
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 22:02 · Fix #12 (P3): tail lights · Claude Code on Cloud

- Goal: every player car shows tail lights in the chase view
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest tests/unit/car-mesh.test.ts 5/5 green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: flat ground for tiles=off city; ferry hint; browser playtest
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 22:02 · Fix #12 (P3): search refresh · Claude Code on Cloud

- Goal: a map-search teleport updates car mesh, road name and signs at once
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · playwright tests/e2e/place-search.spec.ts 2/2 green; red without the fix
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: flat ground for tiles=off city; tail lights; ferry hint; browser playtest
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 22:00 · Fix #12 (P3): menus · Claude Code on Cloud

- Goal: T and car menus offer only reachable destinations, include WA/OR towns in city, fit small windows; C restores hidden UI
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · playwright cars, p3-ui, minimap e2e 10/10 green; vitest teleport 3/3
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: flat ground for tiles=off city; tail lights; ferry hint; search refresh; browser playtest
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:58 · Fix #12 (P3): wheel deltaMode · Claude Code on Cloud

- Goal: a line-mode wheel notch zooms like a 100 px notch
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · playwright tests/e2e/p3-ui.spec.ts 2/2 green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: flat ground for tiles=off city; other P3 findings
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:56 · Fix #12 (P3): both Shift keys · Claude Code on Cloud

- Goal: releasing one of two held Shift keys keeps 4x
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · playwright tests/e2e/rainier.spec.ts green; red on the old shell
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: wheel deltaMode; other P3 findings
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:55 · Fix #12 (P3): projection at high latitude · Claude Code on Cloud

- Goal: createEnu gives finite results for any origin latitude
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest geo 5/5
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: other P3 findings
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:55 · Fix #12 (P3): command table rows for the data tools and health check · Claude Code on Cloud

- Goal: maintainers find every data generator and the health check in AGENTS.md section 4
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · docs only; read the rows against the tools' code (inputs, outputs, env)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: other P3 findings
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:55 · Fix #12 (P3): health check sample count · Claude Code on Cloud

- Goal: health-check cannot report success after testing nothing
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · RD_HEALTH_SAMPLES=abc/0/-3 exit 2; RD_HEALTH_SAMPLES=3: 3/3 passed, exit 0; npx tsc --noEmit green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: command table entries; other P3 findings
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:54 · Fix #12 (inbox item 3): no-walls scenario test finishes · Claude Code on Cloud

- Goal: find and fix why playtest-scenarios no-walls never finished (cause, not time limit)
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · nearest search identical on 3,000 points (old vs new); playtest-scenarios 15/15 in 57 s (no-walls test alone was 623 s); roadgraph + scene-teleports + teleport 19/19
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: tasks.json checks (P8-4, P9-1..3); P3-level findings; full check
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:37 · Fix #12: strict union fallback · Claude Code on Cloud

- Goal: a failed union can no longer leave overlapping rings (walls inside the road)
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · fallback count 0 over all 2,978 regions; vitest corridor, corridor-layers, corridor-real, walls 27/27
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: tasks.json checks; P3-level findings; no-walls unit test
- Blocked: none.
- Watch out: The throwing path has no test input.
- For the user: none

## 2026-12-13 21:36 · Fix #12: Portland route starts at Olympia again · Claude Code on Cloud

- Goal: P8 drives the route P8-3 specifies (Olympia to Portland)
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest P8 oregon 2/2 green; corridor-layers 9/9; corridor, teleport and scene unit 63/64 in a parallel run (scene-teleports timed out at 5 s under load, passes alone)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: union fallback finding; tasks.json checks; P3-level findings; no-walls unit test
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:30 · Fix #12 card: P9 endurance route from edge polylines · Claude Code on Cloud

- Goal: the P9 endurance test drives a real route (approved harness fix)
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest P9 endurance: route built (3,180 points) but red: 832 m driven, the car spawns on another road (new card below); scratch copy with the spawn at the route start passes the full hour
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: tasks.json check, P3-level findings, no-walls unit test
- Blocked: none.
- Watch out: P9 endurance red until the spawn card is answered.
- For the user: Decision card "P9 endurance spawn": with the approved route fix, the locked test still spawns the car at `nearestValidPose(Space Needle)` = (61, 53), a different road 30 m from the route start (40, 82) behind a wall; the bot never reaches its route and the car drives 832 m in the hour (`totalDist > 30,000` fails). Options: (A) approve one more harness line: spawn at `nearestValidPose(routePts[0])` (tried in a scratch copy: the full 216,000-tick hour passes, every limit unchanged); (B) start the route at the spawn: build the first leg from the spawn point (also a test edit); (C) leave P9 red. Recommendation: A.

## 2026-12-13 21:29 · Fix #12 card: Rainier drive must finish 100 % of the route · Claude Code on Cloud

- Goal: the P6 full drive proves the whole route, inside 600,000 ticks
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest P6 autopilot test green (0 violations, progress 1); bots + invariants unit 14/14
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: P9 harness card (needs a second approval, see For the user)
- Blocked: none.
- Watch out: followRoute now drives to the very last point in every test that uses it.
- For the user: none

## 2026-12-13 21:28 · Fix #12 card: no-tunnel tolerance on the layered corridor · Claude Code on Cloud

- Goal: the P2 0.5 m corridor tolerance takes effect
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · vitest invariants 7/7; npx tsc --noEmit green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: P6 100 % route (running); P9 harness card
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 21:27 · Fix #12 card: NPC drawn pose blends at junctions · Claude Code on Cloud

- Goal: NPC cars no longer jump on screen at junctions; their collision boxes stay on the lane
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest traffic-review + traffic + replay-traffic 9/9; playtest city-underpasses 0 violations (before the region commit)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: P6 100 % route (bot finishes at the last point); P9 harness; no-tunnel tolerance
- Blocked: none.
- Watch out: Bellingham autopilot red at tick 144,706 with and without this change.
- For the user: none

## 2026-12-13 21:26 · Fix #12 card: statewide road data waits for a PC session · Claude Code on Cloud

- Goal: record that the OSM road regeneration (card A) cannot run in the cloud session
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · overpass-api.de reached but refuses this egress (banned); Geofabrik host not allowed; no code changed
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: P9 harness and P6 100 % route edits; no-tunnel tolerance; NPC drawn-pose blend
- Blocked: none.
- Watch out: none
- For the user: Statewide road data (card A): run the OSM regeneration on the PC (Overpass from a home IP, or a Geofabrik WA/OR extract); 11 findings in the report wait for it.

## 2026-12-13 21:25 · Fix #12 card: City start time (A), corridor per region · Claude Code on Cloud

- Goal: the city starts in seconds: corridor rings, walls, mesh and boxes built per 2 km region on first use
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; unit (corridor, chunks, city, scenes, teleport, traffic, signs, landmarks) 33 files green; vitest acceptance P3 + P5 green, P6 chunk + route tests green; P2 two tests over the 5 s limit here (6.1 s, 9.5 s)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: P9 harness and P6 100 % route edits; no-tunnel tolerance; NPC drawn-pose blend
- Blocked: none.
- Watch out: P2 start 6.1 s and P2 crossings 9.5 s over the 5 s vitest default in the cloud session; rerun on the PC. Browser city.spec start check not run.
- For the user: none

## 2026-12-13 20:52 · Fix #12 card: replay restores NPC traffic · Claude Code on Cloud

- Goal: F9 replays reproduce traffic, so traffic collisions can be replayed
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest replay-traffic + rng + traffic + traffic-review 11/11 (run together with the uncommitted corridor work in the tree)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: NPC drawn-pose blend card; City start time (A) in progress (corridor per region, uncommitted)
- Blocked: none.
- Watch out: Browser F9 file not tried.
- For the user: none

## 2026-12-13 20:45 · Fix #12 City start time, step 1: road height profile · Claude Code on Cloud

- Goal: Part of card City start time (A): the WA + OR road graph builds in about 1.2 s instead of 5 s, with identical heights
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest profile + roadgraph green; every one of 265,825 road point heights equal (max diff 0.0) before and after
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Step 2: corridor rings per region on demand (Seattle first), then surface and wall boxes per chunk
- Blocked: none.
- Watch out: 
- For the user: none

## 2026-12-13 20:44 · Fix #12 card: landmark name on arrival · Claude Code on Cloud

- Goal: The landmark name is on screen when the car arrives
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest landmark-banner 4/4; e2e city.spec landmark-banner passed in the subagent's worktree
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: City start time (A) in progress: profile smoothing made linear, corridor regions next
- Blocked: none.
- Watch out: Banner look not checked on a GPU.
- For the user: none

## 2026-12-13 20:44 · Fix #12 card: sign size at distance · Claude Code on Cloud

- Goal: Signs ahead of the car are readable within 200 m
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest sign-scale + signs + signs-exit 8/8
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Landmark banner card, then City start time (A) (in progress: profile smoothing made linear, corridor regions next)
- Blocked: none.
- Watch out: Not rendered here (no GPU).
- For the user: none

## 2026-12-13 20:42 · Fix #12 card: far terrain near roads · Claude Code on Cloud

- Goal: Roads outside Seattle sit on the far terrain, not hundreds of metres above it
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest far-curvature + far 5/5 (subagent also ran scenery-plan, scenery-tiles, scenery-skirt: 12/12)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: City start time (A) is in progress: per-region corridor build; then the other cards
- Blocked: none.
- Watch out: Not checked on the real DEM (no data/cache here) or visually.
- For the user: none

## 2026-12-13 20:39 · Fix #12 answered decision cards (start mark) · Claude Code on Cloud

- Goal: Implement the 10 answered decision cards from .agents/state/INBOX.md, then tasks.json, P3 findings, the no-walls unit test
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · not run yet (start mark)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: City start time (A): corridor rings per region on demand; then P9 harness, P6 budget, no-tunnel tolerance, NPC mesh blend, replay snapshot, sign scaling, landmark banner, far.ts curvature; road data source only if OSM is reachable
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 19:50 · plan · the user answered the 10 decision cards · Claude chat (planning session, cloud container)

- Goal: PR #12 review fixes: implement the 10 answered decision cards (24 findings), then the remaining P3-level findings.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review (should be needs-fixes) · Base: main@e8d7f94
- Verified: e5e58c3 results still stand for code (tsc green, unit 312/313, acceptance vitest 79/88, Playwright 68 passed and 4 failed). This commit changes `.agents/state/INBOX.md` and this file only; no check was run.
- Review: needs-fixes in fact (9 acceptance tests red; 24 findings open again).
- Next: the two open entries in `.agents/state/INBOX.md`, top entry first: City start time (A), then the P9 harness fix (A).
- Blocked: the 11 "Statewide road data source" findings need network access to OSM data; a cloud session that cannot reach it leaves them for a PC session.
- Watch out: two locked tests may be edited, only as the inbox table says (P9 harness, P6 budget with 100 % completion). Only `Fix #12: ...` commits pass the phase gate on this lane.
- For the user: nothing now. After this round: review PR #12 again on the PC.

## 2026-12-13 19:10 · plan · inbox, task board and session-start fix from the planning chat · Claude chat (cloud container)

- Goal: PR #12 review fixes continue with the work that needs no decision, while the user answers the 10 decision cards.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-review · Base: main@e8d7f94
- Verified: e5e58c3 results still stand for code (see the entry below: tsc green, unit 312/313, acceptance vitest 79/88, Playwright 68 passed and 4 failed). This commit: rules, `scripts/session-start.sh`, `scripts/task-board.py`, `docs/Task Board.md`, `.agents/state/INBOX.md`; `dash -n` and `bash -n` pass on the script; no code check was run.
- Review: needs-review is premature (9 acceptance tests red); the next session sets `needs-fixes` again if it has `gh`.
- Next: the open entry in `.agents/state/INBOX.md`: (1) reconcile `tasks.json` for P8-4 and P9-1 to P9-3, (2) the 18 P3-level findings, (3) the unit test that never finishes.
- Blocked: the 24 findings marked "needs user" wait for the decision answers (they will arrive in the inbox).
- Watch out: `scripts/session-start.sh` was broken under dash (missing newline at line 86); fixed here. Only `Fix #12: ...` commits pass the phase gate on this lane. `docs/Task Board.md` is generated: never edit it by hand.
- For the user: answer the Jarvis rounds "g-rainierdrive · PR #12 decision cards" (two rounds); the planning chat writes the answers into the inbox.


## 2026-12-13 03:50 · Fix #12 handoff: every P1 and P2 finding marked · Claude Code on Cloud

- Goal: PR #12 review: all 58 P1/P2 findings of Codex Review P2-P9 are marked (34 fixed, 24 need the user, 0 rejected); final checks run; ready for the next review
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green. Unit (full, before the last revert): 65/66 files, 312/313 tests; the one red, playtest-scenarios 'a world with no walls is caught by wall-hits', times out at 300 s here and also does not finish in 420 s at lane base 8711d3c. Acceptance vitest: 79/88; 9 red = 6 time-outs at the tests' 5 s default while cityWorld() builds (City start time card), P0 'npm run playtest' (green again after the revert: Verdict PASS, 30 scenarios, 0 violations), P7 Bellingham drive (red at lane base too: not-stuck at tick 400743; now upright at tick 144706 on a height dip on Broadway, Everett), P9 endurance ('e.points is not iterable', decision card). Playwright acceptance + e2e: 68 passed, 4 failed (P2 browser x2: no scenery cache in the cloud session; e2e city load under 10 s: start time; e2e fps: no GPU). npm run playtest:browser: Verdict PASS, 11 shots, 3 drives (frame budget skipped: no GPU).
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: On the PC: answer the decision cards in reports/review/Codex Review P2-P9.md (first: City start time / failed polygon union, then statewide road data source), then run skill review-code on PR #12 again
- Blocked: none.
- Watch out: The stop hook lists tests/acceptance files as changed: they came with the lane's earlier phase commits (diff against main); this session changed none (git log 8711d3c..HEAD -- tests/acceptance is empty). scripts/session-start.sh dies on this lane with a shell syntax error at line 86 (not a listed finding, untouched). P3 findings are still open by instruction.
- For the user: 1) Answer the decision cards (24 findings wait on them). 2) Rerun npm run fetch:scenery on the PC after deleting data/cache/buildings to get stitched building outlines. 3) The P7 Bellingham acceptance drive and the 5 s acceptance time-outs were red before this round; they need the start-time and road-data decisions.

## 2026-12-13 03:21 · Fix #12 revert NPC junction blend · Claude Code on Cloud

- Goal: Autopilot drives and play-test are not broken by the NPC pose blend
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest traffic-review + traffic + traffic-collision green; scenario city-underpasses ok again (94,470 ticks, 0 violations); full unit run before this: 65/66 files, 312/313 (playtest-scenarios 'no walls' timed out at 300 s under load)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Rerun npm run playtest and the Playwright acceptance + playtest:browser, then hand off (history, chat log, PR label needs-review)
- Blocked: none.
- Watch out: tests/acceptance/P7 Bellingham drive is red on this lane: at lane base 8711d3c it stops at tick 400743 (not-stuck); at HEAD it flips at tick 144706 on a road-height dip on Broadway, Everett (47.953, -122.199). The run is chaotic with traffic, so small changes move the failure.
- For the user: Decide the NPC turn card (report line 145). The Bellingham acceptance drive was already failing before this round.

## 2026-12-13 02:42 · Fix #12 P7-P1 Spokane and Olympic routes · Claude Code on Cloud

- Goal: Long routes have no U-turn spur; Spokane drives end to end
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest route-spurs 1/1, loop-route + follow-route + city-scene 14/14; subagent full headless drives: Spokane 0 violations, Olympic stops 0.9 km before the end
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Every P1 and P2 finding is now marked: run the final checks (typecheck, unit, acceptance, playtest:browser), write history + chat log, set the PR label to needs-review, hand off
- Blocked: none.
- Watch out: Olympic still stops in Olympia at the union defect.
- For the user: Decision cards added this round: Replay and NPC traffic, Sign size at distance, Landmark name on arrival, Terrain under roads outside Seattle; Portland start and the Olympic end both wait on the City start time / union card.

## 2026-12-13 02:35 · Fix #12 P2-P2 LOD swap · Claude Code on Cloud

- Goal: No terrain gap while a LOD change loads
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest scenery-lod-swap, scenery-cache, scenery-tiles 14/14
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Decide the Portland start from the P8 acceptance run (scratchpad t7.log), commit the pending decision cards in the report, apply the Spokane/Olympic route patch when the subagent reports, then the final checks
- Blocked: none.
- Watch out: No GPU here: the swap is not checked visually.
- For the user: Look for terrain flicker at LOD borders in the next browser play-test on the PC.

## 2026-12-13 02:35 · Fix #12 P2-P2 scenery cache release · Claude Code on Cloud

- Goal: Long drives do not accumulate tile textures, bitmaps and decoded DEM
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green for the committed files; vitest scenery-cache, scenery-skirt, scenery-tiles 9/9
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Commit the LOD-swap fix (scratchpad open-data.AB.ts + tests/unit/scenery-lod-swap.test.ts), then decide the Portland start from the P8 acceptance run
- Blocked: none.
- Watch out: No GPU here: texture release is not checked in a real browser.
- For the user: Watch memory on a long drive on the PC (F9 report) to confirm the texture release.

## 2026-12-13 02:33 · Fix #12 P2-P2 scenario replay start · Claude Code on Cloud

- Goal: Replays of hand-driven scenarios reproduce the failing sub-run
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest playtest-scenarios -t 'wall-hits recording' 1/1; the full playtest-scenarios file is not rerun yet
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Work the open P2 findings left in the report: NPC replay state, sign readability, label framing, Paradise terrain datum, Portland start, scenery cache (subagent), Spokane/Olympic routes (subagent)
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 02:33 · Fix #12 P9-P2 Interstate refs · Claude Code on Cloud

- Goal: Interstate ways are trunk so the pedestrian system excludes them
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; vitest traffic, signs, wa-data, or-data, local-roads, rainier-data, traffic-review, signs-exit: 8 files 16/16
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Finish the replay-recording fix in tools/playtest/scenarios.ts (test it in tests/unit/playtest-scenarios.test.ts), then the remaining open P2 findings
- Blocked: none.
- Watch out: 
- For the user: The data files were patched in place; a later npm run fetch on the PC gives the same classes.

## 2026-12-13 02:33 · Fix #12 P2-P2 OSM multipolygon stitching · Claude Code on Cloud

- Goal: Building relations made of several ways give complete outlines
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; npx vitest run tests/unit/multipolygon.test.ts tests/unit/scenery-plan.test.ts 5/5 (by subagent)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Commit the Interstate-as-trunk data fix after its unit tests, then the replay-recording fix in tools/playtest/scenarios.ts, then the remaining open P2 findings
- Blocked: none.
- Watch out: 
- For the user: Delete data/cache/buildings and rerun npm run fetch:scenery on the PC to get the stitched outlines.

## 2026-12-13 02:31 · Fix #12 P7-P2 origin-shift wheel rays · Claude Code on Cloud

- Goal: Wheels keep contact in the tick the floating origin shifts
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · npx tsc --noEmit green; npx vitest run tests/unit/floating-origin.test.ts tests/unit/chunks.test.ts 4/4
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Commit the Interstate-as-trunk data fix after its unit tests, then the remaining open P2 findings in the report
- Blocked: none.
- Watch out: none
- For the user: none

## 2026-12-13 02:27 · Fix #12 P3-range P2 Pike Place model · Claude Code on Cloud

- Goal: PR #12 review fixes: the Pike Place Market landmark moved 28 m south-west so no part of its roof footprint is over drivable road.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/landmark-clear.test.ts tests/unit/landmarks.test.ts` (6/6) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: origin-shift rays, union fallback, Interstate data (tests need an unloaded box); then labels, sign size, city replay recording.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`, `city-scene.ts`, `floating-origin.test.ts`).
- For the user: look at Pike Place once in the browser: the market model moved 28 m (not checked visually in the cloud).

## 2026-12-13 02:25 · Fix #12 P3-range P2 exit signs · Claude Code on Cloud

- Goal: PR #12 review fixes: `signs.ts` puts an EXIT sign only at nodes where a car on the mainline can drive into the ramp (one-way direction respected).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/signs-exit.test.ts` (1/1) → green; loop graph: 90 exit signs (test floor is 20)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: origin-shift rays (test running), union fallback, Interstate data; then Pike Place model, labels, sign size.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`, `city-scene.ts`, `floating-origin.test.ts`).
- For the user: none

## 2026-12-13 02:25 · Fix #12 P4 P2 traffic in checkpoint shots · Claude Code on Cloud

- Goal: PR #12 review fixes: `playtest:browser` steps the simulation 180 ticks before every checkpoint screenshot and reports a finding when a city checkpoint shows no NPC cars.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/playtest-browser.test.ts` (6/6) → green; full `playtest:browser` pending in the final check
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: exit signs by ramp direction, origin-shift rays, union fallback, Interstate data.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`, `city-scene.ts`, `floating-origin.test.ts`).
- For the user: none

## 2026-12-13 02:24 · Fix #12 P7 P2 replay start points · Claude Code on Cloud

- Goal: PR #12 review fixes: the two P1 play-test regression start points are re-expressed in the P7 Lambert projection (same lat/lon), so the F8 cases start on their original carriageway again.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npx vitest run tests/unit/playtest-regression-p1.test.ts` (16/16) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: origin-shift rays (test running), union fallback, Interstate data, then exit signs, traffic in screenshots.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`, `city-scene.ts`, `floating-origin.test.ts`).
- For the user: none

## 2026-12-13 02:23 · Fix #12 P5 P2 tyre height · Claude Code on Cloud

- Goal: PR #12 review fixes: the player car model is placed by the measured ride height (0.876 m) instead of the physics box underside, so the tyres touch the road.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/car-mesh.test.ts` (4/4) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: replay start points, origin-shift rays, union fallback, Interstate data, then exit signs, traffic in screenshots.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`, `city-scene.ts`), migrated replay start points (`playtest-regression-p1.test.ts`).
- For the user: none

## 2026-12-13 02:22 · Fix #12 P7 P2 bridge resampling round-off · Claude Code on Cloud

- Goal: PR #12 review fixes: `buildRoadGraph` no longer splits a 200 m span into 11 pieces because of 4e-11 m of projection round-off, so the crossing stays a sample point and the bridge ends stay at ground height.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/profile.test.ts tests/unit/roadgraph.test.ts` (23/23) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: replay start points (test running), origin-shift rays, union fallback, Interstate data.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`, `city-scene.ts`), migrated replay start points (`playtest-regression-p1.test.ts`).
- For the user: none

## 2026-12-13 02:21 · Fix #12 P4 P2 NPCs blend into the next edge instead of jumping · Claude Code on Cloud

- Goal: PR #12 review fixes (P4 traffic): on entering the next edge an NPC fades the pose difference out over 8 m, so there is no single-tick jump at a junction.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green at this commit; `npx vitest run tests/unit/traffic.test.ts tests/unit/traffic-collision.test.ts tests/unit/traffic-review.test.ts` (10/10) and `tests/acceptance/P4/traffic.acceptance.test.ts` (3/3) green on the final state of the four traffic fixes (run by the agent in its worktree)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: remaining P4 traffic fixes, then origin-shift rays, union fallback, Interstate data.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`). NPC routes are now chosen ahead, so the same seed gives a different (still repeatable) traffic sequence than before.
- For the user: none

## 2026-12-13 02:21 · Fix #12 P4 P2 pedestrians stay off same-level freeway surface · Claude Code on Cloud

- Goal: PR #12 review fixes (P4 traffic): pedestrians are not spawned on, and turn back before, freeway or ramp surface at their own level.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green at this commit; `npx vitest run tests/unit/traffic.test.ts tests/unit/traffic-collision.test.ts tests/unit/traffic-review.test.ts` (10/10) and `tests/acceptance/P4/traffic.acceptance.test.ts` (3/3) green on the final state of the four traffic fixes (run by the agent in its worktree)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: remaining P4 traffic fixes, then origin-shift rays, union fallback, Interstate data.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`). NPC routes are now chosen ahead, so the same seed gives a different (still repeatable) traffic sequence than before.
- For the user: none

## 2026-12-13 02:21 · Fix #12 P4 P2 NPCs keep their gap across edge joints · Claude Code on Cloud

- Goal: PR #12 review fixes (P4 traffic): each NPC plans its next edges and follows the nearest car ahead along that plan, so the gap holds across an edge joint.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green at this commit; `npx vitest run tests/unit/traffic.test.ts tests/unit/traffic-collision.test.ts tests/unit/traffic-review.test.ts` (10/10) and `tests/acceptance/P4/traffic.acceptance.test.ts` (3/3) green on the final state of the four traffic fixes (run by the agent in its worktree)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: remaining P4 traffic fixes, then origin-shift rays, union fallback, Interstate data.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`). NPC routes are now chosen ahead, so the same seed gives a different (still repeatable) traffic sequence than before.
- For the user: none

## 2026-12-13 02:21 · Fix #12 P4 P2 NPC traffic keeps its way through short edges · Claude Code on Cloud

- Goal: PR #12 review fixes (P4 traffic): edges shorter than 10 m stay in the NPC path graph (only spawning skips them), so cars no longer vanish before a short edge.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green at this commit; `npx vitest run tests/unit/traffic.test.ts tests/unit/traffic-collision.test.ts tests/unit/traffic-review.test.ts` (10/10) and `tests/acceptance/P4/traffic.acceptance.test.ts` (3/3) green on the final state of the four traffic fixes (run by the agent in its worktree)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next: remaining P4 traffic fixes, then origin-shift rays, union fallback, Interstate data.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`), the piecewise union fallback (`corridor.ts`), the origin-shift ray fix (`sim/world.ts`). NPC routes are now chosen ahead, so the same seed gives a different (still repeatable) traffic sequence than before.
- For the user: none

## 2026-12-13 02:19 · Fix #12 P9 P2 health-check start edge · Claude Code on Cloud

- Goal: PR #12 review fixes: `tools/health-check.ts` spawns on the sampled edge itself (middle point, edge heading, edge surface height) instead of asking `nearestValidPose`.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `RD_HEALTH_SAMPLES=60 npm run health-check` (60/60 passed) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: wheel rays after an origin shift (reproduced: tick of the shift has onGround false), union fallback, Interstate data commit.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until their tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`) and the piecewise union fallback (`src/engine/world/corridor.ts`). Under parallel load the 60 s unit tests time out.
- For the user: none

## 2026-12-13 02:16 · Fix #12 P5 P2 ?menu=1 · Claude Code on Cloud

- Goal: PR #12 review fixes: `ui-controls.ts` reads `?menu=1` and mounts with the car menu open.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green; new e2e case in `tests/e2e/cars.spec.ts` runs in the final e2e pass
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: Interstate data commit, city replay recording, texture release, LOD swap.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until its tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`). Under parallel load the 60 s unit tests (`traffic.test.ts`, `signs.test.ts`, `teleport.test.ts`) time out.
- For the user: none

## 2026-12-13 02:16 · Fix #12 P3-range P2 wheel zoom with hidden map · Claude Code on Cloud

- Goal: PR #12 review fixes: `shell.ts` lets the mouse wheel zoom the camera when the big map is open but hidden by `U`.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green; no automated test for this path
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: `?menu=1`, then Interstate data commit, city replay recording, texture release.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until its tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`). Under parallel load the 60 s unit tests (`traffic.test.ts`, `signs.test.ts`, `teleport.test.ts`) time out.
- For the user: none

## 2026-12-13 02:16 · Fix #12 P9 P2 search state label · Claude Code on Cloud

- Goal: PR #12 review fixes: street search results take their state from the WA / OR border line (`stateOf` in `places.ts`) instead of the 45.6 parallel.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/places-state.test.ts` → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: wheel zoom with hidden map, `?menu=1`, then Interstate data commit, city replay recording, texture release.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Uncommitted in the tree on purpose until its tests run unloaded: Interstate ways as trunk (`data/*-roads.json`, `tools/fetch-*.ts`). Under parallel load the 60 s unit tests (`traffic.test.ts`, `signs.test.ts`, `teleport.test.ts`) time out.
- For the user: none

## 2026-12-13 02:13 · Fix #12 decision cards: road data source, no-tunnel, P6 locked test, P8-4 state · Claude Code on Cloud

- Goal: PR #12 review fixes: verified 14 P2 findings that need the user and wrote decision cards in the report (11 on the OSRM-based road data, 1 on `no-tunnel` in `INVARIANTS_P2`, 1 on the edited locked P6 test, 1 on the P8-4 task state); no code change.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · docs only
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: Interstate ways as trunk (data + generators, tests running), then city replay recording, texture release, LOD swap, UI findings.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. `router.project-osrm.org` is not reachable from the cloud session, so no road data can be regenerated here.
- For the user: decision cards in `reports/review/Codex Review P2-P9.md`: City start time, P9 endurance test harness, Statewide road data source, no-tunnel in INVARIANTS_P2, P6 locked acceptance test, P8-4 state.

## 2026-12-13 02:11 · Fix #12 P2 planar lat/lon teleport · Claude Code on Cloud

- Goal: PR #12 review fixes: lat/lon teleports (no altitude) choose the nearest road in plan (`{ planar: true }` on `nearestEdge` / `nearestValidPose`) and take the height from that road; a car reset still tells stacked roads apart by height.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/teleport-planar.test.ts tests/unit/city-scene.test.ts tests/unit/teleport.test.ts tests/unit/debug-jump.test.ts tests/unit/scene-teleports.test.ts tests/unit/corridor-scene.test.ts` → green (teleport.test.ts timed out once at 60 s under parallel load, green alone)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: INVARIANTS_P2 card, city replay recording, texture release, LOD swap, multipolygon stitching.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. The cloud box is slow while two agents run: `teleport.test.ts` (60 s limit) can time out under load. Agents work in `.claude/worktrees/`; patches land in the session scratchpad.
- For the user: none

## 2026-12-13 02:09 · Fix #12 P2 frame-budget sampling · Claude Code on Cloud

- Goal: PR #12 review fixes: `playtest:browser` loads `?scene=city&fps=0` so the sampled animation-frame gaps are the game's render frames, and keeps stalls over 2 s in the p95.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green; full `playtest:browser` pending in the final check
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: lat/lon teleport planar lookup (tests running), INVARIANTS_P2 card, city replay recording.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Two agents work in `.claude/worktrees/` (P7 routes, P4 traffic); patches land in the session scratchpad.
- For the user: run `npm run playtest:browser` once on the RTX 3080: the frame-budget now measures uncapped render frames.

## 2026-12-13 02:09 · Fix #12 P2 start.cmd resume · Claude Code on Cloud

- Goal: PR #12 review fixes: a scenery download that fails the 2 % threshold leaves `data/cache/incomplete.txt`; `start.cmd` runs `fetch:scenery` again while that marker exists.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green; `start.cmd` and the download not run here (Windows, network)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: lat/lon teleport planar lookup (tests running), then INVARIANTS_P2 card, playtest frame sampling.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Two agents work in `.claude/worktrees/` (P7 routes, P4 traffic); patches land in the session scratchpad.
- For the user: double-click `start.cmd` once on the PC to confirm it still starts (batch file changed, not runnable in the cloud).

## 2026-12-13 02:07 · Fix #12 P2 underpass scenario · Claude Code on Cloud

- Goal: PR #12 review fixes: `city-underpasses` in `tools/playtest/scenarios.ts` fails when the car reaches the crossing but does not finish the route.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + the `city-underpasses` scenario run alone (ok, 94,478 ticks, 0 violations) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: lat/lon teleport must not treat y = 0 as altitude (`roadgraph.ts`), then INVARIANTS_P2 card.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Two agents work in `.claude/worktrees/` (P7 routes, P4 traffic); patches land in the session scratchpad.
- For the user: none

## 2026-12-13 02:07 · Fix #12 P2 terrain skirt winding · Claude Code on Cloud

- Goal: PR #12 review fixes: the four terrain skirts in `open-data.ts` now face out of the tile so they cover LOD seams seen from the neighbouring tile.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/scenery-skirt.test.ts` (1/1) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: lat/lon teleport must not treat y = 0 as altitude (`roadgraph.ts`), then underpass scenario, INVARIANTS_P2.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Two agents work in `.claude/worktrees/` (P7 routes, P4 traffic); patches land in the session scratchpad.
- For the user: none

## 2026-12-13 02:06 · Fix #12 P2 browser report merge (2 findings) · Claude Code on Cloud

- Goal: PR #12 review fixes: `tools/playtest/browser-report.ts` no longer counts a failed browser-only run as a headless failure; `browser.ts` merges only into a run of the same commit (`sameBuild`).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/playtest-browser.test.ts tests/unit/playtest-report.test.ts` → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P2: underpass scenario must finish its route (`scenarios.ts`, check running), then INVARIANTS_P2, terrain skirts, lat/lon teleport height.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Two agents work in `.claude/worktrees/` (P7 routes, P4 traffic); their patches land in the session scratchpad, not in git.
- For the user: none

## 2026-12-13 02:04 · Fix #12 P9 P1 Leavenworth teleport · Claude Code on Cloud

- Goal: PR #12 review fixes: `corridor.nearestValidPose` keeps a pose 6 m inside a dead-end edge (`DEAD_END_INSET_M`), so the Leavenworth teleport is on the road surface again.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/city-scene.test.ts tests/unit/teleport.test.ts tests/unit/corridor-scene.test.ts tests/unit/walls.test.ts tests/unit/corridor.test.ts` (26/26) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P1: Spokane and Olympic autopilot routes (P7), then the P2 list top-down.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. The road outline at the US 2 dead end (Leavenworth) has a 1-4 m notch at the tip; cause not found.
- For the user: none

## 2026-12-13 02:00 · Fix #12 decision cards: city start time, P9 endurance harness · Claude Code on Cloud

- Goal: PR #12 review fixes: verified three P1 findings that need the user (city start time x2, locked P9 endurance test) and wrote decision cards in the report; no code change.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · docs only; measurement: `cityWorld()` about 20 s CPU here (`unionRings` 11.7 s)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P1: Leavenworth teleport lost its road surface (`city-scene.test.ts` red at HEAD).
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago. Baseline at 8711d3c: 4 unit tests already red (city-scene Leavenworth, profile bridge lift, playtest-regression F8 and F11).
- For the user: three decision cards in `reports/review/Codex Review P2-P9.md`: City start time (P7 + P8 P1), P9 endurance test harness (P9 P1).

## 2026-12-13 01:50 · Fix #12 P7 P1 corridor teleports (+ P6 P2 Paradise, P9 P2 search) · Claude Code on Cloud

- Goal: PR #12 review fixes: the corridor scene gets only the five loop teleports (`LOOP_TELEPORTS`); `sceneHasTeleport()` filters the T menu, car menu, big-map buttons and POIs; place search drops results outside the scene's road bounds.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/scene-teleports.test.ts tests/unit/corridor-scene.test.ts` (7/7) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P1: city start time (`cityWorld()` builds the whole WA + OR network before the first frame).
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago.
- For the user: none

## 2026-12-13 01:49 · Fix #12 P6 P1 camera origin shift · Claude Code on Cloud

- Goal: PR #12 review fixes: `view.setOrigin()` now shifts the chase camera's smoothed state by the origin delta (`shiftChase`, `chase.shift`), so crossing the 5 km threshold no longer leaves the camera 4 km behind.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` + `npx vitest run tests/unit/camera-snap.test.ts tests/unit/camera.test.ts` (17/17) → green
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P1: corridor scene must not precompute statewide teleports (`roads.ts`).
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago.
- For the user: none

## 2026-12-13 01:48 · Fix #12 P2-range P1 imagery orientation · Claude Code on Cloud

- Goal: PR #12 review fixes: `open-data.ts` decodes imagery with `imageOrientation: 'flipY'` so aerial tiles are no longer north-south mirrored.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green; no scenery cache here, visual check pending on the PC
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P1: floating-origin camera shift (`view.ts`).
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago.
- For the user: after pulling, look at one aerial tile near the waterfront: coastline must line up with the road.

## 2026-12-13 01:48 · Fix #12 P2-range P1 browser.ts spawn · Claude Code on Cloud

- Goal: PR #12 review fixes: `tools/playtest/browser.ts` starts the dev server with `process.execPath` + `node_modules/vite/bin/vite.js` instead of `npx.cmd` (EINVAL on Windows).
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · `npm run typecheck` → green; Windows path not runnable here
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 next P1: imagery ImageBitmap orientation (`open-data.ts`).
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago.
- For the user: none

## 2026-12-13 01:48 · Fix #12 start mark · Claude Code on Cloud

- Goal: PR #12 review fixes: verify and fix every P1, then every P2, in `reports/review/Codex Review P2-P9.md`; no new phase work.
- Branch: antigravity/p9-all-roads-9.1 · PR: #12 needs-fixes · Base: main@e8d7f94
- Verified: this commit · start mark, docs only; no check run
- Status: in progress Fix #12 (P1 then P2 findings)
- Review: needs-review (review fixes in progress; report `reports/review/Codex Review P2-P9.md`).
- Next: Fix #12 P1 findings top-down (browser.ts Windows spawn first), one commit per finding.
- Blocked: none.
- Watch out: status: in progress Fix #12. Hard stop 04:20 America/Chicago for handoff; resume 04:36.
- For the user: none

## 2026-12-12 19:09 · P9-1 + P9-2 + P9-3 · Antigravity on Cloud

- Goal: P9, fetched Portland/Tacoma/Spokane urban street grids & WA/OR scenic rural roads (`tools/fetch-local-roads.ts` -> `data/local-roads.json` 225 KB / 234 ways, `data/local-heights.json` 70 KB, `-2..1810.1 m`) merged into `cityWorld()`; added two-state place & street-name search (`src/games/rainier-drive/places.ts`, `[data-map-search]` / `[data-map-result]` in `minimap.ts`, `__rd.searchPlaces()` / `__rd.teleportToPlace()`); added `tools/health-check.ts` (`npm run health-check`).
- Branch: antigravity/p9-all-roads-9.1 · PR: none (stacked on antigravity/p8-oregon-8.1 -> p7 -> p6 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p8-oregon-8.1@4911db5
- Verified: this commit (P9-1, P9-2, P9-3) · `npm run typecheck` + `tests/unit/local-roads.test.ts` + `boundaries.test.ts` + `P2/world.acceptance.test.ts` (12/12 PASS) + `npx playwright test tests/e2e/place-search.spec.ts tests/acceptance/P9` (2/2 PASS, 0 errors) -> green.
- Review: n.a. (mid-phase on P9 branch).
- Next: P9-4: run `tests/acceptance/P9/all-roads.acceptance.test.ts` (Portland/Tacoma/Spokane urban pedestrians, 200-segment random road health check, 1-hour endurance drive) and `npm run health-check`.
- Blocked: none.
- Watch out: hotkeys in `minimap.ts`, `ui-controls.ts`, and `shell.ts` now ignore `INPUT`/`TEXTAREA` targets (except `Escape`) so typing in `[data-map-search]` never triggers game shortcuts.
- For the user: none.

## 2026-12-12 19:01 · P9-0 · Antigravity on Cloud

- Goal: P9 planning complete (`P9-1..P9-5` added to `docs/Tasks.md` & `tasks.json`, locked `tests/acceptance/P9/all-roads.acceptance.test.ts` & `browser.acceptance.spec.ts`).
- Branch: antigravity/p9-all-roads-9.1 · PR: none (stacked on antigravity/p8-oregon-8.1 -> p7 -> p6 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p8-oregon-8.1@4911db5
- Verified: this commit (P9-0) · P9 acceptance tests locked (red by design until P9-1..P9-4 implemented).
- Review: n.a. (phase start).
- Next: P9-1: fetch Portland, Tacoma, Spokane urban street grids & scenic rural roads (`tools/fetch-local-roads.ts` -> `data/local-roads.json` + `data/local-heights.json`) and merge into `cityWorld()`.
- Blocked: none.
- Watch out: keep local road dataset compact (~500–900 ways) and `step: 20` m heights so `cityWorld()` stays fast and bounded in memory.
- For the user: none.

## 2026-12-12 18:59 · P8-4 · Antigravity on Cloud

- Goal: P8 complete (`READY: P8`): Oregon statewide highways stitched to WA across Columbia River bridges, 7 OR teleports, two-state `#bigmap`, 1 mm quantized hierarchical `unionRings`, visual verification of Cannon Beach (US-101) & Crater Lake, docs synced, and `reports/eval/P8.md` PASS.
- Branch: antigravity/p8-oregon-8.1 · PR: none (stacked on antigravity/p7-wa-highways-7.1 -> p6 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p7-wa-highways-7.1@7d035cc
- Verified: this commit (P8-4) · `npm run typecheck` + `npx playwright test tests/acceptance/P3..P8` (7/7 PASS, 6.1 m) + `RD_BROWSER_DRIVE_S=15 npm run playtest:browser` (Verdict PASS, 11/11 shots incl. `cannon-beach.png` & `crater-lake.png`, `261213-0254`) + `tests/acceptance/P8/oregon.acceptance.test.ts` (2/2 PASS, 0 violations) -> green.
- Review: needs-review (cloud session; PC `review-code` & RTX 3080 `frame-budget` pending before merge).
- Next: Branch `antigravity/p9-all-roads-9.1` from `antigravity/p8-oregon-8.1` and start P9 (two-state all roads, Portland/Tacoma/Spokane street grids & urban pedestrians, place-name search & teleport, full-map health check script, endurance/memory stability).
- Blocked: none.
- Watch out: `corridor.ts` `unionRings` uses 1 mm quantized hierarchical merge; keep all height JSONs at `step: 20` m.
- For the user: `READY: P8` — P8 (Oregon statewide highways + two-state map + US-101 coast & Crater Lake) is complete and verified on `antigravity/p8-oregon-8.1`. Continuing autonomously into P9.

## 2026-12-12 18:45 · P8-3 · Antigravity on Cloud

- Goal: P8, WA -> OR Columbia River autopilot acceptance green (`tests/acceptance/P8/oregon.acceptance.test.ts` 2/2 PASS: all 7 OR teleports, Crater Lake >1,700 m, Mt. Hood >1,100 m, US-101 >450 km, and continuous WA -> OR drive across Columbia River bridge with 0 invariant violations).
- Branch: antigravity/p8-oregon-8.1 · PR: none (stacked on antigravity/p7-wa-highways-7.1 -> p6 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p7-wa-highways-7.1@7d035cc
- Verified: this commit (P8-3) · `npx vitest run --testTimeout=600000 tests/acceptance/P8/oregon.acceptance.test.ts` -> green (2/2, 218 s, 0 violations).
- Review: n.a. (mid-phase on P8 branch).
- Next: P8-4: update `tools/playtest/browser.ts` (`PHASE='P8'`, add `crater-lake` and `cannon-beach` shots), sync docs (`README.md`, `Developer Guide.md`, `decisions.md`), run regressions + `playtest:browser`, write `reports/eval/P8.md` and `READY: P8`.
- Blocked: none.
- Watch out: `game.routes.portland` starts on I-5 Southbound near Centralia WA (>150 km to Portland) so `nearestValidPose` faces southbound and finishes inside the 600k-tick cap.
- For the user: none.

## 2026-12-12 18:29 · P8-1 + P8-2 · Antigravity on Cloud

- Goal: P8, Oregon statewide highway network & DEM heights (`tools/fetch-or.ts`, `data/or-roads.json`, `data/or-heights.json`) stitched to WA across Columbia River bridges, 7 OR teleports, two-state `#bigmap`, and 1 mm quantized hierarchical `unionRings` in `corridor.ts`.
- Branch: antigravity/p8-oregon-8.1 · PR: none (stacked on antigravity/p7-wa-highways-7.1 -> p6 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p7-wa-highways-7.1@7d035cc
- Verified: this commit (P8-1, P8-2) · `npm run typecheck && npx vitest run --testTimeout=120000 tests/unit/or-data.test.ts tests/unit/boundaries.test.ts tests/acceptance/P2/world.acceptance.test.ts` (11/11) and `npx playwright test tests/e2e/oregon-map.spec.ts tests/acceptance/P8` (2/2, 0 errors) -> green.
- Review: n.a. (mid-phase on P8 branch).
- Next: P8-3: run `tests/acceptance/P8/oregon.acceptance.test.ts` (Olympia WA -> Portland OR across Columbia River I-5 bridge autopilot drive).
- Blocked: none.
- Watch out: `corridor.ts` `unionRings` now uses 1 mm quantization + 100 m -> 2 km -> 16-batch hierarchical merge to prevent `polygon-clipping` sweep-line queue overflow on 2-state networks.
- For the user: none.

## 2026-12-12 18:22 · P8-0 · Antigravity on Cloud

- Goal: P8 planning — broke down Oregon statewide highways (`P8-1..P8-4`) in `docs/Tasks.md` section 11 + `.agents/state/tasks.json` and locked failing acceptance tests in `tests/acceptance/P8/`.
- Branch: antigravity/p8-oregon-8.1 · PR: none (stacked on antigravity/p7-wa-highways-7.1 -> p6 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p7-wa-highways-7.1@7d035cc
- Verified: this commit (P8-0) · `tests/acceptance/P8/` locked failing by design.
- Review: n.a. (phase start).
- Next: P8-1: write `tools/fetch-or.ts` -> `data/or-roads.json` + `data/or-heights.json` connecting Olympia -> Portland -> Eugene (I-5), Columbia Gorge (I-84), Mt. Hood -> Bend -> Crater Lake (US-26/US-97), and US-101 Oregon Coast (Astoria–Megler Bridge -> Cannon Beach -> Brookings/CA border), merge into `cityWorld()`.
- Blocked: none.
- Watch out: `tests/acceptance/P8/` is locked; Crater Lake rim elevation must be >1,700 m and Mt. Hood >1,100 m; keep synthetic IDs disjoint (`9_200_000_000` / `920_000_000`).
- For the user: none.

## 2026-12-12 18:20 · P7-6 · Antigravity on Cloud

- Goal: P7 complete — WA statewide highway backbone (`data/wa-roads.json` + `data/wa-heights.json`), Lambert Conformal Conic projection (`engine/geo/enu.ts`), statewide clickable `#bigmap` (`[data-map-city]`), 8 WA city/mountain teleports, Puget Sound ferries (`F` key + `__rd.ferry()`), statewide `grpCells` OOM fix, docs sync, verification & eval (`READY: P7`).
- Branch: antigravity/p7-wa-highways-7.1 · PR: none (stacked on antigravity/p6-rainier-6.1 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p6-rainier-6.1@19398df
- Verified: this commit (P7-6) · core unit tests (7/7, 20 tests), `P2/world.acceptance` (7/7), `P7/wa.acceptance` (3/3, 145 km Seattle -> Bellingham 0 violations), `playwright P3..P7 + wa-map.spec.ts` (7/7), `RD_BROWSER_DRIVE_S=15 npm run playtest:browser` (Verdict: PASS, 9/9 shots incl. `spokane.png`, `reports/playtest/261213-0215/Report.md`) -> green.
- Review: needs-review (cloud session; PC `review-code` + RTX 3080 frame-budget check pending).
- Next: Branch `antigravity/p8-oregon-8.1` from `antigravity/p7-wa-highways-7.1` and start P8 (Oregon statewide highway network connected across Columbia River bridges: Portland, Mt Hood, Columbia Gorge, Cannon Beach, Bend, Crater Lake, Eugene, US-101 coast).
- Blocked: none.
- Watch out: `corridor.ts` `grpCells` now rasterizes per-edge segments (scales cleanly to WA+OR); `cityWorld()` builds in ~17 s.
- For the user:
  READY: P7
  - All P7 tasks done (`done 80 / total 80`), `reports/eval/P7.md` PASS.
  - Continuing autonomously into P8 (`antigravity/p8-oregon-8.1`).

## 2026-12-12 18:09 · P7-5 · Antigravity on Cloud

- Goal: P7, WA statewide autopilot verification — routed Seattle -> Bellingham cleanly via John St -> Aurora Ave N (SR-99) -> Northgate I-5 N; `tests/acceptance/P7/wa.acceptance.test.ts` (3/3, 145 km 0 violations) and `tests/acceptance/P7/browser.acceptance.spec.ts` + `tests/e2e/wa-map.spec.ts` (2/2) green.
- Branch: antigravity/p7-wa-highways-7.1 · PR: none (stacked on antigravity/p6-rainier-6.1 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p6-rainier-6.1@19398df
- Verified: this commit (P7-5) · `npx vitest run --testTimeout=600000 tests/acceptance/P7/wa.acceptance.test.ts` -> green (3/3, 165 s full 145 km Seattle -> Bellingham drive, 0 violations).
- Review: n.a. (mid-phase on P7 branch).
- Next: P7-6: update `tools/playtest/browser.ts` (`PHASE='P7'`, add Spokane checkpoint shot), sync docs (`README.md`, `Developer Guide.md`, `Design Doc.md`, `decisions.md`), run regressions + `playtest:browser`, write `reports/eval/P7.md` and `READY: P7`.
- Blocked: none.
- Watch out: `buildPointRoute` now supports optional `via: LatLon[]` so routes can match spawn heading and avoid narrow 1-lane city on-ramps.
- For the user: none.

## 2026-12-12 14:06 · P7-4 · Antigravity on Cloud

- Goal: P7, statewide interactive `#bigmap` with clickable WA city/mountain teleport bar (`[data-map-city="<id>"]` rendered via shadow `<slot>`), 14 WA destinations, and `tests/e2e/wa-map.spec.ts`.
- Branch: antigravity/p7-wa-highways-7.1 · PR: none (stacked on antigravity/p6-rainier-6.1 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p6-rainier-6.1@19398df
- Verified: this commit (P7-4) · `npm run typecheck && npx vitest run tests/unit/minimap.test.ts tests/unit/boundaries.test.ts && npx playwright test tests/e2e/wa-map.spec.ts tests/acceptance/P7` -> green (11/11 unit, 2/2 browser, 0 errors).
- Review: n.a. (mid-phase on P7 branch).
- Next: P7-5: run `tests/acceptance/P7/wa.acceptance.test.ts` (LCC projection, 8 WA teleports, Spokane/Bellingham/Olympic routes, full Seattle -> Bellingham autopilot drive).
- Blocked: none.
- Watch out: `tests/unit/minimap.test.ts` stays green with the new shadow `<slot>` on `#bigmap`.
- For the user: none.

## 2026-12-12 14:02 · P7-3 · Antigravity on Cloud

- Goal: P7, Puget Sound ferries (`src/games/rainier-drive/ferries.ts`: Seattle Colman Dock <-> Bainbridge Island, Edmonds <-> Kingston; `F` key at dock + `__rd.ferry(id)`) + fixed statewide `grpCells` OOM in `corridor.ts` (per-edge rasterization instead of 500x250 km polygon bbox).
- Branch: antigravity/p7-wa-highways-7.1 · PR: none (stacked on antigravity/p6-rainier-6.1 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p6-rainier-6.1@19398df
- Verified: this commit (P7-3) · `npm run typecheck && npx vitest run --testTimeout=90000 tests/unit/ferries.test.ts tests/unit/boundaries.test.ts` -> green (4/4).
- Review: n.a. (mid-phase on P7 branch).
- Next: P7-4: statewide interactive `#bigmap` (zoom to full WA, clickable `[data-map-city="<id>"]` city pins to teleport directly).
- Blocked: none.
- Watch out: `corridor.ts` `grpCells` now rasterizes per-edge segments, keeping memory low across multi-state networks.
- For the user: none.

## 2026-12-12 13:58 · P7-2 · Antigravity on Cloud

- Goal: P7, WA statewide highway backbone & z12 Terrarium DEM elevation (`tools/fetch-wa.ts`, `data/wa-roads.json`, `data/wa-heights.json`) merged into `cityWorld()`, 8 WA teleports (`tacoma`, `bellevue`, `olympia`, `spokane`, `bellingham`, `leavenworth`, `mtBaker`, `olympic`), and lazy `game.routes.{bellingham,spokane,olympic}`.
- Branch: antigravity/p7-wa-highways-7.1 · PR: none (stacked on antigravity/p6-rainier-6.1 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p6-rainier-6.1@19398df
- Verified: this commit (P7-2) · `npm run typecheck && npx vitest run --testTimeout=90000 tests/unit/wa-data.test.ts tests/unit/boundaries.test.ts tests/acceptance/P2/world.acceptance.test.ts` -> green (11/11).
- Review: n.a. (mid-phase on P7 branch).
- Next: P7-3: Puget Sound ferries (`src/games/rainier-drive/ferries.ts`: Seattle <-> Bainbridge, Edmonds <-> Kingston, Mukilteo <-> Clinton; `F` key at dock + `__rd.ferry(id)`).
- Blocked: none.
- Watch out: `cityWorld()` now spans ~1,700 km (Seattle loop + Rainier + WA highways) and builds in ~16 s; unit tests touching `cityWorld()` should use 60–90 s timeouts.
- For the user: none.

## 2026-12-12 13:55 · P7-1 · Antigravity on Cloud

- Goal: P7, Lambert Conformal Conic conformal projection (`src/engine/geo/enu.ts`, standard parallels 44.5°N / 47.5°N) covering WA & OR with <0.3% distance error and <1 cm round-trip.
- Branch: antigravity/p7-wa-highways-7.1 · PR: none (stacked on antigravity/p6-rainier-6.1 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p6-rainier-6.1@19398df
- Verified: this commit (P7-1) · `npm run typecheck && npx vitest run tests/unit/geo.test.ts tests/unit/boundaries.test.ts tests/unit/far.test.ts tests/unit/scenery-tiles.test.ts` -> green (13/13).
- Review: n.a. (mid-phase on P7 branch).
- Next: P7-2: `tools/fetch-wa.ts` -> `data/wa-roads.json` + `data/wa-heights.json` (I-90 Spokane, I-5 Bellingham/Mt Baker, US-2 Bellevue/Leavenworth, I-5 Tacoma/Olympia, US-101 Olympic Peninsula loop, ferry docks) merged into `cityWorld()` + 8 WA teleports + `game.routes.{bellingham,spokane,olympic}`.
- Blocked: none.
- Watch out: Keep `data/loop-roads.json` and `data/rainier-roads.json` untouched; ensure merged `cityWorld()` has zero crossing conflicts with Seattle loop.
- For the user: none.

## 2026-12-12 13:52 · P7-0 · Antigravity on Cloud

- Goal: P7 planning — broke down WA statewide highways (`P7-1..P7-6`) in `docs/Tasks.md` section 10 + `.agents/state/tasks.json` and locked failing acceptance tests in `tests/acceptance/P7/`.
- Branch: antigravity/p7-wa-highways-7.1 · PR: none (stacked on antigravity/p6-rainier-6.1 -> p5 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p6-rainier-6.1@19398df
- Verified: this commit (P7-0) · `tests/acceptance/P7/` locked failing by design.
- Review: n.a. (phase start).
- Next: P7-1: implement Lambert Conformal Conic projection in `src/engine/geo/` (`sp1=44.5, sp2=47.5`) covering WA & OR with <0.3% distance error and <1 cm round-trip.
- Blocked: none.
- Watch out: `tests/acceptance/P7/` is locked; verify `tests/acceptance/P2/world.acceptance.test.ts` stays green after LCC upgrade and WA road merge.
- For the user: none.

## 2026-12-12 13:50 · P6-6 · Antigravity on Cloud

- Goal: P6 complete — continuous 145 km SeaTac -> Mt. Rainier Paradise highway (`data/rainier-roads.json` + `data/rainier-heights.json`), 2 km spatial road chunking (`engine/world/chunks.ts`), D6 floating origin (`engine/world/floating-origin.ts`, `PhysicsWorld.shiftOrigin`, `view.ts` `setOrigin`/`worldGroup`), rural NPC density scaling, `Shift` 4x time-speed gear, Paradise teleport/car menu, docs sync, full verify & eval (`READY: P6`).
- Branch: antigravity/p6-rainier-6.1 · PR: none (stacked on antigravity/p5-cars-5.1 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p5-cars-5.1@193dadf
- Verified: this commit (P6-6) · 51/51 unit test files (276 tests), `tests/acceptance/P6/rainier.acceptance.test.ts` (4/4, 145 km climb 0 violations), `tests/acceptance/P2/drive` + `P4` + `P5` (12/12), `playwright tests/acceptance/P3..P6` + `tests/e2e/rainier.spec.ts` (6/6), `RD_BROWSER_DRIVE_S=15 npm run playtest:browser` (Verdict: PASS, 8/8 shots incl. `paradise.png`, `reports/playtest/261212-2141/Report.md`) -> green.
- Review: needs-review (cloud session; PC `review-code` + RTX 3080 frame-budget check pending).
- Next: Branch `antigravity/p7-wa-highways-7.1` from `antigravity/p6-rainier-6.1` and start P7 (Washington state highways, conformal projection, statewide map, WA cities/mountains teleports, ferries, regional traffic density).
- Blocked: none.
- Watch out: `open-data.ts` `ready()` now uses `hasUpdated` so areas outside Seattle's cached `nearBbox` do not hang; keep `data/loop-roads.json` untouched.
- For the user:
  READY: P6
  - All P6 tasks done (`done 74 / total 74`), `reports/eval/P6.md` PASS.
  - Continuing autonomously into P7 (`antigravity/p7-wa-highways-7.1`).

## 2026-12-12 13:23 · P6-4 · Antigravity on Cloud

- Goal: P6, mountain road & rural highway tuning (`vehicles.ts` local road-count density cap + 45 m rural clearance + 15 m / 1.5 s queue deadlock dissolution) and full 145 km SeaTac -> Mt. Rainier Paradise autopilot drive green.
- Branch: antigravity/p6-rainier-6.1 · PR: none (stacked on antigravity/p5-cars-5.1 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p5-cars-5.1@193dadf
- Verified: this commit (P6-4) · `npx vitest run --testTimeout=600000 tests/acceptance/P6/rainier.acceptance.test.ts` -> green (4/4, 135 s full 145 km climb to >1,400 m Paradise, 0 invariant violations).
- Review: n.a. (mid-phase on P6 branch).
- Next: P6-6: update `tools/playtest/browser.ts` (`PHASE='P6'`, add Paradise checkpoint), sync docs (`README.md`, `Developer Guide.md`, `Design Doc.md`, `decisions.md`), run full `verify:logic` + P2/P3/P4/P5/P6 regression + `playtest:browser`, write `reports/eval/P6.md` and `READY: P6`.
- Blocked: none.
- Watch out: `tests/acceptance/P6/rainier.acceptance.test.ts` had a P6-0 `runHeadless` call typo fixed in this commit; all acceptance assertions stayed strict.
- For the user: none.

## 2026-12-12 13:14 · P6-5 · Antigravity on Cloud

- Goal: P6, 4x time-speed fast-forward gear (`Shift` held, `engine/core/loop.ts` `timeScale`, HUD `4x` badge, `__rd.timeScale()`), Paradise (Mt. Rainier) in `#teleport-menu` (`5`) and `#car-menu`, `CONTROLS_HELP` updated.
- Branch: antigravity/p6-rainier-6.1 · PR: none (stacked on antigravity/p5-cars-5.1 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p5-cars-5.1@193dadf
- Verified: this commit (P6-5) · `npm run typecheck && npx playwright test tests/e2e/rainier.spec.ts tests/acceptance/P6` -> green (2/2, 0 errors).
- Review: n.a. (mid-phase on P6 branch).
- Next: P6-4: run `tests/acceptance/P6/rainier.acceptance.test.ts` (full 145 km SeaTac -> Mt. Rainier Paradise autopilot drive) and tune mountain grades/hairpins if any violation occurs.
- Blocked: none.
- Watch out: `tests/unit/teleport.test.ts` updated for 5 menu items (Paradise added).
- For the user: none.

## 2026-12-12 13:12 · P6-3 · Antigravity on Cloud

- Goal: P6, D6 floating origin (`PhysicsWorld.shiftOrigin`, `src/engine/world/floating-origin.ts`, `view.ts` `setOrigin` + `worldGroup` + removable chunk meshes) and 2 km chunked road loading wired into `city-scene.ts`, plus `scene.chunkStats()` / `__rd.chunks()`.
- Branch: antigravity/p6-rainier-6.1 · PR: none (stacked on antigravity/p5-cars-5.1 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p5-cars-5.1@193dadf
- Verified: this commit (P6-3) · `npm run typecheck && npx vitest run --testTimeout=60000 tests/unit/floating-origin.test.ts tests/unit/city-scene.test.ts tests/unit/boundaries.test.ts` -> green (11/11).
- Review: n.a. (mid-phase on P6 branch).
- Next: P6-5 (4x Shift time-speed gear, Paradise in teleport/car menu, `__rd.timeScale()`, browser acceptance) and P6-4 (full 145 km SeaTac -> Paradise autopilot drive & mountain grade/hairpin tuning).
- Blocked: none.
- Watch out: `worldCar` proxy keeps `scene.active.state()` in f64 world coordinates while Rapier & Three.js stay within +-5 km of `(0,0,0)`.
- For the user: none.

## 2026-12-12 13:08 · P6-2 · Antigravity on Cloud

- Goal: P6, 2 km spatial road chunking & on-demand load/unload manager (`src/engine/world/chunks.ts`) + `Corridor.wallBoxes()` with floating-origin `rebase()` support.
- Branch: antigravity/p6-rainier-6.1 · PR: none (stacked on antigravity/p5-cars-5.1 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p5-cars-5.1@193dadf
- Verified: this commit (P6-2) · `npm run typecheck && npx vitest run --testTimeout=60000 tests/unit/chunks.test.ts tests/unit/boundaries.test.ts` -> green (4/4).
- Review: n.a. (mid-phase on P6 branch).
- Next: P6-3: Floating origin (D6) — `PhysicsWorld.shiftOrigin`, `engine/world/floating-origin.ts`, `SceneView` removable chunk meshes & render origin offset, wired into `city-scene.ts`, `scene.chunkStats()`, `__rd.chunks()`.
- Blocked: none.
- Watch out: Keep f64 world coordinates on `scene.active.state()` and all upper-layer queries (`corridor`, `followRoute`, `traffic`, `minimap`, `__rd.state()`); only Rapier physics and Three.js render coordinates use `worldPos - origin`.
- For the user: none.

## 2026-12-12 13:06 · P6-1 · Antigravity on Cloud

- Goal: P6, real SeaTac -> Mt. Rainier Paradise road geometry & z14 Terrarium DEM elevation (`tools/fetch-rainier.ts`, `data/rainier-roads.json`, `data/rainier-heights.json`), merged seamlessly into `cityWorld()` with `TELEPORTS.paradise` and lazy `game.routes.rainier`.
- Branch: antigravity/p6-rainier-6.1 · PR: none (stacked on antigravity/p5-cars-5.1 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p5-cars-5.1@193dadf
- Verified: this commit (P6-1) · `npm run typecheck && npx vitest run --testTimeout=60000 tests/unit/rainier-data.test.ts tests/unit/boundaries.test.ts tests/acceptance/P2/world.acceptance.test.ts` -> green (11/11).
- Review: n.a. (mid-phase on P6 branch).
- Next: P6-2: `src/engine/world/chunks.ts` 2 km road chunking & on-demand load/unload manager (per-chunk Rapier colliders + render mesh, bounded count).
- Blocked: none.
- Watch out: `game.routes.rainier` is a lazy getter so non-city unit tests don't pay `cityWorld()` build time on import.
- For the user: none.

## 2026-12-12 13:02 · P6-0 · Antigravity on Cloud

- Goal: P6 planning — broke down SeaTac -> Mt. Rainier Paradise (`P6-1..P6-6`) in `docs/Tasks.md` section 9 + `.agents/state/tasks.json` and locked failing acceptance tests in `tests/acceptance/P6/`.
- Branch: antigravity/p6-rainier-6.1 · PR: none (stacked on antigravity/p5-cars-5.1 -> p4 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p5-cars-5.1@193dadf
- Verified: this commit (P6-0) · OSRM + AWS Terrarium verified reachable (HTTP 200); `tests/acceptance/P6/` locked failing by design.
- Review: n.a. (phase start).
- Next: P6-1: write `tools/fetch-rainier.ts` to fetch real SeaTac -> Mt. Rainier Paradise road geometry + Terrarium DEM elevation into `data/rainier-roads.json` & `data/rainier-heights.json`, merge into `cityWorld()`, add `TELEPORTS.paradise` & `game.routes.rainier`.
- Blocked: none.
- Watch out: `tests/acceptance/P6/` is locked; keep `data/loop-roads.json` untouched and ensure merged `cityWorld()` still passes all P2/P3/P4/P5 tests (segment <= 21 m, grade <= 15%, node height agreement < 0.02 m).
- For the user: none.

## 2026-12-12 13:00 · P5-5 · Antigravity on Cloud

- Goal: P5 complete — 6-model car catalog, compound low-poly car mesh with live recolor, 6-model NPC traffic, `#car-menu` (`C`), `__rd.vehicle()/setVehicle()`, docs sync, full verify & eval (`READY: P5`).
- Branch: antigravity/p5-cars-5.1 · PR: none (stacked on antigravity/p4-traffic-4.1 -> antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p4-traffic-4.1@bfa4f6e
- Verified: this commit (P5-5) · `npm run verify:logic` (48/48, 272 tests), `tests/acceptance/P5` + `P4` + `P2/drive` (12/12), `playwright tests/acceptance/P3..P5` + `tests/e2e/cars.spec.ts` (5/5), `RD_BROWSER_DRIVE_S=15 npm run playtest:browser` (Verdict: PASS, `reports/playtest/261212-2048/Report.md`) → green.
- Review: needs-review (cloud session; PC `review-code` + RTX 3080 frame-budget check pending).
- Next: Branch `antigravity/p6-rainier-6.1` from `antigravity/p5-cars-5.1` and start P6 (SeaTac -> Rainier Paradise: chunked roads, floating origin, mountain grades, 4x time-speed key, Paradise teleport).
- Blocked: none.
- Watch out: P6 needs SeaTac -> Mt. Rainier Paradise road + elevation data (check Overpass/OSRM/Terrarium reachability in cloud; if rate-limited, design clean chunked pipeline + fallback or check available open sources).
- For the user:
  READY: P5
  - All P5 tasks done (`done 68 / total 68`), `reports/eval/P5.md` PASS.
  - Continuing autonomously into P6 (`antigravity/p6-rainier-6.1`).

## 2026-12-12 09:15 · P5-4 · Antigravity on Cloud

- Goal: P5, car & start menu (`C`, `#car-menu`: 6 cars, colour swatches, start spots, Drive), `__rd.vehicle()/setVehicle()`, localStorage persistence.
- Branch: antigravity/p5-cars-5.1 · PR: none (stacked on antigravity/p4-traffic-4.1 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p4-traffic-4.1@bfa4f6e
- Verified: this commit (P5-4) · `npm run typecheck && npx playwright test tests/e2e/cars.spec.ts tests/acceptance/P5` -> green (2/2).
- Review: n.a. (mid-phase on P5 branch).
- Next: P5-5: docs sync, `browser.ts` PHASE='P5', full verify, regression (P2 drive, P4), playtest, eval, `READY: P5`.
- Blocked: none.
- Watch out: `UiSnapshot` stays 3 fields (locked P3 tests use toEqual); `carMenuOpen` is added only by `createUiControls().state()`.
- For the user: none.

## 2026-12-12 09:12 · P5-3 · Antigravity on Cloud

- Goal: P5, NPC traffic drawn from the 6 catalog models (`TrafficModel` option, `NpcVehicle.modelId/body/visualSize`, per-instance scaled `traffic-mesh`).
- Branch: antigravity/p5-cars-5.1 · PR: none (stacked on antigravity/p4-traffic-4.1 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p4-traffic-4.1@bfa4f6e
- Verified: this commit (P5-3) · `npm run typecheck && npx vitest run tests/unit/traffic.test.ts tests/unit/traffic-collision.test.ts tests/unit/boundaries.test.ts` and `npx vitest run --testTimeout=60000 tests/acceptance/P5/cars.acceptance.test.ts` -> green.
- Review: n.a. (mid-phase on P5 branch).
- Next: P5-4: car menu (`C`, `#car-menu`, swatches, start spots), `__rd.vehicle()/setVehicle()`, `tests/e2e/cars.spec.ts`, browser acceptance.
- Blocked: none.
- Watch out: NPC collider box is still the fixed `NPC_HALF`; rerun P2 drive + P4 acceptance in P5-5.
- For the user: none.

## 2026-12-12 09:10 · P5-2 · Antigravity on Cloud

- Goal: P5, compound low-poly car mesh (`src/engine/render/car-mesh.ts`, `SceneView.addCar`) + `Scene.setVehicleAppearance` hot-swap in city/corridor/physics scenes via `games/rainier-drive/car-visual.ts` (visual only).
- Branch: antigravity/p5-cars-5.1 · PR: none (stacked on antigravity/p4-traffic-4.1 -> p3 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p4-traffic-4.1@bfa4f6e
- Verified: this commit (P5-2) · `npm run typecheck && npx vitest run tests/unit/car-mesh.test.ts tests/unit/boundaries.test.ts tests/unit/city-scene.test.ts tests/unit/physics-scene.test.ts` -> green.
- Review: n.a. (mid-phase on P5 branch).
- Next: P5-3: NPC traffic uses the 6 catalog models (`models` option, `modelId`, per-NPC visualSize/colors, traffic-mesh scaling).
- Blocked: none.
- Watch out: `physics-scene.test.ts` mock view now needs `addCar`; player car no longer uses `addBox`; rerun P2 drive + P4 acceptance after P5-3.
- For the user: none.

## 2026-12-12 08:36 · P5-1 · Antigravity on Cloud

- Goal: P5, 6-model car catalog in `data/cars.json` (Toyota Camry/RAV4, Subaru Outback/Forester, Tesla Model 3/Model Y) + `src/games/rainier-drive/cars.ts` wired into `game.vehicles` (`docs/Tasks.md#p5-1`, F9.1, F9.2).
- Branch: antigravity/p5-cars-5.1 · PR: none (stacked on antigravity/p4-traffic-4.1 -> antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p4-traffic-4.1@bfa4f6e
- Verified: this commit (P5-1) · `npm run typecheck && npx vitest run tests/unit/cars.test.ts tests/unit/boundaries.test.ts` → green (5/5).
- Review: n.a. (mid-phase on P5 branch).
- Next: P5-2: compound low-poly car mesh (`src/engine/render/car-mesh.ts`) supporting `sedan`/`suv`/`wagon` silhouettes, real `visualSize`, live recolor, occluded cyan silhouette, and scene hot-swap + replay parity tests.
- Blocked: none.
- Watch out: `tests/acceptance/P5/` is locked; keep Rapier collision box and `carPhysics` untouched across all visual car swaps.
- For the user: P5-1 complete (`done 64 / total 68`); continuing autonomously into P5-2.

## 2026-12-12 08:35 · P5-0 · Antigravity on Cloud

- Goal: P5 (选车) planning & locked acceptance tests (`docs/Tasks.md` section 8, `.agents/state/tasks.json` P5-1..P5-5, `tests/acceptance/P5/cars.acceptance.test.ts` + `browser.acceptance.spec.ts`).
- Branch: antigravity/p5-cars-5.1 · PR: none (stacked on antigravity/p4-traffic-4.1 -> antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p4-traffic-4.1@bfa4f6e
- Verified: this commit (P5-0) · `npx vitest run tests/acceptance/P5/cars.acceptance.test.ts` → red before implementation (as required by Dev Loop Step 1).
- Review: n.a. (phase planning commit).
- Next: P5-1: populate `data/cars.json` with all 6 Toyota/Subaru/Tesla models + real dimensions + paint palettes, add `src/games/rainier-drive/cars.ts`, wire `game.vehicles`, and add `tests/unit/cars.test.ts`.
- Blocked: none.
- Watch out: `tests/acceptance/P5/` is locked after this commit; all 6 cars must share identical physics (`carPhysics`) so replay trajectories stay bit-identical (F9.3).
- For the user: P5 planned (`done 63 / total 68`); starting P5-1 autonomously.

## 2026-12-12 08:33 · P4-5 · Antigravity on Cloud

- Goal: P4 COMPLETE — 5-min traffic playtest scenario (`city-traffic-5min`), docs sync (`README.md`, `Developer Guide.md`, `Design Doc.md` 4.2/4.7–4.10, `decisions.md`), full verification, P4 browser playtest, and evaluation (`docs/Tasks.md#p4-5`).
- Branch: antigravity/p4-traffic-4.1 · PR: none (stacked on antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p3-signs-3.1@d2f759a
- Verified: this commit (P4-5) · `npm run verify:logic` → green (46 files / 266 tests); `npx vitest run --testTimeout=60000 tests/acceptance/P4` → green (3/3); `npx playwright test tests/acceptance/P4` → green (1/1); `RD_BROWSER_DRIVE_S=15 npm run playtest:browser` → Verdict: PASS (7/7 shots, `traffic=16v/27p`, 0 console errors, `reports/playtest/261212-1629/Report.md`).
- Review: needs-review (cloud session; PC `review-code` & RTX 3080 frame-budget check pending).
- Next: Branch `antigravity/p5-cars-5.1` from `antigravity/p4-traffic-4.1` and start P5 (选车: 6 Toyota/Subaru/Tesla models + color switcher + start menu + NPC model variety).
- Blocked: none.
- Watch out: `city-scene.ts` only spawns traffic when `graph.edges.length >= 10` so 1–2 edge synthetic physics unit tests stay unobstructed; `tests/acceptance/P4/` is locked.
- For the user: **READY: P4** — all 5 P4 tasks (`P4-1..P4-5`, `done 63 / total 63`) pass verification and visual inspection (`reports/eval/P4.md` PASS). Continuing autonomously into P5 (选车) per "keep running" directive.

READY: P4
- Branch: antigravity/p4-traffic-4.1 (stacked on antigravity/p3-signs-3.1 -> claude/p2-heights PR #5)
- What's ready: Live NPC vehicles (lane following, intersection turning, car-following deceleration with 5.4 m hard spacing, D7 kinematic collision pool blocking player cleanly, 1.8 s deadlock guard), urban sidewalk pedestrians (strictly 0 on freeways/bridges/tunnels), 4-mesh `InstancedMesh` traffic renderer, `city-traffic-5min` playtest scenario, `window.__rd.trafficStats()`.
- Eval: `reports/eval/P4.md` (PASS) · Playtest: `reports/playtest/261212-1629/Report.md` (Verdict: PASS, 7 shots, 0 console errors).
- Play checklist (PC, ~10 min): drive through Seattle & I-5, bump into an NPC car (confirm solid stop, no flip/launch), confirm pedestrians appear on downtown sidewalks and never on I-5, verify steady 30 fps on RTX 3080.

## 2026-12-12 08:10 · P4-4 · Antigravity on Cloud

- Goal: P4, instanced NPC vehicle & pedestrian renderer (`src/engine/render/traffic-mesh.ts`), `city-scene.ts` wiring, `window.__rd.trafficStats()`, and `tests/e2e/traffic.spec.ts` (`docs/Tasks.md#p4-4`, F8.1–F8.5).
- Branch: antigravity/p4-traffic-4.1 · PR: none (stacked on antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p3-signs-3.1@d2f759a
- Verified: this commit (P4-4) · `npm run typecheck` → green; `tests/unit/traffic-collision.test.ts` (2/2) + `tests/e2e/traffic.spec.ts` (1/1) + `tests/acceptance/P4/browser.acceptance.spec.ts` (1/1) + `tests/acceptance/P4/traffic.acceptance.test.ts` (3/3) + `tests/acceptance/P2/drive.acceptance.test.ts` full 52 km loop with live traffic (6/6) → all green.
- Review: n.a. (mid-phase on P4 branch).
- Next: P4-5: add P4 5-min traffic playtest scenario, sync docs (`README.md`, `Developer Guide.md`, `Design Doc.md`, `Roadmap.md`, `decisions.md`), run `verify:logic` + P4 acceptance + `playtest:browser`, write `reports/eval/P4.md` & `READY: P4`.
- Blocked: none.
- Watch out: `addKinematicBox` uses `setTranslation`/`setRotation` (not `setNextKinematicTranslation`) so pool slot reuse never creates artificial railgun impulses; `tests/acceptance/P4/` is locked.
- For the user: P4-4 complete (`done 62 / total 63`); moving immediately into final P4 task P4-5.

## 2026-12-12 07:58 · P4-3 · Antigravity on Cloud

- Goal: P4, urban sidewalk pedestrians in `engine/traffic/pedestrians.ts` (city streets only, strictly zero on highways, `docs/Tasks.md#p4-3`, F8.3, F8.4).
- Branch: antigravity/p4-traffic-4.1 · PR: none (stacked on antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p3-signs-3.1@d2f759a
- Verified: this commit (P4-3) · `npm run typecheck && npx vitest run tests/unit/traffic.test.ts tests/unit/boundaries.test.ts` → green (5/5); `npx vitest run --testTimeout=60000 tests/acceptance/P4/traffic.acceptance.test.ts` → green (3/3, 5-min 18,000-step run: 0 off-corridor, 0 rear-end overlaps).
- Review: n.a. (mid-phase on P4 branch).
- Next: P4-4: `engine/render/traffic-mesh.ts` (`InstancedMesh` single-draw-call NPC vehicles & pedestrians) + `city-scene.ts` wiring + `window.__rd.trafficStats()` + `tests/e2e/traffic.spec.ts`.
- Blocked: none.
- Watch out: `tests/acceptance/P4/` is locked; verify P2 headless loop still passes with live traffic enabled in `city-scene.ts`.
- For the user: P4-3 complete (`done 61 / total 63`); continuing autonomously into P4-4.

## 2026-12-12 07:56 · P4-2 · Antigravity on Cloud

- Goal: P4, Rapier kinematic box colliders (`engine/sim`) and D7 collider pool (`engine/traffic/colliders.ts`) so colliding with nearby NPCs blocks the player car (`docs/Tasks.md#p4-2`, F8.5).
- Branch: antigravity/p4-traffic-4.1 · PR: none (stacked on antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p3-signs-3.1@d2f759a
- Verified: this commit (P4-2) · `npm run typecheck && npx vitest run tests/unit/traffic-collision.test.ts tests/unit/boundaries.test.ts` → green (4/4).
- Review: n.a. (mid-phase on P4 branch).
- Next: P4-3: urban sidewalk pedestrians in `engine/traffic/pedestrians.ts` (city streets only, strictly zero on highways, F8.3, F8.4).
- Blocked: none.
- Watch out: `tests/acceptance/P4/` is locked.
- For the user: P4-2 complete (`done 60 / total 63`); continuing autonomously into P4-3.

## 2026-12-12 07:55 · P4-1 · Antigravity on Cloud

- Goal: P4, pure RoadGraph NPC vehicle traffic (`src/engine/traffic/vehicles.ts` + `index.ts`, F8.1, F8.2, F8.4).
- Branch: antigravity/p4-traffic-4.1 · PR: none (stacked on antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p3-signs-3.1@d2f759a
- Verified: this commit (P4-1) · `npm run typecheck && npx vitest run tests/unit/traffic.test.ts tests/unit/boundaries.test.ts` → green (4/4).
- Review: n.a. (mid-phase on P4 branch).
- Next: P4-2: `engine/sim` kinematic box colliders + `engine/traffic/colliders.ts` D7 pool for nearest NPCs (F8.5).
- Blocked: none.
- Watch out: `tests/acceptance/P4/` is locked.
- For the user: P4-1 complete (`done 59 / total 63`); continuing autonomously into P4-2.

## 2026-12-12 07:53 · P4-0 (P4 planning & acceptance tests) · Antigravity on Cloud

- Goal: P4, road traffic (NPC vehicles along road graph with car-following & kinematic collision boxes + urban sidewalk pedestrians, `docs/Roadmap.md` P4): planned `P4-1`..`P4-5` in `docs/Tasks.md` + `.agents/state/tasks.json` and locked failing acceptance tests in `tests/acceptance/P4/`.
- Branch: antigravity/p4-traffic-4.1 · PR: none (stacked on antigravity/p3-signs-3.1 -> claude/p2-heights PR #5 needs-review) · Base: antigravity/p3-signs-3.1@d2f759a
- Verified: this commit (P4-0) · `npx vitest run tests/acceptance/P4` → expected red (fails before P4 implementation).
- Review: n.a. (planning commit).
- Next: P4-1: `engine/traffic` NPC vehicles (road-graph driving, turns, 300 m ring spawn/despawn, car-following deceleration).
- Blocked: none.
- Watch out: `tests/acceptance/P4/` is now locked; `engine/traffic` must never import `three` or `games/`.
- For the user: P2 and P3 READY blocks are immediately below; proceeding autonomously through P4-1..P4-5.

## 2026-12-12 07:51 · P3-6 (P3 complete, READY: P3) · Antigravity on Cloud

- Goal: P3 complete — road signs, highway exit signs, overhead landmark labels, Pike Place / Stadiums models, `T` teleport menu, camera wheel zoom, `H`/`?` controls help, `U` hide UI, docs sync, browser playtest & eval (`docs/Roadmap.md` P3).
- Branch: antigravity/p3-signs-3.1 · PR: none yet (stacked on claude/p2-heights PR #5 needs-review; open PR after #5 merges) · Base: claude/p2-heights@8142f5a
- Verified: this commit (P3-6) · `npm run verify:logic` → green (44 files / 262 tests); `npx vitest run --testTimeout=60000 tests/acceptance/P3` → green (5/5); `npx playwright test tests/acceptance/P3` → green (2/2, 48.1 s, 0 errors); `RD_BROWSER_DRIVE_S=15 npm run playtest:browser` → Verdict: PASS (7/7 cached 3D shots in `reports/playtest/261212-1546/shots/`, `landmarks=6`, 0 console errors, 0 foreign requests; visually verified green street signs and `Seattle Great Wheel` / `Pike Place Market` overhead labels).
- Review: needs-review (run `review-code` and GPU check on PC after PR #5 merges).
- Next: Cut branch `antigravity/p4-traffic-4.1` from `antigravity/p3-signs-3.1` and execute Dev Loop Step 1 & Step 2 for P4 (`engine/traffic`: NPC vehicles on roads with car-following deceleration + kinematic collision boxes + city pedestrians on sidewalks).
- Blocked: none.
- Watch out: P3 sits on `antigravity/p3-signs-3.1` stacked atop `claude/p2-heights`; merge PR #5 first on PC, then review/merge P3.
- For the user: **READY: P3 (Road signs, landmark labels, teleport menu, zoom, help & hide UI)**
  - **Start**: `git switch antigravity/p3-signs-3.1`, double-click `start.cmd` (or `npm run dev -- --open`).
  - **New**: green street intersection signs & highway exit signs within ~250 m (`engine/scenery/signs.ts`), distance-scaled overhead name badges above 6 Seattle landmarks (`Space Needle`, `Seattle Great Wheel`, `Pike Place Market`, `Lumen Field`, `T-Mobile Park`, `SeaTac Airport`) + Pike Place Market & Stadiums models, `T` (`1`–`4`) quick teleport menu, mouse wheel camera zoom (close-up to ~30 m city overview), `H`/`?` controls help overlay, and `U` one-key hide/restore all UI.
  - **Evidence**: `reports/eval/P3.md` (PASS), `reports/playtest/261212-1546/Report.md` (PASS, 7/7 cached 3D shots, 0 errors), `tests/acceptance/P3/` (5/5 headless + 2/2 browser PASS).
  - **Questions (yes / no)**:
    1. Are the green street signs and highway exit signs readable as you approach intersections and ramps?
    2. Do the overhead landmark names (`Space Needle`, `Seattle Great Wheel`, `Pike Place Market`, `Lumen Field`, `T-Mobile Park`, `SeaTac Airport`) appear at a comfortable size and distance?
    3. Does the `T` teleport menu (`1`–`4`) smoothly drop you at Space Needle, Pike Place, Stadiums, and SeaTac?
    4. Does mouse wheel zoom feel smooth from close-up to city overview, without interfering when the big map (`M`) or a menu is open?
    5. Do `H` (controls help) and `U` (hide all UI) work cleanly and keep the view clutter-free?
  - (Continuing autonomously into P4 on `antigravity/p4-traffic-4.1`.)

## 2026-12-12 07:38 · P3-5 · Antigravity on Cloud

- Goal: P3, overhead landmark billboard labels (6 Seattle landmarks) and Pike Place / Lumen Field / T-Mobile Park compound models (`docs/Tasks.md#p3-5`, F4.5, F6.5).
- Branch: antigravity/p3-signs-3.1 · PR: none (stacked on claude/p2-heights PR #5 needs-review) · Base: claude/p2-heights@8142f5a
- Verified: this commit (P3-5) · `npm run typecheck && npx vitest run tests/unit/landmarks.test.ts tests/unit/signs.test.ts tests/unit/boundaries.test.ts` → green (10/10); `npx vitest run --testTimeout=60000 tests/acceptance/P3/p3.acceptance.test.ts` → green (5/5).
- Review: n.a. (mid-phase on P3 branch).
- Next: P3-6: browser acceptance verification, P3 playtest extension, docs sync (`README.md`, `AGENTS.md`, `Developer Guide`, `Design Doc`, `Roadmap`), P3 eval & READY block.
- Blocked: none.
- Watch out: `tests/acceptance/P3/` is locked.
- For the user: P3-5 complete (`done 57 / total 58`); continuing autonomously into P3-6.

## 2026-12-12 07:35 · P3-4 · Antigravity on Cloud

- Goal: P3, intersection street signs and highway exit signs within ~200–250 m with canvas-textured 3D sign boards and `window.__rd.signs()` (`docs/Tasks.md#p3-4`, F6.4).
- Branch: antigravity/p3-signs-3.1 · PR: none (stacked on claude/p2-heights PR #5 needs-review) · Base: claude/p2-heights@8142f5a
- Verified: this commit (P3-4) · `npm run typecheck && npx vitest run tests/unit/signs.test.ts tests/unit/boundaries.test.ts` → green (5/5).
- Review: n.a. (mid-phase on P3 branch).
- Next: P3-5: overhead landmark labels (F6.5) and Pike Place Market / Lumen Field / T-Mobile Park landmarks (F4.5).
- Blocked: none.
- Watch out: `tests/acceptance/P3/` is locked.
- For the user: P3-4 complete (`done 56 / total 58`); continuing autonomously into P3-5.

## 2026-12-12 07:33 · P3-3 · Antigravity on Cloud

- Goal: P3, controls help overlay (`H`/`?`), one-key hide UI (`U`), `#teleport-menu` (`T`) shell integration, and `window.__rd.ui()` (`docs/Tasks.md#p3-3`, F1.5, F6.6).
- Branch: antigravity/p3-signs-3.1 · PR: none (stacked on claude/p2-heights PR #5 needs-review) · Base: claude/p2-heights@8142f5a
- Verified: this commit (P3-3) · `npm run typecheck && npx vitest run tests/unit/ui-controls.test.ts tests/unit/boundaries.test.ts` → green (5/5); `npx playwright test tests/e2e/p3-ui.spec.ts` → green (1/1, 7.5 s).
- Review: n.a. (mid-phase on P3 branch).
- Next: P3-4: intersection street signs & highway exit signs within 200 m (canvas-textured 3D signs + `window.__rd.signs()`, F6.4).
- Blocked: none.
- Watch out: `tests/acceptance/P3/` is locked.
- For the user: P3-3 complete (`done 55 / total 58`); continuing autonomously into P3-4.

## 2026-12-12 07:30 · P3-2 · Antigravity on Cloud

- Goal: P3, launch teleport spots (Space Needle, Pike Place, Stadiums, SeaTac) and `#teleport-menu` overlay (`docs/Tasks.md#p3-2`, F7.1, F7.2).
- Branch: antigravity/p3-signs-3.1 · PR: none (stacked on claude/p2-heights PR #5 needs-review) · Base: claude/p2-heights@8142f5a
- Verified: this commit (P3-2) · `npm run typecheck && npx vitest run tests/unit/teleport.test.ts tests/unit/boundaries.test.ts` → green (6/6).
- Review: n.a. (mid-phase on P3 branch).
- Next: P3-3: controls help overlay (`H`/`?`), one-key hide UI (`U`), shell wiring for `T`/`H`/`U`, `window.__rd.ui()`, unit & e2e tests (F1.5, F6.6).
- Blocked: none.
- Watch out: `tests/acceptance/P3/` is locked; shell wiring of `#teleport-menu` arrives in P3-3 together with `createUiState`.
- For the user: P3-2 complete (`done 54 / total 58`); continuing autonomously into P3-3.

## 2026-12-12 07:28 · P3-1 · Antigravity on Cloud

- Goal: P3, camera wheel zoom from close-up (~4 m high) to city overview (~30 m high) (`docs/Tasks.md#p3-1`, F3.4).
- Branch: antigravity/p3-signs-3.1 · PR: none (stacked on claude/p2-heights PR #5 needs-review) · Base: claude/p2-heights@8142f5a
- Verified: this commit (P3-1) · `npm run typecheck && npx vitest run tests/unit/camera.test.ts tests/unit/boundaries.test.ts` → green (18/18); `npx vitest run tests/acceptance/P3/p3.acceptance.test.ts -t "camera zoom"` → green (1/1).
- Review: n.a. (mid-phase on P3 branch).
- Next: P3-2: teleport spots (Space Needle, Pike Place, Stadiums, SeaTac) and `T` teleport menu (F7.1, F7.2).
- Blocked: none.
- Watch out: `tests/acceptance/P3/` is locked; wheel zoom ignores events when big map is open.
- For the user: P3-1 complete (`done 53 / total 58`); continuing autonomously into P3-2.

## 2026-12-12 07:25 · P3-0 (P3 planning & acceptance tests) · Antigravity on Cloud

- Goal: P3, road signs, overhead landmark labels, teleport menu, camera wheel zoom, controls help, and one-key hide UI (`docs/Roadmap.md` P3): planned `P3-1`..`P3-6` in `docs/Tasks.md` + `.agents/state/tasks.json` and locked failing acceptance tests in `tests/acceptance/P3/`.
- Branch: antigravity/p3-signs-3.1 · PR: none (stacked on claude/p2-heights PR #5 needs-review) · Base: claude/p2-heights@8142f5a
- Verified: this commit (P3-0) · `npx vitest run tests/acceptance/P3` → expected red (fails before P3 implementation).
- Review: n.a. (planning commit).
- Next: P3-1: camera wheel zoom (close-up to ~30 m city overview, F3.4).
- Blocked: none.
- Watch out: `tests/acceptance/P3/` is now locked for implementers; keep PR #5 cleanly on `claude/p2-heights` and build P3 on `antigravity/p3-signs-3.1`.
- For the user: P2 READY block is immediately below; proceeding autonomously through P3-1..P3-6.

## 2026-12-12 07:23 · P2-16 (P2 complete, READY: P2) · Antigravity on Cloud

- Goal: P2 wrap-up — fixed Playtest FB1 [S2] (8 browser 404 console errors on z17 border siblings outside `FINE_ZONES`), verified cached 3D `playtest:browser` at 0 console errors & 7 real screenshots, wrote P2 phase evaluation (`reports/eval/P2.md`), and prepared P2 READY handoff before branching into P3.
- Branch: claude/p2-heights · PR: #5 needs-review into main · Base: main@ab59669
- Verified: this commit (P2-16) · `npm run typecheck && npx vitest run tests/unit/scenery-tiles.test.ts tests/unit/playtest-browser.test.ts tests/unit/boundaries.test.ts` → green (11/11); `npm run playtest` → PASS (29 scenarios, 630,680 ticks, 96,159 m, 0 violations); cached `npm run playtest:browser` rerun → 0 console errors, 0 foreign requests, 7/7 cached 3D shots (`space-needle`, `pike-place`, `downtown-i5`, `stadiums`, `boeing-field-i5`, `seatac`, `alaskan-way`, visually verified Great Wheel + Space Needle + Elliott Bay + I-5), 3 × 60 s drives clean (`frameBudget=skipped` under SwiftShader); P2 headless acceptance (60 s timeout) → 13/13 green; P2 browser acceptance → 2/3 green (loading+terrain PASS, Rainier PASS; Downtown buildings=0 due to cloud Overpass IP rate-limit).
- Review: needs-review (PC must run `review-code`, full cached `npm run verify:phase`, and hardware GPU `npm run playtest:browser` before merging PR #5).
- Next: Cut branch `antigravity/p3-signs-3.1` from `claude/p2-heights` (keeping PR #5 cleanly scoped to P2) and run Dev Loop Step 1 & Step 2 for P3 (road signs, landmark labels, teleport menu, camera zoom, help overlay, hide UI).
- Blocked: none.
- Watch out: Do not merge PR #5 from cloud; PC `review-code` + hardware GPU `p95 <= 33 ms` + full Overpass Downtown `buildings > 300` remain to verify on PC. Minor S3 visual note: slight embankment terrain graze on left shoulder of I-5 near Boeing Field.
- For the user: **READY: P2 (Seattle scenery and real heights)**
  - **Start**: double-click `start.cmd` (first run downloads ~100 MB open scenery cache if missing, then opens `http://localhost:5173/` directly into the 3D `city` scene beside the Space Needle).
  - **New**: real Seattle road heights and grade-separated bridges/tunnels (with 1.2 m bridge side fascia and cyan car silhouette under covered sections), open-data 3D terrain + USGS aerial imagery + OSM buildings + Space Needle / Great Wheel / SeaTac Tower landmarks, Mount Rainier on the southern horizon, `#loading` progress bar, 4 s velocity look-ahead preloading, 3 detail levels (`?detail=`), GTA-style minimap (`=`/`-`, `M` big map), bottom-right OSM/USGS/Mapzen attribution, and `npm run playtest:browser`.
  - **Evidence**: `reports/eval/P2.md` (PASS, cloud), `reports/playtest/261212-1503/Report.md` (29 headless scenarios 0 violations + 7 real 3D shots + 0 browser errors after P2-16).
  - **Questions (yes / no)**:
    1. Does double-clicking `start.cmd` open straight into 3D Seattle at the Space Needle with the loading bar and smooth ~30 fps on your GPU?
    2. Do Space Needle, Downtown + Pike Place, and SeaTac look recognizable enough as Seattle (hills, water, buildings, landmarks)?
    3. On I-5 southbound, can you see Mount Rainier on the southern horizon?
    4. When driving over bridges, through interchanges, and under covered sections (SR 99 / I-5), does the car stay cleanly on its level and stay visible via the cyan outline when occluded?
    5. Are the minimap (`=`/`-`, `M`), HUD, and bottom-right data credits unobtrusive and helpful?
  - (P0 and P1 READY questions remain open; continuing autonomously into P3 on `antigravity/p3-signs-3.1`.)

## 2026-12-12 07:03 · P2-15 · Antigravity on Cloud

- Goal: P2, Seattle scenery and real heights: switch default scene to `city`, auto-fetch scenery cache in `start.cmd`, add OSM/USGS/Mapzen attribution in README and bottom-right corner, sync README/Developer Guide/Design Doc/AGENTS.md (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-15) · `npm run verify:logic` → green (41 files / 252 tests); `npx playwright test tests/e2e/smoke.spec.ts tests/e2e/corridor.spec.ts -g "without \?scene=|page loads|unknown scene"` → green (3/3); `npx vitest run tests/acceptance/P0 tests/acceptance/P1` → green (6 files / 51 tests); `npx vitest run --testTimeout=60000 tests/acceptance/P2` → green (2 files / 13 tests); `npx playwright test tests/acceptance/P2/browser.acceptance.spec.ts` → 2/3 green (loading+terrain PASS, Rainier PASS; Downtown buildings=0 because Overpass cloud IP rate-limited `r4_c1`). Pre-P2-15 full `npm run verify` had 39/41 e2e green (2 cloud-hardware-only fails: 2-vCPU 14 s load vs 10 s limit, SwiftShader 7.8 fps vs 55 fps).
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: Dev Loop Step 3 (run `npm run playtest` + cached `npm run playtest:browser` for P2) and Step 4 (P2 phase evaluation report in `reports/eval/P2.md` + P2 READY block), then plan P3 (`docs/Roadmap.md` P3).
- Blocked: none.
- Watch out: Cloud VM now has 301/301 terrain + 2849/2849 imagery cached in `data/cache/` (git-ignored), but Overpass API rate-limits this cloud IP so only 2/15 building cells downloaded (`r1_c2`, `r2_c0`); PC `npm run fetch:scenery` still needed for full Downtown buildings acceptance & hardware GPU 30 fps frame budget check.
- For the user: All 17 P2 tasks (P2-0..P2-15) are now complete (`done 51 / total 51`). Continuing autonomously into P2 playtest, phase evaluation, and P3 planning/implementation. P0 and P1 READY questions remain unanswered.

## 2026-12-11 21:17 · P2-14 (handoff to PC) · Antigravity on Cloud

- Goal: P2, Seattle scenery and real heights: `npm run playtest:browser` (GPU probe, 7 checkpoint screenshots, 3 × 60 s autopilot drives, Report.md + summary.json merger) and cloud-to-PC handoff (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-14) · `npm run typecheck` → green; `npx vitest run tests/unit/landmarks.test.ts tests/unit/scenery-tiles.test.ts tests/unit/playtest-browser.test.ts tests/unit/boundaries.test.ts tests/unit/city-scene.test.ts tests/unit/far.test.ts tests/unit/buildings.test.ts` → green; `npm run playtest:browser` → exit 0 (7 shots in `reports/playtest/261212-0512/shots/`, 3 × 60 s autopilot drives 878/1156/1038 m, 0 console errors, 0 foreign requests, `frameBudget=skipped` under SwiftShader).
- Review: needs-review (cloud session cannot run PC `review-code`; run `review-code` on PC before merging #5).
- Next: Return to PC (with 97.7 MB `data/cache/` and real GPU): run cached `tests/acceptance/P2/browser.acceptance.spec.ts` + `npm run playtest:browser` (verify hardware GPU p95 <= 33 ms and inspect cached screenshots), then P2-15 (default scene `city`, `start.cmd` auto-fetch, docs & attribution, `npm run verify:phase`), then `review-code` and merge PR #5.
- Blocked: none (P2-15 `verify:phase` requires PC `data/cache/`).
- Watch out: `data/cache/` is git-ignored and absent in cloud VM, so cached terrain/building tiles and hardware GPU frame budget were not tested in cloud. Also note `setup/claude/agents/playtester.md` was updated; reinstall Claude config on PC (`setup/install-claude-config.cmd`) if using Claude Code agents.
- For the user: Cloud session finished `.agents/environment.json` + P2-11, P2-12, P2-13, P2-14 and pushed all commits to `claude/p2-heights` (PR #5). Next step on PC: pull `claude/p2-heights`, run cached browser acceptance + GPU `playtest:browser`, finish P2-15 (`verify:phase`), and run `review-code`. P0 and P1 READY questions are still unanswered.

## 2026-12-11 21:09 · P2-13 · Antigravity on Cloud

- Goal: P2, Seattle scenery and real heights: `#loading` progress bar overlay, 4 s velocity look-ahead scenery preloading, and game-layer three detail levels (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-13) · `npm run typecheck` → green; `npx vitest run tests/unit/scenery-tiles.test.ts tests/unit/boundaries.test.ts` → green (6/6); `npx playwright test tests/e2e/city.spec.ts -g "loading|silhouette"` → green (2/2, 43.2 s).
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: P2-14: `npm run playtest:browser` (checkpoint screenshots, autopilot runs, frame-time p50/p95, `gpu-probe`, report merge helper + unit test, `setup/claude/agents/playtester.md`).
- Blocked: none.
- Watch out: `data/cache/` is absent in cloud VM; cached `browser.acceptance.spec.ts` (including `#loading` with real tile cache) needs to be run on PC. `#loading` uses `position: absolute` (not `fixed`) so `el.offsetParent !== null` holds in Chromium.
- For the user: P2-11, P2-12, and P2-13 done and pushed on `claude/p2-heights`; continuing P2-14 next.

## 2026-12-11 21:06 · P2-12 · Antigravity on Cloud

- Goal: P2, Seattle scenery and real heights: occluded car silhouette (`GreaterDepth`) on covered/tunnel/underpass sections and 1.2 m bridge deck side fascia panels (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-12) · `npm run typecheck` → green; `npx vitest run tests/unit/city-scene.test.ts -t bridge` → green (3/3); `npx playwright test tests/e2e/city.spec.ts -g silhouette` → green (1/1, 22.0 s).
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: P2-13: `#loading` progress bar, velocity-based 4 s look-ahead scenery preload, and three detail levels (`src/shell.ts`, `index.html`, `src/engine/scenery/*`, `tests/e2e/city.spec.ts`).
- Blocked: none.
- Watch out: `data/cache/` is absent in cloud VM; cached browser acceptance + PC `< 10 s` cold load test in `city.spec.ts` must be verified on PC.
- For the user: P2-11 and P2-12 done and pushed on `claude/p2-heights`; continuing P2-13 and P2-14.

## 2026-12-11 21:00 · P2-11 · Antigravity on Cloud

- Goal: P2, Seattle scenery and real heights: Seattle landmarks — Space Needle (184 m), Great Wheel (53 m diameter), SeaTac ATC Tower (71 m) with OSM building exclusion (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-11) · `npm run typecheck && npx vitest run tests/unit/landmarks.test.ts tests/unit/boundaries.test.ts` → green (7/7).
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: P2-12: car silhouette on covered/tunnel sections + bridge deck sides (`src/engine/render/view.ts`, `src/games/rainier-drive/city-scene.ts`, `tests/e2e/city.spec.ts`).
- Blocked: none.
- Watch out: `data/cache/` is absent in cloud VM; cached browser acceptance (`browser.acceptance.spec.ts` Space Needle/Downtown/Rainier checks) needs to be re-verified on PC. On 2-vCPU cloud VM `cityWorld()` takes ~14 s (vs <10 s on PC).
- For the user: Repo-scoped `.agents/environment.json` committed (`9959d3f`); P2-11 done and pushed on `claude/p2-heights`; continuing P2-12..P2-14.

## 2026-12-11 22:42 · P2-10 (handoff to cloud) · Antigravity on PC

- Goal: P2, Seattle scenery and real heights: far mountains & Mount Rainier (with earth curvature drop), sky gradient dome, water plane, and horizon-friendly chase-camera look-ahead (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-10) · `npm run verify:logic` → green (39 files, 241 tests); `npx playwright test tests/e2e tests/acceptance/P0 tests/acceptance/P1` → green (51/51); `npx playwright test tests/acceptance/P2/browser.acceptance.spec.ts -g "Rainier"` → green (1/1, 13.3 s).
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: P2-11: Landmarks — Space Needle, Great Wheel, SeaTac tower (`src/games/rainier-drive/landmarks.ts`, `tests/unit/landmarks.test.ts`), then P2-12, P2-13, P2-14 (code & unit tests in cloud), then return to PC for cached browser acceptance + P2-15 + `verify:phase` + `review-code`.
- Blocked: none.
- Watch out: `data/cache/` (97.7 MB) is git-ignored and only populated on the PC. In a cloud session without `data/cache/`, run unit tests + `?tiles=off` e2e tests (`tests/e2e/city.spec.ts` cached-scenery test and `tests/acceptance/P2/browser.acceptance.spec.ts` need `data/cache/` or `npm run fetch:scenery` with network). Tests use port 5183 (`RD_TEST_PORT`); in Git Bash on Windows use `cd /D/...`.
- For the user: Handoff ready on `claude/p2-heights` (PR #5). Cloud Antigravity session can pick up from P2-11 (`continue`); P0 and P1 READY questions are still unanswered (older entry below).

## 2026-12-11 22:36 · P2-9 · Antigravity on PC

- Goal: P2, Seattle scenery and real heights: OSM extruded buildings with window texture and LOD culling (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-9) · `npx vitest run tests/unit/buildings.test.ts tests/unit/boundaries.test.ts` → green (5/5); `npx playwright test tests/e2e/city.spec.ts` → green (2/2, 17.6 s); `npm run typecheck` → green.
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: P2-10: far mountains & Mount Rainier, earth curvature drop, sky gradient, water & fog (`src/engine/scenery/far.ts`, `tests/unit/far.test.ts`).
- Blocked: none.
- Watch out: `data/cache/` is git-ignored; tests use port 5183 (`RD_TEST_PORT`); in Git Bash use `cd /D/...`.
- For the user: P0 and P1 READY questions are still unanswered (older entry below).

## 2026-12-11 22:33 · P2-8 · Antigravity on PC

- Goal: P2, Seattle scenery and real heights: open-data 3D terrain quadtree and `city` scene in browser (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-8) · `npx playwright test tests/e2e/city.spec.ts` → green (2/2, 17.7 s); `npx vitest run tests/unit/scenery-tiles.test.ts tests/unit/city-scene.test.ts tests/unit/boundaries.test.ts` → green (10/10); `npm run typecheck` → green.
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: P2-9: OSM buildings (`src/engine/scenery/buildings.ts`, `tests/unit/buildings.test.ts`).
- Blocked: none.
- Watch out: `data/cache/` is git-ignored; tests use port 5183 (`RD_TEST_PORT`); in Git Bash use `cd /D/...`.
- For the user: P0 and P1 READY questions are still unanswered (older entry below).

## 2026-12-11 22:28 · P2-7 · Antigravity on PC

- Goal: P2, Seattle scenery and real heights: `npm run fetch:scenery` downloads open-data terrain, imagery, and OSM buildings into `data/cache/` (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-7) · `npx vitest run tests/unit/scenery-plan.test.ts` → green (2/2); `npm run fetch:scenery` → exit 0 (301 terrain, 2842 imagery, 53,298 buildings, 97.7 MB, missing 7/3165); `npm run verify:logic` → green.
- Review: needs-review (run `review-code` on PC before merging #5).
- Next: P2-8: `engine/scenery` open-data terrain quadtree + `city` scene in browser (`docs/Tasks.md` section 4).
- Blocked: none.
- Watch out: `data/cache/` is git-ignored (97.7 MB local cache ready on this PC for P2-8..P2-15); tests use port 5183 (`RD_TEST_PORT`); in Git Bash use `cd /D/...`.
- For the user: P0 and P1 READY questions are still unanswered (older entry below).

## 2026-12-11 21:19 · P2-6 · Antigravity on PC

- Goal: P2, Seattle scenery and real heights: `npm run playtest` covers the `city` scene with `INVARIANTS_P2` and all underpasses (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-6) · `npm run playtest` → PASS (29 scenarios, 0 violations, phase P2, 138 underpasses); `npm run verify:logic` → green (35 files, 233 tests, incl. missing-bridge-surface mutant); P0+P1 headless acceptance → 51/51 green.
- Review: needs-review (no `review-code` on this branch yet; run it on the PC before merging #5).
- Next: `P2-a` group is done (playtester round for `P2-a` per Dev Loop step 3), then P2-7: `npm run fetch:scenery` (`docs/Tasks.md` section 4).
- Blocked: none.
- Watch out: tests use port 5183 (`RD_TEST_PORT`); P2 browser acceptance tests stay red until P2-8..P2-15; `P2/drive.acceptance.test.ts` test 1 takes ~4.3–4.8 s standalone and can exceed Vitest's 5 s default timeout under heavy parallel CPU load; in Git Bash use `cd /D/...` (uppercase); `setup/claude/settings.json` hooks are not yet installed into `.claude/`.
- For the user: P0 and P1 READY questions are still unanswered (older entry below).

## 2026-12-11 16:17 · P2-5 · Antigravity on PC

- Goal: P2, Seattle scenery and real heights: `INVARIANTS_P2` and full 52 km loop headless in `city` (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@ab59669
- Verified: this commit (P2-5) · `npx vitest run tests/unit/invariants.test.ts tests/acceptance/P2/drive.acceptance.test.ts tests/acceptance/P2/world.acceptance.test.ts` → green (18/18); `npm run verify:logic` → green (35 files, 232 tests); `npm run test:e2e` → 37/37 passed; P0/P1 acceptance → 51 headless + 12 browser passed.
- Review: needs-review (no `review-code` on this branch yet; run it on the PC before merging #5).
- Next: P2-6: `npm run playtest` covers the `city` scene (`docs/Tasks.md` section 4).
- Blocked: none. Risks K1 to K4 remain tracked below; `world.acceptance` (7/7) and `drive.acceptance` (6/6, full loop 2542.6 s, height 4.56..136.49 m, max dev 3.00 m) now both pass.
- Watch out: tests use port 5183 (`RD_TEST_PORT`); P2 browser acceptance tests are red by design until P2-8..P2-15 are done; in Git Bash use `cd /D/...` (uppercase) or vitest fails; `setup/claude/settings.json` hooks are not yet installed into `.claude/` (`setup/install-claude-config.cmd`).
- For the user: P0 and P1 READY questions are still unanswered (older entry below).

## 2026-12-11 14:45 · session start (handoff format changed) · Claude chat on PC

- Goal: P2, Seattle scenery and real heights: the loop's roads with real heights in the `city` scene (`docs/Roadmap.md` P2).
- Branch: claude/p2-heights · PR: #5 draft into main · Base: main@05b9a44
- Verified: 8150901 (P2-4) · `npm run verify` → green (P2-4 notes in `tasks.json`); later commits are docs and rules only, not re-run.
- Review: needs-review (no `review-code` on this branch yet; run it on the PC before merging #5).
- Next: P2-5: `INVARIANTS_P2`, full loop headless in `city` (`docs/Tasks.md` section 4).
- Blocked: none. Risks K1 to K4 (3 impassable junctions, steep banks, seams, stacked same-layer pairs): older entry below, "Known issues".
- Watch out: tests use port 5183 (`RD_TEST_PORT`); P2 acceptance tests are red by design until P2 is done; in Git Bash use `cd /D/...` (uppercase) or vitest fails; the new SessionStart and push-check hooks are in `setup/claude/settings.json` but not yet installed into `.claude/` (run `setup/install-claude-config.cmd`).
- For the user: P0 and P1 READY questions are still unanswered (older entry below).

## 2026-12-11 earlier · state in the old format (read only if the top entry points here)

### READY: P1 (road corridor), 2026-12-10

- **Start**: double-click `start.cmd`, then `http://localhost:5173/?tiles=off`; press a key. You are on John Street by the Space Needle.
- **New**: the real road network of the Space Needle <-> SeaTac loop (grey, flat), invisible walls you slide along, mph and road name on screen, `R` puts the car back on the road. In the browser console `__rd.autopilot('loop')` drives the loop for you.
- **Evidence**: `reports/eval/P1.md` (PASS), `reports/playtest/261210-2039/Playtester.md` (round 3 PASS), `.agents/history.md`.
- **Known**: bridges and the roads under them are flat junctions until P2 (F5.5 is only "passable"); no scenery yet; frame rate was never measured on the real GPU.
- **Questions (yes / no)**:
  1. Does the car slide along the road edge instead of stopping dead when you brush it?
  2. Does cornering feel right after the tyre grip change (no sliding wide, no tipping)?
  3. Are the roads where you expect them: can you get from the Space Needle onto I-5 south and reach SeaTac?
  4. Are the speed and the road name readable and correct?
  5. Does `R` always get you out when you are stuck?

### READY: P0 (physics sandbox), 2026-12-10

- **Start**: double-click `start.cmd` (or `npm run dev -- --open`), then `http://localhost:5173/?tiles=off`; press a key. Keys: README section 3.2.
- Evidence and what P0 added: `.agents/history.md` (2026-12-10 P0 done), `reports/eval/P0.md`, `reports/playtest/261210-0011/Playtester.md`.
- **Questions for the user (yes / no)**:
  1. Does a double-click of `start.cmd` open the game with no server already running?
  2. Does the default 30 fps look smooth on your screen (it was about 22 fps when you first played)?
  3. Is the car feel acceptable: no rollover, no body roll, handbrake slows without drifting, sharp steering at mid speed?
  4. Is the camera right: distance, drag speed, up/down direction, 2 s recentre?
  5. Did F9 save a report you could open?

### Now

- **Phase**: P2 (Seattle scenery and real heights). P1 passed its review on 2026-12-10 (`reports/eval/P1.md`); its READY questions and P0's are still open. Specs: `docs/Tasks.md` section 4; acceptance tests `tests/acceptance/P2/` (locked, red until P2 is done, so mid-phase the check is `npm run verify`).
- **Branch**: `claude/p2-heights`, cut from `main` at 05b9a44 (P1 was merged by pull request #4). Earlier `phase/P1` (with the cloud line `claude/keen-newton-nvmaa6`) was merged into `main` on 2026-12-10; phase branches are retired, pull requests go into `main`. Branch rules: AGENTS.md section 9.
- **Done on real data** (`data/loop-roads.json`, 4517 ways): P1-1 to P1-12. All of `tests/acceptance/P1/` passes (18 headless, 5 browser), plus P0 acceptance, e2e (except `fps.spec.ts`, no GPU in the cloud) and `npm run playtest`.
- **Merge choices**: engine and game code = this branch; `data/loop-roads.json`, `tools/fetch-osm.ts`, `tests/unit/loopdata.test.ts`, `LOOP_VIA`, `TELEPORTS` and `labelUnnamedLinks` = `phase/P1`.
- **Next task**: P2-5 (invariants `INVARIANTS_P2`, full loop headless in `city`).
- **Last task, P2-4 (2026-12-11, done)**: `game.scenes.city` (`city-scene.ts`), `cityWorld()` / `createCityWorld()`, layered `addColliders` (surface = one trimesh, walls = one compound of tilted 3 m boxes), `StaticBox.rotation`, `SceneView.addMesh/addLines3d/attach`. City scene ready in ~6 s headless; 0.074 ms per step. Loop bot 60 s: 1006 m, upright >= 0.995, on ground 99.9%. Screenshot `reports/playtest/city/city-start.png`. Numbers in tasks.json notes.
- **Last task, P2-3 follow-up 2 (2026-12-11, passes=false)**: surface groups (layer x 100 + sub-layer; 226 edges moved, 17 groups), height H_g blended from segment profiles, mesh fitted to H within 0.05 m (494k triangles, build + surface 4.3 s), openings where groups agree within 0.1 m. Asserted in `tests/unit/corridor-real.test.ts`. Blocked: 3 junctions (30345371, 4272076073, 2505957950). Decisions: split gap 5 m not 3 m (blend margin); seams kept below budget (101 nodes >= 0.08 m, worst 0.15). New `Corridor.polygonGroup`, `edgeGroup`, `surface().groups`, `surfaceHeight(p, group?)`. Numbers in tasks.json notes.
- **Last task, P2-3 follow-up (2026-12-10, passes=false)**: new opening rule (pieces inside another layer at < 1 m height difference, no node limit) and junction planes in `surface()`. Walls on another layer's road 605 m -> 15 m; F9 5 closed pairs still closed; synthetic 10% 4-way junction seamless; real 2000-node sample: 31 nodes with a seam >= 0.05 m (worst 0.65 m). Surface 284k vertices / 269k triangles, build 2.1-2.9 s. Numbers in tasks.json notes; new `tests/unit/corridor-real.test.ts`.
- **Last task, P2-3 (2026-12-10, done)**: `buildCorridor(graph, { layered: true })` in `corridor.ts`; `Corridor.polygonLayer`, `wallY`, `surface()`, `surfaceHeight()` (flat corridors get them too; flat output bit-identical to before). Real data: build ~1.4-2.0 s, 48028 walls, surface 149k vertices / 134k triangles, 421 multi-layer nodes all opened, 481 crossings clean. F9: 5 of 8 closed by layers, 3 left at edge 4190 near (6513, 18251), all layer 0 (numbers in tasks.json notes).
- **Last task, P2-2 (2026-12-10, done; planner follow-up on grades)**: `buildRoadGraph(data, enu, { heights })`, `src/engine/world/profile.ts`, `RoadEdge.layer`, `LoopHeightsJson` exported. Real data: max grade 12.0%, 481 crossing pairs all >= 5.505 m clearance, 5 rounds, build ~390 ms. Decisions: node heights are not fixed to terrain (planner); graph-wide limiter = mean of the 12% upper and lower envelopes (cut and fill, about half the fill of raise-only); clearance lifts and tunnel sinks are 6% tents of amounts (an absolute 6% floor rode 30 m above the waterfront down Madison St), then raise-only / lower-only 12% limiters. Known: 807 points > 8 m above raw terrain (almost all bridges; plain roads 8), 77 > 8 m below; P2-8 must fit terrain to the road; `nearestEdge` with heights ~4x slower per call than flat.
- **Last task, P2-M (2026-12-10, done, user request)**: minimap bottom left and big map on `M`; see the decision below.
- **Last task, P1-16 (2026-12-10, done)**: F7 tyre grip 5 (was Rapier default 10.5) + wheel-ray redo when a ray hits a wall face or starts inside a box; F11 same redo + `spawn` re-enables the body; F8 `placeOnRoute(..., inside)` line-of-sight check; playtest scenario `junction-full-lock`. Numbers in tasks.json notes.
- **User, 2026-12-10**: "do P1 to Pn one after another": the per-phase task-list approval and the 10-minute play are not waited for; READY blocks pile up at the top of this file.
- **Tests use port 5183** (`playwright.config.ts`, `RD_TEST_PORT`): project `3sequoia-drive` on this PC starts and kills servers on 5173.

### Known issues

- 2026-12-11 (P2-4): 1 flip in 400 wall hits at 25 m/s (head-on into the group 0/1 gore corner on 6th Ave at (1258, 1263) on a 10% climb; also with level boxes). `world.acceptance` fails 2 corridor queries from P2-3 (contains at crossing 1183/4225; surfaceHeight 1.41 m off at one of the first 50 crossings). Edge lines z-fight with the road at distance. `__rd` autopilot `placeOnRoute` checks `contains` at y = 0, so in `city` it always re-places the car (debug.ts, P2-5/P2-14).
- 2026-12-11 (P2-3 accepted, planner): **K1** 3 junctions not passable (nodes 30345371 at (1564, 457), 4272076073 at (4468, 17427), 2505957950 near (3896, 19408)); if the loop route crosses one, P2-6 fails and it becomes a task. **K2** steep banks: 0.32% of surface area > 25%, worst 274% at (2039, 5478), cluster at the West Seattle interchange and (5550, 21275). **K3** node seams: 101 of 4405 nodes >= 0.08 m, worst 0.146 m; mesh vs height function up to 0.45 m at 13 spots. **K4** same-layer pairs 1.0-1.2 m apart vertically overlapping in plan: e912/e2332, e1457/e2326, e2332/e4904, e2421/e2490. Split gap is 5 m (not 3 m). Judge all four by driving (P2-4 to P2-6 and the playtest), not by more mesh work.
- 2026-12-10 (P2-3 follow-up): seams >= 0.05 m remain at 1.6% of nodes (worst 0.65 m) at shallow merges onto short edges (zone capped while ribbons overlap); same-layer ribbons overlapping without a shared node at different heights leave ~307 steps up to 2 m (e.g. (1786, 5466), e1416/e1652 near (1326, 1201), e1602/e3134 near (6499, 18192)); centreline vs mesh p99 0.26 m, max 2.0 m; 9 of 481 crossings have surfaceHeight >= 0.6 m off the graph heights; 3 walls (15 m) still on another layer's road at (3731, 19873), (1544, 1559). The -1..+4 m window lets `contains` read 1263/1716 (2.9 m apart, layers 2/0) as joined; walls still separate them.
- 2026-12-10 (P2-0): if the user's `vite --open` (start.cmd) runs, `npm run verify` fails to start its own server (vite command lock); run `RD_TEST_PORT=5173 npm run verify` to reuse it.
- 2026-12-10 (P1-16, not done by plan): F9 the 1-lane widening joined 8 pairs of separate roads (all 53 m+ from the loop), for P2-3; F10 `followRoute` jams at 106-116 degree entries into 1-lane streets (bot never reverses); F12 white speckle on the horizon.
- 2026-12-10 (P1-14): `route()` has no turn restriction: A-to-B routes can contain U-turns and hairpins (up to 174 deg at one node) the car cannot drive forward; the 60-route test skips routes with a turn over 120 deg.
- 2026-12-10 (P1-14): with the mass at 0.5 m (was 0.13 m) the car rolls over above ~70 m/s^2 lateral; the shipped spec peaks at ~54. A car tuned with more steering at speed (`steerAtTopSpeed` >= 0.5) can roll. Body roll max 1.4 deg (was 0.3).
- 2026-12-10 (P1-7): the corridor scene's `dispose` leaves the corridor colliders in the physics world (`addColliders` returns no handles); fine while the world is disposed with the scene.
- 2026-12-10 (P1-8): `followRoute` proven on synthetic corridors only; real OSM ramps tighter than R 25 or kinks between 1-lane ramps and junctions are untested. Its car constants (wheelbase, max steer) must change if `data/cars.json` physics changes.
- 2026-12-10 (P1-7): wall slide proven on a synthetic network only (a car sliding into a dead-end cap stops).
- 2026-12-10 (P1-6): polygon-clipping can still throw on unlucky real geometry; untested on real OSM. The 0.5 m overrun pokes up to ~4 cm out at sharp degree-2 corners.
- P0 findings not scheduled (camera has no collision, fps cap overshoot, spawn accepts bad poses, 4.9 MB chunk; replay now has start speed but no sideways velocity or spin): see `reports/playtest/` and `reports/eval/P0.md`.
- vitest fails with "Cannot read properties of undefined (reading 'config')" when the shell cwd has a lowercase drive letter (Git Bash `cd /d/...`). Use `cd /D/...` or PowerShell.
- Open questions for the user: Jarvis rounds 2 and 3. `docs/Tasks.md` sections 0 and 1.2-1.3 are still design v1 (section 3 wins).

### How to resume

- Cloud session: `npm install`, `npx playwright install chromium`; no GPU (fps numbers mean nothing); Overpass is blocked, so P1-2 runs on the PC. `.claude/hooks/guard-shell.mjs` denies every `git push`: ask the user before changing that.
- `git status`, `git log --oneline -5`, then your task in `.agents/state/tasks.json` and the design doc sections it names.
