# Codex Review PR22 2026-12-16

> Reviewer: Codex CLI 0.175.0 (`codex review --base <merge>^1`) on the PC, 2026-12-16, merged range: head 58dbf30, base eda8c27, 12:59-13:02.
> Its own checks: `git diff --check` clean; `verify:logic` did not start (no dependencies in that worktree). Docs only.
> A proposal: 2 to 6 change the plan, not code. P13 is not approved; correct the plan before the user answers its cards.
> Result: 0 P1, 5 P2, 1 P3. The findings are Codex's, not yet verified by anyone else. The fixer verifies each one, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | The handoff tells the next session to merge PR #22 although the last full check had red tests that are not PC-only, and only some were run again. The 60-minute rule postpones the review, not the green check. (Already merged: state such a case as blocked, or ask the user for an exception.) | `.agents/state/PROGRESS.md:24-26` | confirmed: PR #22 was merged with red load tests that are not PC-only; the rule (green check before a merge, else blocked) is followed from PR #23 on |
| 2 | P2 | An NPC may move 0.5 m towards the parked cars, but on a 14 m two-way road section 3 gives only 0.66 m of clearance: 0.16 m is left, under the 0.4 m of F3. By the plan's own numbers 0.26 m is the most. Limit it by the real clearance, and test with a player car coming the other way. | `docs/proposals/P13 Plan.md:106-108` | fixed in the plan |
| 3 | P2 | With the present `parked` list NPCs would stop behind cars parked at the side: centres about 2.42 m apart, limit 3.2 m (`vehicles.ts:562-573`). A check of the smallest distance alone would still pass. Decide by whether the car is in the path, and require NPCs to drive past taken places. | `docs/proposals/P13 Plan.md:104-108` | fixed in the plan |
| 4 | P2 | With S2 = A and S3 = A, a 14 m road with four lanes gets four painted lanes and solid parked cars in the outer ones (John Street in the data). Decide whether the outer space is parking or a lane, with one cross-section rule for both. | `docs/proposals/P13 Plan.md:164` | fixed in the plan |
| 5 | P2 | An optional field lets old replays load, not repeat: the recorded input may hit a car that is parked there now (`debug.ts:455`). Without the field, switch the new parked cars and their effect on traffic off, and test with an old recording through a new place. | `docs/proposals/P13 Plan.md:111` | fixed in the plan |
| 6 | P3 | F2 and F3 both depend only on F1 and both touch `city-scene.ts`, so two lanes could take them at once. Let F3 wait for F2, or do both in one lane. | `docs/proposals/P13 Plan.md:139-140` | fixed in the plan |
