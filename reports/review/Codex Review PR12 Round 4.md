# Codex Review PR12 Round 4

> Reviewer: Codex CLI (`codex review --base 5285502`) on the PC, 2026-12-14 16:02–16:05. Its own `npm run verify:logic`: 340/340; e2e not run. Gemini quota still out.
> Result: 0 P1, 2 P2, 1 P3. Not clean: PR #12 stays unmerged. The fixer marks each finding: fixed, rejected with the reason, or needs the user.

## Index

- [1. Findings](#1-findings)

---

## 1. Findings

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | `regionMesh()` only checks roads registered to the current chunk, but the registration bound grows by half the road width + 4 m while a sharp-turn miter can reach twice the half width. Repro: a 21 m wide sharp turn, centre line 16 m from the boundary: the neighbour's road triangles reach into this chunk but `overlap` is empty; without terrain tiles the new path puts the ground at 19.5 m (old path -0.5 m), hiding the low road. Make the registration bound cover the largest miter; add a sharp-turn regression test that builds no neighbour chunk. | `src/engine/world/corridor.ts:1496-1499` | fixed (Claude Code cloud, 2026-12-14): edges are filed with `2 x halfOf(i) + 4` (the largest miter `section` allows); regression test in `tests/unit/corridor-layers.test.ts` (21 m road, 120° turn 16 m from the seam, only region (0, 0) built) red before the fix |
| 2 | P2 | The 11 new P10 tasks have no `phase` field; `scripts/autorun.ps1` selects by `$_.phase -eq $Phase`, so `-Phase P10` matches 0 tasks and the runner skips implementation. Set `"phase": "P10"` on every P10 entry (format: `docs/Dev Loop.md` 172-189). | `.agents/state/tasks.json:1332-1336` | fixed (Claude Code cloud, 2026-12-14): `"phase"` added to all 11 P10 tasks and the 5 P9 tasks (same gap); every task now has a phase |
| 3 | P3 | Replay snapshot check uses `Array.every()`, which skips holes: a sparse `visualSize` or `plan` passes (NaN at render, holes reach vehicle logic). Check every index of both arrays. | `src/engine/traffic/snapshot-check.ts:28-31` | fixed (Claude Code cloud, 2026-12-14): `all()` checks every index, a hole fails; `tests/unit/snapshot-check.test.ts` red before the fix |
