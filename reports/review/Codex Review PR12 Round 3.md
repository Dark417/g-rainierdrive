# Codex Review PR12 Round 3

> Reviewer: Codex CLI (`codex review --base d0a61ec`) on the PC, 2026-12-14 01:15–01:18. Range `d0a61ec..9aa3d4f` of `antigravity/p9-all-roads-9.1`. Its own `npm run verify:logic`: 338/338.
> Result: 0 P1, 4 P2, 1 P3. Not clean: PR #12 stays unmerged. The fixer marks each finding: fixed, rejected with the reason, or needs the user.

## Index

- [1. Findings](#1-findings)

---

## 1. Findings

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | The plain ground's first `build()` calls `chunks.get()` for neighbour regions and builds their full road mesh, walls and colliders synchronously, though they should load later. Measured about 1.1 s extra at the Seattle start (7 neighbour regions with roads). Index the cross-boundary road triangles separately; the ground queries only those, no full region build. | `src/games/rainier-drive/city-scene.ts:170-175` | fixed: the region build also files overlapping triangles from neighbour squares (`overlap`); the ground uses them and builds no neighbour region (cloud: 7 neighbour builds 1.55 s → 0); unit test: only the own region is built, ground equals the 8-neighbour ground within 1 mm |
| 2 | P2 | Replay snapshot check still passes an NPC entry with a valid `position` but no `visualSize` or `plan`; `replay()` then moves the player car and clears the NPC list before `copyNpc()` throws. Validate every field restore and simulation read, for vehicles and pedestrians, before `spawn()`; add a regression test with a valid outer shape and a broken inner entry. | `src/engine/core/debug.ts:351-355` | fixed: full per-car and per-pedestrian check (`snapshot-check.ts`) runs before `spawn()` and inside `restore()`; regression test with 6 broken inner entries on a real city snapshot (pose and NPC lists unchanged); it failed without the fix |
| 3 | P2 | P9-5 is marked passed (board 89/89) while `fps.spec` still fails, so `npm run verify` did not pass. SwiftShader explains why, but is not a pass: keep P9-5 `blocked` (needs a GPU run on the PC) until it passes. | `.agents/state/tasks.json:1320-1322` | fixed: P9-5 back to `blocked`, passes false, note names the PC GPU run; board 88/89 |
| 4 | P2 | `npm run playtest:browser` reports PASS and says legibility was checked by eye even when no sign sprite is drawn. Until a person records the screenshot review, list legibility under `Not tested`. | `tools/playtest/browser-report.ts:154` | fixed: the report no longer says legibility was checked; `Not tested` always lists sign legibility until a person reviews the shots; unit test asserts it |
| 5 | P3 | The cross-chunk ground test passes even if it samples no cross-boundary triangle (`worst` stays `-Infinity`). Use a fixed cross-boundary triangle fixture, or assert the sample count is above zero. | `tests/unit/ground.test.ts:62-67` | fixed: the test counts its samples and asserts more than 0 |
