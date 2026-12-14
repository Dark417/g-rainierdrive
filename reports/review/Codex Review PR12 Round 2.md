# Codex Review PR12 Round 2

> PR #12, the fixes since round 1. Reviewer: Codex CLI on the PC, 2026-12-13 22:56, `aa88a0b..1aae24f`. Gemini: quota out until about 2026-12-17. A GitHub `@codex review` was also requested on the PR.
> Status of every finding: **unverified**. The fixer verifies each one first, then marks it `✅ fixed <commit>`, `❌ rejected: <reason>` or `🟡 needs user: <decision card>`. Commits: `Fix #12: <finding>`.

## Index

- [Summary](#summary)
- [Findings](#findings)

## Summary

| P1 | P2 | P3 |
|---|---|---|
| 1 | 4 | 1 |

## Findings

- [P1] 让 P9 耐力测试从实际路线起点出发 — tests/acceptance/P9/all-roads.acceptance.test.ts:94-99
  车辆仍被放到离起点约 30 m、隔着墙的另一条路上，216,000 tick 只开了 831.94 m。按已批准的处理方式（卡 "P9 endurance spawn" = A）从 `routePts[0]` 生成出生位姿，保留 tick 数和阈值。
  - ✅ fixed in `Fix #12: P9 endurance spawns at the route start (card A)`: the spawn line only; `npx vitest run tests/acceptance/P9/all-roads.acceptance.test.ts -t endurance` → green (> 30 km, chunks < 40, heap < 250 MB).

- [P2] 用有限值插值远景道路距离 — src/engine/scenery/far.ts:77-79
  距离场边缘的插值混用有限距离和 `Infinity`，`a + (b - a) * t` 得到 `NaN`；在 WA/OR 路网的远景范围内采样遇到 1,172 个 `NaN`，造成远景缺面。用有限的 `ROAD_BLEND_END_M` 代替缺失样本。
  - ✅ fixed in `Fix #12: far road distance: no NaN at the field edge`: reproduced (11,565 NaN samples in a unit sweep), missing centres now count as `ROAD_BLEND_END_M`; Infinity stays when all four are missing. Regression test in `tests/unit/far-curvature.test.ts`.

- [P2] 让单色地面采样跨 chunk 的道路三角形 — src/games/rainier-drive/ground.ts:30-33
  道路三角形按重心归入 chunk，单色地面只采样本 chunk 的三角形；在 `47.56497, -122.32264` 路面高 6.56 m，地面高 7.60 m，路被地面盖住。为每块地面采样所有与其范围相交的道路三角形。
  - ✅ fixed in `Fix #12: plain ground samples road triangles of the neighbouring chunks`: reproduced (ground 1.35 m above the road at that point), add-only `neighbours` parameter; regression test in `tests/unit/ground.test.ts`. Cost: the 5 x 5 window may build up to 7 x 7 regions (row in `docs/decisions.md`).

- [P2] 保留道路 chunk 索引的 ReadonlyMap 语义 — src/engine/world/chunks.ts:72-82
  `LazyChunks` 只改写了 `get()` 和 `has()`；`has(key)` 为真时 `size` 仍为 0，遍历没有条目。保留完整的 `ReadonlyMap` 行为，或另加延迟查询接口；不要改变现有接口语义（接口只增不改）。
  - ✅ fixed in `Fix #12: lazy road chunk index keeps full ReadonlyMap behaviour`: reproduced (`has` true, `size` 0); `LazyChunks` now implements `ReadonlyMap` itself: `has`/`size` from the keys with road (no build), iteration builds lazily, a region that builds empty is dropped. Test in `tests/unit/chunks.test.ts`.

- [P2] 让浏览器试玩验证截图里的路牌确实可读 — tools/playtest/browser.ts:346-350
  `__rd.signs().street` 来自车辆周围 250 m 的道路数据，不看实际绘制的 sprite、视野或字号。让 checkpoint 检查画面中的路牌和投影字号，或把可读性明确留给截图审核。
  - ✅ fixed in `Fix #12: browser play-test: sign check is data-only, legibility left to screenshot review`: confirmed in code (`signs()` reads road data within 250 m). Took the second option: the check, its finding text and the report column now say "sign names in the road data", and Report.md says legibility is checked on the screenshots by eye. Not done: a projected-size check of drawn sprites (would need a new `__rd` hook; a P10 candidate).

- [P3] 在移动车辆前验证 replay 的交通快照 — src/engine/core/debug.ts:348-349
  `traffic` 是 `{}` 或缺 `pedestrians` 时，代码先移动车辆再在恢复交通时抛错。先验证整个快照，再执行 `spawn()` 和恢复；继续接受不含 `traffic` 的旧文件。
  - ✅ fixed in `Fix #12: replay checks the whole traffic snapshot before the car moves`: reproduced with a stub scene (a string or `{}` snapshot reached `spawn()`); `__rd.replay` now checks `vehicles` and `pedestrians` (finite rng/nextId/spawnCooldown, lists with finite positions) before `spawn()`; files without `traffic` still replay. Test in `tests/unit/replay-traffic.test.ts`.
