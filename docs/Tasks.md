# Rainier Drive Tasks：P0 + P1

> 把 Design Doc 的 P0（物理试验场）和 P1（道路走廊）拆成一个 task 一个 commit 的清单，给开发 agent 照着做。
> 依据：Design Doc 第 2 节全部决策（2026-12-09 确认）。P2 起另拆。
> 第 2 节（P0）已按 Design Doc v2 重拆（2026-12-09）；它的表只列 P0-1 到 P0-12，返工任务 P0-13 到 P0-17 只有详细小节，P0-18 的说明在 `reports/eval/P0.md`，状态都以 `.agents/state/tasks.json` 为准。第 3 节（P1）已按 v2 重拆（2026-12-10）。第 0、1、4 节已对齐 v2（2026-12-10）；仍有冲突时以第 3 节「P1 通用约定」为准。

## Index

- [0. 通用约定](#0-通用约定)
- [1. 共享数据结构](#1-共享数据结构)
- [2. P0 物理试验场](#2-p0-物理试验场)
- [3. P1 道路走廊](#3-p1-道路走廊)
- [4. 给实现者的风险清单](#4-给实现者的风险清单)

---

## 0. 通用约定

- **每个 task**：一个 commit；commit 前 `npm run verify` 退出码 0。
- **代码规则**：最少的代码解决问题；不加没要求的功能；只用一次的东西不抽象。
- **目录**：`src/engine/<module>/index.ts` + `src/games/rainier-drive/`（Design Doc 1.2、3.1）。
  - 场景写在 `src/games/rainier-drive/*-scene.ts`（`physics-scene.ts`；P1 加 `corridor-scene.ts`）。
  - 自动驾驶的纯追踪算法是 `src/engine/testkit/bots.ts` 的 `followRoute`（要在 Node 里测）。
  - F9 的 dev-server middleware 在 `tools/dev/report-plugin.ts`，由 `vite.config.ts` 加载。
  - `playwright.config.ts`、`start.cmd` 放仓库根目录。
- **只有 `engine/render` 和 `engine/scenery` 可以 import `three`**：由 `tests/unit/boundaries.test.ts` 守住。
- **坐标**：本地 ENU 米制，原点 Space Needle（47.6205, -122.3493）。
  - three 和 Rapier 同一套轴：x = 东，y = 上，z = 南（北是 -z）。
  - 朝向 `heading`：弧度，0 = 朝北（-z），顺时针为正。
- **固定步长**：`SIM_DT = 1/60` 秒。所有 sim 只按步数推进，不读墙钟时间。
- **环境**：Windows PC。浏览器测试用无头 Chromium + SwiftShader（`playwright.config.ts`），帧率数字只在真显卡上算数。

## 1. 共享数据结构

多个 task 依赖这些形状，先定死，改动要同步改本节。

### 1.1 `data/loop-roads.json`（P1-2 生成，提交进仓库）

```json
{
  "meta": { "source": "overpass-api.de", "fetchedAt": "2026-12-10T08:00:00Z",
            "origin": [47.6205, -122.3493], "gridBbox": [47.597, -122.362, 47.627, -122.325] },
  "nodes": { "53075143": [47.6201234, -122.3487654] },
  "ways": [
    { "id": 4757000, "name": "Alaskan Way", "ref": "", "highway": "primary",
      "lanes": 4, "oneway": false, "bridge": false, "tunnel": false, "covered": false,
      "nodes": [53075143, 53075150] }
  ]
}
```

- `nodes`：OSM 节点 id → `[lat, lon]`，7 位小数，只收被 ways 用到的节点。
- `lanes`：OSM `lanes` 解析成整数；缺失或解析不了就是 `null`（默认值在 TS 里补）。
- `oneway`：已经归一化。`oneway=-1` 时 `tools/fetch-osm.ts` 把 `nodes` 反转，再记成 `true`。`motorway` 和 `junction=roundabout` 默认单行。
- `ref`：OSM 原样（如 `"I 5"`、`"SR 99"`）；整条 way 要么收要么不收，不按 bbox 裁剪。

### 1.2 道路图（`src/engine/world/roadgraph.ts`）

- 类型以第 3 节「P1 通用约定」和代码为准；点用 `Vec3`（y = 0）。
- 图节点 = way 端点 + 被两条及以上 way 共用的节点；way 在这些点切成多条 edge。
- 默认车道数（`lanes` 为 null 时）：

| highway | 默认 lanes | 说明 |
|---|---|---|
| motorway | 3 | 单向一幅 |
| trunk、primary | 4 | 双向合计；单行时取 2 |
| secondary、tertiary | 2 | |
| residential、unclassified、living_street | 2 | |
| `*_link` | 1 | |

### 1.3 走廊（`src/engine/world/corridor.ts`）

- `Corridor` 的形状以第 3 节「P1 通用约定」为准：有 `polygons`（每个 = 外环 + 洞）和 `walls`，没有 `bands`。
- 墙段 = 所有环（外环和洞）简化后的边；墙高 2 m，厚 0.5 m，中线压在环的边上。
- 路面渲染和"是否在走廊内"都只看 `polygons`，不看单条 edge。

---

## 2. P0 物理试验场

> 按 Design Doc v2 重拆（2026-12-09）。本节覆盖第 0 节里和它冲突的旧约定（旧目录 `src/sim`、`src/map` 等不再用）。
> 调度用的字段在 `.agents/state/tasks.json`；这里是每个任务的详细说明。验收测试在 `tests/acceptance/P0/`，对 implementer 锁定。

| ID | Task | 依赖 | tier | 组 |
|---|---|---|---|---|
| P0-1 | 骨架：Vite + TS、npm scripts、Vitest、Playwright、边界测试 | — | normal | P0-a |
| P0-2 | `engine/core`：循环、随机数、输入类型、游戏接口类型 | P0-1 | normal | P0-a |
| P0-3 | `engine/sim`：Rapier 世界包装 | P0-1 | normal | P0-a |
| P0-4 | `engine/vehicle`：车和调参 | P0-2, P0-3 | hard | P0-a |
| P0-5 | 游戏层：`GameDefinition`、`physics` 场景（无头可跑） | P0-4 | normal | P0-a |
| P0-6 | `engine/testkit`：`runHeadless`、bot、不变量、回放 | P0-5 | normal | P0-a |
| P0-7 | `npm run playtest`：无头一轮 + 报告 | P0-6 | normal | P0-a |
| P0-8 | `engine/render` + 浏览器外壳：看得见、WASD 能开、帧率上限 | P0-5 | normal | P0-b |
| P0-9 | 追车镜头 + 鼠标 | P0-8 | normal | P0-b |
| P0-10 | `window.__rd` + physics e2e | P0-9 | normal | P0-b |
| P0-11 | F9 报告 | P0-10 | normal | P0-b |
| P0-12 | `start.cmd` | P0-1 | normal | P0-b |

### P0 通用约定

- **目录**：`src/engine/<module>/index.ts` 是模块的唯一出口；游戏在 `src/games/rainier-drive/`。单元测试 `tests/unit/`，端到端 `tests/e2e/`。
- **坐标**：x = 东，y = 上，z = 南（北是 -z）。`heading` 弧度，0 = 朝北，顺时针为正；车头方向 = `(sin h, 0, -cos h)`。单位旋转（identity）= 朝北。
- **接口**：名字和形状照 Design Doc 第 4 节。下面"Planner 补的约定"是第 4 节没写死、但多个任务要对上的地方。
- **Planner 补的约定**（2026-12-09，记在 `PROGRESS.md`）
  1. `GameDefinition`、`Scene`、`EngineContext`、`VehicleCatalogEntry` 这些**类型**放在 `engine/core`（引擎不能 import 游戏）；游戏层实现它们。
  2. `EngineContext = { physics: PhysicsWorld; view: SceneView | null }`。`view` 为 `null` 表示无头（Node）。`SceneView` 接口在 `engine/render` 定义，`core` 只做 type-only import。
  3. `runHeadless` 的参数多一个必填的 `game: GameDefinition`（引擎不知道有哪个游戏，要由调用方传进来）。
  4. 倒车：`ControlInput` 没有倒车量。车在 `throttle = 0`、`brake > 0`、前进速度 < 0.5 m/s 时，把刹车当倒车油门，倒车极速约 8 m/s。
  5. `src/games/rainier-drive/index.ts` 导出：`game: GameDefinition`、`carPhysics: CarPhysicsSpec`（全游戏唯一一份）、`chaseCameraConfig: ChaseCameraConfig`。
  6. `physics` 场景的 `constraint` 不为空：是一个"场地围墙内"的 `WorldConstraint`，`no-tunnel` 不变量用它判断。
  7. `__rd.teleport` 在 P0 只接受场景提供的名字（`physics` 场景提供 `center`）；传经纬度要等 P1 的 `geo`，P0 里抛出说明性的错误。`__rd.autopilot` 同理，P1 才实现。
- **不做**（整个 P0）：HUD、路、geo、自动驾驶、车型外观、设置菜单、lil-gui 调参面板、声音。

### P0-1

**骨架**

- **目标**：`npm run dev` 能打开页面；所有命令契约（Design Doc 10）存在并能跑。
- **文件**：`package.json`、`tsconfig.json`、`vite.config.ts`、`playwright.config.ts`、`index.html`、`src/main.ts`、`.gitattributes`、`tests/unit/boundaries.test.ts`、`tests/e2e/smoke.spec.ts`。
- **做什么**
  - 依赖只用预先批准的清单（Design Doc 10）：`three`、`@dimforge/rapier3d-compat`；dev：`vite`、`typescript`、`vitest`、`@playwright/test`、`tsx`，加 `@types/three`、`@types/node`（类型包，视为同一批）。
  - scripts
    - `dev`：`vite`
    - `build`：`vite build`
    - `typecheck`：`tsc --noEmit`
    - `test`：`vitest run tests/unit`
    - `test:e2e`：`playwright test tests/e2e`
    - `test:acceptance`：`vitest run tests/acceptance && playwright test tests/acceptance`
    - `verify:logic`：`typecheck` + `test`
    - `verify`：`verify:logic` + `test:e2e`
    - `playtest`：`tsx tools/playtest/headless.ts`（P0-7 才有这个文件；现在先写上）
    - `verify:phase`：`verify` + `test:acceptance`
  - Vitest：`environment: 'node'`，`include: ['tests/**/*.test.ts']`（`*.spec.ts` 只归 Playwright）。
  - Playwright：`testDir: 'tests'`，`testMatch: '**/*.spec.ts'`；`webServer` 用 `npm run dev -- --port 5173 --strictPort`；Chromium 加 `--use-angle=swiftshader`、`--enable-unsafe-swiftshader`；首次 `npx playwright install chromium`。
  - `tsconfig.json`：`strict`；`include` 为 `src`、`tests/unit`、`tests/e2e`、`tools`。**不包含 `tests/acceptance`**（它引用还没写的模块，会让 typecheck 一直失败）。
  - `main.ts`：读 `?scene=`（默认 `physics`）、`?tiles=`、`?fps=`；未知的 scene 把错误显示在页面上。
  - `boundaries.test.ts`：扫描 `src/` 的 import，守住 Design Doc 3.1 的三条规则（空目录也要通过）。
  - `.gitattributes`：`*.cmd text eol=crlf`。
- **验收**：`npm run verify` 退出码 0。`smoke.spec.ts`：页面加载没有 console 报错；`?scene=bogus` 页面上能看到报错文字。

### P0-2

**`engine/core`**

- **目标**：画面帧率和物理步数解耦；有唯一的随机数来源；游戏接口的类型就位。
- **文件**：`src/engine/core/*`、`tests/unit/loop.test.ts`、`tests/unit/rng.test.ts`。
- **做什么**
  - Design Doc 4.1 的全部导出：`SIM_HZ`、`SIM_DT`、`ControlInput`、`Stepper`、`createLoop`、`createRng`。
  - `createLoop`：累加器；一帧的 `dt` 夹到 0.25 s；`fpsCap()` 大于 0 时跳过太早到来的帧。循环核心写成不依赖 `requestAnimationFrame` 的纯函数，方便测。
  - 类型：`GameDefinition`、`Scene`、`EngineContext`、`VehicleCatalogEntry`（Design Doc 4.10 + 上面的约定 1、2）。
- **不做**：读键盘（P0-8）；`DebugApi` 的实现（P0-10）。
- **验收**：`loop.test.ts`：60 次 `dt = 1/60` 共 60 步；一次 `dt = 1` 不超过 0.25 s 的步数；`stepManually(n)` 和循环走 n 步的结果一致；`fpsCap = 30` 时每秒渲染次数约 30 而物理步数仍是 60。`rng.test.ts`：同一 seed 序列相同，不同 seed 不同，值在 [0, 1)。

### P0-3

**`engine/sim`**

- **目标**：Node 里能建物理世界、加静态盒子、推进、向下射线。
- **文件**：`src/engine/sim/*`、`tests/unit/sim.test.ts`。
- **做什么**：Design Doc 4.2 的接口。`createPhysicsWorld()` 内部缓存 Rapier 的初始化；重力 -9.81；步长 `SIM_DT`。
- **不做**：不认识车和路。为了单测需要的动态刚体，直接用 `raw`，不加公开接口。
- **验收**：`sim.test.ts`：盒子从 10 m 落到地面，停住的高度正确；`raycastDown` 打到地面的点和法线正确；`remove` 之后射线打不到；两个全新世界逐步结果相同。

### P0-4

**`engine/vehicle`（hard）**

- **目标**：车能加速、刹车、倒车、转向、手刹；撞墙不穿不飞；可重放。
- **文件**：`src/engine/vehicle/*`、`tests/unit/car.test.ts`、`data/cars.json`（只写 `physics` 一段）。
- **做什么**
  - Design Doc 4.3 的接口和实现要点（Rapier raycast vehicle controller，底盘开 CCD，重心放低）。
  - `spawn(pose)`：`pose.position` 是底盘中心；车落下后自己稳住。
  - 倒车按约定 4。手刹只锁后轮。
  - 调出一份 `CarPhysicsSpec` 让下面的验收范围全部通过。设计值：1500 kg、碰撞盒 4.6 × 1.8 × 1.5 m、极速 30 m/s、0 到极速约 10 秒。改了设计值要同步 Design Doc 第 6 节。
  - 这份 spec 先放在 `tests/unit/car.test.ts` 能 import 到的地方（`src/engine/vehicle` 里的默认值），P0-5 由游戏层导出为 `carPhysics`。
- **不做**：读键盘；外观；车型差别。
- **验收**：`car.test.ts` 至少覆盖验收测试 `tests/acceptance/P0/car.acceptance.test.ts` 的每一条（加速、刹停距离、滑行、倒车、手刹、转向方向、高速打满方向不甩尾、全速撞墙、重放逐位相同），并打印平均每步耗时（目标 < 1 ms，断言 < 2 ms）。

### P0-5

**游戏层和 `physics` 场景**

- **目标**：一个能在 Node 里无头跑的完整场景：平地、围墙、几面测试墙、一辆车。
- **文件**：`src/games/rainier-drive/*`、`src/engine/scenery/*`（只有 `createFlatScenery`）、`tests/unit/physics-scene.test.ts`。
- **做什么**
  - `game: GameDefinition`：`id`、`defaultScene: 'physics'`、`scenes.physics`、`vehicles`（一辆占位车）、`bindings`、`routes: {}`、`teleports: {}`。
  - `bindings(keys)`：W 油门、S 刹车（倒车由车处理）、A / D 转向、空格手刹。键名用 `KeyboardEvent.code`。
  - `physics` 场景：500 m 见方平地，四周 2 m 高的墙，场内 3 面测试墙（坐标写成导出的常量）；车在中心朝北。
  - `Scene`：`active`、`possess()`、`constraint`（约定 6）、`scenery`（平地）、`step(input)`（`applyInput` → `physics.step()` → `postStep`）、`dispose()`。
  - `ctx.view` 不为 `null` 时，把地面、墙、车登记成可见的盒子，并在 `step` 之后更新车的位置；为 `null` 时什么都不画。
  - 导出 `carPhysics`、`chaseCameraConfig`（距离 12 m、高 8 m，其余取合理值）。
- **不做**：渲染器本身（P0-8）；鼠标（P0-9）。
- **验收**：`physics-scene.test.ts`（无头）：场景建得起来；`active.kind === 'car'`；油门 300 步后车向北移动；`possess()` 换成另一辆车后 `step` 驱动的是新车；`constraint.contains` 场内为真、墙外为假；`bindings` 的每个键映射正确。

### P0-6

**`engine/testkit`**

- **目标**：程序自己开车、自己判断对错、留下回放。
- **文件**：`src/engine/testkit/*`、`tests/unit/testkit.test.ts`。
- **做什么**
  - Design Doc 4.9 里 P0 要的部分：`Bot`、`monkey(seed)`、`replayBot(rec)`、`Recording`、`Invariant`、`INVARIANTS`、`runHeadless`、`RunResult`。
  - P0 的不变量（Design Doc 9.3）：`finite`、`no-tunnel`、`upright`、`speed-cap`。
  - `runHeadless` 按约定 3 多收一个 `game`；自己建物理世界和 `EngineContext`（`view: null`）；每一步检查不变量；`recording` 记下 seed、场景、出生位姿和全部输入。
  - `monkey`：每隔一段随机的步数换一组随机的油门、刹车、转向、手刹；全部来自 `createRng(seed)`。
- **不做**：`routeFollower`、`wallHugger`、`stopAndGo`（P1）；浏览器跑法（P1）。
- **验收**：`testkit.test.ts`：猴子跑 5,000 步没有违规；回放一份录像得到完全相同的 `distanceM`；一个必定失败的不变量会让 `ok` 为假并带上 tick 和状态；把车直接放到墙外，`no-tunnel` 会报。

### P0-7

**`npm run playtest`**

- **目标**：一条命令跑完无头的一轮试玩，并写出报告。
- **文件**：`tools/playtest/headless.ts`、`tools/playtest/report.ts`、`tests/unit/playtest-report.test.ts`。
- **做什么**
  - P0 的一轮：`physics` 场景，猴子 20,000 步 × 5 个 seed。
  - 输出到 `reports/playtest/<YYMMDD-HHMM>/`：`Report.md`（格式照 Design Doc 9.5，英文）、`summary.json`、每个违规一份 `replays/<id>.json`。
  - `summary.json`：`{ run, phase, commit, verdict: "PASS" | "FAIL", scenarios: [{ name, seed, ticks, distanceM, violations }] }`。
  - 有违规时退出码非 0。
- **不做**：截图（P1 的浏览器跑法）。
- **验收**：`playtest-report.test.ts`：给一组假的 `RunResult`，生成的 `Report.md` 有 verdict 行、每个违规一条 finding、stats 表；`npm run playtest` 退出码 0。

### P0-13

**修车：连按 A/D 熄火、踩油门时手刹失效、NaN 输入**（来自 playtest `261209-2257`，F1 / F2 为 S2，F7 为 S4）

- **目标**：键盘玩家左右连点方向、或踩着油门拉手刹时，车的表现合理。
- **文件**：`src/engine/vehicle/car.ts`、`tests/unit/car-regression.test.ts`（planner 已写好，在 `.agents/state/regressions/`，原样移入 `tests/unit/`，不许改断言）、必要时 `data/cars.json` 和 `DEFAULT_CAR_PHYSICS`（两处保持一致）。
- **做什么**：
  - F1：全油门下方向每 1 / 5 / 20 tick 在 -1 / +1 之间切换，600 tick 后速度仍 > 15 m/s；高速时连点不把速度打掉 30% 以上。先查原因（转向无速率限制、轮胎侧向力吃掉驱动力等），再修。
  - F2：油门踩住时拉手刹，120 tick 内速度比拉之前至少低 2 m/s。
  - F7：`applyInput` 把非有限数当 0，并把各输入夹到合法范围。
- **不做**：重调手感；漂移模型。
- **验收**：`car-regression.test.ts` 全过；`car.test.ts` 和 `tests/acceptance/P0/car.acceptance.test.ts` 仍全过（数值带不变）；`npm run playtest` 仍 PASS。

### P0-14

**给 testkit 装牙：场景断言结果，speed-cap 用场景里的车的参数**（来自 playtest `261209-2257`，F3 / F4，S3）

- **目标**：坏掉的车（不响应油门 / 刹车 / 方向 / 手刹，或场景里没有墙）不能再通过 `npm run playtest`。
- **文件**：`tools/playtest/*`、`src/engine/testkit/*`、`tests/unit/playtest-scenarios.test.ts`、`tests/unit/testkit.test.ts`。
- **做什么**：
  - 脚本场景各自断言结果：加速场景要到 90% 极速；刹车场景要停下；转向场景航向要变且方向正确；手刹场景（松油门，另加一个踩油门的）要减速；撞墙场景车要停在墙前。断言失败算 violation，verdict 为 FAIL。
  - `handbrake-turns` 现在全程踩油门，等于没测手刹，改掉。
  - `speed-cap` 的极速来自被测的车：`Vehicle` 已有的参数或 `RunOptions.topSpeed`（可选，默认取场景当前车的参数），不再写死 `DEFAULT_CAR_PHYSICS`。
  - 单元测试用"变异车"（包一层 `Scene`，把油门 / 方向 / 刹车 / 手刹置 0 或反向）证明每个场景都能抓到对应的坏车。
- **不做**：改 monkey bot 的分布（F5，记入已知问题）；墙体穿透深度检查（F6，记入已知问题）。
- **验收**：两个单元测试文件全过；`npm run playtest` PASS；`tests/acceptance/P0/testkit.acceptance.test.ts` 和 `project.acceptance.test.ts` 的 playtest 断言仍过。

### P0-8

**`engine/render` 和浏览器外壳**

- **目标**：浏览器里看到平地、墙、方块车，WASD 能开，画面默认 30 fps。
- **文件**：`src/engine/render/*`、`src/engine/core/input.ts`、`src/main.ts`、`tests/e2e/physics.spec.ts`。
- **做什么**
  - `engine/render`：`createView(canvas)` 实现 `SceneView`（加盒子、设位姿、删除、渲染一帧）；环境光 + 平行光；`preserveDrawingBuffer: true`（F9 截图要用）。只有这里和 `scenery` 能 import `three`。
  - 平地：`createFlatScenery()` 的 `object3d` 加进画面，带网格线，能看出车在动。
  - 车：一个盒子，车头有一块浅色标记。
  - `core/input.ts`：收集按下的键（`KeyboardEvent.code`），交给 `game.bindings`；有 override 时键盘失效（P0-10 用）。
  - `main.ts`：建物理世界和 `view` → `game.scenes[scene](ctx)` → `createLoop`。`fpsCap`：`?fps=` 优先，其次 `localStorage`（读写包在 try/catch 里），默认 30；`0` = 不限。
  - 镜头先固定在车后上方（P0-9 换成追车镜头）。
- **不做**：鼠标镜头；HUD；设置菜单。
- **验收**：`physics.spec.ts`：页面加载无报错；画面不是一片纯色；按住 W 后车在动（用页面上能读到的状态判断，实现方式自定，P0-10 会换成 `__rd`）。

### P0-9

**追车镜头**

- **目标**：GTA 式车后上方视角；鼠标拖动绕车转；松手回车尾。
- **文件**：`src/engine/render/*`、`tests/unit/camera.test.ts`、`src/main.ts`（接鼠标）。
- **做什么**
  - `createChaseCamera(cfg)`（Design Doc 4.7）。计算部分写成不依赖 three 的纯函数。
  - 位置按 `positionLag` 平滑跟随；最后一次 `orbit()` 之后过 `recenterDelay` 秒，偏航角在 `recenterTime` 秒内回到 0。
  - 按住鼠标左键左右拖 → `orbit(dx * 系数)`；按住不动时不回正。`zoom()` 先留空实现（P3）。
- **不做**：上下俯仰；车内视角。
- **验收**：`camera.test.ts` 至少覆盖 `tests/acceptance/P0/camera.acceptance.test.ts` 的每一条。

### P0-10

**`window.__rd`**

- **目标**：脚本能读状态、代替键盘、暂停和单步、重放。
- **文件**：`src/engine/core/debug.ts`（或 `testkit` 里，实现者定）、`src/main.ts`、`tests/e2e/physics.spec.ts`。
- **做什么**
  - Design Doc 4.9 的 `RdDebug`，只在 dev 构建里挂上。
  - `state()`：P0 里 `roadName = ''`、`inConstraint` 用场景的 `constraint`；`fps` 和 `frameMsP95` 取最近约 2 秒。
  - `input(i)`：缺的字段补 0；`null` 交还键盘。`pause()` / `step(n)` / `resume()`：暂停时 `step(n)` 同步走 n 个物理步。
  - `teleport`、`autopilot` 按约定 7。`replay(rec)`：复位到录像的出生位姿并按录像输入走。
  - `report()` 在 P0-11 实现；现在先返回被拒绝的 Promise。
- **验收**：`physics.spec.ts` 改用 `__rd`：`pause()` 后 `input({ throttle: 1 })` + `step(300)`，`speed > 5`；`input(null)` 后键盘 W 仍然能开；`teleport('center')` 回到中心；同一份录像 `replay` 两次终点相同。

### P0-11

**F9 报告**

- **目标**：按 F9，截图和状态落到 `debug/`。
- **文件**：`src/engine/core/debug.ts`、`vite.config.ts`、`tests/e2e/report.spec.ts`。
- **做什么**
  - 客户端：F9 或 `__rd.report(note)` → 画布截图 + `state()` + 最近 10 秒（600 步）的输入回放 + note，`POST` 给 dev server。
  - `vite.config.ts` 里一个 inline plugin：写进 `debug/<YYMMDD-HHMMSS>/`：`screenshot.png`、`state.json`、`replay.json`（`Recording` 的形状）、`note.txt`；返回目录路径。
  - `__rd.report()` 返回这个路径。
- **不做**：生产构建里的支持；A/B 参数切换（需要时再加）。
- **验收**：`report.spec.ts`：调用后 `debug/` 里新出现一个目录，`screenshot.png` 大于 1 KB，`state.json` 有 `speed`，`replay.json` 有 `inputs`。

### P0-12

**`start.cmd`**

- **目标**：双击就能玩。
- **文件**：`start.cmd`、`tests/unit/startcmd.test.ts`。
- **做什么**：`cd /d "%~dp0"`；找不到 `node` 就提示并 `pause`；没有 `node_modules` 就 `call npm install`，失败则 `pause` 退出；然后 `call npm run dev -- --open`。
- **不做**：自动装 Node；更新检测。
- **验收**：`startcmd.test.ts`：CRLF 行尾；含 `%~dp0`、`npm install`、`npm run dev -- --open`；`node_modules` 的判断在 `npm install` 之前。真机双击由用户在阶段末做一次。

### P0-16

**浏览器外壳修补**（来自阶段末 playtest `261209-2334`：F1 为 S2，其余 S3 / S4）

- **目标**：画面铺满窗口且页面不会滚动；坏的 URL 参数不会把游戏弄黑。
- **文件**：`index.html`、`src/main.ts`、`src/engine/render/view.ts`、`src/engine/core/debug.ts`、`tests/e2e/shell-regression.spec.ts`（planner 已写好，不许改断言）。
- **做什么**：
  - F1：画布顶到 (0, 0)，铺满窗口，`body` 不出现滚动条（`#error` 空的时候不占位）；游戏用到的键（Space、方向键、PageUp / PageDown / Home / End）`preventDefault`，F5、F12、Ctrl 组合键等浏览器按键不拦。
  - F2：`?fps=` 只接受 0（不限）或 5 到 240 之间的数；其它值忽略、不写入 `localStorage`；`localStorage` 里读到非法值时也回到 30。
  - F4：场景查找用 `Object.hasOwn`，`?scene=__proto__` 之类显示 "Unknown scene"。
  - F5：`report()` 截图前先渲染一帧，保证不是空白图。
  - F7：渲染器 `setPixelRatio(min(devicePixelRatio, 2))`，resize 时保持。
  - F8：`__rd.replay` 先校验 `spawn` 和 `inputs` 都是有限数，不合法就抛错，不动车。
- **不做**：镜头穿墙（F3）、贴墙蹭行速度（F6）、打包分块（F10），记入已知问题。
- **验收**：`shell-regression.spec.ts` 全过；`npm run verify:phase` 全过。

### P0-15

**追车镜头：鼠标上下拖动改俯仰**（用户试玩后提出，2026-12-09）

- **目标**：按住左键拖动时，左右转、上下抬高或压低镜头；松手后和水平方向一样回到默认位置。
- **文件**：`src/engine/render/chase-math.ts`、`chase-camera.ts`、`view.ts`、`src/main.ts`、`src/games/rainier-drive/camera.ts`、`tests/unit/camera.test.ts`。
- **做什么**：
  - `orbit(deltaYaw, deltaPitch = 0)`：第二个参数是新增的可选项，原有调用不变。
  - 俯仰是相机绕车的仰角偏移：保持到车的距离不变，在球面上移动。向上拖（鼠标往屏幕上方）镜头升高、更俯视；向下拖镜头降低。
  - 仰角夹在配置的范围内：`ChaseCameraConfig` 新增可选的 `minPitch` / `maxPitch`（弧度，相对地平面的仰角），默认约 5° 到 80°，所以镜头不会钻到地面以下，也不会翻过头顶。
  - 回正：松手 `recenterDelay` 秒后，俯仰偏移和水平偏移一起在 `recenterTime` 内回到 0。
  - 鼠标灵敏度和水平一致（0.005 rad / px）。
- **不做**：滚轮缩放；pointer lock；触屏。
- **验收**：`camera.test.ts` 新增：向上拖后相机更高且到车距离不变；夹在上下限；永不低于地面；松手后回到默认高度；`orbit(yaw)` 单参数行为不变。`tests/acceptance/P0/camera.acceptance.test.ts` 仍全过。

### P0-17

**修帧率上限：默认 30 fps 实际只有约 22 fps，且忽快忽慢**（来自 evaluator 第 1 轮 B1，S2）

- **目标**：上限 30 时真的是每秒 30 帧、间隔均匀；上限 60 时在 60 Hz 屏上每帧都画。
- **文件**：`src/engine/core/loop.ts`、`tests/unit/loop.test.ts`、`tests/e2e/fps.spec.ts`。
- **原因**：原来"累计时间 < 1/cap 就跳过"的判断，遇到真实的帧时间戳（两帧有时 33.3 ms、有时 33.4 ms）会多等一次屏幕刷新。
- **做什么**：离该画的时刻不到 10% 间隔就现在画；超出的时间带到下一帧，平均帧率不变；物理用的时间和上限计时分开记，物理仍是每秒 60 步。
- **验收**：`loop.test.ts` 的 B1 用例（60 / 120 / 144 Hz，时间戳取整或抖动）全过；`fps.spec.ts` 在浏览器里量到上限 30 时 27 到 33 fps、p95 ≤ 40 ms，上限 60 时 ≥ 55 fps。

### P0 退出清单

| Roadmap "做完的标志" / Requirements | 验收测试 |
|---|---|
| 车的加速、刹车、撞墙自动测试通过（F2.1 到 F2.4） | `tests/acceptance/P0/car.acceptance.test.ts` |
| 镜头跟随、鼠标转、松手回正（F3.1 到 F3.3） | `camera.acceptance.test.ts` |
| 无头试玩和不变量、回放 | `testkit.acceptance.test.ts`、`project.acceptance.test.ts` |
| 浏览器里能开、调试接口、F9 | `browser.acceptance.spec.ts` |
| 命令契约、`start.cmd`（F1.1） | `project.acceptance.test.ts` |
| 你双击能开 | 阶段末你玩 10 分钟 |

---

## 3. P1 道路走廊

> 按 Design Doc v2 重拆（2026-12-10），和 `.agents/state/tasks.json` 一致。目标：在灰色的真实路网上开完 Space Needle ↔ SeaTac 一圈，车出不了路面。
> 用户已定（2026-12-10）：路网由 agent 直接从 Overpass 拉；路口合并用新依赖 `polygon-clipping`。

| ID | 任务 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P1-1 | `engine/geo`：经纬度和本地米制互转 | — | Sonnet | P1-a |
| P1-2 | 拉 OSM 路网：`tools/fetch-osm.ts` → `data/loop-roads.json` | — | Sonnet | P1-a |
| P1-3 | `engine/world` 道路图：建图、最近边、寻路 | P1-1、P1-2 | Sonnet | P1-a |
| P1-4 | 游戏层的路网和环线：`roadWorld()`、`routes.loop`、`teleports` | P1-3 | Sonnet | P1-a |
| P1-5 | 折线偏移和带子 | P1-1 | Opus | P1-a |
| P1-6 | 走廊：并集、路口、墙段、`contains`、`nearestValidPose` | P1-3、P1-5 | Opus | P1-a |
| P1-7 | 走廊碰撞体、`spawn(pose, speed)`、蹭墙滑行、`corridor` 场景（无头）、复位 | P1-4、P1-6 | Opus | P1-a |
| P1-8 | `followRoute` bot，无头跑完整圈 | P1-7 | Opus | P1-a |
| P1-9 | `npm run playtest` 加走廊场景 | P1-8 | Sonnet | P1-a |
| P1-10 | 浏览器里的 `corridor` 场景：路面、边线、出生点 | P1-7 | Sonnet | P1-b |
| P1-11 | HUD：mph 和路名 | P1-10 | Sonnet | P1-b |
| P1-12 | 按 R 复位、按经纬度 `teleport`、`__rd.autopilot` | P1-11、P1-8 | Sonnet | P1-b |
| P1-13 | 默认场景改为 `corridor`，README、Developer Guide 和 Design Doc 同步 | P1-12 | Sonnet | P1-b |

### P1 通用约定

1. **P0 的约定继续有效**（第 2 节"P0 通用约定"），Design Doc 第 4 节开头的"P0 落地后的接口差异"表也是契约的一部分。
2. **目录**：`src/engine/geo`、`src/engine/world` 是新模块，各自只从 `index.ts` 导出。`engine/world` 不 import `three`，不渲染。第 1 节里写的 `src/map/*` 路径一律读作 `src/engine/world/*`。
3. **形状以 Design Doc 4.4、4.5 为准**（点是 `Vec3`，y = 0；`RoadGraph` 带 `nearestEdge`、`route`）；第 1.2、1.3 节里和它冲突的地方（`Pt = [x, z]`、`shortestPath` 返回边下标）作废。本阶段新增：
   - `RoadGraph.nearestNode(p: Vec3): number`（节点 id）。
   - `Corridor`：实现 `WorldConstraint`，另有只读的 `polygons: Vec3[][][]`（每块 = [外环, ...洞]）和 `walls: Float32Array`（墙段 `x1, z1, x2, z2` 连续排列）。
   - `Vehicle.spawn(pose, forwardSpeed = 0)`：第二个参数是沿车头方向的初速（m/s）。
   - `Scene.reset?(): void`：把当前的车摆回 `constraint.nearestValidPose`，摆正、速度清零。
   - `followRoute(route: Vec3[], opts?: { cruise?: number }): Bot & { progress(): number }`，`progress()` 是 0 到 1 的完成比例。
4. **`WorldConstraint` 和 `LatLon` 搬家**：类型的定义分别搬到 `engine/world` 和 `engine/geo`，`engine/core/game.ts` 改成 type-only 的转出（P1-1、P1-6 各做各的）。
5. **游戏层导出**（`src/games/rainier-drive/index.ts`）：`ORIGIN`（Space Needle 的经纬度）、`roadWorld(): { enu, graph, corridor }`（同步、只建一次）、`game.scenes.corridor`、`game.routes.loop`（闭合的稠密折线，经纬度）、`game.teleports`（`spaceNeedle`、`seatac`、`i5`）。
6. **数据**：`data/loop-roads.json` 提交进仓库；游戏和测试运行时不联网。只有 P1-2 的脚本联网，只访问 Overpass 的公开接口，User-Agent 用通用名字，不带任何个人信息。
7. **速度单位**：内部一律 m/s；只有 HUD 显示 mph。
8. **验收测试**在 `tests/acceptance/P1/`，锁定；`npm run test:acceptance` 会同时跑 P0 和 P1 的。P1 做完前 P1 的那几个文件会失败，所以阶段中途的完成判定仍是 `npm run verify`。

### P1-1

**`engine/geo`**

- **目标**：经纬度和本地米制坐标互转，原点 Space Needle。
- **文件**：`src/engine/geo/*`、`tests/unit/geo.test.ts`、`src/engine/core/game.ts`（`LatLon` 改为从 geo 转出）。
- **做什么**：`createEnu(origin)` 返回 `toLocal(LatLon): Vec3`、`toLatLon(Vec3): LatLon`；x = 东，z = 南（北是 -z），y = 0。用等距圆柱近似加纬度修正即可，25 km 内往返误差 < 1 cm。
- **不做**：高程、大地水准面。
- **验收**：`geo.test.ts`：原点到 (0,0,0)；往返 < 1 cm；向北 1 km 的点 z 在 -1000 ± 10；`tests/acceptance/P1/world.acceptance.test.ts` 的 `engine/geo` 一组里不依赖游戏层的用例通过。

### P1-2

**拉 OSM 路网**

- **目标**：一次性把路网拉下来提交进仓库。
- **文件**：`tools/fetch-osm.ts`、`package.json`（加 `"fetch:osm": "tsx tools/fetch-osm.ts"`）、`data/loop-roads.json`、`tests/unit/loopdata.test.ts`。
- **做什么**：用 TypeScript 和 Node 自带的 `fetch`，按第 1.1 节的格式输出；`oneway=reversible` 的 way 不收；跑完打印 way 数、节点数、文件大小。
  - 三个 Overpass 查询（`out json; [timeout:180]`），合并去重：
    1. 高速：`ref` 为 `I 5`、`SR 518`、`SR 509`、`SR 99` 的 motorway / trunk / primary，限在环线 bbox（约 47.43 到 47.63，-122.36 到 -122.28）；排除 `tunnel=yes`。
    2. 匝道和连接路：查询 1 结果 300 m 内的 `*_link`，加 SeaTac 航站楼周边 bbox 里的 trunk / primary / secondary（Airport Expressway、到达层和出发层）。
    3. 城区网格：`gridBbox` 内 `highway` 属于 motorway 到 residential、unclassified、living_street、`*_link`；不收 service、footway、cycleway、track。
  - 镜像：`overpass-api.de` 失败换 `overpass.kumi.systems`；每个查询最多重试 2 次，间隔 30 秒。
  - `nodes`、`ways` 按 id 排序，重跑时 diff 最小（另见第 4 节 R6、R7、R8）。
- **不做**：高度、地标、建筑。
- **验收**：`npm run fetch:osm` 退出码 0 并写出文件；`loopdata.test.ts`：每个 way 的节点都有坐标；文件 < 15 MB；有 ref 含 `I 5`、`SR 518`、`SR 509`、`SR 99` 的 way 和 name 为 `Alaskan Way` 的 way；没有 `tunnel: true` 的 `SR 99` way。联网失败重试后仍不行：任务标 `blocked`，写明报错，不要造假数据。

### P1-3

**`engine/world` 道路图**

- **目标**：从 JSON 得到能查最近的路、能寻路的图。
- **文件**：`src/engine/world/roadgraph.ts`、`index.ts`、`tests/unit/roadgraph.test.ts`。
- **做什么**：`buildRoadGraph(data, enu)`：way 在端点和共用节点处切成 edge，补默认车道数（第 1.2 节的表），`width = lanes × 3.5`。`nearestEdge(p)`、`nearestNode(p)`、`route(from, to)`（Dijkstra，按长度，遵守单行，返回节点 id 序列，走不通返回空数组）。最近查询要有简单的格子索引：HUD 和 bot 每秒会调很多次。
- **不做**：转弯限制、车道级路径。
- **验收**：`roadgraph.test.ts`：合成数据里两条交叉 way 切成 4 条边；单行边反向不可达；真实数据 Space Needle ↔ SeaTac 双向有路径；真实数据建图 < 500 ms；`nearestEdge` 1000 次 < 100 ms。

### P1-4

**游戏层的路网和环线**

- **目标**：游戏有一条确定的"官方环线"和几个传送点。
- **文件**：`src/games/rainier-drive/roads.ts`、`index.ts`、`tests/unit/loop-route.test.ts`。
- **做什么**：`ORIGIN`；`roadWorld()`（P1-6 之前 `corridor` 字段可以先抛错或缺省，P1-6 接上）；`LOOP_VIA` 约 8 个途经点（I-5 Boeing Field 段、SR-518 中段、SeaTac 航站楼前、SR-509 中段、1st Ave S Bridge、Alaskan Way、回到 Space Needle），相邻途经点之间 `route`，拼成闭合折线，点距不超过 50 m（长边要加密），转成经纬度放进 `game.routes.loop`；`game.teleports` 给 `spaceNeedle`、`seatac`、`i5`。
- **不做**：多条路线。
- **验收**：`loop-route.test.ts`：路线闭合；总长 35 到 60 km；沿途最近边的 ref / name 集合含 `I 5`、`SR 518`、`SR 509`、`SR 99`、`Alaskan Way`。走不通时测试要能打印断在哪两个途经点之间。

### P1-5

**折线偏移和带子**

- **目标**：把中心线变成有宽度的带子，转角不打结。
- **文件**：`src/engine/world/offset.ts`、`tests/unit/offset.test.ts`。
- **做什么**：点用 `Vec3`（y = 0）。
  - `offsetPolyline(pts, d)`：`d > 0` 偏向行驶方向左侧；先去掉相距 < 0.05 m 的重复点。
  - 拐角用 miter；miter 长度超过 `2|d|` 时改成 bevel（两个点）。
  - `ribbon(pts, halfWidth)` = 左偏移 + 反向的右偏移，围成一个环。
- **不做**：圆角、可变宽度。
- **验收**：四条用例。
  - 直线：偏移后每个点到原线的距离 = `|d|`（误差 1e-6）。
  - 90° 拐角：miter 点在 (d, d) 方向。
  - 170° 回头弯：走 bevel，所有偏移点到原线的距离 ≤ `2|d|`。
  - 锯齿线：输出点数 ≤ 输入点数 × 2。

### P1-6

**走廊**

- **目标**：路网变成一整块路面多边形和一组墙段，路口内部没有墙；并实现 `WorldConstraint` 的查询部分。
- **文件**：`src/engine/world/corridor.ts`、`index.ts`、`tests/unit/corridor.test.ts`、`package.json`（加依赖 `polygon-clipping`，用户已批准）、`src/engine/core/game.ts`（`WorldConstraint` 改为从 world 转出）、`src/games/rainier-drive/roads.ts`（`roadWorld().corridor` 接上）。
- **做什么**：`buildCorridor` 分五步。
  1. 每条 edge 生成 `ribbon(pts, width / 2)`。
  2. 每个度数 ≥ 3 的节点加一个 12 边形，半径 = 相连 edge 的最大半宽，补住路口外角的缺口。
  3. 全部求并集（`polygon-clipping`），得到 `polygons`。
  4. 每个环做 Douglas-Peucker 简化（容差 0.3 m），丢掉面积 < 20 m² 的洞。
  5. 环的边写进 `walls`；查询要快就自己建空间索引，但不放进 `Corridor` 的公开形状。
- **查询**：`contains(p, margin = 0)`：在多边形内且离最近的墙至少 `margin` 米。`nearestValidPose(p)`：最近 edge 上最近的点，y 取车的出生高度，朝向沿 edge 的行驶方向。并集太慢或出碎片时按第 4 节 R4 分块。
- **不做**：碰撞体（P1-7）、高度、车道线。
- **验收**：合成用例三条：T 字路口的中心在走廊内，且没有墙段离中心 < 半宽 - 0.1 m；十字路口 4 个外角各有 1 个点在走廊外；两条重叠的平行 ribbon 只得到 1 个多边形，中间没有墙。真实数据：建走廊 < 1500 ms，环线每个点都 `contains`，墙段数 < 40000；`tests/acceptance/P1/world.acceptance.test.ts` 全过。

### P1-7

**走廊碰撞体、初速、蹭墙滑行、`corridor` 场景、复位**

- **目标**：车在走廊里开，撞不出去，蹭着墙能滑。
- **文件**：`src/engine/world/corridor.ts`（`addColliders`）、`src/engine/sim/*`（墙的摩擦等需要的新增项）、`src/engine/vehicle/car.ts`（`spawn(pose, forwardSpeed)`、蹭墙）、`src/games/rainier-drive/corridor-scene.ts`、`index.ts`、`tests/unit/walls.test.ts`。
- **做什么**：
  - `addColliders`：一块覆盖路网的地面加每个墙段一个盒子（高 2 m，厚度够防穿，第 4 节 R10）；墙摩擦 0。
  - `spawn(pose, forwardSpeed = 0)`：设好线速度，并让车轮和转向的内部状态一致。
  - 蹭墙：P0 试玩发现小角度顶墙只能 3.7 m/s 蹭行（已知问题 F6），本任务要让 30° 到 40° 入射的车在 3 秒后仍有 > 5 m/s。
  - `corridor` 场景（无头可跑）：出生在离 Space Needle 最近的路上，车头沿路；`constraint` 是走廊；`safePoses` 给三个传送点；`reset()`。
- **不做**：渲染（P1-10）；路面三角网格。
- **验收**：`walls.test.ts`（和验收测试同样的 100 次撞墙）；`tests/acceptance/P1/drive.acceptance.test.ts` 的 `corridor scene` 一组全过；P0 的验收测试和 `npm run playtest` 仍全过（车的手感数值带不变）。

### P1-8

**`followRoute` bot，无头跑完整圈**

- **目标**：证明整条环线能开完、不出走廊。
- **文件**：`src/engine/testkit/bots.ts`、`index.ts`、`tests/unit/follow-route.test.ts`。
- **做什么**：纯追踪：前视距离随车速变；弯前按曲率减速；目标速度默认 22 m/s。`progress()` 返回沿路线走过的比例。车卡住超过 5 秒算失败，不要靠倒车脱困来掩盖。必要时可以调 bot 的参数，但不许为了过测试改车的调参或放宽不变量。
- **不做**：避让其它车、浏览器里的整圈。
- **验收**：`follow-route.test.ts`（合成的直线、90° 弯、S 弯各一条）；`tests/acceptance/P1/drive.acceptance.test.ts` 的整圈用例通过，并在任务备注里记下用时和最大偏离。

### P1-9

**`npm run playtest` 加走廊场景**

- **目标**：每次试玩都覆盖走廊。
- **文件**：`tools/playtest/*`、`tests/unit/playtest-scenarios.test.ts`。
- **做什么**：加场景：环线三段各跟线 20,000 tick（Space Needle、I-5、SeaTac 起步）；走廊里的随机 bot 3 个 seed；100 次撞墙；复位。`no-tunnel` 用走廊的 `contains`。`summary.json` 的 `phase` 写 `P1`，P0 的场景保留。
- **不做**：浏览器 playtest。
- **验收**：`npm run playtest` PASS；"车不响应方向"和"没有墙"两种坏车各至少被一个走廊场景抓到（单元测试）；P0 的 `project.acceptance.test.ts` 里对 `summary.json` 的断言如果和 `phase: 'P1'` 冲突，停下来报告，不要改验收测试。

### P1-10

**浏览器里的 `corridor` 场景**

- **目标**：`?scene=corridor` 看到灰路面、白边线，车在 Space Needle 旁的路上。
- **文件**：`src/engine/render/*`（`SceneView` 加画多边形和线段的方法）、`src/games/rainier-drive/corridor-scene.ts`、`src/main.ts`、`tests/e2e/corridor.spec.ts`。
- **做什么**：路面用走廊的 `polygons`（带洞），灰色，略高于地面；边线用 `walls`，白色；墙本身不画。几何体合并成少数几个 mesh，45 km 的路不能一段一个 draw call。镜头远裁剪面和雾要让远处的路自然消失。`state().inConstraint` 用走廊。
- **不做**：车道线、路牌、高度、建筑。
- **验收**：`corridor.spec.ts`：加载 < 5 秒、无报错、画面不是纯色、只请求 localhost；`tests/acceptance/P1/browser.acceptance.spec.ts` 第一条通过。

### P1-11

**HUD**

- **目标**：屏幕上看到车速（mph）和当前路名。
- **文件**：`src/games/rainier-drive/hud.ts`、`src/main.ts`、`src/engine/core/debug.ts`（`state().roadName`）。
- **做什么**：`#hud` 一个 DOM 块；车速整数 mph；路名每 6 步查一次 `nearestEdge`，显示 `name`，没有就显示 `ref`（`I 5` 显示成 `I-5`），都没有显示 `—`；`physics` 场景只显示车速。
- **不做**：小地图、样式打磨、设置菜单。
- **验收**：`tests/acceptance/P1/browser.acceptance.spec.ts` 的 HUD 用例通过。

### P1-12

**按 R 复位、按经纬度 `teleport`、`__rd.autopilot`**

- **目标**：卡住能自救；脚本和 playtester 能跳到任意地点并让车自己开。
- **文件**：`src/main.ts`、`src/engine/core/debug.ts`、`src/games/rainier-drive/bindings.ts`、`tests/e2e/corridor.spec.ts`。
- **做什么**：按 `R` 调 `scene.reset()`；`teleport({lat, lon})` 落到 `constraint.nearestValidPose`，没有约束的场景仍然拒绝；`autopilot('loop')` 用 `followRoute` 接管输入，`autopilot(null)` 交还；键盘有输入时自动驾驶让位。`__rd.report` 的回放记下起步速度（P0 已知问题）。
- **不做**：地图上点选传送。
- **验收**：`tests/acceptance/P1/browser.acceptance.spec.ts` 全过。

### P1-13

**默认场景和文档**

- **目标**：双击 `start.cmd` 直接进走廊；文档和代码一致。
- **文件**：`src/games/rainier-drive/index.ts`、`README.md`、`docs/Developer Guide.md`、`docs/Design Doc.md`、受影响的测试。
- **做什么**：`defaultScene` 改为 `corridor`（P0 验收测试断言默认是 `physics`：这一条和本任务冲突，停下来报告，由 planner 处理）；README 第 2、3 节用平白的话更新（现在能做什么、加 `R` 键；不写技术细节），Developer Guide 第 3 节加 HUD、`?scene=`；Design Doc 第 4 节的差异表并进各小节，加上 P1 的差异。
- **验收**：`npm run verify:phase` 全过。

### P1 退出清单

| Roadmap "做完的标志" / Requirements | 验收测试 |
|---|---|
| 自动驾驶跑完一圈全程不出路面 | `drive.acceptance.test.ts`：整圈 |
| 撞墙 100 次不穿 | `drive.acceptance.test.ts`：100 次撞墙 |
| F1.2 开局在 Space Needle 旁的路上，车头沿路 | `drive.acceptance.test.ts`、`browser.acceptance.spec.ts` 第一条 |
| F2.6 按 R 回到路上摆正 | `drive.acceptance.test.ts`：reset；`browser.acceptance.spec.ts`：R |
| F5.1 能开完整条环线；F5.5 匝道走得通 | `world.acceptance.test.ts`：路径和环线；整圈 |
| F5.2 城区街道能开 | `world.acceptance.test.ts`：Downtown 连通 |
| F5.3 蹭墙滑行；F5.4 不掉出地图 | 100 次撞墙（小角度 80% 以上仍在滑） |
| F6.1 车速 mph；F6.2 路名 | `browser.acceptance.spec.ts`：HUD |
| 运行时不联网 | `browser.acceptance.spec.ts` 第一条 |
| 你开一段真实的路 | 人工：阶段末你玩 10 分钟 |

---

## 4. 给实现者的风险清单

| # | 风险 | 可能的表现 | 出路 |
|---|---|---|---|
| R1 | Rapier WASM 在 Vitest 里初始化 | `init` 报错或每个测试文件重复加载变慢 | 用 `-compat` 包（WASM 内联）；`createPhysicsWorld()` 负责初始化 WASM |
| R2 | 确定性被破坏 | 重放测试偶尔不相等 | 每次测试新建 world；不读 `performance.now()`；输入序列用固定种子；只比同一进程内的结果 |
| R3 | 路口合并要新依赖 `polygon-clipping` | 已批准（2026-12-10），在 Design Doc 依赖清单里 | P1-6 安装；不用再问 |
| R4 | 大并集太慢或出现精度异常 | `buildCorridor` > 1 s，或结果有碎片、自交 | 坐标先四舍五入到 1 cm；按 500 m 格子分块并集，再删掉落在格子边界上的墙段 |
| R5 | OSM 双幅高速（I-5 两个方向是两条 way） | 中间分隔带成了细长的洞，或两幅重叠 | 细洞保留（就是中央护栏）；面积 < 20 m² 的碎洞丢掉 |
| R6 | 单行和可逆车道 | I-5 express lanes 是 `oneway=reversible` 或带条件，寻路走不通 | `tools/fetch-osm.ts` 不收 `oneway=reversible`；寻路失败时先打印断开处的 edge id |
| R7 | 匝道没有 `ref` | 环线在立交处断开 | P1-2 的查询 2 用 300 m `around` 收 `*_link`；`loop-route.test.ts` 能定位到断开的途经段 |
| R8 | Overpass 查询太大或超时 | 504、`runtime error: Query timed out` | 拆成 3 个查询；`[timeout:180][maxsize:536870912]`；换镜像；最后退路是缩小 bbox 分片查 |
| R9 | 连不到 Overpass（云端会话常见） | P1-2 卡住 | 任务标 `blocked` 并写明报错；请用户在 PC 上跑一次 `npm run fetch:osm` |
| R10 | 薄墙被高速车穿过 | 100 次撞墙里偶尔出界 | 底盘开 CCD；墙厚 0.5 m 不够就加到 1 m |
| R11 | SwiftShader 下帧率很低 | e2e 里 30 秒开不出 200 m | sim 按步数推进，不受帧率影响；必要时 e2e 等待改成按 `state().step` 判断 |
| R12 | Playwright 浏览器下载 | `npx playwright install` 失败 | 走 npm 的代理设置；不行就用系统 Chromium，`executablePath` 指过去 |
| R13 | 整圈测试太慢 | `tests/acceptance/P1/drive.acceptance.test.ts` 的整圈用例超过 10 分钟 | 只把车 300 m 内的墙段加进世界（按需增删） |
