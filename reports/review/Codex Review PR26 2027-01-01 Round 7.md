# Codex Review PR26 2027-01-01 Round 7

- PR: #26 `claude/p13-plan`, head `74c31e9`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr26-20270101-r7.txt` (git-ignored, on the PC only).
- Verdict: 0 P1, 1 P2, 1 P3 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Road paint must not cast shadows. `view.attach()` calls `tagShadows()`, and the two opaque `MeshLambertMaterial` meshes have no `userData.__noCastShadow`, so they cast shadows. With shadows on, markings 5 cm above the road give visibly offset dark stripes in low sun, and the paint of all 9 squares around the player joins the shadow pass. Set `__noCastShadow` on both meshes before attach, so the paint only receives shadows, as `src/engine/render/shadows.ts` expects of road decals. | `src/engine/scenery/road-paint-layer.ts:30-33` | fixed (this commit, `Fix #26: road paint casts no shadow`): confirmed in the code and with a red test first (`tests/unit/road-paint-shadow.test.ts`: after `tagShadows`, what `view.attach()` runs, both meshes had `castShadow` true). Both meshes now carry `userData.__noCastShadow` from creation, so they receive shadows and cast none. |
| 2 | P3 | Free the road paint resources when the city scene is disposed. `update()` frees only replaced geometry; the last two geometries and the two materials have no release path. `city-scene.ts` `dispose()` cleans the other layers, but `RoadPaintLayer` has no `dispose()` and `view.attach()` does not take ownership, so creating and destroying the city scene repeatedly leaks GPU resources. Add `dispose()` to the layer and call it on scene dispose. | `src/engine/scenery/road-paint-layer.ts:97-99` | open |
