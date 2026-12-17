# Codex Review PR23 2026-12-16 Round 6

> Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`) on the PC, 2026-12-16 23:26 to 23:31: head c7cc71f, base 58dbf30.
> Its own checks: none finished. The review folder had no installed dependencies, so `npm run verify:logic` did not complete.
> Result: 0 P1, 2 P2. The review job read the code for both: the cause of each is there. Nobody has reproduced either of them in the running game yet. The fixer verifies them, then marks each: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | The wing lands by another terrain rule than the one for the floor of a flight. `Air.groundAt` is `landAt` (the fine terrain where there is one), while the floor is `seenLandAt` (the higher of fine and coarse, `docs/decisions.md:9`). Where both are drawn and the coarse one is higher, the wing can be marked as landed on the lower fine one; the floor correction then skips it because `s.onGround` is true. Let the wing use `seenLandAt` too. Note of the review job: the floor is checked after every step with the same `LANDING_HEIGHT`, so the wing must pass both heights in one step; the error looks small (one step of movement), so measure it first. The slope lift also reads `landAt`, so a change here changes the lift while both are drawn. | `src/games/rainier-drive/city-scene.ts:375-379`, `:397`, `:773` | open |
| 2 | P2 | A replay does not draw the person after a last "get out of the car". Pause, get out, F9 at once: after the last input `between()` calls `person.spawn()` and `scene.possess()`, but `scene.refresh()` runs only with a `jump`, and no step follows. The person is missing or stands at an old place. Refresh the scene after the change of the player, also when no input follows. Note of the review job: in the game `getInOut()` ends with `drawPlayer()`; `possess()` alone does not draw. | `src/engine/core/debug.ts:530-535` | open |
