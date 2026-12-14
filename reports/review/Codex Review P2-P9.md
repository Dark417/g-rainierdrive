# Codex Review P2-P9

> PR #12 (stacked chain P2-P9). Reviewer: Codex CLI, one run per phase range, 2026-12-12 23:35 to 12-13 00:35.
> Gemini (agy) failed on every range: quota reached, resets about 2026-12-17. GitHub Codex review also commented on PR #12.
> Status of every finding: **unverified**. The fixer verifies each one first (AGENTS.md, Review findings).

## Index

- [Summary](#summary)
- [How to work this list](#how-to-work-this-list)
- [Findings by phase](#p2)

## Summary

| Phase | Range | P1 | P2 | P3 |
|---|---|---|---|---|
| P2 | main..8142f5a | 2 | 12 | 1 |
| P3 | 8142f5a..d2f759a | 0 | 5 | 3 |
| P4 | d2f759a..bfa4f6e | 0 | 6 | 0 |
| P5 | bfa4f6e..193dadf | 0 | 2 | 4 |
| P6 | 193dadf..19398df | 1 | 4 | 2 |
| P7 | 19398df..7d035cc | 3 | 6 | 4 |
| P8 | 7d035cc..4911db5 | 1 | 7 | 1 |
| P9 | 4911db5..70d1cd4 | 2 | 7 | 3 |
| **All** | | **9** | **49** | **18** |

- Codex severity: P1 = must fix before merge; P2 = fix in this pull request unless it needs a user decision; P3 = fix or log as a task.
- Line numbers point at the phase's last commit; code may have moved since. Find by symbol.

## How to work this list

1. Work top-down: all P1 first, then P2, then P3.
2. Per finding: reproduce it or confirm it in the code. Mark it here: `✅ fixed <commit>`, `❌ rejected: <reason>`, or `🟡 needs user: <decision card>`.
3. One commit per finding (or per tight group): `Fix #12: <finding>`, with a Progress entry.
4. When every P1 and P2 is marked: run typecheck, unit, acceptance and `playtest:browser`; then label the pull request `needs-review` again.
## P2


- [P1] 修复 Windows 上 browser playtest 的 server 启动 — tools/playtest/browser.ts:87-92
  **Status: ✅ fixed — commit "Fix #12: browser playtest starts Vite with node, not npx.cmd". Confirmed in code (Node refuses to spawn .cmd without a shell); not reproducible on Linux, Linux start path re-run pending in the final playtest:browser.**
  在 Windows 上，如果目标端口还没有 dev server，`spawn('npx.cmd', ...)` 会直接抛出 `EINVAL`，七张截图和三次试驾都不会执行。已在本机运行 `npm run playtest:browser` 复现。用 `process.execPath` 启动 Vite 的 JavaScript CLI，使该命令可以独立运行（[AGENTS.md:74](AGENTS.md#L74)）。

- [P1] 按正确方向上传航拍 ImageBitmap — src/engine/scenery/open-data.ts:365-367
  **Status: ✅ fixed — commit "Fix #12: decode imagery bitmaps flipped so north is up". Confirmed in code: three.js does not apply flipY to ImageBitmap while UVs and the parent crop assume north = v 1. Not checked on a real cache (none in the cloud session).**
  有缓存时，地形网格用 `1 - v` 把北边映射到纹理顶部，但 Three.js 不会对 `ImageBitmap` 应用默认的 `Texture.flipY`。结果是每块航拍图都南北倒置，街道和海岸线对不上地形，父瓦片裁剪也会选错南北象限。创建 imagery bitmap 时显式指定 `imageOrientation: 'flipY'`，并用一张南北颜色不同的瓦片验证方向和裁剪（[docs/Tasks.md:821–825](docs/Tasks.md#L821-L825)）。

- [P2] 让启动器真正续传失败的景色下载 — start.cmd:18-23
  **Status: ✅ fixed — commit "Fix #12: start.cmd resumes a failed scenery download". Confirmed in code (the manifest is written before the failing exit; `start.cmd` only checked for the manifest). `fetch-scenery.ts` now leaves `data/cache/incomplete.txt` on a failed run and removes it on success; `start.cmd` fetches again while it exists. Not run on Windows or against the network here.**
  首次下载缺失超过 2% 时，下载器先写 `manifest.json` 再退出失败。`start.cmd` 虽然提示重新运行可以续传，第二次却看到 manifest 就直接启动，缺失资源完全没有重试。请区分可供诊断的部分 manifest 和已达到可用阈值的缓存，让失败后重启确实续传（[docs/Tasks.md:812–813](docs/Tasks.md#L812-L813)）。

- [P2] 经纬度传送不要把未知海拔当作 0 米 — src/engine/world/roadgraph.ts:303-305
  **Status: ✅ fixed — commit "Fix #12: lat/lon teleports pick the road by plan distance". Reproduced with the review example (West Seattle Bridge point landed over 10 m away on the lower road). Add-only `{ planar: true }` option on `graph.nearestEdge` and `corridor.nearestValidPose`; used by `__rd.teleport(lat/lon)`, the teleport menu fallback, place search, ferries and the city scene safe poses. Resets of a real car still use height. Test: `tests/unit/teleport-planar.test.ts`.**
  `teleport({lat, lon})` 经 `toLocal` 得到的 `y = 0` 只是占位值；现在 `nearestEdge` 却把它当作海拔，让更低但更远的道路胜出。用仓库数据复核，West Seattle Bridge 上的 `47.5712598, -122.3248052` 会被放到约 14 米外、更低的道路。请让无海拔的传送按平面距离选路，再从所选路面取出生高度；保留按高度区分桥上桥下的实际车身复位（[docs/Design Doc.md:526–528](docs/Design%20Doc.md#L526-L528)）。

- [P2] 回收离开视野的瓦片纹理和解码缓冲 — src/engine/scenery/open-data.ts:422-426
  **Status: ✅ fixed — commit "Fix #12: scenery tile textures and decoded DEM are bounded and released". Verified in code: `demCache`/`texCache` were unbounded maps and `disposeTile` freed only geometry and material. Now a ref-counted LRU (`createRefCache`; 192 DEM, 96 textures) disposes the texture and closes its bitmap after the last tile leaves; crop clones are disposed with their tile; far-mountain loads are pinned. Unit test scenery-cache.test.ts covers the cache; the wiring inside the scenery needs a browser run with a GPU (not available in the cloud session).**
  有缓存时，长途驾驶会不断积累已访问瓦片的 `ImageBitmap`、GPU texture 和解码后的 DEM。瓦片退出时只释放 geometry 和 material，原纹理仍在缓存里，父图裁剪产生的 texture clone 也没有释放。请给解码缓存设上限，在最后一个使用者离开后释放共享纹理和 bitmap，并释放不再使用的裁剪 clone（[docs/Tasks.md:824](docs/Tasks.md#L824)）。

- [P2] 在替换瓦片就绪前保留旧 LOD — src/engine/scenery/open-data.ts:560-567
  **Status: ✅ fixed — commit "Fix #12: an old terrain LOD stays until its replacement tiles are built". Verified in code: `update()` disposed every active tile outside `desiredKeys` at once while replacements load asynchronously, two builds per frame. New `selectRemovableTiles` keeps an old tile until a built ancestor or built descendants cover its whole area; tiles that left the view go at once; a kept tile gets polygon offset so the new one wins the depth test. Unit test scenery-lod-swap.test.ts. Not checked in a real browser (no GPU in the cloud session); an old tile whose replacement never loads (file missing from the cache) stays.**
  开车跨过 LOD 阈值时，旧瓦片只要不在 `desiredKeys` 里就会立即移除，但替换瓦片还要异步加载，而且每帧最多只建两块。即使资源已在内存，一个父瓦片换成四个子瓦片时也能出现短暂的地形缺口。请保留旧瓦片，直到新瓦片能覆盖同一区域再交换（[docs/Requirements.md:95](docs/Requirements.md#L95)）。

- [P2] 让地形裙边朝外以遮住 LOD 接缝 — src/engine/scenery/open-data.ts:174-177
  **Status: ✅ fixed — commit "Fix #12: terrain skirts face out of the tile". Confirmed by working out the winding (all four fronts faced the tile interior; the material is front-side only). New test `tests/unit/scenery-skirt.test.ts`. Not looked at in a browser with a real cache.**
  四条裙边的三角形绕序都让正面朝向瓦片内部。例如北侧正面朝 `+z`，而北侧外部在 `-z`。因此即使相邻瓦片都已加载，从较低瓦片看向较高瓦片时，默认背面剔除也会把应该盖住接缝的裙边去掉。请反转裙边绕序，并用相邻瓦片高度不一致的场景验证（[docs/Tasks.md:825](docs/Tasks.md#L825)）。

- [P2] 用实际游戏渲染帧评估 frame budget — tools/playtest/browser.ts:189-197
  **Status: ✅ fixed — commit "Fix #12: browser playtest measures real render frames (uncapped)". Confirmed in code (independent rAF sampling under the 30 fps cap; gaps over 2 s dropped). The playtest now loads `?scene=city&fps=0`, where the game renders on every animation frame, and keeps stalls in the sample. Not verifiable on a GPU here (software renderer = skipped); needs one run on the RTX 3080.**
  在 60 Hz 浏览器里，游戏按默认 30 fps 出图时，独立的 `requestAnimationFrame` 采样仍可报告约 16.7 ms，虽然游戏实际每约 33.3 ms 才出一帧。采样还丢弃了超过 2 秒的停顿。硬件 playtest 因此可能给没有达到预算的渲染判 PASS。请从游戏实际 render 路径采样，并在测量时明确处理帧率上限和停顿（[docs/Design Doc.md:752](docs/Design%20Doc.md#L752)）。

- [P2] 不要把上次 browser FAIL 当作 headless FAIL — tools/playtest/browser-report.ts:98-101
  **Status: ✅ fixed — commit "Fix #12: browser playtest merges only into a headless result of the same commit". Reproduced with the merge functions (new unit test): a summary with no scenarios and a `browser` block, and a report with the browser-only header, are now rebuilt instead of merged.**
  一次仅运行 browser 的 playtest 失败后，用 `RD_PLAYTEST_RUN` 在同一目录成功重跑，旧 summary 没有 headless 场景，代码就把上次的综合 `FAIL` 当作 headless 失败。Markdown 也会把旧的 browser `F1` 识别为 headless finding。已用合并函数复现：新 browser 结果全部通过，两个文件仍为 `FAIL`，命令也会退出 1。请只保留真正的 headless 结果，并用本次 browser 结果重新计算 verdict（[AGENTS.md:74](AGENTS.md#L74)）。

- [P2] 只合并同一 commit 的 playtest 结果 — tools/playtest/browser.ts:58-63
  **Status: ✅ fixed — commit "Fix #12: browser playtest merges only into a headless result of the same commit". Confirmed in code. `resolveRunDir` reuses a recent run only when its `summary.json` has the current commit; an explicit `RD_PLAYTEST_RUN` of another commit stops with an error. Phase is not compared: `headless.ts` says P2 and `browser.ts` says P8, so a phase check would block every merge.**
  如果先跑 headless playtest，再提交修复或切换 commit，并在 15 分钟内跑 browser playtest，目录选择只看时间和 `shots/` 是否存在。新的截图和试驾结果会并入旧 commit 的报告，沿用旧 commit 标识和 headless verdict。请在合并前校验 `summary.json` 的 commit 和 phase；不匹配时为当前结果另开一轮。

- [P2] 先拼接 OSM multipolygon 再生成建筑轮廓 — tools/fetch-scenery.ts:216-223
  **Status: ✅ fixed — commit "Fix #12: OSM building relations are stitched into rings before outlines are built". Verified in code: each member way was treated as a closed ring and only the first outer kept. New `tools/lib/multipolygon.ts` joins ways by endpoints, assigns inners to their outer, keeps every outer; unit test multipolygon.test.ts. Cached cells keep the old shapes until `npm run fetch:scenery` re-downloads them (Overpass not reachable from the cloud session).**
  当一个 OSM building relation 的外环或内环由多条 member way 拼成时，下载器把每段当作独立闭合轮廓，还只保留第一个 outer。这样会画出沿错误对角线封口的建筑、丢掉部分楼体，或把不完整的内环当成庭院。请先按端点连接出完整环，再把内环分配给对应的外环，保留每个外环（[docs/Tasks.md:811](docs/Tasks.md#L811)）。

- [P2] 为 city 违规录下实际出生点和初速度 — tools/playtest/scenarios.ts:193-194
  **Status: ✅ fixed — commit "Fix #12: hand-driven scenario replays start at the real spawn pose and speed". Verified in code: `driven()` recorded the scene default pose before `body` ran. Now a `spawn()` or `reset()` inside the scenario restarts the recording there (pose, `speed`, inputs), so the replay holds the failing sub-run only; `Recording.speed` is the field `__rd.replay` already reads. Violation ticks stay counted from the start of the whole scenario.**
  新加的 city 撞墙、桥下行驶及复位场景会在 `driven` 开始录制后调用 `spawn`，有的还会调用 `reset`。返回的 replay 却只有场景默认出生点和输入；例如一次 25 m/s 的撞墙失败会从 Space Needle 静止重播，无法重现原问题。请从失败子场景的实际 pose 和初速度起录，并记录之后影响回放的复位事件（[docs/Design Doc.md:784–798](docs/Design%20Doc.md#L784-L798)）。

- [P2] 要求桥下试驾走完交叉点之后的路段 — tools/playtest/scenarios.ts:603-607
  **Status: ✅ fixed — commit "Fix #12: underpass playtest must finish its 120 m route". Confirmed in code (a 900-tick timeout after the crossing still passed). The scenario now reports `progress` when the route is not finished; `city-underpasses` re-run headless: ok, 94,478 ticks, 0 violations.**
  车到达交叉点 4 米内就会把 `passed` 设为 true。如果它随后停住、始终没达到 99% 路线进度，900 tick 超时后却仍会通过。请同时检查到过交叉点和走完路线，避免漏报桥下卡车；该场景要验证的是前后各 60 米，不只是抵达交叉点（[docs/Tasks.md:798](docs/Tasks.md#L798)）。

- [P2] 让 P2 的走廊检查真正使用 0.5 米容差 — src/engine/testkit/invariants.ts:167-168
  **Status: ✅ fixed (user chose C) — commit "Fix #12: no-tunnel allows 0.5 m on the layered city corridor, as in-corridor does". `no-tunnel` keeps its id and its exact check on flat worlds; on a layered corridor it uses CORRIDOR_TOL (0.5 m). Tests in tests/unit/invariants.test.ts (0.3 m out: flat violates, layered passes; 0.7 m out: both rules violate on layered).**
  `INVARIANTS_P2` 保留了零容差的 `no-tunnel`，同时加入允许越界 0.5 米的 `in-corridor`。车身中心在同一层短暂越界 0.2 米时，后者会通过，但前者会让 `runHeadless` 立即停止，容差实际不起作用。请在 P2 用 `in-corridor` 替换旧边界检查，同时保留 P0/P1 的原有行为（[docs/Design Doc.md:745–748](docs/Design%20Doc.md#L745-L748)）。

- [P3] 为无缓存的 city 场景补上单色地面 — src/games/rainier-drive/city-scene.ts:153-158
  **Status: ✅ fixed — commit "Fix #12: city without terrain tiles gets a plain ground at road height". New `ground.ts`: each loaded road chunk gets a 50 m grid; each point takes the exact lowest road height of the cells around it (road triangles clipped per cell) minus 0.5 m, cells without road take their neighbours' mean, a 30 m skirt closes chunk seams. No collider. Built with `?tiles=off` at once, and when the scenery manifest is missing (no cache). Unit `tests/unit/ground.test.ts`: under every road vertex and triangle centre (≥ 0.5 m) in 3 city chunks; e2e `city.spec.ts` 5/5 green; screenshot checked.**
  使用 `?tiles=off` 时，`createFlatScenery` 不提供任何可见地面；缺少缓存时也只有海平面的水面，没有贴合道路高度的地面。两种模式里高处的路面都会像悬空一样。请为这两条 fallback 路径提供贴合路面高度的单色地面，不需要增加碰撞体（[docs/Tasks.md:829](docs/Tasks.md#L829)）。

## P3


- [P2] 将 Pike Place Market 模型移出可行驶路面 — src/games/rainier-drive/landmarks.ts:278-278
  **Status: ✅ fixed — commit "Fix #12: Pike Place Market model moved off the road". Reproduced on the loop data (130 of 493 sample points under the 28 m x 16 m roof were road surface). The model moved 28 m south-west to 47.60928, -122.34239, the nearest spot with no road under it. Test `tests/unit/landmark-clear.test.ts`. Not looked at in a browser.**
  在启用 scenery 的 `city` 场景中，Pike Place Market 的主体穿过了 `Pike Place` 的露天车道。用实际 `RoadGraph` 核对后，edge 915 的中心线连同车身高度都落进了主体盒子，车辆会直接驶入建筑模型。请调整模型的位置、朝向或尺寸，并检查模型是否与附近可行驶路面相交。

- [P2] 仅在车辆能驶离高速的位置生成出口牌 — src/games/rainier-drive/signs.ts:79-83
  **Status: ✅ fixed — commit "Fix #12: exit signs only where the mainline can enter the ramp". Confirmed in code (ramp direction was ignored). A node gets an exit sign only when a mainline edge arrives there and a ramp leaves from there (one-way respected). Synthetic test `tests/unit/signs-exit.test.ts`; the loop graph still has 90 exit signs. The 82-of-176 count of the review was not re-measured.**
  这里把主线与匝道相接的节点一律当成出口，忽略了单向匝道的方向。用实际 `cityWorld()` 数据检查，176 块出口牌中有 82 块设在匝道只能汇入主线的节点；例如 SR 518 的节点 `30358807` 会显示 `EXIT · SR 518`，但主线车辆无法驶入那条匝道。请按照 `RoadEdge.from`、`to` 和 `oneway` 判断是否存在从主线驶向匝道的合法路径，再生成出口牌。[P3-4](docs/Tasks.md#L969-L971) 要求标识的是高速出口。

- [P2] 让路牌在规定视距内可读 — src/engine/scenery/signs.ts:124-129
  **Status: ✅ fixed (user chose B) — commit "Fix #12: the nearest 4 signs ahead scale up so their text stays readable to 200 m". `aheadSignScales` picks the nearest 4 signs in front of the heading; `signScale` keeps the text row >= 10 px (720p, 60 deg FOV): a street sign at 200 m is about 8.2x, 34 m wide; unit test sign-scale.test.ts. The 10 px is arithmetic, not a measured render (no GPU in the cloud session); a scaled sign grows upward and floats above its real-size post.**
  路牌的尺寸固定，进入显示范围不等于能读到文字。以 720p、60° 垂直视野和距镜头约 200 m 的街名牌为例，4.2 m 宽的整块牌投影只有约 13 px，512 px 贴图上的 48 px 文字投影约为 1.2 px。请在接近时按投影尺寸缩放牌面或文字，并验证实际渲染的字号；[P3-4](docs/Tasks.md#L969-L971) 要求 200 m 内可见且可读。

- [P2] 让默认镜头在抵达时能看到地标名 — src/engine/scenery/labels.ts:80-87
  **Status: ✅ fixed (user chose A) — commit "Fix #12: a banner names the landmark when the car arrives". `#landmark-banner` shows the name on entering the label radius and fades after 3 s; pure `landmarkEntries` unit-tested (landmark-banner.test.ts); e2e in tests/e2e/city.spec.ts teleports to the Space Needle and sees "Space Needle", hidden with ui-hidden (passed in the subagent worktree, about 35 s). Look not checked on a GPU.**
  传送到 Space Needle 后，车辆已进入标签半径，但默认追车镜头仍看不到它：用实际 `city` 传送姿态投影，标签中心的纵向归一化坐标约为 `-3.45`，完全在画面外。`__rd.signs()` 仍会报告 `Space Needle`，因为它只检查距离，浏览器验收因此会放行。请调整抵达时的构图或提供画面内的标签，并验证实际投影；参见 [P3-5](docs/Tasks.md#L975-L977)。

- [P2] 大地图被隐藏后恢复滚轮镜头缩放 — src/shell.ts:163-165
  **Status: ✅ fixed — commit "Fix #12: wheel zooms the camera when the big map is hidden by U". Confirmed in code (the wheel handler looked only at `map.state().open`). The wheel is now taken by the map only while the UI is shown. No automated test added; e2e check pending.**
  在 `city` 或 `corridor` 先按 `M` 打开大地图，再按 `U` 隐藏 UI，地图虽然消失，`map.state().open` 仍为 `true`，因此滚轮无法缩放镜头。请在隐藏 UI 时关闭大地图，或只在地图实际可见时拦截滚轮。[P3-1](docs/Tasks.md#L951-L953) 的拦截条件是地图或菜单正在显示。

- [P3] 不要在 physics 场景显示无效的传送目的地 — src/games/rainier-drive/ui-controls.ts:118-126
  **Status: ✅ fixed — commit "Fix #12: menus offer only destinations the scene can reach; C restores hidden UI; menus fit small windows". `sceneHasTeleport` now says no when a scene has neither a safe pose for the id nor a lat/lon frame plus constraint; physics has neither, so its T menu is empty, T does nothing and the hint drops "T: Teleport". e2e `tests/e2e/cars.spec.ts` (physics scene).**
  `?scene=physics` 是 [AGENTS.md](AGENTS.md#L83) 支持的模式，但 `T` 在这里仍显示四个城市目的地。该场景只有 `center` 安全位置，也没有坐标转换和道路约束，所以四个选项都只会关闭菜单，车辆不会移动，也没有提示。请按当前场景可用的目的地生成菜单和按键提示，或者在没有可选目的地时禁用 `T`。

- [P3] 按 deltaMode 归一化滚轮输入 — src/shell.ts:165-167
  **Status: ✅ fixed — commit "Fix #12: wheel zoom converts line and page scroll to pixels". deltaMode 1 counts 100/3 px a line (3 lines = one 100 px notch), deltaMode 2 a page = window height; then the factor and the 0.25 cap apply. e2e `tests/e2e/p3-ui.spec.ts` dispatches a 3-line wheel event and expects the same zoom step as 100 px (the old code gave 0.36 %).**
  滚轮处理把 `deltaY` 一律当成像素。对于按行上报的滚轮，若每格上报 3 行，每格只会改变约 0.36% 的缩放倍率，从默认视角拉到最远要滚约 367 格。请根据 `WheelEvent.deltaMode` 转换单位，再应用缩放系数和单次上限。

- [P3] 在 P3 浏览器试玩中实际检查传送菜单和路牌 — tools/playtest/browser.ts:20-20
  **Status: ✅ fixed — commit "Fix #12: browser play-test teleports through the real T menu and checks signs and HUD". Space Needle, Pike Place, Stadiums and SeaTac are reached by pressing T and clicking the button; a menu that does not open, lacks the button or stays open is a failure, and so are no readable street sign (`__rd.signs().street`) and a HUD without the road name. Report table gains Via and Signs columns. Unit `tests/unit/playtest-browser.test.ts` 7/7; the real `npm run playtest:browser` run result is in the next Progress entry.**
  这次改动把报告标为 P3，却仍通过 `__rd.teleport()` 跳过传送菜单，报告也不检查路牌是否出现在画面里。因此即使菜单完全打不开或路牌没有渲染，试玩仍能给出 `PASS`。[P3-6](docs/Tasks.md#L979-L982) 明确要求检查四个传送点的可读路牌和 UI；请让试玩走实际交互路径，并把渲染检查失败计入报告。

## P4


- [P2] 回放时恢复 NPC 交通状态 — src/games/rainier-drive/city-scene.ts:235-238
  **Status: ✅ fixed (user chose A) — commit "Fix #12: F9 recordings carry the NPC traffic state and replay restores it". Test replay-traffic.test.ts: 2,400 recorded ticks from the Space Needle with traffic, JSON round-trip, replayed in a fresh scene: end position 0.0000 m off; the same recording without `traffic` still loads and ends 96 m off. Not checked: an F9 file from the browser; collision box slots are not in the snapshot; the recorder keeps one snapshot per buffered step (bounded, about 10 MB estimated, not measured).**
  在 `city` 场景回放时，`__rd.replay()` 只恢复玩家车辆，NPC 和碰撞盒仍从当前场景状态继续运行。我从 Space Needle 录制了 2,400 个 tick，再用同一个起点和同一组输入在原场景回放，两次终点相差约 368 m。这会让 F9 报告里的交通碰撞难以重现；应随 recording 保存并恢复起始交通状态，包括随机数状态和生成计时器。[Design Doc：F9 回放](docs/Design%20Doc.md#L840-L842)

- [P2] 跨道路边界保持跟车距离 — src/engine/traffic/vehicles.ts:325-334
  **Status: ✅ fixed — commit "Fix #12: NPCs keep their gap across edge joints". Reproduced on a synthetic graph (gap 4.45 m; a follower deleted mid-road) and on real data (Stadiums: 0.27 m centre distance before, 4.66 m after). Each NPC plans its next edges and looks for its leader along that plan (22 m). The exact 2107 / 2108 number of the review was not re-measured. Same seed now gives a different, still repeatable, traffic sequence.**
  同一车道被 `RoadGraph` 拆成两条 edge 时，前车一跨过接点，后车就不再把它视作前车。在默认 seed 的 Space Needle 模拟中，Denny Way 上分处相邻 edge `2107` 和 `2108` 的同向车辆，中心距缩到了 2.13 m，车身已经互相穿入。应沿接续车道计算跨 edge 的车距，并在后车越过接点之前限速，而不是等它尝试进入下一条 edge 时才检查。[Requirements F8.2](docs/Requirements.md#L136)

- [P2] 保留短路段的交通连接 — src/engine/traffic/vehicles.ts:192-199
  **Status: ✅ fixed — commit "Fix #12: NPC traffic keeps its way through short edges". Confirmed in code and data (edge 883 → 2.28 m edge 3462 → 3463). Edges under 10 m are only kept out of spawning; `outgoing` keeps them. Test in `tests/unit/traffic-review.test.ts` (fails before, passes after).**
  把不足 10 m 的 edge 从 `outgoing` 中删掉，会把连续道路变成 NPC 的死路。例如 Pine Street 的 edge `883` 唯一合法后继是 2.28 m 的 edge `3462`，后面仍有 Pine Street 的 edge `3463`；NPC 却会在 `883` 的末尾直接消失。生成车辆时可以继续跳过短 edge，但寻路时应保留或合并这些连接，并允许车辆通过。

- [P2] 沿连续的转弯轨迹更新 NPC 位置 — src/engine/traffic/vehicles.ts:403-414
  **Status: ✅ fixed (user chose A) — commit "Fix #12: NPC cars are drawn along a smooth turn at junctions; collision stays on the lane". The drawn pose blends over 8 m after a junction (test: the largest drawn step per tick stays under 1 m while the lane position still jumps over 1 m); positions and collision boxes are unchanged. Test "traffic review C" in tests/unit/traffic-review.test.ts. Reruns asked by the card, done before the per-region corridor commit: `npm run playtest` PASS, city-underpasses 94,470 ticks 0 violations; the Bellingham autopilot stops at tick 144,706 (upright 0.28 on Broadway, Everett) with and without this change (red at the lane base too). Not looked at in a browser.**
  NPC 过路口时直接切换到下一条 edge 的车道偏移，没有连接两条车道的转弯轨迹。默认 seed 下，Space Needle 附近从 John Street 转入 Broad Street 的车辆在单个 60 Hz tick 内跳了约 3.45 m，离玩家仅 36 m；车身会明显瞬移，碰撞盒也会同步跳动。应先沿连续的车道连接曲线行驶，再切换到下一条 edge 的常规采样。

- [P2] 校验行人的实际路径不进入高速匝道 — src/engine/traffic/pedestrians.ts:85-89
  **Status: ✅ fixed — commit "Fix #12: pedestrians stay off same-level freeway surface". Reproduced on real data (Stadiums: a pedestrian 3.5 m inside ramp surface before; at least 0.5 m outside after). Spawn and walking reject points within half the width + 0.5 m of a freeway or ramp centre line at the same level (height difference under 3 m). Limit: in a scene without heights, a sidewalk under an overpass is cut too.**
  生成时只按所属 edge 排除高速，但横向偏移后的行人路径仍可能伸进相邻匝道。在 Stadiums 附近的默认 seed 模拟中，沿 South Royal Brougham Way（edge `4470`）的行人走进了 SR 99 匝道（edge `3810`）的可行驶范围，距匝道中心线不足 2 m。应按实际路径裁剪或排除与同层高速路面重叠的路段；只检查 `ped.edgeId` 的验收测试无法发现这种情况。[Requirements F8.3](docs/Requirements.md#L137)

- [P2] 截图前推进交通模拟 — tools/playtest/browser.ts:275-280
  **Status: ✅ fixed — commit "Fix #12: browser playtest runs 180 ticks before each checkpoint shot". Confirmed in code (all shots were taken while the page was held). Each checkpoint now pauses, steps 180 ticks, waits two frames, then shoots; Space Needle, Pike Place and Stadiums fail the report when they show 0 NPC cars. Verified only by typecheck and the report unit tests so far; the full `playtest:browser` run is in the final check.**
  `playtest:browser` 在页面初始暂停期间拍完全部检查点：`teleport()` 和等待 scenery 都不会推进 physics，autopilot 则在截图之后才启动。因此新增的 `trafficStats()` 在截图阶段始终是零，P4 报告仍可能通过，却没有验证 NPC 的实际渲染。应在每次 teleport 后固定推进若干 tick，并在应有交通的市区检查点验证数量再截图。[P4-5 截图验收](docs/Tasks.md#L1022)

## P5


- [P2] 让 `?menu=1` 在加载时打开选车菜单 — src/games/rainier-drive/ui-controls.ts:115-119
  **Status: ✅ fixed — commit "Fix #12: ?menu=1 opens the car menu at load". Confirmed in code (the parameter was never read). New e2e case in `tests/e2e/cars.spec.ts`.**
  直接访问 `/?scene=city&tiles=off&menu=1` 时，游戏加载后菜单仍然隐藏，因为 `carOpen` 固定初始化为 `false`，挂载时也没有读取该参数。请在菜单挂载后按 URL 参数同步初始状态，以实现 [P5-4](docs/Tasks.md#L1052) 规定的直接进入选车流程。

- [P2] 让渲染轮胎贴合实际行驶高度 — src/engine/render/car-mesh.ts:73-75
  **Status: ✅ fixed — commit "Fix #12: car model sits at the real ride height". Reproduced (rest height measured 0.8764 m in the physics scene; model bottom was at -0.75). The mesh takes an optional `rideHeight`; the game passes 0.876. Physics and collision box unchanged. Test in `tests/unit/car-mesh.test.ts`. Not looked at in a browser.**
  车辆在 `physics` 平地静止后，车身原点实测约为 `0.876 m`，但所有车型的渲染轮胎底部都按 `-0.75 m` 放置，导致轮胎离地约 `13 cm`。请用悬架的实际行驶高度或校准后的渲染偏移定位轮胎，保持[共享物理和碰撞盒](.agents/rules/memory.md#L17)不变。

- [P3] 让 `C` 在 UI 隐藏时也能打开选车菜单 — src/games/rainier-drive/ui-controls.ts:155-159
  **Status: ✅ fixed — commit "Fix #12: menus offer only destinations the scene can reach; C restores hidden UI; menus fit small windows". C unhides the UI first, like H and T. e2e `tests/e2e/cars.spec.ts` presses U then C.**
  先按 `U` 隐藏 UI，再按 `C`，菜单不会打开：`closePanels()` 不会清除 `hidden`，而 `syncDom()` 会立即将 `carOpen` 重置为 `false`。请让 `C` 像 `H` 和 `T` 一样先恢复 UI，再按 [P5-4](docs/Tasks.md#L1052) 的约定切换菜单。

- [P3] 只显示当前场景支持的出发点 — src/games/rainier-drive/car-menu.ts:134-139
  **Status: ✅ fixed — commit "Fix #12: menus offer only destinations the scene can reach; C restores hidden UI; menus fit small windows". The car menu uses the same `sceneHasTeleport`, so physics lists no start spot (and no heading). e2e `tests/e2e/cars.spec.ts`.**
  在 `?scene=physics` 中，选车菜单仍显示 SeaTac 等四个城市出发点，但该场景没有 `toLocal`，也没有对应的 `safePoses`。实测选中 SeaTac 再点 Drive 只会关掉菜单，车辆原地不动。请按场景过滤出发点，让 [F1.4](docs/Requirements.md#L53) 的出发点选择只提供实际可用的目的地。

- [P3] 保证小窗口里的 Drive 按钮可点击 — src/games/rainier-drive/car-menu.ts:55-58
  **Status: ✅ fixed — commit "Fix #12: menus offer only destinations the scene can reach; C restores hidden UI; menus fit small windows". Car and teleport menus are `width:min(…, 92vw)`, `max-height` 90–92vh with inner scroll. e2e at 360 × 320 clicks Drive with a real mouse click and the car moves to SeaTac.**
  在 `360 × 320` CSS 像素的视口中，固定居中的菜单将整个 Drive 按钮排到视口下方，页面和菜单又都无法滚动，因此玩家选好出发点后无法用鼠标确认。请让菜单宽度随视口收缩，并限制最大高度、允许内部滚动。

- [P3] 补上玩家车型的后灯 — src/engine/render/car-mesh.ts:109-110
  **Status: ✅ fixed — commit "Fix #12: player cars get two red tail lights". The shared mesh adds two red (slightly emissive) boxes at the rear (+z; the nose is −z), so every model shows them in the chase view. Unit `tests/unit/car-mesh.test.ts` checks two red parts behind the body on every catalog car (part count 7 → 9).**
  所有车型都只添加了位于车头的浅色标记，车尾没有灯，因此默认的车后追踪视角看不到后灯。请在共用 mesh 的车尾加上后灯几何体，以满足 [P5-2](docs/Tasks.md#L1044) 的前后灯要求。

## P6


- [P1] 切换 floating origin 时同步平移追尾镜头 — src/engine/render/view.ts:263-266
  **Status: ✅ fixed — commit "Fix #12: shift the chase camera with the floating origin". Confirmed in code (smoothed state stayed in the old frame); new unit test in `tests/unit/camera-snap.test.ts`.**
  实际驾驶跨过 5 km 阈值时，`setOrigin()` 平移了场景，`follow()` 也改用新坐标系，但镜头的平滑状态仍留在旧坐标系。用默认配置验证，切换后首帧镜头离车仍约 4.2 km，随后才拉回；传送会调用 `snapCamera()`，所以现有传送测试不会发现这个问题。请按原点差值同步平移镜头和平滑状态，满足 [D6](docs/Design%20Doc.md#L913) 的同步平移要求。

- [P2] 在车轮查询前让重建的道路 collider 生效 — src/games/rainier-drive/city-scene.ts:163-169
  **Status: ✅ fixed — commit "Fix #12: road colliders are visible to wheel rays in the tick of an origin shift". Verified: scripted drive across the 5 km threshold had onGround=false in the shift tick; a zero-length physics step (`refreshQueries()`) after the shift fixes it; unit test in floating-origin.test.ts.**
  行驶中切换原点，或传送到未加载的区域时，`chunks.rebase()` 和 `chunks.update()` 会换掉道路 collider，但 `v.applyInput()` 在 Rapier 刷新查询结构之前就发射车轮射线。最小复现确认，原本着地的车在切换后首个 tick 失去四轮接触，下一 tick 才恢复。请调整重建和查询更新的顺序，让车轮在换原点后的第一步仍能找到路面，保住 [D6](docs/Design%20Doc.md#L913) 的物理连续性。

- [P2] 让 Paradise 的路面与近处地形使用同一高度基准 — src/games/rainier-drive/roads.ts:84-87
  **Status: ✅ fixed (user chose B) — commit "Fix #12: far terrain keeps road height near roads (no curvature drop within 2 km)". `far.ts`: no curvature drop within 2 km of a road, smoothstep back to the full drop at 8 km, road distance from a 1 km grid; unit test far-curvature.test.ts (synthetic Paradise case: terrain within 100 m of a 1,652 m road at 130 km). Not checked on the real DEM or visually (no cache, no GPU in the cloud session); tens of metres of float can remain on steep slopes (far mesh ~600 m spacing).**
  默认开启 scenery 且装有 cache 时，Paradise 超出 Seattle 的 `near` bbox，只能看到 `far.ts` 的远景地形。新增道路保留原始海拔（Paradise 路面约 1,652 m），但同一位置的远景地形仅曲率修正就下移约 840 m，导致道路悬在山体上方。请在可驾驶走廊附近加载与路面同基准的地形，把这项曲率修正留给远景。

- [P2] 只在支持 Paradise 的场景提供该传送点 — src/games/rainier-drive/teleport-menu.ts:18-18
  **Status: ✅ fixed — commit "Fix #12: scenes offer only the destinations their roads reach". Confirmed in code (corridor got the full TELEPORTS list); corridor now gets the five loop destinations; menus, map buttons and search filter by scene. Test: `tests/unit/scene-teleports.test.ts`.**
  `?scene=corridor` 也从共享列表显示 Paradise，但它的路网仍是 Seattle 环线。点击传送菜单或选车菜单中的 Paradise 会显示操作成功，实际却落在离目的地约 82 km 的旧路上。请按当前场景支持的目的地过滤选项和命名传送，确保 [F7.1、F7.3](docs/Requirements.md#L127-L129) 要求的落点与所选地点一致。

- [P2] 保留已锁定的 Rainier 全程验收标准 — tests/acceptance/P6/rainier.acceptance.test.ts:123-123
  **Status: ✅ fixed (user chose C: 600,000 ticks allowed, 100 % of the route required) — commit "Fix #12: the Rainier drive must finish the whole route; the bot drives to the last point". The locked test asserts `progress() === 1` (approved edit). First run: 0 violations but progress 0.99952, because `followRoute` stopped at 99.95 % by design; the bot now finishes at the last route point. Rerun: green, 0 violations, 100 %.**
  P6-0 锁定的全程测试设定了 450,000 tick 上限，并要求自动驾驶完成路线；后续实现把上限提高到 600,000 tick，改为达到 99.9% 就通过。这不只是修复原先错误的 `runHeadless()` 调用：超出原预算或尚未抵达终点的运行现在也能通过。请修正 test harness 但保留原验收标准，或先取得批准再变更锁定测试，见 [AGENTS.md](AGENTS.md#L134)。

- [P3] 在任一 Shift 仍按住时保持 4× 倍速 — src/shell.ts:171-178
  **Status: ✅ fixed — commit "Fix #12: 4x lasts while either Shift key is held". Each Shift key is tracked on its own (a set of held codes); 4x ends when both are up or the window loses focus. e2e `tests/e2e/rainier.spec.ts` now holds both, releases one (still 4x), then the other (1x); it fails on the old code.**
  同时按住两个 Shift 再松开其中一个，任一 `keyup` 都会清空唯一的 `shiftHeld`，导致另一键仍按住时倍速和 HUD 就回到 1×。请分别跟踪左右 Shift，仅在两个键都松开或窗口失焦时退出倍速。

- [P3] 在命令表登记 Rainier 数据重建命令 — tools/fetch-rainier.ts:1-2
  **Status: ✅ fixed — commit "Fix #12: command table lists the Rainier, WA, Oregon and city street data generators and the road health check". AGENTS.md section 4 now has a row each for `npx tsx tools/fetch-rainier.ts`, `tools/fetch-wa.ts`, `tools/fetch-or.ts`, `tools/fetch-local-roads.ts` (network needed, files read, the two files each rewrites, the order to run them) and `npm run health-check` (when, report path, exit code), plus `RD_HEALTH_SAMPLES` (default 200, whole number from 1 up) in the parameter table.**
  新增脚本是重建两份 Rainier 数据文件的入口，但项目命令表只列出 Seattle 的数据拉取命令。请在 [AGENTS.md 的命令契约](AGENTS.md#L61-L63) 中登记 `npx tsx tools/fetch-rainier.ts`，说明它需要联网并会覆盖哪两份文件，让维护者能从统一入口复现这些数据。

## P7


- [P1] 不要在 corridor 场景预计算全州传送点 — src/games/rainier-drive/roads.ts:69-76
  **Status: ✅ fixed — commit "Fix #12: scenes offer only the destinations their roads reach". Confirmed in code (corridor got the full TELEPORTS list); corridor now gets the five loop destinations; menus, map buttons and search filter by scene. Test: `tests/unit/scene-teleports.test.ts`.**
  `corridor` 仍然只加载 Seattle 环线，却收到扩展后的 `TELEPORTS`。初始化时它会为每个远端城市执行最近道路搜索；同一台机器上，既有 P1 回归用例的场景准备时间从约 2 秒增至约 24 秒。新大地图还会显示这些不可达的目的地，例如点击 Spokane 实际会落在距 Spokane 363 km 的环线上。请按场景提供可用的传送点，并让大地图使用同一份列表。[AGENTS.md:83](AGENTS.md#L83)

- [P1] 把默认 city 场景的启动时间恢复到 10 秒以内 — src/games/rainier-drive/roads.ts:125-130
  **Status: ✅ fixed (user chose A) — commit "Fix #12: city corridor built per 2 km region on first use". In the cloud session: `cityWorld()` 31 s → 2.5 s (graph, profile, surface groups; the profile build was made linear in an earlier commit), city scene 7 s → about 3 s (only the cells within 50 m of the car load at start, the rest of the 5 x 5 window streams in one a second; teleport poses placed on first use). Same results as the global build: 0 height differences on 1,628 surface samples, identical edge groups, corridor-real / corridor-layers / walls unit tests green. Acceptance P3 teleports and P5 NPC models no longer time out. Still red here: P2 `starts on the road next to the Space Needle` 6.1 s and P2 `at a crossing each level contains its own road` 9.5 s against the 5 s vitest default (the second reads `corridor.polygons`, which builds all 2,978 regions); the browser start check `city.spec.ts` (10 s) not run in this session. Needs a PC run.**
  `cityWorld()` 在首帧前同步处理整个 WA 路网，即使玩家只在 Seattle 启动。在同一台 PC 上，既有 Chromium 启动 test 在 base 用时 8.1 秒并通过，本 patch 用时 12.2 秒，超过 10 秒上限。请把远端道路的几何和 collider 构建移出初始加载路径，保留原有启动检查。[docs/Tasks.md:833](docs/Tasks.md#L833)

- [P1] 跑通 Spokane 和 Olympic 的完整自动驾驶路线 — tests/acceptance/P7/wa.acceptance.test.ts:64-66
  **Status: ✅ routes fixed, 🟡 rest needs user — commit "Fix #12: routes cut out-and-back spurs (Spokane, Olympic)". Reproduced with the Bellingham acceptance loop: Spokane `not-stuck` at km 20.0 in Bellevue (167 degree U-turn at the teleport point; the reported `upright` on 5th Avenue did not reproduce), Olympic `not-stuck` at km 119.6 (4.7 km out-and-back side road at the Quilcene via point). New `cutSpurs()` in `roads.ts` joins the two legs of a reversal over 150 degrees inside the corridor; unit test route-spurs.test.ts. After the fix: Spokane full drive 0 violations, progress 0.999 at tick 1,789,166; Olympic clean for 535.7 of 536.6 km, then `not-stuck` 0.9 km before the loop closes in Olympia (47.03487, -122.89259). Needs the user: (1) the Olympia stop and a second one found on US-101 at 47.04226, -122.98085 come from an invisible wall left by the failed polygon union (decision card "City start time" / union finding above; a per-polygon fallback is saved as scratchpad `agent-corridor-union.patch`, it removes the wall but doubles `cityWorld()` time); (2) the end-to-end drives belong in the locked `tests/acceptance/P7/wa.acceptance.test.ts`, which agents may not edit.**
  新增验收只完整驾驶 Bellingham；Spokane 和 Olympic 只检查路线长度。用同一套 headless bot 和 invariant 检查，Spokane 从 Space Needle 出发后在 Seattle 的 5th Avenue 触发 `upright` 违规，Olympic 即使沿起始路线摆正车辆，也在 Quilcene 附近、约 22% 进度时触发 `not-stuck` 违规。请修复两条路线并补上端到端驾驶检查；P7 的完成条件明确要求三条都跑通。[docs/Roadmap.md:158](docs/Roadmap.md#L158)

- [P2] 让桥面净空计算不受投影采样差异影响 — src/engine/geo/enu.ts:44-50
  **Status: ✅ fixed — commit "Fix #12: bridge resampling ignores projection round-off". Reproduced (`profile.test.ts` red at HEAD: bridge end 10.055 m). The 200 m span is 200 m + 4e-11 m after the projection round trip, and `Math.ceil` made 11 pieces; the piece count now tolerates 1e-9. `tests/unit/profile.test.ts` + `roadgraph.test.ts` 23/23.**
  新投影的往返误差把合成 test 中的 200 m 桥跨推到略大于 200 m，导致 `buildRoadGraph` 从 10 段变成 11 段。交叉点不再是采样点，净空抬升传播到了桥头：`profile.test.ts:95` 实测桥头高程为 10.055 m，而不是原地面的 10 m；base 的同一 test 通过。请让交叉点附近的采样或净空计算对这类差异稳定，同时保留桥头高度和净空检查。[docs/Tasks.md:735](docs/Tasks.md#L735)

- [P2] 迁移 P1 回归 replay 使用的旧投影坐标 — src/engine/geo/enu.ts:46-49
  **Status: ✅ fixed — commit "Fix #12: P1 replay start points moved to the Lambert projection". Reproduced (`playtest-regression-p1.test.ts` F8 red at HEAD: 3 m driven). Both recorded start points were converted old projection → lat/lon → new projection (4.22 m and 11.64 m); assertions unchanged. `tests/unit/playtest-regression-p1.test.ts` 16/16.**
  `r2-autopilot-21` 的起点是旧投影下记录的固定米制坐标。切换投影后，同一地理位置的局部坐标移动了约 4.2 m；继续使用旧坐标，车辆实测只行驶 3 m，未达到既有 test 的 400 m 门槛，而 base 通过。请把 replay 起点迁移到新坐标系，确认仍在原来隔墙的车道上，并保留原有行驶断言。[docs/Tasks.md:598](docs/Tasks.md#L598)

- [P2] 补齐 P7 渡轮航线和码头接驳道路 — src/games/rainier-drive/ferries.ts:35-42
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  Edmonds 和 Kingston 码头分别距最近的可行驶道路约 5.5 km 和 10.4 km，远超 `F` 键的 350 m 登船范围，所以两边都无法登船；直接调用 `__rd.ferry()` 也只会落在离码头数公里的公路上。P7 要求的 Mukilteo–Clinton 航线也没有注册。请补齐各码头的接驳道路和双向航线，并验证从可行驶的码头入口按 `F` 能到对岸码头。[docs/Tasks.md:1118](docs/Tasks.md#L1118)

- [P2] 沿真实道路接入 WA 路网，避免生成跨城直线 — tools/fetch-wa.ts:155-164
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  `addCorridor()` 把选中的接入节点直接连到第一个保留的 OSRM 点，不检查这段路是否实际存在。提交的数据中，`910000278` 在 Rainier 路网和 Tacoma 之间生成约 13.5 km 的直线，`910000076` 也生成约 4.6 km 的直线，跳过了 Seattle 到 I-90 的真实接入道路。请从可达的接入节点重新获取路线几何，而不是把任意间距的两个端点直接相连。[docs/Roadmap.md:150–152](docs/Roadmap.md#L150-L152)

- [P2] 保留 WA 跨水桥梁的桥面高程 — tools/fetch-wa.ts:203-206
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  生成器将所有 WA 路段标为 `bridge: false`、`layer: 0`，并使用裸地或水面的 DEM 高程。Hood Canal Bridge 所在的 SR 104 路段 `910000483` 因此包含低至 −3 m 的水面样本，并跳过引擎的桥面插值。请保留桥梁边界和标记，用两端锚点生成桥面，而不是让道路跟随水面高程。[docs/Design Doc.md:673](docs/Design%20Doc.md#L673)

- [P2] 识别 OSRM 的 Interstate 编号，禁止在高速上生成行人 — tools/fetch-wa.ts:195-195
  **Status: ✅ fixed — commit "Fix #12: Interstates written as \"I 5\" are trunk, so no pedestrians spawn on them". Verified in data: 189 WA, 120 OR and 4 local ways with an Interstate ref were `primary`. The three generators now match `I 5` and `I-5`; the data files were patched in place with the same rule (OSRM is not reachable from the cloud session, so no full regeneration).**
  OSRM 返回 `I 5`、`I 90` 和 `I 405`，这里却只匹配带连字符的编号，使数据中至少 188 个 Interstate 路段落入 `primary`。行人系统不排除 `primary`；复测在 Issaquah 附近的 I-90 路段上确实生成了行人。请规范化路线编号并重新生成数据，确保 Interstate 使用行人系统排除的道路类别。[docs/Requirements.md:137](docs/Requirements.md#L137)

- [P3] 把全州传送点加入 city 的 T 菜单 — src/games/rainier-drive/ui-controls.ts:65-68
  **Status: ✅ fixed — commit "Fix #12: menus offer only destinations the scene can reach; C restores hidden UI; menus fit small windows". New add-only `STATE_TELEPORT_MENU_ITEMS` (15 WA/OR towns, no shortcut key) follow the five keyed items; filtered by the scene, so corridor keeps its five and city shows 20. e2e `tests/e2e/cars.spec.ts` clicks Portland.**
  在 `city` 场景按 `T` 仍然只列出原有的五个目的地，新增的八个传送点只能通过 `M` 使用。P7 分别要求更新大地图和 `#teleport-menu`；请用当前场景的可用传送点填充菜单，保留原有快捷键。[docs/Tasks.md:1122](docs/Tasks.md#L1122)

- [P3] 在可登船的码头显示 F 键提示 — src/games/rainier-drive/ui-controls.ts:166-170
  **Status: ✅ fixed — commit "Fix #12: HUD shows the F ferry hint within boarding range". The UI gets an add-only per-frame `update(state)`; every 10 frames it runs the same `nearbyFerry()` range check and shows `#ferry-hint` ("F: Ferry <from> → <to>") or hides it; U hides it with the rest of the UI. e2e `tests/e2e/wa-map.spec.ts`: hidden at start, shown at Colman Dock, hidden after teleporting away.**
  驶入 Seattle 或 Bainbridge 的登船范围时，界面没有任何变化；`nearbyFerry()` 只在玩家已经按下 `F` 后运行。请用同一个距离检查在 HUD 显示航线和按键，并在离开范围后隐藏提示，让玩家不必猜测何时可以登船。[docs/Tasks.md:1118](docs/Tasks.md#L1118)

- [P3] 保证高纬度原点的投影结果有限 — src/engine/geo/enu.ts:25-26
  **Status: ✅ fixed — commit "Fix #12: map projection stays finite for origins beyond 81.5 degrees". Reproduced in code (both parallels clamp to 80°, n = 0 / 0). When the two parallels coincide, n is the tangent-cone limit sin(φ1). Test in tests/unit/geo.test.ts: origins at 82°, 85°, -84° project to (0, 0) and round-trip a nearby point. PNW origins unchanged (their parallels differ).**
  当原点纬度达到 ±81.5° 时，两条标准纬线会被截断成同一个值，随后计算 `n` 时出现 `0 / 0`。例如纬度 82° 的原点投影到自身就返回 `NaN`，而旧实现返回 `(0, 0, 0)`。请为重合的标准纬线选用有限的投影公式或 fallback。

- [P3] 在命令契约中登记 WA 数据生成方式 — tools/fetch-wa.ts:1-4
  **Status: ✅ fixed — commit "Fix #12: command table lists the Rainier, WA, Oregon and city street data generators and the road health check". AGENTS.md section 4 now has a row each for `npx tsx tools/fetch-rainier.ts`, `tools/fetch-wa.ts`, `tools/fetch-or.ts`, `tools/fetch-local-roads.ts` (network needed, files read, the two files each rewrites, the order to run them) and `npm run health-check` (when, report path, exit code), plus `RD_HEALTH_SAMPLES` (default 200, whole number from 1 up) in the parameter table.**
  新增 `fetch-wa.ts` 后，维护者按项目命令表执行 `fetch:osm` 和 `fetch:heights` 只会更新 Seattle 环线，无法重新生成当前 `city` 使用的 WA 数据。请在命令表写明 WA 生成器的调用方式、所需输入和会覆盖的两个输出文件。[AGENTS.md:61–63](AGENTS.md#L61-L63)
2026-12-13T06:07:31.150083Z ERROR codex_core::session: failed to record rollout items: thread 01a26dfd-162c-7331-a154-7503b8e70493 not found

## P8


- [P1] 避免在 Seattle 出生前同步构建整个 Oregon 路网 — src/games/rainier-drive/roads.ts:140-146
  **Status: ✅ fixed (user chose A) — commit "Fix #12: city corridor built per 2 km region on first use". In the cloud session: `cityWorld()` 31 s → 2.5 s (graph, profile, surface groups; the profile build was made linear in an earlier commit), city scene 7 s → about 3 s (only the cells within 50 m of the car load at start, the rest of the 5 x 5 window streams in one a second; teleport poses placed on first use). Same results as the global build: 0 height differences on 1,628 surface samples, identical edge groups, corridor-real / corridor-layers / walls unit tests green. Acceptance P3 teleports and P5 NPC models no longer time out. Still red here: P2 `starts on the road next to the Space Needle` 6.1 s and P2 `at a crossing each level contains its own road` 9.5 s against the 5 s vitest default (the second reads `corridor.polygons`, which builds all 2,978 regions); the browser start check `city.spec.ts` (10 s) not run in this session. Needs a PC run.**
  进入默认 `city` 场景时，即使玩家只在 Seattle 开车，也要等整个 Oregon 路网完成建图和 corridor 构建。同机对比中，单独调用 `cityWorld()` 从基线的约 6.7 秒增至约 13.8 秒，还没开始渲染就已超过 [P2 的 10 秒启动预算](docs/Tasks.md#L833)。请把远端路网的构建移出初始加载路径，并用现有 `city.spec.ts` 验证启动时间。

- [P2] 补齐 Columbia River 的跨州公路桥 — tools/fetch-or.ts:180-186
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  生成器只通过 I‑5 和 Astoria–Megler Bridge 接通两州。比如，合并后的路网离 I‑205 Glenn Jackson Bridge 中点最近的道路仍约有 5.4 km，玩家无法走 I‑205 过河；Bridge of the Gods 和 Hood River Bridge 也未接通。请按 [P8 的跨河要求](docs/Roadmap.md#L164-L165) 补入这些连接，并验证每座桥的两端都接到可行驶路网。

- [P2] 保留跨河桥梁的标记并生成桥面高程 — tools/fetch-or.ts:149-154
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  所有 Oregon 路段都被标成 `bridge: false`，因此跨河段使用河面 DEM，而不是桥面纵断面。实际构建的 Astoria–Megler 路段 `920000340` 就有降到 0 m 的路面点。请在桥头拆分生成的 way、保留桥梁标记，让现有 profile 逻辑按 [桥面高程约定](docs/Design%20Doc.md#L673) 处理桥面过渡和净空。

- [P2] 合并重叠路线上的同一条道路 — tools/fetch-or.ts:125-131
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  `addCorridor` 只复用首尾节点，其余位置即使与已导入道路完全重合也分配新 ID。生成数据中的两条 Banfield Freeway 路线，在同一坐标分别有节点 `9200002666` 和 `9200003860`；实际调用 `graph.route` 在两者之间绕行约 28.2 km。请复用已确认是同一条路的重叠路段和节点，同时保留不同车道及立交的独立连接。

- [P2] 将 US‑101 的可行驶路面延伸至 California 州界 — tools/fetch-or.ts:205-207
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  标为州界的 waypoint `42.005, -124.212` 仍在 Oregon；当前生成路段和 `us101Oregon` route 都结束在实际州界以北约 800 m。即使长度断言通过，玩家也开不到 [P8 指定的终点](docs/Roadmap.md#L168-L169)。请把抓取和 route 终点对齐到 US‑101 的实际州界，并验证生成后的终点坐标。

- [P2] 恢复 Olympia 到 Portland 的跨河验收起点 — src/games/rainier-drive/index.ts:70-72
  **Status: ✅ fixed — commit "Fix #12: Portland route starts at Olympia again; spawn poses face away from dead ends where data pieces meet". The stop at tick 350 was not the union (no union fallback is taken in any of the 2,978 regions now) but the spawn heading: the Olympia node joins four edges that all leave south, so it is a dead end with degree 4, and `nearestValidPose` faced the end wall. Dead ends are now found by direction (no edge leaves within 90 degrees ahead). `routes.portland` starts at `TELEPORTS.olympia`; locked P8 `oregon.acceptance.test.ts` 2/2 green (0 violations). New unit test in corridor-layers.test.ts (fails without the fix). Asserting the start inside the locked test still needs the user.**
  `portland` route 改为从 Centralia 附近开始，而验收 test 直接用 `route[0]` 出车，仍报告跑完了 Olympia → Portland。即使 Olympia 接入 I‑5 的路段断开，这个 test 也可以通过。请恢复并断言 [P8‑3 指定的 Olympia 起点](docs/Tasks.md#L1151-L1153)，再解决长路线的运行预算问题。

- [P2] 不要将失败的多边形并集当作成功结果 — src/engine/world/corridor.ts:223-228
  **Status: ✅ fixed — commit "Fix #12: a failed polygon union of overlapping parts stops the build instead of leaving overlapping rings". With the per-region build (City start time card) the union runs per 2 km region: counted over all 2,978 regions of the WA + OR data, the fallback is taken 0 times and the region clip fallback 0 times. The fallback now joins two parts as they are only when their boxes do not overlap; otherwise it throws naming the place, so a data change that triggers it fails the corridor tests instead of leaving walls inside the road. Not unit-tested directly (no input known that makes polygon-clipping throw).**
  如果两个重叠的同组多边形在最后一次合并时触发 `polygonClipping.union` 异常，fallback 会把原始环直接拼接返回。环随后用于生成墙，同组重叠的内部边不会被跨组开口逻辑移除，车辆可能在道路中间撞到墙。只有确认多边形不相交时才可以直接拼接；相交时应完成实际并集，或明确报出构建失败。

- [P2] 让 P8‑4 的完成状态与调度器一致 — .agents/state/tasks.json:1262-1265
  **Status: 🟡 needs user: confirmed (`passes: false` with `status: "done"` in `.agents/state/tasks.json`; `autorun.ps1` selects by `passes`). Which value is right depends on the "City start time" card: with the 10 s start check red, P8-4 has not passed. Left unchanged; after that card is decided set either `passes: true` or `status` back to open.**
  P8‑4 同时写成 `passes: false` 和 `status: "done"`，总计也显示全部完成。但 `autorun.ps1` 按 `passes` 判断完成，恢复运行 P8 时会再次选中 P8‑4。请按 [任务状态约定](docs/Dev%20Loop.md#L195) 同步完成标记和计数：所需检查未通过时保持未完成，通过后再设置 `passes: true`。

- [P3] 在命令表中登记 Oregon 数据生成入口 — tools/fetch-or.ts:277-280
  **Status: ✅ fixed — commit "Fix #12: command table lists the Rainier, WA, Oregon and city street data generators and the road health check". AGENTS.md section 4 now has a row each for `npx tsx tools/fetch-rainier.ts`, `tools/fetch-wa.ts`, `tools/fetch-or.ts`, `tools/fetch-local-roads.ts` (network needed, files read, the two files each rewrites, the order to run them) and `npm run health-check` (when, report path, exit code), plus `RD_HEALTH_SAMPLES` (default 200, whole number from 1 up) in the parameter table.**
  新的 `fetch-or.ts` 可以重新生成两份提交的 Oregon 数据，但维护者在项目的命令表里找不到调用方式，也看不到它会覆盖哪些文件。请按 [命令登记规则](AGENTS.md#L61-L64) 列出 `npx tsx tools/fetch-or.ts`、网络要求和两个输出路径。

## P9


- [P1] 恢复 Leavenworth 传送点的可驾驶路面 — src/games/rainier-drive/roads.ts:149-149
  **Status: ✅ fixed — commit "Fix #12: place dead-end poses 6 m inside the edge (Leavenworth)". Reproduced: the teleport snaps to the tip of dead-end edge US 2 (node 9100008157); the corridor outline is notched there (centre line missing 1-4 m from the tip), so `contains()` was false and `surfaceHeight()` null. `nearestValidPose` now keeps poses 6 m inside a dead end; `tests/unit/city-scene.test.ts` is green again. Not explained: why the outline at the tip changed when the local roads were merged (the notch itself is still there).**
  合入 `localRoads` 后，Leavenworth 的预设传送点坐标不变，但该位置的 `surfaceHeight()` 从 `356.5` 变成 `null`，`corridor.contains()` 也从 `true` 变成 `false`。这让现有的 `city-scene.test.ts` 失败，也让旧传送点不能再安全落车。请排查合并后的 corridor 为什么丢失了这段 US 2 路面，并保留现有传送点的有效性（[Design Doc.md:584](docs/Design%20Doc.md#L584)）。

- [P1] 用有序道路折线构建耐力测试路线 — tests/acceptance/P9/all-roads.acceptance.test.ts:87-88
  **Status: ✅ fixed — route: commit "Fix #12: P9 endurance route built from edge polylines (approved harness fix)"; spawn: the user chose A on card "P9 endurance spawn", commit "Fix #12: P9 endurance spawns at the route start (card A)", test green. Earlier status: 🟡 route fixed (user chose A), test still red, needs user — commit "Fix #12: P9 endurance route built from edge polylines (approved harness fix)". The route now has 3,180 points on three legs, no missing edge. Decision card "P9 endurance spawn": with the approved route fix, the locked test still spawns the car at `nearestValidPose(Space Needle)` = (61, 53), a different road 30 m from the route start (40, 82) behind a wall; the bot never reaches its route and the car drives 832 m in the hour (`totalDist > 30,000` fails). Options: (A) approve one more harness line: spawn at `nearestValidPose(routePts[0])` (tried in a scratch copy: the full 216,000-tick hour passes, every limit unchanged); (B) start the route at the spawn: build the first leg from the spawn point (also a test edit); (C) leave P9 red. Recommendation: A.**
  `graph.route(a, b)` 返回节点 ID，不是带 `points` 的道路边。实跑时，新增的 P9 耐力测试在这里抛出 `TypeError: e.points is not iterable`，一帧都没开。请复用现有的路线构建逻辑，将节点路径展开为按行驶方向排列的折线，让测试真正跑完要求的 216,000 ticks（[Tasks.md:1168](docs/Tasks.md#L1168)）。

- [P2] 只在真实交汇点连接新旧道路 — tools/fetch-local-roads.ts:138-140
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  仅凭距离复用节点，会把路网中彼此靠近但不相通的道路接在一起。生成的数据已把 Spokane 的 South Maple Street 接到了 I‑90 的内部节点；在 Burlington，端点吸附还生成了一条约 1.12 km 的 Avon Avenue 直线连接。请用 OSM 共享节点或经验证的匝道连接，而不是让空间距离决定拓扑（[Design Doc.md:107](docs/Design%20Doc.md#L107)）。

- [P2] 保留桥梁标记和道路层级 — tools/fetch-local-roads.ts:186-189
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  所有生成的道路都被标成 `bridge: false`、`layer: 0`，导致 Burnside、Morrison 和 Deception Pass 等桥梁绕过引擎的桥面处理。实际加载后，Deception Pass 桥面从一端的 31.3 m 先降到 28.4 m，再升到另一端的 58.8 m，而不是在两端之间插值。请从 OSM 保留桥梁和层级标记并重新生成数据（[Design Doc.md:673](docs/Design%20Doc.md#L673)）。

- [P2] 保留单行街的行驶方向 — tools/fetch-local-roads.ts:185-185
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  生成器把每条道路都设为双向。例如 Portland 的 Southwest 5th Avenue 新增路段 `930000023` 按南向进入数据，但 `oneway: false` 让 `graph.route()` 也能逆向使用这条单行街。请保留 OSM 的方向标记，并在方向属性变化处拆分道路（[Design Doc.md:399](docs/Design%20Doc.md#L399)）。

- [P2] 导入街网，而不只是穿过街区的路线 — tools/fetch-local-roads.ts:262-265
  **Status: 🟡 waiting for a PC session — the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). This cloud session cannot reach a source (2026-12-14): overpass-api.de answers "Your queries are permanently banned" to the shared cloud egress, and download.geofabrik.de is not on the network allow list. Analysis from before: Confirmed in code: the WA / OR / local generators take geometry from OSRM routes (`router.project-osrm.org`), which carries no OSM tags or node ids, so every way is written `bridge: false`, `layer: 0`, `oneway: false` and corridors are joined by distance. Not fixable in this cloud session (the host is not reachable) and the real fix changes the data source. Options: (A) regenerate WA / OR / local roads from OSM ways (Overpass or a Geofabrik extract): real bridge / layer / oneway tags and shared node ids; data files grow past the 500 KB rule and need the PC network; about 2-3 days; (B) keep OSRM geometry and patch the generators (hand list of bridges, endpoint reach checks, de-duplicate by coordinates): cheaper, topology stays approximate; (C) ship as is and list these as known limits of P7-P9. Recommendation: A.**
  当前生成器对 Portland、Tacoma 和 Spokane 各取两条 OSRM 行车路线，只导入路线经过的街道，不会导入沿途其余公共道路。例如，合并后的数据仍没有 Portland 的 Southeast Belmont Street。P9-1 已标记完成，后续任务只有验收和收尾；请补上按区域导入公共道路的步骤，或明确保留尚未完成的覆盖任务（[Requirements.md:161](docs/Requirements.md#L161)）。

- [P2] 用真实州界或道路来源标记搜索结果 — src/games/rainier-drive/places.ts:103-103
  **Status: ✅ fixed — commit "Fix #12: street search labels the state by the Columbia River border". Confirmed in code (`lat >= 45.6`). `stateOf()` follows a hand-placed border line (Columbia River, then 46 N), good to about 2 km; test `tests/unit/places-state.test.ts` (Hood River is OR, White Salmon and Vancouver are WA). Streets within about 2 km of the river can still be mislabelled.**
  纬度 `45.6` 不是 WA/OR 州界。例如，Oregon 的 Hood River 内，Montello Avenue 的搜索坐标约为 `45.706`，因此会在地图和 `__rd.searchPlaces()` 中被标为 `WA`。请使用道路的州归属，或按实际州界判断坐标。

- [P2] 拒绝当前场景没有覆盖的搜索目的地 — src/games/rainier-drive/minimap.ts:301-305
  **Status: ✅ fixed — commit "Fix #12: scenes offer only the destinations their roads reach". Confirmed in code (corridor got the full TELEPORTS list); corridor now gets the five loop destinations; menus, map buttons and search filter by scene. Test: `tests/unit/scene-teleports.test.ts`. Search results outside the scene's road bounds (+2 km) are dropped and refused.**
  `?scene=corridor` 也会使用两州的地名目录，但该场景只加载 Seattle 环线。选择 `Astoria` 会关闭地图并返回成功，实际却把车放到 SeaTac 附近，离目的地约 178 km。请只在 `city` 提供两州搜索，或过滤掉当前路网无法覆盖的结果（[AGENTS.md:83](AGENTS.md#L83)）。

- [P2] 让路段体检从抽中的道路边起步 — tools/health-check.ts:56-58
  **Status: ✅ fixed — commit "Fix #12: health check starts on the sampled edge". Confirmed in code (`nearestValidPose(mid)` searches the whole network again). The start pose is now the middle of the sampled edge, facing along it, at that edge's surface height. `RD_HEALTH_SAMPLES=60 npm run health-check`: 60/60 passed.**
  `nearestValidPose(mid)` 会重新在整个路网选边，因此道路重叠或共用节点时，报告中的被测边可能不是车辆实际起步的边。用默认 seed 验证时，抽中的 Timberline Highway 边 `7368` 实际解析到了边 `6266`。请按抽中边的内部位置和切向生成起步姿态，避免把另一条路的结果计入本路段（[Tasks.md:1168](docs/Tasks.md#L1168)）。

- [P3] 在搜索传送后立即刷新场景 — src/games/rainier-drive/minimap.ts:305-307
  **Status: ✅ fixed — commit "Fix #12: search teleport refreshes the scene at once". `jumpToPlace` calls `scene.refresh?.()` right after `spawn()`. e2e `tests/e2e/place-search.spec.ts`: paused, teleport to Yakima, the road name changes at once; red without the fix (stays "John Street").**
  搜索传送绕过了现有传送 helper，只调用 `spawn()` 和重绘。在 `__rd.pause()` 后调用 `teleportToPlace()` 时，车辆物理位置已变，但城市场景的车模型、路名和路牌仍停在旧状态，直到下一次物理 tick。请复用 `teleportToTarget()`，或在重绘前调用 `scene.refresh?.()`。

- [P3] 拒绝会跳过全部路段的采样数量 — tools/health-check.ts:112-114
  **Status: ✅ fixed — commit "Fix #12: health check refuses a sample count that tests nothing". Reproduced in code (`Number("abc")` and 0 made the loop pick nothing and exit 0). `RD_HEALTH_SAMPLES` must be a whole number from 1 up, checked before the road network is built (exit 2 with a message); `runRoadHealthCheck` throws on the same; a run that tested nothing exits 1. Checked: abc, 0, -3 exit 2; 3 passes 3/3 and exits 0.**
  `RD_HEALTH_SAMPLES=abc`、`0` 或负数会让采样循环一次都不执行，但命令仍报告 `0/0 passed` 并以状态码 0 退出。请在构建路网前校验采样数量为正整数，并在没有测到任何路段时返回非零状态码。

- [P3] 在命令契约中登记道路体检命令 — package.json:17-17
  **Status: ✅ fixed — commit "Fix #12: command table lists the Rainier, WA, Oregon and city street data generators and the road health check". AGENTS.md section 4 now has a row each for `npx tsx tools/fetch-rainier.ts`, `tools/fetch-wa.ts`, `tools/fetch-or.ts`, `tools/fetch-local-roads.ts` (network needed, files read, the two files each rewrites, the order to run them) and `npm run health-check` (when, report path, exit code), plus `RD_HEALTH_SAMPLES` (default 200, whole number from 1 up) in the parameter table.**
  `npm run health-check` 已成为可用命令，但项目的 Commands 表还没有说明何时运行它、`RD_HEALTH_SAMPLES` 的默认值与有效范围，或报告的输出位置。项目要求新增命令和环境变量在同一次变更中登记，而不是留到 P9 收尾（[AGENTS.md:61–63](AGENTS.md#L61-L63)）。

