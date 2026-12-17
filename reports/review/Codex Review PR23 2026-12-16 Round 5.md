# Codex Review PR23 2026-12-16 Round 5

> Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`) on the PC, 2026-12-16 22:26 to 22:32: head dd4c897, base 4d9e374.
> Its own checks: none finished. The review folder had no installed dependencies, so `npm run verify:logic` did not complete.
> Result: 0 P1, 2 P2. The review job read the code for both: the cause of each is there. Nobody has reproduced either of them in the running game yet. The fixer verifies them, then marks each: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | F9 loses a reset inside one flight phase. Pause a flight, press `R`, then `E`, then F9 at once: `launch` and `waiting` are the same before and after, so no entry goes into `flight.changes`, and `flight.track` holds only steps that ran. The replay ends where the wing was before the reset. Detect a change of the flight state between two steps too (`docs/Tasks.md:1505`, replay ends at the same point). Note of the review job: the recorder already keeps the state after each step (`flown`); `phase()` compares only with the state before the previous step. | `src/engine/core/debug.ts:236-240` | fixed: an entry also goes into `flight.changes` when the flight is not as the last step left it. No new field. Test in `replay-jumps.test.ts`, paused and between two steps: the replay ended 41 m off before |
| 2 | P2 | The pilot stands in the air at a launch place. When the fine terrain is not loaded yet and the loaded coarse terrain is lower than the preset height of the launch place, `Math.max()` still takes the preset height, while `floorAt()` returns the coarse height. Use the preset height only when neither terrain is known. Note of the review job: `standAtLaunch()` has `landAt() ?? height` inside the `Math.max()`; `floorAt()` just above already has the right order. | `src/games/rainier-drive/city-scene.ts:410` | open |
