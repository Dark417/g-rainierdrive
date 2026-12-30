# Codex Review PR27 2026-12-29 Round 3

- PR: #27 `gemini/p10-f12-frames` (P10-F12), head `a48bc2f`, base `origin/main`. Third round, after the fixes of round 2 (`ee96e9e`, `ecf7698`).
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run, frame cost not measured).
- Raw output: `reports/review/raw/Codex Review PR27 2026-12-29 Round 3.txt`.
- Verdict: 1 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Hot loop: on hardware WebGL or `?light=full`, `render()` calls `syncShadows(scene)` every frame. `__shadowTagged` only skips the assignment; the traversal still visits every node, invisible subtrees too, and also when rain or fog turns the sun shadow off. 10,000 nodes at 60 fps = 600,000 extra visits a second with nothing new. Set shadow flags when a mesh is added, and let streamed scenery register only its new subtree (`AGENTS.md` section 10, Runtime). | `src/engine/render/view.ts:702` | open |
