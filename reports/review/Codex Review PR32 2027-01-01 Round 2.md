# Codex Review PR32 2027-01-01 Round 2

- PR: #32 `gemini/p10-f10-rails`, head `b8fad42`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr32-20270101-r2.txt` (git-ignored, on the PC only).
- Verdict: 0 P1, 2 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Select land-use polygons by the distance of their edges to the route, not of their vertices. A long straight lake shore 30 m from the route, parallel to it, with both end vertices more than 120 m past the route's ends, fails the vertex check, and no route point lies inside the lake, so the whole `water` polygon is dropped; `forestDensity` falls back to the area rule and may plant trees on the lake. Use the same `grid.segDistToRoute` check as the barriers for every edge of the ring, and keep the check for a route enclosed by the polygon. | `tools/lib/roadside-select.ts:355-359` | open |
| 2 | P2 | Barrier selection and the runtime coverage test must use the same route. `selectRoadside` filters barriers against the raw route, but `createOsmBarriers` decides where to switch off the rule rails with the `routeSpine` simplified at 15 m. Where a bend is straightened by 10 m, a parallel rail on the inside 50 m from the raw route and 40 m from the simplified one is dropped at extraction while the rule rail there is switched off at runtime. Build the barrier index from the route written to the JSON (or keep the raw route for both sides); add a bend edge test. | `tools/lib/roadside-select.ts:323-325` | open |