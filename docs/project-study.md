# Project Study

> Rainier Drive 专属的研究结论：这个游戏在哪跑、怎么让 AI 自己测、游戏设计入门和模板、推荐配置。
> 来源：2026-12-09 的研究报告（项目专属部分）。通用的 AI coding 方法在 `D:\2Alfred\1D\2C\Gen AI Coding.md`。
> 数字约定：写"（来源：…，日期）"的有出处；写"（量级）"的是经验估计。

## Index

- [0. 结论先行](#0-结论先行)
- [1. 这个项目为什么要在本地跑](#1-这个项目为什么要在本地跑)
- [2. 让 AI 自己测这个游戏](#2-让-ai-自己测这个游戏)
- [3. 游戏设计入门](#3-游戏设计入门)
- [4. 模板](#4-模板)
- [5. 推荐配置](#5-推荐配置)
- [6. 注意事项](#6-注意事项)
- [7. Where This Fits](#7-where-this-fits)
- [8. References](#8-references)

---

## 0. 结论先行

- 这个项目最难的两件事都离不开本机：真 GPU 上的 WebGL 测试和性能测量；访问 Google 瓦片和 Overpass。
- 测试用确定性模拟加调试 API；手感留给人每个阶段玩一次。
- 目标节奏：前面选几个题，中间几小时不用管，最后玩一局。

## 1. 这个项目为什么要在本地跑

- **云端没有 GPU**。软件渲染下的帧率没有意义，截图里也看不到真实瓦片。
- **Google Map Tiles 政策禁止预取、缓存和离线使用**（来源：[Google 关于 Photorealistic 3D Tiles 的常见问题](https://mapsplatform.google.com/resources/blog/commonly-asked-questions-about-our-recently-launched-photorealistic-3d-tiles/)，2026 访问）。
  - 所以不能把瓦片提交进仓库给云端用，每次加载都是实时计费。
- **计费**：Photorealistic 3D Tiles 每月前 1,000 次 root tileset 请求免费，超出后每 1,000 次 6.00 美元（来源：[Google Maps Platform 价格表](https://developers.google.com/maps/billing-and-pricing/pricing)，2026-12 访问）。
  - 每次刷新页面都算一次新的 root 请求。
  - 含义：如果每个 Playwright 用例都加载瓦片，一晚上的 soak 测试就能用完免费额度。
  - 所以测试默认必须走 `?tiles=off`。
- **Overpass**：云环境可以加自定义域名白名单，技术上能解决；但不改变"没有 GPU"这个结论。
- **让云端也能干活的改造**
  - 把 OSM 走廊数据导出一次并提交进仓库（OSM 是 ODbL 许可，需要署名）。
  - 物理和道路图测试只读这份数据，不联网。

## 2. 让 AI 自己测这个游戏

一句话：把"好不好玩"拆成两类。能写成断言的全部自动化；写不成断言的（手感）压缩成每阶段 10 分钟、按键就能反馈的试玩。

### 2.1 地基：确定性

- **固定步长模拟**：物理固定 60 Hz，渲染帧和物理步解耦，用累加器追帧。
  - 相同输入序列必须得到相同的车辆状态。
  - Rapier 的 WASM 版本是跨平台确定的，前提是步长、调用顺序和初始状态都相同（来源：[Rapier](https://rapier.rs/) 的 Determinism 文档）。
  - `Math.sin` / `Math.cos` 不保证跨平台一致，自己的物理代码避免依赖它们。
- **种子化随机数**：所有随机数走 `rng(seed)`，禁止直接用 `Math.random()`（加一条 lint 规则）。
- **输入录制与回放**：记录每个物理 tick 的 `{throttle, brake, steer, handbrake}`。
  - 回放文件当回归测试的夹具；人反馈的 bug 也自动附带回放。

### 2.2 三层测试

| 层 | 工具 | 测什么 | 需要 GPU | 能在云端跑 |
|---|---|---|---|---|
| 单元 / 模拟 | Vitest（Node，无渲染） | 物理：加速用时、刹车距离、转弯半径；道路图：路径、走廊多边形；坐标转换往返误差 | 否 | 是 |
| 无头集成 | Vitest + Rapier WASM + 回放 | 不变量：1 万步内不离开走廊、不穿墙、速度不出现 NaN；自动驾驶跑完整条路线 | 否 | 是 |
| 端到端 | Playwright（Chromium） | 页面启动、调试 API 驾驶、截图、帧时间、瓦片模式 | 性能和瓦片相关的要 | 只能跑 tiles-off 和软件渲染部分 |

### 2.3 调试 API（agent 的"手柄"）

在 dev 构建中暴露（本项目叫 `window.__rd`）：

- `state()`：位置、速度、朝向、当前 OSM way id、到走廊中心线的距离、帧时间统计。
- `input({throttle, steer, brake})`、`replay(file)`。
- `teleport(...)`、`setSeed(n)`、`pause()` / `step(n)`。
- `autopilot(routeId)`：沿 OSM 路线做 pure-pursuit 寻迹驾驶。
- `report()`：导出当前状态、最近 10 秒输入和配置。

社区先例：[AI Parabellum](https://agihunt.info/en/p/1a1dae740aacf0d43bab80c66ca)（浏览器机甲游戏，由 Claude Code 编写）让 Claude 写了一个 autopilot，在 headless 浏览器里打通每个关卡、找出卡住的点（二手报道，细节未核实）。

### 2.4 WebGL 在无头浏览器里怎么跑

- 无头 Chromium 默认走 SwiftShader（CPU 软件渲染），即使机器有 GPU（[Dave Snider 的实测](https://davesnider.com/gputests)）。
- [无 GPU 环境](https://paprika3d.com/docs/guides/run-threejs-headless-chrome-without-gpu)：`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`。
  - 只用来检查"能渲染、不黑屏、逻辑正确"。
- [本地 Windows 真 GPU](https://screenshotneo.com/blog/headless-chrome-real-gpu-swiftshader/)：优先 headed 模式，或 headless 加 `--enable-gpu --use-angle=d3d11 --ignore-gpu-blocklist`。
- **护栏**：第一个端到端用例 `gpu-probe` 读取 `WEBGL_debug_renderer_info`。
  - 性能用例只在 renderer 包含 "NVIDIA" 时运行，否则标 skipped 而不是 passed。
  - 避免在软件渲染上"测过了"性能。

### 2.5 视觉检查

- **视觉回归**：只在 tiles-off 模式下做（灰盒道路、固定种子、固定相机），用 `toHaveScreenshot`，带容差。
  - [一个 WebGL 项目的示例配置](https://barthpaleologue.github.io/Blog/posts/webgl-webgpu-playwright-setup/)是 `maxDiffPixelRatio: 0.03`。
  - Google 瓦片的 LOD 加载顺序不确定，做像素对比会频繁误报。
- **视觉模型评审**（[Anthropic 的 evaluator 也是这样做](https://www.anthropic.com/research/harness-design-long-running-apps)）：固定机位（Space Needle 起点、I-5 匝道、SeaTac 出口）各截一张 tiles-on 图，交给 evaluator 按评分表打分。
  - 评分项：车是否在路面上、相机是否被建筑遮挡、是否黑屏或缺瓦片、HUD 是否可读。
- **性能预算**：统计 p50 / p95 / p99 帧时间和 1% low，加 `renderer.info` 的 draw calls 和三角形数。
  - 第一版预算建议：3080 上 p95 < 16.7 ms（量级）。
  - 盯住 draw calls：[社区有案例](https://x.com/alexsssaint/status/2118297765092442622)因为一种材质让 draw calls 从 306 涨到 1,218。

### 2.6 Soak 与 bot

- 夜间 soak：tiles-off 下 autopilot 连续跑 30 分钟，断言内存不持续增长、没有 NaN、没有离开走廊。
  - tiles-on 的 soak 每天最多一次，控制计费。
- "随机猴子" bot：随机油门和转向跑 10 万个物理步，验证不变量。这是游戏里的 fuzzing。

### 2.7 行业怎么做

- Unity《2026 Unity Game Development Report》（300 名 Unity 开发者）：35% 用 AI 做自动化 playtesting。
- 共识：bot 负责找回归问题，人负责判断好不好玩。

### 2.8 仍然需要人的部分，以及怎么让它最便宜

- **人必须判断的**：转向手感、加速推背感、相机跟随晕不晕、速度感。
- **最便宜的人工环节**
  - 一键反馈（本项目用 F9）：自动写状态、配置哈希、最近 10 秒输入回放和截图；再弹一行输入框写"太飘"。
  - A/B 选择：按 1 / 2 切换两套操控参数，只需回答"1 还是 2"。
  - 5 项检查单：每阶段一张卡片，五个是 / 否问题。
  - 参数面板：lil-gui 实时调参，调好后一键导出 JSON，agent 把它固化成默认值。

- 选择：确定性模拟 + Vitest 不变量 + Playwright 调试 API + 视觉模型评审 + 每阶段 10 分钟人工试玩。
  - 决定性变量：这个属性能不能写成断言。

## 3. 游戏设计入门

### 3.1 引擎是什么，选哪个

平白地说：游戏引擎相当于游戏界的 Spring Boot。渲染、物理、输入、资源加载、主循环都搭好，你只写游戏逻辑。

- three.js 严格说是渲染库，不是完整引擎；物理（Rapier）和循环要自己拼。
- 对 AI 来说，"一切都是 TypeScript 代码、没有可视化编辑器"反而是优势：能读、能改、能测。

| 选项 | 是什么 | Google 3D Tiles | AI 可操作性 | 适合本项目 |
|---|---|---|---|---|
| three.js + [3DTilesRendererJS](https://github.com/NASA-AMMOS/3DTilesRendererJS) | 渲染库 + NASA-AMMOS 的瓦片渲染器 | 有 | 极高，纯代码 | 是（已选） |
| Babylon.js | 更完整的 Web 引擎 | 需第三方 | 高 | 可以，但没有切换的理由 |
| PlayCanvas | Web 引擎，带云端编辑器 | 有 | 中，依赖编辑器 | 否 |
| Godot Web 导出 | 完整引擎，导出 WASM | 弱 | 中 | 否 |
| Unity WebGL | 商业引擎 | 通过 Cesium for Unity | 低，编辑器重度 | 否 |
| Unreal + Cesium | 顶级画质 | 最好 | 低 | 否（除非放弃浏览器） |

- 选择：three.js + 3DTilesRendererJS + Rapier。
  - 决定性变量：AI 能否只靠代码和命令行完成"改 → 测 → 看"的闭环。

### 3.2 "建模"是什么，怎么不建模就有素材

- 建模就是制作 3D 网格（顶点、三角形）、材质和贴图。
  - 标准交换格式是 glTF / GLB，相当于 3D 界的 JSON；three.js 原生支持。
- 这个世界几乎不用建模：城市来自 Google 瓦片，道路逻辑来自 OSM。
  - 真正需要的模型只有：车、检查点或路障、NPC 车和行人。
- **CC0 素材**（随便用，不需要署名）：Kenney（有 Car Kit）、Quaternius、Poly Pizza（单个模型的许可逐个看）。
  - 第一版直接用 Kenney 的车就够了。
- **AI 生成 3D**（[三家工具的对比](https://www.bestaiweb.ai/how-to-use-meshy-tripo-ai-and-rodin-gen-2-for-game-assets-character-models-and-product-visualization/)）
  - Meshy 免费档按 CC BY 4.0 授权，可商用但要署名。
  - Tripo 免费档公开且非商用，付费档才可商用。
  - Rodin 付费档含商用许可（价格常变，以官网为准）。
  - 质量（量级）：道具级、远景级可用；主角车的拓扑和尺度经常要返修；面数默认可能几十万，要设上限。
  - 本项目只在本地自用，许可风险低，仍建议优先 CC0。
- 先例：2026 Vibejam 的获奖 three.js 游戏 [Capybara Delivery](https://leocoout.medium.com/how-i-made-25k-in-15-days-with-a-game-built-entirely-by-claude-code-94b3b817f0ce) 用 Claude Code + Tripo 模型；作者说最大的倍增器是让 Claude 自己造编辑器（作者自述）。

### 3.3 外行需要掌握的词汇

- **Core loop（核心循环）**：玩家每 30 秒到 2 分钟重复做的事。
  - 本项目可以是：选目的地 → 沿真实道路驾驶 → 到达检查点 → 拿到反馈 → 下一个点。
- **3Cs**：Character（这里是车）、Camera、Controls。驾驶游戏的"准确感"主要来自这三项。
- **Game feel / juice**：让动作有感觉的反馈。
  - 速度线、FOV 随速度扩大、轮胎烟、刹车时镜头前倾、引擎音高随转速变化、碰撞时轻微震屏。
- **操控参数**
  - 最高速；0→100 用时；刹车距离。
  - 最大转向角，以及随速度递减的转向。
  - 抓地力 / 漂移阈值；悬挂刚度与阻尼。
  - 重心高度（决定会不会翻车）；空气阻力。
- **相机参数**
  - 跟随距离与高度；俯角。
  - 位置和旋转的平滑（lag）；速度相关 FOV。
  - 碰撞回避（不被楼挡住）。
- **难度与反馈**：这是"兜风"类游戏，难度来自时间挑战或交通；反馈是每次操作后屏幕和声音的回应。

## 4. 模板

### 4.1 一页式 GDD（Game Design Doc）

```text
Title / One-liner: Mini-GTA drive through real Seattle, Space Needle → SeaTac loop.
Player fantasy: "I'm cruising my own city at sunset."
Core loop (30–120 s): pick checkpoint → drive on real roads → arrive → time + style score → next.
3Cs: Car = arcade-realistic sedan; Camera = GTA-style chase, high & behind; Controls = WASD/arrows + Space handbrake.
Out of scope (v1): damage, multiplayer, missions.
Reference games: GTA V (camera), Forza Horizon (arcade grip), Burnout Paradise (speed feel).
Success = I can drive the full loop without getting stuck and want to do it again.
```

### 4.2 Feel spec（手感规格：数值加参照）

```text
Top speed: 160 km/h (feels like Forza Horizon road car, not hypercar)
0–100 km/h: 6.5 s
Braking 100→0: ~40 m
Steering: full lock at <20 km/h; at 120 km/h max effective angle ≤ 30% of full lock
Grip: no spin-outs under normal cornering; handbrake triggers controllable drift
Camera: 7 m behind, 3 m up, 12° down-pitch; position lag 0.15 s; FOV 60°→75° from 0→160 km/h
Never: camera inside buildings; car flips on curbs; sudden snap of camera on respawn
```

- 这些数是研究给的示例，不是本项目的定案。相机高度和设计文档的 15–30 m 不同，要在写 feel spec 时定。

### 4.3 验收标准（写成可观察行为）

```text
AC-P1-03: Given the car at rest on Mercer St, when throttle=1 for 6.5±0.5 s, then speed ≥ 100 km/h.
AC-P1-07: During a 10,000-step random-input run, distanceToCorridorCenter never exceeds corridorHalfWidth + 0.5 m.
AC-P1-11: autopilot('needle-to-seatac') reaches the SeaTac checkpoint within 25 min sim time with 0 respawns.
AC-P1-14: On RTX 3080, tiles-on, p95 frame time < 16.7 ms over a 60 s scripted drive.
```

### 4.4 怎么给 AI 参照物

- 说出具体的游戏名和具体的方面："相机像 GTA V 的默认驾驶视角，不像 Forza 的引擎盖视角"。
- 截图加标注，放进 `docs/refs/`，写一行"看这张图的哪个部分"。
- 视频：模型通常不能直接看视频，截 3–5 帧关键画面，再写清帧与帧之间发生了什么。
- 把参照物转成数值写进 feel spec，再让 evaluator 按数值验收。

## 5. 推荐配置

> ⚠️ 这一节是开工前的提案，已被取代：现在的流程看 [Dev Loop](Dev%20Loop.md)，命令和目录看 [Developer Guide](Developer%20Guide.md)。背景也不再用 Google 瓦片（Design Doc 8.1）。

研究给出的方案。其中"在本地跑"和第 1 轮 Q6 的选择相反，等 Jarvis 第 3 轮确认。

### 5.1 从想法到可玩

1. **你（5 分钟）**：用中文写一段"想怎么玩"，加 2–3 个参照游戏。
2. **Fable（planner）**：读 Design Doc，生成 5–8 道选择题写进 Jarvis。
3. **你（10 分钟）**：在 Jarvis 里选择并确认。
4. **Fable**：更新 Design Doc（中文意图）；生成 `docs/tasks.json`（每个任务带英文验收标准和检查命令）和 `tests/acceptance/P<n>/*.test.ts`（先写成失败状态）；提交到阶段分支。之后 acceptance 目录对实现者只读。
5. **外层循环（无人值守，1–6 小时）**：脚本逐个任务调用 Claude Code。难点用 Opus，常规用 Sonnet。每个任务一个新进程，通过后提交。
6. **阶段末尾（自动）**：evaluator（只读，配 Playwright）在 tiles-on 下真实驾驶、截图、按评分表打分，跑 `gpu-probe` 和性能用例。不达标就把 bug 写回任务清单，最多 3 轮。
7. **完成（自动）**：写 `docs/READY.md`：怎么启动、新增了什么、已知问题、5 项手感检查单、A/B 参数对比。通知你。
8. **你（10 分钟）**：玩一局，按反馈键，回答 A/B 和检查单。
9. **retro（自动）**：提出最多 3 条改进，进 Jarvis 等批准，然后进下一阶段。

### 5.2 本地和云端分工

- **本地（主力）**：所有阶段循环、端到端、性能、瓦片、evaluator。
- **云端（可选）**：人不在电脑旁、又想推进纯逻辑任务时用。只跑不含 Playwright 的验证，结果以 PR 回来。

### 5.3 要加进仓库的文件

```text
.claude/
  settings.json            # permissions + hooks (committed)
  hooks/verify-on-stop.mjs # Stop hook
  hooks/log-request.mjs    # UserPromptSubmit/Stop → request log
  agents/implementer.md    # tools: all, no acceptance edits
  agents/evaluator.md      # read-only tools + playwright MCP; no Write/Edit
  agents/playtester.md     # drives autopilot + screenshots, writes reports/ only
.mcp.json                  # playwright, chrome-devtools (with --no-usage-statistics)
docs/tasks.json            # machine-readable task list (passes/notes only editable)
docs/PROGRESS.md           # handoff: phase, last task, next step, known issues
docs/decisions/ADR-*.md    # one decision per file
docs/refs/                 # reference screenshots + one-line notes
fixtures/osm/seattle-loop.json
tests/acceptance/P1/*.test.ts
scripts/autorun.ps1
STOP                       # create this file to stop the loop gracefully
```

- 注意：`2c-0base` 模板现在把 `.claude/` 整个 git-ignore 了，要提交 `settings.json` 就得改成只忽略 skills 链接。

### 5.4 命令契约（`package.json`）

```json
{
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test:unit": "vitest run",
    "test:e2e": "playwright test --project=swiftshader",
    "test:gpu": "playwright test --project=gpu",
    "verify:logic": "npm run typecheck && npm run test:unit",
    "verify": "npm run verify:logic && npm run test:e2e",
    "verify:phase": "npm run verify && npm run test:gpu"
  }
}
```

### 5.5 权限配置骨架（`.claude/settings.json`）

```json
{
  "permissions": {
    "allow": [
      "Bash(npm run *)", "Bash(npx vitest *)", "Bash(npx playwright *)",
      "Bash(git status*)", "Bash(git diff*)", "Bash(git log*)",
      "Bash(git add *)", "Bash(git commit *)", "Bash(git switch *)", "Bash(git restore *)"
    ],
    "deny": [
      "Bash(git push *)", "Bash(git reset --hard*)", "Bash(git clean *)",
      "Bash(rm -rf *)", "Read(.env*)", "Edit(.env*)",
      "Edit(tests/acceptance/**)", "Edit(.claude/settings.json)"
    ]
  }
}
```

- 规则按 deny → ask → allow 的顺序匹配，deny 在任何模式下都生效（来源：[permissions 文档](https://code.claude.com/docs/en/permissions)，2026-12 访问）。
- `git push` 的其他写法（比如 `git -C . push`）不会被这条 deny 匹配到。
  - 还要在 PreToolUse hook 里用正则兜底，并且仓库不配置 remote 凭据。
- 原生 Windows 不支持 Claude Code 的 sandbox。分支隔离、deny 规则和"没有 push 凭据"就是主要护栏。

### 5.6 Stop hook 逻辑

- 读 stdin JSON；`stop_hook_active` 为 true 就直接放行。
- 跑快的那套验证（`verify:logic`，几十秒，量级）。失败就拦住，并把最后 40 行报错交回去。
- 检查 diff 里有没有新增 `.skip(` 或 `.only(`，或 `expect` 数量减少。有就拦住。

### 5.7 外层循环逻辑（`scripts/autorun.ps1`）

```text
param($Phase="P1", $MaxHours=6, $MaxRetries=2)
git switch -c "phase/$Phase-run-<timestamp>"
while (no STOP file and elapsed < MaxHours) {
  $task = first task in docs/tasks.json where phase=$Phase and passes=false and status!='blocked'
  if (no task) { break }
  $model = if ($task.tier -eq 'hard') {'opus'} else {'sonnet'}
  claude -p "/goal Task <id> has passes=true, `npm run verify` exits 0, and a commit starting with '<id>:' exists.
             Read docs/PROGRESS.md first; update it before finishing. Or stop after 40 turns."
         --model $model --permission-mode auto
  npm run verify            # independent check by the script, not the agent
  if (failed) { git restore . ; retries++ ; if (retries > MaxRetries) { mark blocked } }
}
claude -p "Use the evaluator subagent to review phase $Phase; write docs/EVAL-$Phase.md; add failing items as new tasks."
# up to 3 eval rounds, then write docs/READY.md and notify
```

- **启动**：在终端里运行这个脚本。想用手机看，另开一个 Remote Control 会话问进度。
- **停止**：在仓库根目录创建 `STOP` 文件，当前任务结束后优雅退出。紧急情况直接 Ctrl+C，最多损失一个任务。
- **成本控制**
  - Anthropic 案例的量级：数小时花费 100–200 美元 API 等价成本（来源：[Anthropic](https://www.anthropic.com/research/harness-design-long-running-apps)，2026-03-24）。
  - 条件里写轮数上限；外层脚本设时长上限。
  - GCP 给 Map Tiles 设每日配额。

### 5.8 你每阶段做什么

- 开始前：在 Jarvis 里回答 5–8 道选择题（10 分钟）。
- 中间：什么都不做。想看可以在手机上看 `PROGRESS.md`。
- 结束后：玩 10 分钟，按反馈键，回答 A/B 和 5 项检查单，批准最多 3 条 retro 提案。

## 6. 注意事项

- 社区游戏案例（AI Parabellum、Capybara Delivery 等）多为作者自述或二手报道，没有独立核实，只作可行性参考。
- Google 的价格和政策以官网为准，开工前再查一次。
- AI 3D 生成工具的价格和许可经常变。

## 7. Where This Fits

- **定位**：`Design Doc.md` 讲"做什么、分几步"；这份讲"这个游戏怎么让 AI 自己做、自己测"以及游戏设计的基础词汇。
- **值得的时间**：读一遍；写 feel spec 和验收标准时回来查第 3、4 节。
- **我应该能**
  - 说清为什么这个项目的循环要在本地跑。
  - 用 core loop、3Cs、feel spec 这三个词描述我想要的游戏。
  - 把一句"太飘了"变成一条可测的验收标准。

## 8. References

- [3DTilesRendererJS (NASA-AMMOS)](https://github.com/NASA-AMMOS/3DTilesRendererJS)
- [anthropics/cwc-long-running-agents](https://github.com/anthropics/cwc-long-running-agents)
- [Google Maps Platform pricing](https://developers.google.com/maps/billing-and-pricing/pricing)
- [Harness design for long-running application development (Anthropic)](https://www.anthropic.com/research/harness-design-long-running-apps)
- [WebGL / WebGPU Playwright setup (Barth Cave)](https://barthpaleologue.github.io/Blog/posts/webgl-webgpu-playwright-setup/)
