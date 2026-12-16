# Codex Review PR20 2026-12-16

> Reviewer: Codex CLI 0.175.0 (`codex review --base <merge>^1`) on the PC, 2026-12-16, merged range: head 791a492, base 60f01e6, 12:33-12:37.
> Its own checks: `npm run verify:logic` green (571 unit tests), 4 chosen Chromium tests green.
> Result: 0 P1, 5 P2, 1 P3. The findings are Codex's, not yet verified by anyone else. The fixer verifies each one, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | A flight can end on its first tick. If a fine terrain tile loads after `E` and before the first flight tick, `under` is still `null` and `keepClearOfNewLand()` does not lift the glider. Reproduced with terrain 45 m higher. Store the ground height at take-off (`docs/decisions.md:9`). | `src/games/rainier-drive/city-scene.ts:659-662` | open |
| 2 | P2 | An F9 replay of a flight uses the terrain loaded now, not the one of the recording: if a fine tile replaced a coarse one, the replay can land at once while the real flight went on. Record the terrain samples or the flight state per tick (`docs/Tasks.md:1505`). | `src/engine/core/debug.ts:175-178` | fixed: `jumps`, `onFoot.motion` and `flight.track` in the recording, add-only (`replay-jumps.test.ts`) |
| 3 | P2 | Landing ignores the coarse terrain one can see. Outside the fine area `scenery.heightAt()` knows only `activeTiles` and falls back to the nearest road's height, so the glider sinks into a visible slope first. Sample the loaded coarse terrain before the road height (`docs/proposals/P12 Plan.md:96`). | `src/games/rainier-drive/city-scene.ts:355-366` | open |
| 4 | P2 | A replay of a flight that ends with a teleport (`T`) goes on from the old parked car: the recording has only `to: null`. Store and restore the position of the car that takes over (`docs/Tasks.md:1505`). | `src/games/rainier-drive/city-scene.ts:645-648` | fixed: `jumps`, `onFoot.motion` and `flight.track` in the recording, add-only (`replay-jumps.test.ts`) |
| 5 | P2 | No trees at the launch place the first time Mount Si or Tiger Mountain is chosen: the forest is made before the terrain arrives, cells without a height are skipped, and the next update needs 120 m of movement. Make it again when the terrain cover changes (`docs/Tasks.md:1510-1511`). | `src/games/rainier-drive/city-scene.ts:585-588` | open |
| 6 | P3 | The failure recording of the bot `soar-camp-muir` starts with the car's `spawn` and no `flight` state, so its replay drives a car with the glider's input. Start it from a snapshot after take-off. | `tools/playtest/scenarios.ts:724-727` | fixed (`playtest-scenarios.test.ts`) |
