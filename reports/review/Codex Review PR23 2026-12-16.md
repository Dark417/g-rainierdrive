# Codex Review PR23 2026-12-16

> Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`) on the PC, 2026-12-16 15:25-15:32: head aabe806, base 58dbf30.
> Its own checks: typecheck green, 607/607 unit tests, 11 targeted Chromium tests green; none of them covers the cases below.
> Limit: Codex reports that its own independent second pass did not finish (usage limit).
> Result: 0 P1, 2 P2, 1 P3. The findings are Codex's; no one else has reproduced them yet. The fixer verifies each one, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | While fine terrain loads, the height of the coarse terrain on screen is not used. `coarseHeightAt()` returns `null` as soon as the fine tile is in `desiredKeys`, even when it is not loaded and the coarse terrain is still drawn. With no flat-ground mesh there, `floorAt()` falls back to the height of the nearest road; where the road is lower than the slope, the paraglider can fly into the slope one sees. Keep the height of the visible coarse terrain until the fine tile really replaces it (`docs/Design Doc.md:439-440`). | `src/engine/scenery/open-data.ts:828-831` | open |
| 2 | P2 | A motorway shoulder can be missing on one side. `edgesNear()` indexes centre lines, but the query reaches only 1 m around the white line. With the centre line close to a border of the 200 m grid, the line and its whole query box can lie in the next cell: no shoulder, and the white line is not moved in. Codex confirmed it with a ramp at `x = 199.5 m`, 5.5 m wide: shoulder on the west side, none on the east. Widen the query by the largest half width of the candidate roads and keep the exact distance check (`docs/Tasks.md:1353`). | `src/games/rainier-drive/sidewalk.ts:120` | open |
| 3 | P3 | The fast path of `splitStrip()` can give a strip the wrong material. It widens the triangles' box by one sidewalk width only, not by half the roadway. When a wide road's centre line and its outer sidewalk lie on two sides of a grid border, the query can miss the real road and find a country road in the same cell: the sidewalk with a curb becomes asphalt, and `rise()` is not asked. Codex reproduced it with a road 21 m wide. Count half the roadway in the query before using the one-material path (`docs/decisions.md:8`). | `src/games/rainier-drive/sidewalk.ts:73-74` | open |
