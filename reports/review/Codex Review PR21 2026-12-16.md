# Codex Review PR21 2026-12-16

> Reviewer: Codex CLI 0.175.0 (`codex review --base <merge>^1`) on the PC, 2026-12-16, merged range: head eda8c27, base 791a492, 12:53-12:59.
> Its own checks: `npm run verify:logic` green (576 unit tests), the 3 tests of `backdrop.spec.ts` green.
> Result: 0 P1, 3 P2, 1 P3. The findings are Codex's, not yet verified by anyone else. The fixer verifies each one, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | A parent tile stays on top of its finer tiles. Coming from 30 km to 9 km west of Rainier, `11/329/721` is split but only half of it needs fine tiles; `selectRemovableTiles` waits for all of it, so the parent covers lower fine terrain. Shown with a mock DEM in the new area outside the box. Remove the parent when the needed children are ready, and let the far terrain take the rest. The present test works the visibility out and never runs the switch. | `src/engine/scenery/open-data.ts:723-725` | fixed (`open-data-terrain.test.ts`, `scenery-lod-swap.test.ts`) |
| 2 | P2 | A missing or broken DEM (`terrain/12/659/1442.png`) flattens the slope to 0 m: the coarse terrain is hidden because a tile was built, not because it has heights, now also outside the site's border. Fill from a lower zoom, or hide the coarse terrain only behind valid heights. Same cause as PR #16 finding 3. | `src/engine/scenery/open-data.ts:760-764` | fixed (`open-data-terrain.test.ts`, `scenery-lod-swap.test.ts`) |
| 3 | P2 | Valley mist is drawn over far ridges. From about 3,100 m above Camp Muir looking east-south-east, a ridge 42 km away should hide three layers of mist behind it; `clearDepth()` has removed its depth. Let real terrain win, but keep depth for the mist where the far sheet is what one sees (`docs/Tasks.md:1516`). | `src/engine/scenery/backdrop-layer.ts:108-109` | fixed (`backdrop-swap.test.ts`, `backdrop.spec.ts`) |
| 4 | P3 | With a manifest without z10, `farZ` falls back to z8 and its 40 cells per side do not line up with 16 z12 tiles: at the west side of `12/659/1442` half a cell of coarse terrain is missing. Choose the number of cells by `farZoom`, or split the cells at the border. | `src/engine/scenery/far.ts:291-294` | fixed (`open-data-terrain.test.ts`, `scenery-lod-swap.test.ts`) |
