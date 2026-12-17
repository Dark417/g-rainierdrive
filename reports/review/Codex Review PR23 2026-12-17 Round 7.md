# Codex Review PR23 2026-12-17 Round 7

> Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`) on the PC, 2026-12-17 01:26 to 01:30: head 52032e8, base 58dbf30.
> Its own checks: none finished. The review folder had no installed dependencies, so `npm run verify:logic` did not complete.
> Result: 0 P1, 0 P2, 2 P3. The review job read the code for both: the cause of each is there. Nobody has reproduced either of them in the running game. The fixer verifies them, then marks each: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P3 | A replay in the corridor scene that ends while the motorcycle leans in a curve draws it upright. The new `scene.refresh()` at the end of a replay calls the corridor scene's `refresh()`, which sets the pose without `lean`; `step()` there passes it, and so does the city scene. Pass `lean` in `refresh()` too. | `src/engine/core/debug.ts:544`, `src/games/rainier-drive/corridor-scene.ts:117-120` | fixed: confirmed (a new unit test was red: the last step drew the motorcycle leaning, `refresh()` upright); `refresh()` passes `lean` |
| 2 | P3 | The test "after a replay with a car the menu shows and keeps that car" does not check what the menu shows: it reads only `__rd.vehicle()`, before and after a click on a colour. Without the refresh in `setVisible()` it would still pass, because the click on a colour reads the scene itself. Check the marked car and its colours in the menu, before the click. | `tests/e2e/cars.spec.ts:98-102`, `src/games/rainier-drive/car-menu.ts:175-179` | fixed: confirmed; the test reads the marked car, the marked colour and the list of colours before the click, and is red when `setVisible()` does not refresh. The recording's colour is now one of that car's (white is none, so nothing was marked) |
