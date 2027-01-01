# Codex Review PR31 2027-01-01

- PR: #31, branch `claude/p15-f1-stalls`, head `fcc52e4`, base `origin/main`.
- Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`), PC review job, 2027-01-01 01:30. Static review; the test suite was not run.
- Result: 0 P1, 0 P2, 1 P3. Label: `reviewed`.
- Raw output: `reports/review/raw/Codex Review PR31 2027-01-01.txt`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P3 | `createRoadPaintLayer` frees only the geometry it replaces; the last geometry batch and its `MeshLambertMaterial` are never disposed (`view.dispose()` does not walk them). Rebuilding the city scene leaks GPU memory. Add `RoadPaintLayer.dispose()` and call it next to `lampLayer`. | `src/games/rainier-drive/city-scene.ts:644-646` | fixed: confirmed in the code; `RoadPaintLayer.dispose()` frees both geometries and both materials, called in the scene's `dispose`; `tests/unit/road-paint-dispose.test.ts` (red first) |
