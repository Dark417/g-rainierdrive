# Codex Review PR32 2027-01-01

- PR: #32, branch `gemini/p10-f10-rails`, head `6127f2f`, base `origin/main`.
- Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`), PC review job, 2027-01-01 01:30. Static review; the test suite was not run.
- Result: 0 P1, 2 P2. Label: `needs-fixes`.
- Raw output: `reports/review/raw/Codex Review PR32 2027-01-01.txt`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | `selectRoadside` keeps an OSM guard rail only when a vertex is within 45 m of the route: a straight rail with both ends outside but its middle inside the corridor is dropped, while `createBarrierFinder` turns `barrierRule` off in the corridor, so that rail is missing. Filter by the shortest segment-to-route distance; add a test with both ends out, middle in. | `tools/lib/roadside-select.ts:287-291` | fixed `17943cb` |
| 2 | P2 | One vertex in the corridor keeps the whole way, and `osmPiecesOf` draws every piece without checking `osm.covered`; where the rail runs on past 45 m (e.g. along a ramp) the rule rails are back too, so both sources draw there. Filter OSM pieces with the same midpoint test as rule rails, so each side of the corridor edge uses one source. | `src/engine/scenery/guard-rails.ts:117-119` | fixed `fc21530` |
