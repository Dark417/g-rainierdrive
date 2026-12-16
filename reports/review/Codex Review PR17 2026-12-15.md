# Codex Review PR17 2026-12-15

> Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`) on the PC, 2026-12-15 18:26-18:28, head e0a3dd3, base 8d6c0a7.
> Its own checks: `npm run verify:logic` green, 467 unit tests. Browser tests not run.
> Result: 0 P1, 2 P2. The findings are Codex's, not yet verified by anyone else. The fixer verifies each one, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Use the camera's real height for the elevation angle of a far ridge. `wall()` takes the angle from the vertex's altitude, as if the camera stood at sea level. Repro with the ridge data of the new test: camera at `x=21300, z=-18400, y=1300`, the middle of the joint is only about 0.40° above its ends, the code gets 0.70° and cuts the ridge, so joints under the 0.5° limit of `docs/decisions.md` are cut too. The caller already passes `eye.y`: subtract it, and cover this branch with a non-zero height. | `src/engine/scenery/backdrop-layer.ts:137` | fixed: confirmed (test red first); the eye's height is subtracted, `update` takes an optional `y` |
| 2 | P2 | Refresh the joints when the camera crosses the wall limit. `wall()` runs again only after the camera has moved 500 m since the last update, so whether a ridge is joined at one viewpoint depends on the way there. Repro with the new test's data: from `(5000, -40000)` to `(4600, -40000)` the angle goes from about 0.47° to 0.78° and the straight join stays, while starting at the end point cuts it. A player who stops there keeps the false wall. Separate the choice of joints from the 500 m terrain refresh, and update it when the 0.5° limit is crossed. | `src/engine/scenery/backdrop-layer.ts:144` | fixed: confirmed (test red first); the joins that can be walls are looked at every frame (0.02 ms), the heights and the region still every 500 m |
