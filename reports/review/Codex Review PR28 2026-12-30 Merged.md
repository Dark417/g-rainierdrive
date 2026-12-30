# Codex Review PR28 2026-12-30 Merged

- PR: #28 `codex/p10-f1-areas` (P10-F1), merged as `09539f3` without a PC review (label `review-pending`).
- Range: `codex review --base 205d81f` (`09539f3^1`) on the merge commit, on the PC, static review (no tests run).
- Raw output: `reports/review/raw/Codex Review PR28 2026-12-30 Merged.txt` (PC only, git-ignored).
- Verdict: 0 P1, 1 P2.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | The cap of 400 building collision boxes applies per 2 km road chunk, but the sort by footprint area runs only inside one building cell's callback (`buildingBoxesByChunk`). When a chunk's buildings come from several asynchronously loaded cells and the total is over 400, the cells loaded first win and larger buildings from later cells are dropped, so which buildings the car passes through depends on load order; `docs/decisions.md:8` says largest area first. Merge the old and new boxes, sort by footprint area, then keep the first 400. | `src/games/rainier-drive/city-scene.ts:518-519` | fixed in 308fcc3 on `claude/p10-f3-eval` (PR #30): confirmed in the code (append, then cut at 400, no sort); `mergeChunkBoxes` merges, sorts by plan area, keeps 400; test `tests/unit/building-boxes-merge.test.ts` red first |