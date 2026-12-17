# Codex Review PR17 2026-12-16

> Reviewer: Codex CLI 0.175.0 (`codex review --base <merge>^1`) on the PC, 2026-12-16, merged range: head f3149e9, base 8d6c0a7, 12:49-12:53.
> Its own checks: `npm run verify:logic` green (470 unit tests), 2 backdrop browser tests green.
> Round 2, the merged range.
> Result: 0 P1, 2 P2. The findings are Codex's, not yet verified by anyone else. The fixer verifies each one, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | A ridge joint still depends on the way to a viewpoint. `wall()` uses the current camera position but the vertex heights of the last 500 m refresh. With the test's `jump()` data and two ridge points at 4500 m: straight to `(-25244, -43800)` the joint stays joined, coming from 400 m east it is cut; the end points differ by about 4.5°. Work out the curvature for the current camera (`docs/decisions.md:8`). | `src/engine/scenery/backdrop-layer.ts:158-163` | fixed (`backdrop-swap.test.ts`, `backdrop.spec.ts`) |
| 2 | P2 | The silhouette is clipped with the four corners of a z10 tile, but the tile's north and south sides are curved in the Lambert projection. The south side of tile `(164, 358)` bulges about 14.6 m past the straight line, so a ridge in that strip, about 20 km away, is drawn as well as the terrain. Use the projected mesh border for both the CPU cull and the shader (`docs/Tasks.md:1323`). | `src/engine/scenery/backdrop-layer.ts:28-34` | fixed (`backdrop-swap.test.ts`, `backdrop.spec.ts`) |
