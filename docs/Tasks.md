# Rainier Drive Tasks：P0 到 P4

> 把 Design Doc 的 P0（物理试验场）、P1（道路走廊）、P2（西雅图景色）、P3（路牌与界面）和 P4（路上的车和人）拆成一个 task 一个 commit 的清单，给开发 agent 照着做。
> 依据：Design Doc 第 2 节全部决策（2026-12-09 确认）。P2 拆于 2026-12-10（第 4 节）；P3、P4 拆于 2026-12-12（第 6、7 节）。
> 第 2 节（P0）已按 Design Doc v2 重拆（2026-12-09）；它的表只列 P0-1 到 P0-12，返工任务 P0-13 到 P0-17 只有详细小节，P0-18 的说明在 `reports/eval/P0.md`，状态都以 `.agents/state/tasks.json` 为准。第 3 节（P1）已按 v2 重拆（2026-12-10）。第 0、1、4 节已对齐 v2（2026-12-10）；仍有冲突时以第 3 节「P1 通用约定」为准。

## Index

- [0. 通用约定](#0-通用约定)
- [1. 共享数据结构](#1-共享数据结构)
- [2. P0 物理试验场](#2-p0-物理试验场)
- [3. P1 道路走廊](#3-p1-道路走廊)
- [4. P2 西雅图景色](#4-p2-西雅图景色)
- [5. 给实现者的风险清单](#5-给实现者的风险清单)
- [6. P3 路牌、地标、传送与界面](#6-p3-路牌地标传送与界面)
- [7. P4 路上的车和人](#7-p4-路上的车和人)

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
  - Playwright：`testDir: 'tests'`，`testMatch: '**/*.spec.ts'`；`webServer` 用 `npm run dev -- --port 5183 --strictPort`（测试专用端口，2026-12-10 改：5173 留给游戏，别的项目也在用）；Chromium 加 `--use-angle=swiftshader`、`--enable-unsafe-swiftshader`；首次 `npx playwright install chromium`。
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

1. **P0 的约定继续有效**（第 2 节"P0 通用约定"），Design Doc 第 4 节各小节的接口（差异表已在 P1-13 并进各小节）是契约。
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
  - `nodes`、`ways` 按 id 排序，重跑时 diff 最小（另见第 5 节 R6、R7、R8）。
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
- **查询**：`contains(p, margin = 0)`：在多边形内且离最近的墙至少 `margin` 米。`nearestValidPose(p)`：最近 edge 上最近的点，y 取车的出生高度，朝向沿 edge 的行驶方向。并集太慢或出碎片时按第 5 节 R4 分块。
- **不做**：碰撞体（P1-7）、高度、车道线。
- **验收**：合成用例三条：T 字路口的中心在走廊内，且没有墙段离中心 < 半宽 - 0.1 m；十字路口 4 个外角各有 1 个点在走廊外；两条重叠的平行 ribbon 只得到 1 个多边形，中间没有墙。真实数据：建走廊 < 1500 ms，环线每个点都 `contains`，墙段数 < 40000；`tests/acceptance/P1/world.acceptance.test.ts` 全过。

### P1-7

**走廊碰撞体、初速、蹭墙滑行、`corridor` 场景、复位**

- **目标**：车在走廊里开，撞不出去，蹭着墙能滑。
- **文件**：`src/engine/world/corridor.ts`（`addColliders`）、`src/engine/sim/*`（墙的摩擦等需要的新增项）、`src/engine/vehicle/car.ts`（`spawn(pose, forwardSpeed)`、蹭墙）、`src/games/rainier-drive/corridor-scene.ts`、`index.ts`、`tests/unit/walls.test.ts`。
- **做什么**：
  - `addColliders`：一块覆盖路网的地面加每个墙段一个盒子（高 2 m，厚度够防穿，第 5 节 R10）；墙摩擦 0。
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

### P1-14

**修：单车道匝道卡车（F1）；全速撞墙翻车（F2）**

- **来源**：`reports/playtest/261210-1801/Report.md` 的 F1、F2（S2）。回放在同一目录的 `replays/f-link-jam.json`、`f-flip-at-wall.json`。
- **文件**：`tests/unit/playtest-regression-p1.test.ts`（新，先写成失败的）、`src/engine/world/roadgraph.ts`、`src/engine/vehicle/car.ts` 或 `src/engine/world/corridor.ts`、`tools/playtest/scenarios.ts`。
- **做什么**
  1. 先把两个问题各写成一条会失败的回归测试，确认它在修之前是红的。
     - F1：`followRoute`（cruise 14）从节点 4773758829 到 244284889，起步速度 0；现在第 1048 tick 卡在 (656.7, 278.3) 附近（Bell Street 的匝道，边 4494）。测试要求开到终点，全程没有"油门大于 0.5 却连续 5 秒速度小于 0.5 m/s"。另加：固定 seed 的 60 条 Downtown 随机路线，卡住的不超过 2 条。
     - F2：出生在 (-340.4, 312.5)，朝向 -0.78 rad，速度 28 m/s，油门到底 180 步，`upright` 始终大于 0.3。另加：30 m/s 撞墙 300 次（固定 seed），翻车 0 次。
  2. F1 的修法（planner 定）：单车道的边（`lanes` 为 1）路宽取 5.5 m（车道 3.5 m 加两侧路肩），其余不变。不许让 `followRoute` 靠倒车脱困来掩盖。
  3. F2 的修法由实现者定（墙面摩擦已经是 0，要查车为什么能爬墙：底盘碰撞盒的形状、重心、撞墙时的俯仰力矩），但不许改变 P0 验收测试量的手感（加速、极速、刹车距离、转向）。
  4. `wall-hits` 场景加上 `upright` 检查。
- **验收**：新回归测试通过；`npm run verify:phase` 全过（P0、P1 的验收测试不许改）；`npm run playtest` PASS。

### P1-15

**修：自动驾驶逆着路线起步（F3）；传送后的镜头和画面（F4、F5）；路面闪烁（F6）**

- **来源**：同一份报告的 F3（S2）、F4 到 F6（S3）。
- **文件**：`src/engine/core/debug.ts`、`src/shell.ts`、`src/engine/render/*`、`src/games/rainier-drive/corridor-scene.ts`、`tests/e2e/corridor.spec.ts`、`tests/unit/*`。
- **做什么**（每条先写会失败的测试）
  - F3：`__rd.autopilot(name)` 接管时，如果车头和路线在最近点的方向相差超过 90°，或车离路线超过 15 m，先把车摆到路线上最近的点、车头沿路线、速度 0，再开始跟线。
  - F4：传送和复位之后镜头立刻跳到车后，不从旧位置慢慢飞过去。
  - F5：第一次按键之前（循环还没开始跑）做的传送，也要重画一帧并刷新 HUD 的路名。
  - F6：路面多边形不和地面抢深度：抬到 y = 0.1 并给路面材质加 polygon offset；边线相应抬高。
- **验收**：`corridor.spec.ts` 新增的用例通过；`npm run verify:phase` 全过。

### P1-16

**修：打满方向蹭墙翻车（F7）；自动驾驶隔着墙起步（F8）；出生在墙里后车失灵（F11）**

- **来源**：第二轮试玩（`reports/playtest/261210-1919/summary.json`，结论在 `.agents/history.md`）的 F7、F8（S2）和 F11（S3）。回放：同目录 `replays/f-fulllock-wall-flip.json`、`r2-moves-bad.json`、`r2-autopilot-21.json`、`r2-autopilot-23.json`、`f-spawn-in-wall-dead-car.json`；复现脚本：`tools/playtest/explore/r2-circles.ts`、`r2-autopilot.ts`、`r2-far4.ts`。
- **文件**：`tests/unit/playtest-regression-p1.test.ts`（先加会失败的用例）、`src/engine/vehicle/car.ts`、`src/engine/world/corridor.ts`（必要时）、`src/engine/core/debug.ts`、`tools/playtest/scenarios.ts`。
- **做什么**
  1. F7：在路口节点处以 25 和 30 m/s 出生、方向打满、油门到底（`r2-circles.ts` 的做法），车侧面压着墙蹭，速度掉到 9 到 14 m/s 后爬上墙翻倒：25 m/s 时每 150 个姿态翻 1 到 22 次，30 m/s 时 11 到 43 次。查清车为什么能沿没有摩擦的墙面往上爬，修原因。回归测试：固定 seed 的 300 个姿态，25 和 30 m/s 各一遍，翻车 0 次。P1-14 的三项数字（撞墙翻车 0、滑行比例、60 条路线）不能变差；P0 验收量的手感不能变。
  2. F8：`placeOnRoute` 的判断改成"车和路线最近点之间的连线全程在走廊内，且距离不超过 15 m、车头偏差不超过 90°"才算不用挪；否则挪到路线上。走廊的判断由外壳传进来（core 不 import world）。
  3. F11：`spawn` 到和墙重叠的姿态之后，再 `spawn` 到空旷的路上或按 `R`，车要能恢复正常（现在停在 y = 1.000 不动）。查清原因再修。
  4. `npm run playtest` 加一个场景：路口打满方向蹭墙 100 个姿态，检查 `upright`。
- **不做**：F9（单车道加宽后 8 处本该分开的路连通了，都离环线 53 m 以上）留给 P2-3 的分层走廊一起处理；F10（106° 到 116° 的急弯进单车道，bot 不倒车）和 F12（地平线上的白色碎点）记为已知问题。
- **验收**：新回归用例通过；`npm run verify:phase` 全过；`npm run playtest` PASS。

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

## 4. P2 西雅图景色

> 拆于 2026-12-10，依据 Design Doc 2.4（设计复查）、第 7 节、8.1。目标：同一圈环线，路面跟着真实地形起伏，立交上下分开，周围是公开数据建出来的西雅图。
> 用户 2026-12-10 说"P1 到 Pn 挨个做完"，所以这份清单不再等逐阶段确认；你事后看。

| ID | 任务 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P2-0 | P1 评审留下的小项 | — | Sonnet | P2-a |
| P2-M | 小地图（可缩放）和按 `M` 的大地图（用户要求提前） | P2-0 | Sonnet | P2-m |
| P2-1 | 路网加 `layer`；沿路高程 `data/loop-heights.json` | P2-0 | Sonnet | P2-a |
| P2-2 | 道路图带高度：纵断面、桥和隧道、净空 | P2-1 | Opus | P2-a |
| P2-3 | 分层走廊：按层并集、换层口、路面网格、带高度的 `contains` | P2-2 | Opus | P2-a |
| P2-4 | `city` 场景（无头）：路面三角网格、带高度的墙、出生和复位 | P2-3 | Opus | P2-a |
| P2-5 | 新不变量；无头在 `city` 里跑完整圈 | P2-4 | Opus | P2-a |
| P2-6 | `npm run playtest` 加 `city` 场景 | P2-5 | Sonnet | P2-a |
| P2-7 | `npm run fetch:scenery`：地形瓦片、航拍图、楼 | P2-1 | Sonnet | P2-b |
| P2-8 | `engine/scenery` 公开数据地形；浏览器里的 `city` 场景 | P2-4、P2-7 | Opus | P2-b |
| P2-9 | 楼 | P2-8 | Sonnet | P2-b |
| P2-10 | 远山和 Rainier、天空、雾 | P2-8 | Sonnet | P2-b |
| P2-11 | 地标：Space Needle、摩天轮、SeaTac 塔台 | P2-9 | Sonnet | P2-b |
| P2-12 | 有盖路段的车轮廓；桥面侧板 | P2-8 | Sonnet | P2-b |
| P2-13 | 加载进度条；按车速提前加载；三档精细度 | P2-9 | Sonnet | P2-b |
| P2-14 | `npm run playtest:browser`：检查点截图、帧时间、`gpu-probe` | P2-13 | Sonnet | P2-b |
| P2-15 | 默认场景改为 `city`；`start.cmd` 缺数据时先下载；文档同步 | P2-14 | Sonnet | P2-b |

### P2 通用约定

1. **P0、P1 的约定继续有效。** `corridor` 场景和 `roadWorld()` 保持全平、不分层，P1 的验收测试不许因为 P2 变红。带高度和分层的是新的 `cityWorld()` 和 `city` 场景。
2. **高度的唯一来源**（Design Doc D3）：`data/loop-heights.json`（进 git）。物理、测试、路面网格都只读它，不读 `data/cache/`。
3. **`data/cache/` 不进 git**，只给画面用；里面缺文件时游戏照常能开，只是那一块不画。测试里凡是需要缓存的，写明"需要先跑过 `npm run fetch:scenery`"。
4. **新增的形状**（以代码为准，改动同步到 Design Doc 第 4 节的差异表）：
   - `LoopRoadsJson.ways[].layer: number`（OSM `layer` 解析成整数；没写时 `bridge` 为 1、`tunnel` 为 -1、其余 0）。
   - `LoopHeightsJson = { meta: { step: number; source: string; fetchedAt: string }; ways: Record<string, number[]> }`：每条 way 沿长度每 `step` 米一个采样，首尾各一个，单位分米（整数）。
   - `RoadEdge.layer: number`；`buildRoadGraph(data, enu, { heights? })`：给了 `heights` 时，`points` 每 20 m 至少一个点，每个点的 `y` 是路面高度；不给时和 P1 完全一样。
   - `buildCorridor(graph, { spawnY?, layered? })`：`layered: true` 时按层并集。`Corridor` 多出 `surface(): { positions: Float32Array; indices: Uint32Array }`（路面三角网格，带高度）、`wallY: Float32Array`（每个墙段两个端点的路面高度 `y1, y2`）、`surfaceHeight(p: Vec3): number | null`（离 `p.y` 最近的那一层在 `(x, z)` 处的路面高度）。
   - `WorldConstraint.contains(p, margin?)`：分层的走廊看 `p.y`：`(x, z)` 落在某一层的多边形里，并且 `p.y` 在那一层路面之上 -1 到 +4 m 之间，才算在内。
   - `SceneView.addMesh(positions, indices, { color, uvs?, texture? })`、`addLines3d(segments, { color })`（`x1, y1, z1, x2, y2, z2`）、`attach(object3d: unknown)`（把 `Scenery.object3d` 挂进画面）。
   - `window.__rd` 多两个方法（验收测试用）：`sceneryStats(): { ready, tiles, buildings, landmarks }`（现在画着的块数、楼数、地标数；`ready` = 车周围 1.5 km 内都加载完了，`tiles=off` 或没有缓存时恒为 `true`、三个数为 0）；`project({ lat, lon, alt }): { x, y, visible }`（经纬度加海拔的点在屏幕上的 CSS 像素位置；`visible` = 在镜头前面且在画面内）。分别由 P2-8、P2-10 实现，楼和地标的计数由 P2-9、P2-11 补上。
   - 测试用的不变量集合：`INVARIANTS_P2`（P2-5）。
5. **投影**：P2 不换投影。瓦片（Web Mercator 的 z/x/y）到本地米的换算都经过 `enu.toLocal`。
6. **联网**：只有 `fetch:*` 脚本联网，只在 PC 上跑；并发不超过 8，已有的文件不重下，User-Agent 用 `rainier-drive-fetch/1.0` 这类通用名字，不带任何个人信息。三个来源：
   - 高程：`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`，高度（米）= `R * 256 + G + B / 256 - 32768`。
   - 航拍图：`https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}`（注意是 y 在前）。
   - 楼：Overpass，和 `tools/fetch-osm.ts` 同样的镜像和重试规则。
7. **不加新依赖。** PNG 解码在 Node 里自己写（`node:zlib` 解压 + 反滤波，只支持 8 位 RGB / RGBA、非隔行）；浏览器里用 canvas。三角剖分在 `engine/render`、`engine/scenery` 里用 three 自带的 `ShapeUtils`；`engine/world` 的路面网格用带子（每条边一条三角带 + 路口圆盘的扇形），不需要剖分。
8. **验收测试**在 `tests/acceptance/P2/`，锁定。

### P2-0

**P1 评审留下的小项**

- **来源**：`reports/eval/P1.md` 的 "Non-blocking tasks"（都是 S3）。
- **文件**：`tests/unit/playtest-regression-p1.test.ts`、`tests/e2e/corridor.spec.ts`、`src/engine/world/corridor.ts`、`tools/playtest/scenarios.ts`、`src/engine/vehicle/car.ts`（只改注释）。
- **做什么**（每条先写会失败的测试，除非注明）
  1. 钉住轮子射线的保护：独立的 world，出生在 (3867.2708498232405, 13321.871140982767)，朝向 2.9334631580123185，30 m/s，方向打满、油门到底 400 步，`upright` 始终大于 0.3（没有保护时第 305 步翻车；这条测试现在是绿的，把保护关掉确认它会红）。把 `car.ts` 和测试里"F7 靠保护修好"的注释改对：F7 是靠轮胎抓地 5 修好的。
  2. e2e：打开 `/?tiles=off`（不带 `scene`），`__rd.scene()` 是 `corridor`，车在原点 400 m 内。
  3. e2e：按 R 之前先用 `__rd.replay` 把车真的弄翻（`tests/e2e/corridor.spec.ts` 里夹具页的用例已有做法），再断言按 R 之后摆正。
  4. 断头路尽头复位：在 (1747.4, 5430.6)、(3087.9, 7982.9)、(1403.5, 8444.2) 复位后油门 2 秒，速度要超过 2 m/s。修法：`nearestValidPose` 落在只连着一条边的节点附近（离端点不到 8 m）时，车头朝离开端点的方向。
  5. 走廊里的随机 bot 场景加最低里程：20,000 步至少 250 m。
- **不做**：评审的第 2 条（F1 的测试没有钉住 5.5 m 加宽）：加宽留到 P2-3 分层走廊时一起重新评估，见 P2-3。
- **验收**：`npm run verify` 通过；`npm run playtest` PASS。

### P2-M

**小地图和大地图**（用户 2026-12-10 要求提前做；原属 P3 的第 3 项）

- **目标**：左下角一个 GTA 式的小地图，能缩放；按 `M` 打开大地图。不用很细，至少主干路。
- **文件**：`src/games/rainier-drive/minimap.ts`（新，2D canvas，不用 three）、`bindings.ts`（键名）、`src/shell.ts`（挂上去、监听按键）、`index.html`（必要时）、`tests/unit/minimap.test.ts`、`tests/e2e/minimap.spec.ts`、`README.md` 第 3 节的按键表。
- **做什么**
  1. **小地图**：左下角约 220 px 的圆角方块，半透明深色底。车在中心，是一个箭头；地图跟着车头转（车头永远朝上），角上一个小的 N 标记指北。
     - 路：从道路图画。motorway、trunk、primary 粗线、亮色；其余的路细线、暗色，缩得远时不画（一屏超过约 2 km 就只画主干路）。环线（`game.routes.loop`）用一种醒目的颜色叠在上面。
     - 缩放：`=`（或 `+`）放大，`-` 缩小，5 档，一屏的宽度从约 300 m 到约 5 km；记在 `localStorage`。
     - 传送点（Space Needle、I-5、SeaTac）画成小圆点。
  2. **大地图**：按 `M` 打开或关上，盖住大半个屏幕，北朝上，默认缩到看得见整个路网。
     - 同样的画法；车是箭头（按真实朝向转）；传送点带名字。
     - 滚轮缩放、按住左键拖动平移；`Esc` 或再按 `M` 关上。
     - 开着大地图时游戏照常跑（不暂停），但鼠标拖动不再转镜头。
  3. 换算和筛选写成不依赖 DOM 的纯函数（世界坐标 ↔ 地图像素、按缩放档选要画的道路等级、某个视野里有哪些边），画的部分薄薄一层。每帧只画视野里的边（用网格或预先按等级分好的折线），保证不掉帧。
  4. `physics` 场景没有路网：不显示小地图，`M` 无效。`corridor` 和以后的 `city` 都显示。
  5. `window.__rd` 加 `map(): { open: boolean; zoom: number }`，给测试用。
- **不做**：点地图传送（P3 的传送菜单）、路名文字、建筑、高度。
- **验收**：`minimap.test.ts`（换算往返；车头朝东时正前方的点落在小地图正上方；最远一档只选主干路；视野筛选不漏掉穿过视野但端点都在外面的边）；`minimap.spec.ts`（`corridor` 场景里 `#minimap` 可见且不是纯色；按 `=` 后 `__rd.map().zoom` 变化；按 `M` 后 `#bigmap` 可见、再按一次隐藏；`physics` 场景里没有 `#minimap`）；`npm run verify` 通过。

### P2-1

**路网加 `layer`；沿路高程**

- **目标**：物理需要的高度数据进仓库，以后不联网也能测。
- **文件**：`tools/fetch-osm.ts`、`tools/lib/png.ts`、`tools/lib/tiles.ts`、`tools/fetch-heights.ts`、`package.json`（`"fetch:heights"`）、`data/loop-roads.json`、`data/loop-heights.json`、`src/engine/world/roadgraph.ts`（只加类型字段）、`tests/unit/png.test.ts`、`tests/unit/tiles.test.ts`、`tests/unit/loopheights.test.ts`、`.gitignore`（`data/cache/`）。
- **做什么**
  1. `fetch-osm.ts` 给每条 way 写 `layer`（约定 4）。重新拉一次，提交新的 `data/loop-roads.json`；way 和节点的集合如果和现在的不同（OSM 有人改了），在任务备注里写明差了多少。P1 的全部测试必须仍然通过。
  2. `tools/lib/tiles.ts`：经纬度 ↔ 瓦片号、瓦片的经纬度范围、带磁盘缓存和并发上限的下载（存到 `data/cache/<kind>/<z>/<x>/<y>.<ext>`）。
  3. `tools/lib/png.ts`：`decodePng(buf): { width, height, channels, data: Uint8Array }`。
  4. `fetch-heights.ts`：对每条 way，沿折线每 20 m 取一点（含首尾），在 z14 的 terrarium 瓦片上双线性取高度，写 `data/loop-heights.json`（分米整数）。瓦片缓存在 `data/cache/terrain/`。
- **不做**：平滑、桥的处理（P2-2 在建图时做）；画面用的瓦片金字塔（P2-7）。
- **验收**：`png.test.ts`（测试里用 `node:zlib` 现造一张 4×4 的 RGB 和一张 RGBA 的 PNG，五种滤波各一行，解出来逐字节相等）；`tiles.test.ts`（Space Needle 在 z14 的瓦片号；往返）；`loopheights.test.ts`（每条 way 都有采样，个数 = `floor(长度 / 20) + 2` 上下差 1 以内；全部在 -20 到 250 m 之间；Space Needle 附近的路 20 到 60 m，SeaTac 航站楼附近 90 到 140 m）；`npm run verify` 通过。联网失败：标 `blocked`，不造假数据。

### P2-2

**道路图带高度**

- **目标**：每条边的每个点都有一个开起来平顺、上下层不打架的高度。
- **文件**：`src/engine/world/roadgraph.ts`、`src/engine/world/profile.ts`（新）、`index.ts`、`tests/unit/profile.test.ts`、`tests/unit/roadgraph.test.ts`。
- **做什么**（`buildRoadGraph(data, enu, { heights })`，纯函数，可重放）
  1. 每条边按 `heights` 的采样插出点（相邻点不超过 20 m），原始高度 = 采样值。
  2. 图节点的高度 = 所有经过它的 way 在该点的采样的平均；所有在这个节点相接的边在节点处同高。
  3. **桥和隧道**：把相连的 `bridge` 边连成一串（`tunnel` 或 `covered` 同理），串内各点的高度按沿路长度在串的两个端节点之间线性插值。串的端节点是那些还连着非桥边的节点；一端悬空（数据边缘）时用另一端的高度。
  4. **平滑**：每条非桥非隧道的边，端点固定，内部点做窗口约 60 m 的滑动平均，然后限制坡度不超过 12%（超了就从两端向内削）。
  5. **净空**：找出所有"平面上相交、没有共用节点、`layer` 不同"的边对。交点处上层必须比下层高至少 5.5 m：不够时抬上层（下层是隧道时改为压低下层）。抬高沿路以 6% 的坡度向两边散开，可以越过节点传到相邻的边（对"点和相邻关系"做一次多源最短路式的传播即可）。
  6. `nearestEdge(p)`：图带高度时，距离里加上 `|p.y - 路面高度|`，所以桥上桥下能分清；`p.y` 为 0 且图不带高度时和现在一样。
  7. **全图限坡**（2026-12-10 补，改掉第 4 步"端点固定"）：节点高度不再钉在原始地形上。第 3、4 步之后，把所有边的所有点当成一张点图，做全图限坡，再做净空，反复到两条都成立。真实数据上每一段坡度不超过 12%。
     - 原因：端点固定时，真实数据有 968 段超过 12%（共 12.3 km），最陡 68%，车开不上去。
     - 后果：有些路会高出原始地形，后面的任务让地形去贴路。
- **不做**：横坡、超高；走廊。
- **验收**：真实数据（`roadgraph.test.ts`）：每段坡度 ≤ 12.5%，不同层交叉处净空 ≥ 5.5 m，建两次逐位相同。`profile.test.ts`，全部用合成数据：平地上一座 200 m 的桥跨过一条路，桥面在交点处比下面的路高至少 5.5 m、两端和地面齐、坡度不超过 6.5%；一条隧道从一条路下面穿过，比地面低至少 5.5 m；带噪声（±1 m）的缓坡平滑后相邻点坡度不超过 12% 且端点不动；同一输入两次结果逐位相同；不给 `heights` 时结果和 P1 的图 `toEqual`。真实数据：`cityWorld` 还没有，所以这里只加一条 `roadgraph.test.ts` 的用例，用 `data/loop-roads.json` + `data/loop-heights.json` 建图不抛错，所有点的 `y` 有限。

### P2-3

**分层走廊**

- **目标**：立交上下互不相通，只在真实的匝道处换层。
- **文件**：`src/engine/world/corridor.ts`、`tests/unit/corridor-layers.test.ts`、`tests/unit/corridor.test.ts`（原有用例不改）。
- **做什么**（`buildCorridor(graph, { layered: true })`）
  1. 带子和路口圆盘按 `edge.layer` 分组，每层各做一次并集（沿用现在的 100 m 分块办法）。一个节点连着几层的边，它的圆盘就进这几层。
  2. 每层的环各出墙段。**换层口**：节点连着两层以上时，某一层的墙段如果中点离这个节点不超过"圆盘半径 + 1 m"，并且落在另一层多边形的内部（离那一层的边界 0.2 m 以上），就去掉。
  3. `surface()`：每条边一条三角带（左右两个顶点同高，宽度 = 路宽 + 两侧各 0.3 m），每个节点一个圆盘扇形（高度 = 节点高度）。`indices` 的三角形朝上（法线 +y）。
  4. `surfaceHeight(p)`、带高度的 `contains`（约定 4）、`wallY`。
  5. **2026-12-10 补**（第一版留下的两个路面问题）：
     - 换层口不再限"圆盘半径 + 1 m"：墙段落在另一层多边形内部，且两层在该处的路面高度差小于 1 m，就去掉。原因：27 段墙（605 m）立在浅角度汇入的路面上。
     - **同一层的路面在平面上只有一个高度**：每层一个高度函数（附近各边纵断面按距离加权混合），网格顶点、`surfaceHeight`、`wallY`、`contains` 都用它。原因：同层的带子在约 307 处以不同高度重叠（最多 2 m），做成碰撞体会是保险杠高度的薄边。
     - **同层但高差超过 1 m 的相邻路拆成不同的子层**（没有共用节点、平面相距不到 3 m），中间立墙。原因：真实数据有 128 对这样的边（75 处，最大高差 15 m），混成一个面会出现几百 % 的崖坡。
     - 路面网格预算 60 万个三角形；节点接缝小于 0.08 m；换层口两侧路面相差小于 0.10 m。
     - 圆盘不再是平的：带子和圆盘相接处的高度差小于 0.05 m。原因：有坡的路口会出现 0.5 m 以上的台阶。`nearestValidPose(p)` 用图的带高度的 `nearestEdge`，位置的 `y` = 路面高度 + `spawnY`。
  5. `polygons` 仍然是全部层的多边形连在一起；另加只读的 `polygonLayer: number[]`。
  6. 不给 `layered` 时，行为和输出与现在逐位相同。
  7. 单车道 5.5 m 的加宽（P1-14）让 8 处本该分开的路连通了（`reports/playtest/261210-1919/replays/f-links-open-paths.json`）。分层之后重新数一遍 `city` 世界里这类连通；还剩的，在备注里列出位置，由 planner 决定。
- **不做**：碰撞体（P2-4）；画面。
- **验收**：`corridor-layers.test.ts`，合成数据：
  - 十字跨线桥（东西向 layer 1 的桥，南北向 layer 0 的路，没有共用节点）：桥面高度处的交点 `contains`，路面高度处的交点也 `contains`，但"路面高度处、桥下那条路之外 1 m、仍在桥的带子里"的点不 `contains`；下层的墙在桥下连续（沿下层路两侧各有墙段穿过桥的投影）。
  - 一条匝道从 layer 0 的路升到 layer 1 的桥（共用节点）：沿匝道中心线每 2 m 取一点都 `contains`，换层节点处没有横着挡路的墙段（从匝道一侧到另一侧的直线不与任何墙段相交）。
  - `surface()`：所有三角形法线的 y > 0；中心线上的点正下方 0.05 m 内有三角形。
  - 不分层的输出不变：现有 `corridor.test.ts` 全过。

### P2-4

**`city` 场景（无头）**

- **目标**：车开在带高度的路面上，上桥下坡，不掉下去。
- **文件**：`src/engine/world/corridor.ts`（`addColliders`）、`src/games/rainier-drive/roads.ts`（`cityWorld()`）、`city-scene.ts`（新，可以和 `corridor-scene.ts` 共用一个工厂）、`index.ts`、`tests/unit/city-scene.test.ts`。
- **做什么**
  1. 分层走廊的 `addColliders`：路面 = `surface()` 的一个静态三角网格；墙 = 一个复合碰撞体，每个墙段的盒子高 3 m，底在该段较低一端的路面下 1 m，摩擦 0（薄处变薄的规则沿用）。没有整块地面板。
  2. `cityWorld()`：`data/loop-roads.json` + `data/loop-heights.json`，`layered: true`，只建一次。`game.scenes.city`、`game.routes.loop` 不变（路线仍是经纬度）。
  3. `city` 场景：出生点、传送点、`reset`、`roadName` 和 `corridor` 场景同样的规则，但位置带高度。掉到路面以下 5 m 时自动 `reset`（防万一）。
  4. `view` 不为空时先只画路面（`addMesh`，灰色）和边线（`addLines3d`）；`SceneView` 的这三个新方法在 `engine/render` 里实现。地形和楼是 P2-8 之后的事。
- **不做**：背景、不变量、整圈。
- **验收**：`city-scene.test.ts`：出生后 120 步，车在 Space Needle 400 m 内、`contains`、`upright > 0.95`、车身中心比 `surfaceHeight` 高 0.3 到 1.5 m；合成的"上坡 8% 再下坡"路上油门到底开 20 秒，全程 `onGround` 的步数占 95% 以上、离路面的高度差始终小于 1 m；合成的跨线桥：桥下的车开过去不碰到桥（速度不掉、`y` 不变），桥上的车开过去不掉下来。`npm run verify` 通过；P1 的验收测试仍然通过。

### P2-5

**新不变量；无头在 `city` 里跑完整圈**

- **目标**：整条环线带着高度能开完；playtester 多四条规矩。
- **文件**：`src/engine/testkit/invariants.ts`、`run.ts`、`bots.ts`（必要时）、`tests/unit/invariants.test.ts`、`tests/unit/follow-route.test.ts`。
- **做什么**
  - `in-corridor`：`constraint.contains(p, 0.5)`（走廊外 0.5 m 以内不算）。
  - `on-surface`：约束有 `surfaceHeight` 时，车身中心比路面高 0 到 2.5 m；连续 30 步不满足才算违规（过坎时短暂离地不算）。
  - `not-stuck`：油门大于 0.5 却连续 5 秒速度小于 0.5 m/s。
  - `progress`：bot 带 `progress()` 时，每 60 秒至少前进 200 m（按路线总长折算）。
  - `INVARIANTS` 保持原来四条（P0、P1 的测试不变）；新导出 `INVARIANTS_P2` = 原四条 + 这四条。`RunContext` 需要的新字段（输入、bot）按需加。
  - `followRoute` 在坡道和立交上需要调就调（只调 bot，不动车的参数，不放宽不变量）。
- **不做**：浏览器。
- **验收**：`invariants.test.ts`：四条新规矩各有一个"该报"和一个"不该报"的例子；`tests/acceptance/P2/drive.acceptance.test.ts` 的整圈用例通过，备注里记下用时、最高和最低的路面高度、最大偏离。

### P2-6

**`npm run playtest` 加 `city` 场景**

- **目标**：每次试玩都覆盖带高度的城市。
- **文件**：`tools/playtest/*`、`tests/unit/playtest-scenarios.test.ts`。
- **做什么**：把 P1-9 的走廊场景各复制一份到 `city`（三段跟线、随机 bot 3 个 seed、100 次撞墙、复位），用 `INVARIANTS_P2`；另加"每个立交都从下面穿一次"：对每一对上下交叉的边，在下层离交点 60 m 处出生，朝交点开 120 m，全程 `in-corridor` 且始终在下层。`summary.json` 的 `phase` 写 `P2`。
- **验收**：`npm run playtest` PASS；"路面网格缺一块"（去掉一条桥边的三角带）这种坏世界至少被一个 `city` 场景抓到（单元测试）。

### P2-7

**`npm run fetch:scenery`**

- **目标**：一条命令把画面要的公开数据下载到 `data/cache/`。
- **文件**：`tools/fetch-scenery.ts`、`tools/lib/tiles.ts`、`package.json`、`tests/unit/scenery-plan.test.ts`、`data/scenery-areas.json`（进 git：范围和层级的配置）。
- **做什么**
  1. **范围**：`near` = 路网的包围盒向外 1.5 km；`fine` = Seattle Center、Downtown + Pike Place、SeaTac 航站楼三个矩形；`far` = 以 Space Needle 为中心南北 260 km、东西 200 km（要包住 Rainier、Olympics、Mt Baker）。
  2. **地形瓦片**（terrarium PNG，原样存）：`far` z8 到 z10；`near` z11 到 z14。
  3. **航拍图**（JPEG，原样存）：`far` z8 到 z10；`near` z11 到 z16；`fine` 再加 z17（瓦片服务器没有 z17 时，用 `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage` 按瓦片的范围导出 256×256 的 JPEG，`bboxSR=4326&imageSR=3857`）。
  4. **楼**：Overpass 取 `near` 里的 `way["building"]` 和 `relation["building"]`（`out geom`），把包围盒切成不超过 0.05° 的格子逐个查，每查一格停 2 秒。只留离可开的路 600 m 以内的，或高度 40 m 以上的。写成 `data/cache/buildings/<格子>.json`：每栋 `{ id, h, minH, ring: [x, z, ...], holes?, kind }`，坐标是本地米（保留 1 位小数），`h` = `height`，没有就 `building:levels × 3.2`，都没有按 `kind` 给默认值（住宅 7，商业 12，其余 9）。
  5. 写 `data/cache/manifest.json`：每类的层级、瓦片数、总字节、下载时间、署名文字（OSM、USGS、Mapzen / AWS Terrain Tiles）。
  6. 可以中断后重跑：已有的文件跳过；失败的瓦片重试 2 次后记进 manifest 的 `missing`，不让整个命令失败（缺少量瓦片可以接受，超过 2% 才退出码 1）。
- **不做**：在游戏里用这些数据。
- **验收**：`scenery-plan.test.ts`（纯函数：给定范围算出要下载的瓦片清单，数量在预期范围内，`near` 的 z16 瓦片数在 1,500 到 4,000 之间；Space Needle 所在的 z16 瓦片在清单里）；在 PC 上实际跑一遍 `npm run fetch:scenery`，备注里写下瓦片数、总大小、用时、缺失数。

### P2-8

**公开数据地形；浏览器里的 `city` 场景**

- **目标**：`?scene=city` 看到铺着航拍图、有起伏的地面，路贴在上面。
- **文件**：`src/engine/scenery/*`、`src/engine/render/view.ts`、`src/games/rainier-drive/city-scene.ts`、`src/shell.ts`（`?tiles=off` 时不建背景）、`vite.config.ts`（必要时让 dev server 提供 `data/cache/`）、`tests/unit/scenery-tiles.test.ts`、`tests/e2e/city.spec.ts`。
- **做什么**
  1. `createOpenDataScenery(enu, opts)`：瓦片四叉树。每帧 `update(cameraPos)`：按到镜头的距离决定每块的层级（约：500 m 内 z16，1.5 km 内 z15，4 km 内 z14，10 km 内 z13，再远 z11，最远 z8 到 z10），一帧最多新建 2 块，离开视野的块释放几何体和贴图。
  2. 一块 = 33×33 的网格，顶点高度取自地形瓦片（浏览器里用 `createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })` + canvas 解码），贴图 = 同一块的航拍图；没有贴图时用单色。相邻块层级不同时加向下的裙边盖住缝。
  3. **路压进地形**：建一块时，对每个顶点查走廊的 `surfaceHeight`（只看不是桥也不是隧道的边）：离路中心线不超过"半个路宽 + 1.5 × 顶点间距"时，高度 = 路面 - 0.3 m；再向外 40 m 线性过渡回地形高度。查询的函数由游戏层传进来（`opts.roadHeight?: (x, z) => { h: number; dist: number } | null`），scenery 不 import world。
  4. `heightAt(x, z)`：已加载的最细的那一块上的高度；没加载返回 `null`。
  5. 画面：远裁剪面拉到 200 km（用对数深度或把远景分到第二趟渲染，避免近处闪烁），雾按距离淡出到天空色。
  6. `?tiles=off` 或缓存不存在时，`city` 场景仍然能开：只有路面和一块按路面高度铺的单色地面。
- **不做**：楼、地标、远山的专门处理（P2-9 到 P2-11）。
- **验收**：`scenery-tiles.test.ts`（纯函数：给定镜头位置选出的块互不重叠、盖满 4 km 内、近处层级高；terrarium 的 RGB 到米的换算）；`city.spec.ts`（`?scene=city&tiles=off` 在 SwiftShader 下 10 秒内可开、无报错、只请求 localhost；有缓存时 `?scene=city` 画面颜色数明显多于 `tiles=off`）；`tests/acceptance/P2/browser.acceptance.spec.ts` 第一条通过。

### P2-9

**楼**

- **目标**：Downtown 的天际线立起来。
- **文件**：`src/engine/scenery/buildings.ts`、`src/games/rainier-drive/city-scene.ts`、`tests/unit/buildings.test.ts`。
- **做什么**：按 `data/cache/buildings/` 的格子加载；每个格子的楼合成一个 mesh（墙 + 平屋顶，`ShapeUtils` 剖分屋顶）；底面高度 = 地形高度（取轮廓各点的最低值，再往下埋 2 m）。颜色按楼的 id 从一个低饱和的调色板里取；高于 25 m 的楼墙面用一张程序生成的"窗格"贴图（canvas，按楼层重复）。2 km 外只画高于 30 m 的楼，6 km 外只画高于 80 m 的。落在走廊多边形里的楼（数据错位）不画。
- **不做**：屋顶形状、楼的碰撞（P10）。
- **验收**：`buildings.test.ts`（纯函数：一个带洞的 L 形轮廓拉高后的顶点数和三角形数；墙面法线朝外；`h` 缺失时的默认值）；`tests/acceptance/P2/browser.acceptance.spec.ts` 的 Downtown 用例通过。

### P2-10

**远山和 Rainier、天空、雾**

- **目标**：晴天往南看，Rainier 在天边；西边有 Olympics。
- **文件**：`src/engine/scenery/far.ts`、`src/engine/render/view.ts`、`tests/unit/far.test.ts`。
- **做什么**：`far` 范围用 z8 到 z10 的地形瓦片建一张粗网格（顶点间距约 600 m），贴 z8 到 z10 的航拍图；顶点高度减去地球曲率造成的下沉 `d² / (2 × 6371 km)`；山体用按距离变淡的颜色（大气透视）。天空从地平线到天顶做渐变。海平面以下和水面画成统一的水色。
- **不做**：云、昼夜。
- **验收**：`far.test.ts`（纯函数：Rainier 山顶 46.8523, -121.7603 换算到本地坐标后，从 I-5 Boeing Field 处 5 m 高的镜头看过去，仰角为正且山顶的 `y` 在 3,400 到 4,400 m 之间）；`tests/acceptance/P2/browser.acceptance.spec.ts` 的 Rainier 用例通过。

### P2-11

**地标**

- **目标**：Space Needle、摩天轮、SeaTac 塔台一眼认得出。
- **文件**：`src/games/rainier-drive/landmarks.ts`、`src/engine/render/view.ts` 或 `engine/scenery`（通用的"低模零件"助手）、`tests/unit/landmarks.test.ts`。
- **做什么**：用基本形状拼：Space Needle（三条内收的腿、中段的腰、顶上的飞碟和尖，总高 184 m，位置在原点）；Seattle Great Wheel（直径 53 m 的轮圈和辐条，Pier 57：47.6062, -122.3425）；SeaTac 塔台（高 71 m 的柱子加顶舱，47.4490, -122.3050 附近，放在不挡路的地方）。位置数据在游戏层，零件助手在引擎层。和 OSM 里同一位置的楼重叠时，不画那栋楼。
- **验收**：`landmarks.test.ts`（每个地标的包围盒高度和位置在预期范围；不和走廊多边形相交）；截图用例：从 Space Needle 传送点看过去，画面上半部有地标的像素（`tests/acceptance/P2/browser.acceptance.spec.ts`）。

### P2-12

**有盖路段的车轮廓；桥面侧板**

- **目标**：车在盖子下面、隧道里、桥下时仍然看得见；桥从旁边看有厚度。
- **文件**：`src/engine/render/view.ts`、`src/games/rainier-drive/city-scene.ts`、`tests/e2e/city.spec.ts`。
- **做什么**：车多画一遍"被挡住的部分"：同一个网格，深度比较取反，纯色半透明，所以只在被别的东西挡住时出现。桥的边（`bridge` 边）沿两侧各加一条向下 1.2 m 的侧板。隧道和有盖的边：地形不压低（P2-8 已经只压非桥非隧道的边），所以车从上面看是被地面盖住的。
- **验收**：`city.spec.ts`：传送到一段 `covered` 或 `tunnel` 的边上，截图里车的位置有轮廓色的像素。

### P2-13

**加载进度条；提前加载；三档精细度**

- **目标**：开局不是白屏；开快了前面不糊。
- **文件**：`src/shell.ts`、`src/engine/scenery/*`、`index.html`、`tests/e2e/city.spec.ts`。
- **做什么**：`#loading` 进度条：出生点 1.5 km 内的块和楼加载完才消失，期间显示百分比；`Scenery.ready()` 对应这个状态。`update` 的中心点 = 镜头位置沿速度方向前移 `速度 × 4 秒`。`setDetail('fine' | 'medium' | 'coarse')`：`fine` 区（游戏层给三个矩形）里近处用到 z17，`coarse` 把各档距离减半。
- **验收**：`city.spec.ts`：加载期间 `#loading` 可见且文字含 `%`，结束后隐藏；`tests/acceptance/P2/browser.acceptance.spec.ts` 的加载用例通过。

### P2-14

**`npm run playtest:browser`**

- **目标**：playtester 有眼睛：真页面、截图、帧时间。
- **文件**：`tools/playtest/browser.ts`、`package.json`、`.claude/agents/playtester.md` 的源文件 `setup/claude/agents/playtester.md`（加一句怎么跑、怎么看截图）、`tests/unit/playtest-browser.test.ts`。
- **做什么**：Playwright 脚本：起 dev server，开 `?scene=city`；`gpu-probe`（读 WebGL 的 renderer 字符串，是 SwiftShader 就把帧时间标成 `skipped`）；在检查点（Space Needle、Pike Place、Downtown 的 I-5、体育场、Boeing Field 段的 I-5、SeaTac、Alaskan Way）传送、等块加载完、截图到 `reports/playtest/<run>/shots/`；自动驾驶从三个起点各开 60 秒，收集帧时间 p50 / p95 和 console 报错；写进同一份 `Report.md` 和 `summary.json`。浏览器在后台跑（无头），不抢屏幕。能用真显卡就用（无头 Chromium 加 `--use-angle=d3d11` 之类的参数；不行就如实标 `skipped`）。
- **验收**：`npm run playtest:browser` 退出码 0，产出 7 张以上截图；`playtest-browser.test.ts`（报告合并的纯函数）。

### P2-15

**默认场景和文档**

- **目标**：双击 `start.cmd` 直接进带景色的城市。
- **文件**：`src/games/rainier-drive/index.ts`、`start.cmd`、`README.md`、`docs/Developer Guide.md`、`docs/Design Doc.md`、受影响的测试。
- **做什么**：`defaultScene` 改为 `city`；`start.cmd` 发现 `data/cache/manifest.json` 不存在时先跑 `npm run fetch:scenery`（告诉用户大约要多久、多大）；README 第 2、3 节用平白的话更新；Design Doc 第 4 节差异表加 P2 的条目；署名（OSM、USGS、Mapzen）写进 README 和游戏里的一个角落。
- **验收**：`npm run verify:phase` 全过。

### P2 退出清单

| Roadmap "做完的标志" / Requirements | 验收 |
|---|---|
| F2.5 车贴着路面走，上桥下坡不飘不陷 | `drive.acceptance.test.ts`：整圈带 `on-surface` |
| F5.5 上下高速和现实一样（立交不串层） | `world.acceptance.test.ts`：每个上下交叉处净空；`drive.acceptance.test.ts`：从桥下穿过 |
| F4.1 城市是真实的 3D 样子 | `browser.acceptance.spec.ts`：Downtown 截图；人工 |
| F4.2 地标认得出 | `browser.acceptance.spec.ts`：Space Needle；人工 |
| F4.3 Rainier 在南边天边 | `far.test.ts`；`browser.acceptance.spec.ts`：Rainier；人工 |
| F4.6 开快时前方景色及时出现 | `playtest:browser` 的截图；人工 |
| F1.3 加载显示进度 | `browser.acceptance.spec.ts`：加载 |
| F3.5 有盖路段看得见车 | `city.spec.ts` |
| 全程稳定 30 fps | `playtest:browser` 在真显卡上的 p95；不是真显卡就标"没测到"，由你看 |
| 你在三处各看一眼觉得像 | 人工 |

---

## 5. 给实现者的风险清单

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

---

## 6. P3 路牌、地标、传送与界面

> 2026-12-12 拆。目标：景色里有可读的街名牌、高速出口牌和地标名，能滚轮拉近拉远，按 `T` 传送到 4 个核心地标，按 `H` 看按键说明，按 `U` 一键隐藏全部界面。（小地图和 `M` 大地图已提前在 P2-M 完成。）

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P3-1 | 镜头滚轮缩放（近景到 ~30 m 城市全景，F3.4） | P2-16 | Sonnet | P3-a |
| P3-2 | 4 处传送点（Space Needle、Pike Place、Stadiums、SeaTac）与 `T` 传送菜单（F7.1、F7.2） | P3-1 | Sonnet | P3-a |
| P3-3 | 按键说明面板（`H` / `?`）与一键隐藏界面（`U`）（F1.5、F6.6） | P3-2 | Sonnet | P3-a |
| P3-4 | 路口街名牌与高速出口牌（200 m 内 canvas 贴图渲染，F6.4） | P3-3 | Sonnet | P3-b |
| P3-5 | 地标头顶名字（F6.5）与 Pike Place / Stadiums 地标模型（F4.5） | P3-4 | Sonnet | P3-b |
| P3-6 | P3 试玩扩展、文档同步、P3 验收全过 | P3-5 | Sonnet | P3-b |

### P3-1

- **目标**：滚轮拉近看车、拉远看城市全景（约 30 m 高），大地图或菜单打开时滚轮不缩放镜头（F3.4）。
- **文件**：`src/engine/render/chase-math.ts`、`src/engine/render/chase-camera.ts`、`src/engine/render/view.ts`、`src/engine/core/debug.ts`、`src/shell.ts`、`tests/unit/camera.test.ts`。
- **做什么**：`ChaseState` 加 `zoom`（默认 1，范围 `0.5..3.75`，对应 ~4 m 到 ~30 m 高）；`applyZoom(state, delta)`；`createChaseCamera.zoom(delta)` 与 `View.zoom(delta)`、`View.cameraZoom()`；`shell.ts` 监听 `wheel` 缩放（大地图/面板打开时忽略）；`window.__rd.cameraZoom()`。

### P3-2

- **目标**：按 `T` 打开传送菜单，选 Space Needle / Pike Place / Stadiums / SeaTac 立刻落到当地安全路面并刷新镜头（F7.1、F7.2）。
- **文件**：`src/games/rainier-drive/roads.ts`、`src/games/rainier-drive/teleport-menu.ts`、`src/games/rainier-drive/index.ts`、`src/shell.ts`、`tests/unit/teleport.test.ts`。
- **做什么**：`TELEPORTS` 补齐 `pikePlace` 和 `stadiums`；导出 `TeleportId`、`TELEPORT_MENU_ITEMS`；UI 浮层 `#teleport-menu`（带 `data-teleport="<id>"` 按钮、数字键 1–4 快捷选择、`Esc`/`T` 关闭）。

### P3-3

- **目标**：按 `H`/`?` 随时查看按键说明，按 `U` 一键隐藏/恢复全部界面（F1.5、F6.6）。
- **文件**：`src/games/rainier-drive/ui-controls.ts`、`src/games/rainier-drive/index.ts`、`index.html`、`src/shell.ts`、`src/engine/core/debug.ts`、`tests/unit/ui-controls.test.ts`、`tests/e2e/p3-ui.spec.ts`。
- **做什么**：纯状态 `createUiState()` 统一管理 `{ hidden, helpOpen, teleportOpen }`；DOM 面板 `#help-overlay` 和底部轻量提示；`body.ui-hidden` 隐藏全部 UI（`#hud`、`#minimap`、`#attribution`、`#help-overlay`、`#teleport-menu`、`#bigmap`、`#ui-hint`）；暴露 `window.__rd.ui()`。

### P3-4

- **目标**：路口显示绿底白字街名牌，高速出口显示出口牌，200 m 内可见且字可读（F6.4）。
- **文件**：`src/games/rainier-drive/signs.ts`、`src/engine/scenery/signs.ts`、`src/engine/scenery/index.ts`、`src/games/rainier-drive/city-scene.ts`、`src/engine/core/game.ts`、`src/engine/core/debug.ts`、`tests/unit/signs.test.ts`。
- **做什么**：纯函数 `extractRoadSigns(graph)` 提取路口双路名街牌与高速 `motorway_link`/`trunk_link` 出口牌；`nearbySigns(signs, pos, radius)`；`src/engine/scenery/signs.ts` 用 2D canvas 生成可读文字贴图并按 200 m 视距动态显示；`Scene.signs?()` 与 `window.__rd.signs()` 返回当前可见路牌与地标名。

### P3-5

- **目标**：靠近地标时头顶出现清晰名字（F6.5），并补齐 Pike Place Market、Lumen Field、T-Mobile Park 的识别特征（F4.5）。
- **文件**：`src/games/rainier-drive/landmarks.ts`、`src/engine/scenery/labels.ts`、`src/engine/scenery/index.ts`、`src/games/rainier-drive/city-scene.ts`、`tests/unit/landmarks.test.ts`。
- **做什么**：导出 `LANDMARK_LABELS`（Space Needle、Seattle Great Wheel、SeaTac Airport、Pike Place Market、Lumen Field、T-Mobile Park）；`createLandmarkLabels` 在 800 m 内按高度显示头顶文字牌；为 Pike Place 和体育场补组合几何模型；将附近可见地标名接入 `Scene.signs()` / `window.__rd.signs()`。

### P3-6

- **目标**：扩展浏览器试玩检查 4 处传送点的可读路牌与 UI，同步文档，跑通 P3 全部验收测试。
- **文件**：`tools/playtest/browser.ts`、`README.md`、`AGENTS.md`、`docs/Developer Guide.md`、`docs/Design Doc.md`、`docs/Roadmap.md`。
- **验收**：`npm run verify:logic && npx vitest run tests/acceptance/P3 && npx playwright test tests/acceptance/P3` 全绿。

---

## 7. P4 路上的车和人

> 2026-12-12 拆。目标：城市是活的——NPC 车沿道路图开、不追尾、玩家撞上会被挡住（D7 运动学碰撞盒）；城区人行道有行人走、高速上绝对没有；控制总数用 `InstancedMesh` 绘制，帧率不掉。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P4-1 | `engine/traffic` NPC 车辆（300 m 环生成/销毁、沿车道走、路口转弯、跟车减速，F8.1/F8.2/F8.4） | P3-6 | Sonnet | P4-a |
| P4-2 | `engine/sim` 运动学碰撞盒 + `engine/traffic` 近处 NPC 碰撞盒池（D7，F8.5） | P4-1 | Sonnet | P4-a |
| P4-3 | `engine/traffic` 城区人行道行人（仅城区街道，高速零行人，F8.3/F8.4） | P4-1 | Sonnet | P4-a |
| P4-4 | `engine/render` `InstancedMesh` 交通绘制 + `city-scene.ts` 接入 + `__rd.trafficStats()` + e2e | P4-2、P4-3 | Sonnet | P4-b |
| P4-5 | P4 5 分钟交通试玩场景、文档同步、P4 验收与阶段评审 | P4-4 | Sonnet | P4-b |

### P4-1

- **目标**：纯逻辑 NPC 车沿 `RoadGraph` 行驶（不依赖 three），在玩家 300 m 环内生成、出 380 m 销毁、受数量上限控制、路口按单行规则转弯、前车过近自动减速不追尾。
- **文件**：`src/engine/traffic/vehicles.ts`、`src/engine/traffic/index.ts`、`tests/unit/traffic.test.ts`。

### P4-2

- **目标**：`PhysicsWorld.addKinematicBox()` 提供 Rapier 运动学碰撞盒；`createTrafficColliders(physics, maxColliders)` 为离玩家最近的若干辆 NPC 动态更新碰撞盒，玩家撞上去会被挡住不穿模（D7、F8.5）。
- **文件**：`src/engine/sim/world.ts`、`src/engine/sim/index.ts`、`src/engine/traffic/colliders.ts`、`src/engine/traffic/index.ts`、`tests/unit/traffic-collision.test.ts`。

### P4-3

- **目标**：行人仅在城区非高速街道（排除 `motorway`、`motorway_link`、`trunk`、`trunk_link`）人行道上行走，受距离与总数上限控制（F8.3、F8.4）。
- **文件**：`src/engine/traffic/pedestrians.ts`、`src/engine/traffic/index.ts`、`tests/unit/traffic.test.ts`。

### P4-4

- **目标**：`src/engine/render/traffic-mesh.ts` 用 `InstancedMesh` 合并绘制全部 NPC 车与行人；接入 `city-scene.ts`、`Scene.trafficStats()` 与 `window.__rd.trafficStats()`；新增 `tests/e2e/traffic.spec.ts`。
- **文件**：`src/engine/render/traffic-mesh.ts`、`src/engine/render/index.ts`、`src/engine/core/game.ts`、`src/engine/core/debug.ts`、`src/games/rainier-drive/city-scene.ts`、`tests/e2e/traffic.spec.ts`。

### P4-5

- **目标**：在 `tools/playtest/scenarios.ts` 增加 P4 5 分钟交通稳定性场景，同步文档，跑通 `verify:logic` + P4 验收 + `playtest:browser` 实景截图，输出 `reports/eval/P4.md` 与 `READY: P4`。

---

## 8. P5 选车

> 2026-12-12 拆。目标：六款常见车型（Toyota Camry/RAV4、Subaru Outback/Forester、Tesla Model 3/Model Y）按真实尺寸低模呈现并可换色；所有车共用同一份物理参数和碰撞盒，换任何车型回放轨迹完全一致；菜单可选车、换颜色、选出发点；NPC 车同样随机使用这六款车型与颜色。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P5-1 | `data/cars.json` 六款车目录 + `cars.ts` 查询与默认配置 + 接入 `game.vehicles`（F9.1、F9.2） | P4-5 | Sonnet | P5-a |
| P5-2 | `engine/render` 低模分体车型渲染（sedan/suv/wagon + 真实尺寸 + 动态换色 + 遮挡剪影）+ 场景热切换（F9.1–F9.3） | P5-1 | Sonnet | P5-a |
| P5-3 | NPC 交通使用六款车型与目录随机配色（`engine/traffic` + `traffic-mesh.ts` 按车型缩放，F9.4） | P5-1 | Sonnet | P5-a |
| P5-4 | 选车/开始菜单（`C` 键 `#car-menu`：车型、颜色、出发点、`localStorage` 记忆）+ `__rd.vehicle()`/`setVehicle()` + e2e（F1.4、F9.1–F9.2） | P5-2、P5-3 | Sonnet | P5-b |
| P5-5 | 文档同步、P5 浏览器试玩截图、P5 全部验收与阶段评审（`reports/eval/P5.md`、`READY: P5`） | P5-4 | Sonnet | P5-b |

### P5-1

- **目标**：在 `data/cars.json` 中补全 6 款车的目录数据（id、brand、model、body、visualSize、model3d、colors），实现 `src/games/rainier-drive/cars.ts`，接入 `game.vehicles` 并通过 `tests/unit/cars.test.ts` 验证。

### P5-2

- **目标**：`src/engine/render/car-mesh.ts` 按 `sedan` / `suv` / `wagon` 外形和 `visualSize` 构建低模组合车体（车身、车厢、前后灯、四轮、可选遮挡青色剪影），支持实时 `setAppearance` 换车型和换色而不重建物理刚体；接入 `city-scene.ts`、`corridor-scene.ts`、`physics-scene.ts`，通过回放一致性测试验证换任意车后物理轨迹完全一致（F9.3）。

### P5-3

- **目标**：`engine/traffic/vehicles.ts` 接收可选车型目录，每辆生成的 NPC 随机携带 `modelId`、`body`、`visualSize` 与目录配色；`src/engine/render/traffic-mesh.ts` 按每辆 NPC 的 `body` 和 `visualSize` 缩放车身与车厢实例（F9.4）。

### P5-4

- **目标**：实现 `#car-menu`（按 `C` 开关，`?menu=1` 可默认展开，含 6 款车型、颜色色块、4 个出发点与 Drive 按钮，记忆选择到 `localStorage`），更新 `#ui-hint` 与 `#help-overlay`，暴露 `window.__rd.vehicle()` 与 `window.__rd.setVehicle(id, color?)`，新增 `tests/e2e/cars.spec.ts`。

### P5-5

- **目标**：更新 `tools/playtest/browser.ts`（`PHASE='P5'`），同步 `README.md`、`Developer Guide.md`、`Design Doc.md`、`decisions.md`，跑通 `verify:logic` + P5 验收 + `playtest:browser` 实景截图，输出 `reports/eval/P5.md` 与 `READY: P5`。

## 9. P6 开到 Rainier

> 2026-12-12 拆。目标：从 52 km 的西雅图环线扩到 150 km 的 SeaTac → Mount Rainier Paradise 长途驾驶，中间不重新加载；路网按 2 km 分块加载/卸载，floating origin（D6）同步平移画面与物理避免远距抖动，山路坡度与急弯稳健可开，按住 `Shift` 时间 4 倍速，传送点新增 Paradise。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P6-1 | SeaTac → Rainier Paradise 真实路网与高程数据（`tools/fetch-rainier.ts`、`data/rainier-roads.json`、`data/rainier-heights.json`）接入 `cityWorld()`、`TELEPORTS.paradise`、`game.routes.rainier`（F7.3、F10.1、F10.2） | P5-5 | Sonnet | P6-a |
| P6-2 | `engine/world/chunks.ts` 2 km 路网分块划分与按需加载/卸载管理器（碰撞体 + 渲染网格按块增删，数量有界）（F10.1） | P6-1 | Opus | P6-a |
| P6-3 | Floating origin（D6）：`PhysicsWorld.shiftOrigin` + `engine/world/floating-origin.ts`（5 km 阈值、固定 tick 平移）接入 `city-scene.ts`（物理/渲染/镜头/交通/场景统一偏置）+ `scene.chunkStats()` / `__rd.chunks()` | P6-2 | Opus | P6-a |
| P6-4 | 山路坡度与急弯稳健性调优 + 自动驾驶跑通 SeaTac → Paradise 全程 0 违约（`tests/acceptance/P6/rainier.acceptance.test.ts` 全绿）（F10.1、F10.2） | P6-3 | Sonnet | P6-b |
| P6-5 | 4 倍速加速档（按住 `Shift`、`engine/core/loop.ts` `timeScale`、HUD 标记、`__rd.timeScale()`）+ Paradise 加入 `#teleport-menu`（`5`）与 `#car-menu` + e2e 与浏览器验收（F7.3、F10.3） | P6-3 | Sonnet | P6-b |
| P6-6 | 文档同步、P6 浏览器试玩截图（含 Paradise 视角）、P6 全部验收与回归 + 阶段评审（`reports/eval/P6.md`、`READY: P6`） | P6-4、P6-5 | Sonnet | P6-b |

### P6-1

- **目标**：编写 `tools/fetch-rainier.ts` 从 OSRM 与 AWS Terrarium 公开数据拉取 SeaTac → Mount Rainier Paradise 真实道路几何与高程（~140 km，海拔升至 >1,600 m），落盘 `data/rainier-roads.json` 与 `data/rainier-heights.json`，无缝拼接到 `cityWorld()` 的 SeaTac 节点，新增 `TELEPORTS.paradise` 与 `game.routes.rainier`，通过 `tests/unit/rainier-data.test.ts` 验证。

### P6-2

- **目标**：实现 `src/engine/world/chunks.ts`：按 2,000 m × 2,000 m 网格划分 `RoadGraph` 边，实现 `createRoadChunkManager` 在玩家半径内加载分块（独立 Rapier trimesh + 护栏碰撞体 + 渲染路面/桥侧/白线）、超出卸载半径即卸载释放，保证活跃分块数严格有界，通过 `tests/unit/chunks.test.ts` 验证。

### P6-3

- **目标**：实现 D6 floating origin：`src/engine/sim/world.ts` 支持刚体与静态碰撞体原点平移（或按块相对当前原点重建），`src/engine/world/floating-origin.ts` 在车离当前原点 >5,000 m 时于固定 tick 触发平移；接入 `city-scene.ts`（所有渲染对象、车、镜头、交通、地标、背景均使用 `worldPos - origin` 渲染，上层逻辑与 `__rd.state()` 保持 f64 世界坐标）；暴露 `scene.chunkStats()` 与 `__rd.chunks()`，通过 `tests/unit/floating-origin.test.ts` 验证。

### P6-4

- **目标**：验证并调优车辆爬坡、悬架与自动驾驶 `followRoute` 在 Rainier 山路（7%–10% 连续长坡与发卡弯）的稳定性，使 `tests/acceptance/P6/rainier.acceptance.test.ts` 全程 140 km 0 违约跑通。

### P6-5

- **目标**：`engine/core/loop.ts` 支持 `timeScale?: () => number`（固定 `SIM_DT` 下按倍率推进步数）；`src/shell.ts` 按住 `Shift` 切换 4 倍速、HUD 显示 `4×` 标记、`__rd.timeScale()` 暴露当前倍率；`teleport-menu.ts` 新增 `5: Paradise (Mt. Rainier)`（同步到 `#car-menu` 和 `CONTROLS_HELP`）；新增 `tests/e2e/rainier.spec.ts` 并跑通 `tests/acceptance/P6/browser.acceptance.spec.ts`。

### P6-6

- **目标**：`tools/playtest/browser.ts` 升级 `PHASE='P6'` 并新增 Paradise 截图检查点，同步 `README.md`、`Developer Guide.md`、`Design Doc.md`、`decisions.md`，跑通 `verify:logic` + P2/P3/P4/P5/P6 验收 + `playtest:browser`，输出 `reports/eval/P6.md` 与 `READY: P6`。

## 10. P7 整个 WA 的主干路

> 2026-12-12 拆。目标：扩展到华盛顿州全州主干路（I-5、I-90、US-2、US-101 环奥林匹克半岛、SR-542 Mt. Baker 等），换用覆盖 WA+OR 的 Lambert Conformal Conic 等角投影；大地图（`M`）支持全州视图点击城市直接传送；新增 Tacoma、Bellevue、Olympia、Spokane、Bellingham、Leavenworth、Mt Baker、Olympic 传送点与 Puget Sound 渡轮传送；按城乡密度调节 NPC 车流。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P7-1 | Lambert Conformal Conic 等角投影（`src/engine/geo/lcc.ts` 接入 `createEnu`），覆盖 WA+OR 500+ km 距离误差 <0.3%、往返 <1 cm | P6-6 | Sonnet | P7-a |
| P7-2 | 华盛顿州主干路网与高程数据（`tools/fetch-wa.ts` -> `data/wa-roads.json` + `data/wa-heights.json`：I-90 Spokane、I-5 Bellingham/Mt Baker、US-2 Bellevue/Leavenworth、I-5 Tacoma/Olympia、US-101 Olympic 半岛环线）合入 `cityWorld()` + 8 个 WA 传送点 + `game.routes.{spokane,bellingham,olympic}`（F7.3、F10.4） | P7-1 | Sonnet | P7-a |
| P7-3 | Puget Sound 渡轮系统（`src/games/rainier-drive/ferries.ts`：Seattle <-> Bainbridge、Edmonds <-> Kingston、Mukilteo <-> Clinton；码头附近 `F` 键渡轮与 `__rd.ferry(id)`） | P7-2 | Sonnet | P7-b |
| P7-4 | 全州交互大地图（`minimap.ts` `#bigmap` 缩放至全州、显示城市标签并支持点击 `[data-map-city]` 直接传送）+ 传送菜单更新 + 城乡 NPC 密度调节（F10.7） | P7-2 | Sonnet | P7-b |
| P7-5 | 全州自动驾驶验收（`tests/acceptance/P7/wa.acceptance.test.ts`）+ `tests/e2e/wa-map.spec.ts` + `tests/acceptance/P7/browser.acceptance.spec.ts` 全绿 | P7-3、P7-4 | Sonnet | P7-b |
| P7-6 | 偏远地区景色检查、`tools/playtest/browser.ts`（`PHASE='P7'` + Spokane/Olympic 截图）、文档同步、回归与评审（`reports/eval/P7.md`、`READY: P7`） | P7-5 | Sonnet | P7-b |

### P7-1

- **目标**：在 `src/engine/geo/lcc.ts` 实现双标准纬线（44.5°N / 47.5°N）球面 Lambert Conformal Conic 投影并接入 `createEnu`，保持 `toLocal` / `toLatLon` 接口不变，保证 WA+OR 全域 500+ km 距离误差 <0.3% 且往返误差 <1 cm。

### P7-2

- **目标**：编写 `tools/fetch-wa.ts` 从 OSRM 与 AWS Terrarium 拉取 WA 州际/国道/州道骨干网络（Seattle->Spokane、Seattle->Bellingham->Mt Baker、Bellevue->Leavenworth、SeaTac->Tacoma->Olympia、US-101 Olympic 半岛一圈与 Bainbridge/Kingston/Clinton 渡轮码头连线），落盘 `data/wa-roads.json` 与 `data/wa-heights.json` 并无缝合入 `cityWorld()`，新增 8 个 WA 传送点与 `game.routes.{bellingham,spokane,olympic}`。

### P7-3

- **目标**：实现 `src/games/rainier-drive/ferries.ts`（Seattle Colman Dock <-> Bainbridge、Edmonds <-> Kingston、Mukilteo <-> Clinton 渡轮航线），车靠近码头时 HUD 提示按 `F` 乘船传送至对岸码头，并暴露 `__rd.ferry(id)`。

### P7-4

- **目标**：扩展 `src/games/rainier-drive/minimap.ts` 的 `#bigmap` 面板，在全州视野绘制城市/地标按钮（`[data-map-city="<id>"]`），点击即传送并关闭大地图；更新 `#teleport-menu`；完善城乡 NPC 交通密度区分。

### P7-5

- **目标**：跑通 `tests/acceptance/P7/wa.acceptance.test.ts`（投影、8 传送点、Spokane/Bellingham/Olympic 路线、Seattle->Bellingham 全程自动驾驶 0 违约）与 `tests/e2e/wa-map.spec.ts` + `tests/acceptance/P7/browser.acceptance.spec.ts`。

### P7-6

- **目标**：更新 `tools/playtest/browser.ts`（`PHASE='P7'`），同步 `README.md`、`Developer Guide.md`、`Design Doc.md`、`decisions.md`，跑通全量单元测试、回归验收与 `playtest:browser`，输出 `reports/eval/P7.md` 与 `READY: P7`。

## 11. P8 整个 OR 的主干路

> 2026-12-12 拆。目标：用同一套管线把俄勒冈州（Oregon）主干路与 WA 在 Columbia River 州界拼成一张两州连通的路网（I-5、I-84 Columbia Gorge、US-26 Mt. Hood、US-97 Bend -> Crater Lake、OR-58 Eugene、US-101 俄勒冈全海岸从 Astoria 到加州界），新增 7 个 OR 传送点并把全州地图扩至两州。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P8-1 | 俄勒冈州主干路与高程数据（`tools/fetch-or.ts` -> `data/or-roads.json` + `data/or-heights.json`，含 Columbia River I-5 大桥与 Astoria–Megler 大桥）合入 `cityWorld()` + 7 个 OR 传送点 + `game.routes.{portland,craterLake,us101Oregon}`（F7.3、F10.5） | P7-6 | Sonnet | P8-a |
| P8-2 | 两州交互大地图（`minimap.ts` `#bigmap` 补全 7 个 OR 城市/景点标签与点击传送）+ `tests/e2e/oregon-map.spec.ts` + P8 浏览器验收绿（F10.7） | P8-1 | Sonnet | P8-a |
| P8-3 | WA -> OR 跨 Columbia River 自动驾驶验收（`tests/acceptance/P8/oregon.acceptance.test.ts` 全绿，0 违约） | P8-1 | Sonnet | P8-b |
| P8-4 | US-101 海岸与 Crater Lake 实景截图检查（`tools/playtest/browser.ts` `PHASE='P8'`）、文档同步、回归与阶段评审（`reports/eval/P8.md`、`READY: P8`） | P8-2、P8-3 | Sonnet | P8-b |

### P8-1

- **目标**：编写 `tools/fetch-or.ts` 从 OSRM 与 z12 AWS Terrarium 拉取俄勒冈州主干路（Olympia->Portland->Eugene I-5、Portland->Columbia Gorge I-84、Portland->Mt. Hood->Bend->Crater Lake->Eugene、Aberdeen->Astoria–Megler Bridge->Cannon Beach->US-101 至加州界），落盘 `data/or-roads.json` 与 `data/or-heights.json` 并合入 `cityWorld()`，新增 7 个 OR 传送点与 `game.routes.{portland,craterLake,us101Oregon}`。

### P8-2

- **目标**：在 `minimap.ts` 的 `TELEPORT_NAMES` 中补全 7 个 OR 城市/景点名称，`#bigmap` 全图覆盖 WA+OR 两州并支持点击 `[data-map-city]` 直接传送，跑通 `tests/e2e/oregon-map.spec.ts` 与 `tests/acceptance/P8/browser.acceptance.spec.ts`。

### P8-3

- **目标**：跑通 `tests/acceptance/P8/oregon.acceptance.test.ts`（7 个 OR 传送点、Crater Lake >1,700 m、Mt. Hood >1,100 m、US-101 >450 km、Olympia WA -> Portland OR 跨 Columbia River 大桥自动驾驶 0 违约）。

### P8-4

- **目标**：更新 `tools/playtest/browser.ts`（`PHASE='P8'`，加入 `crater-lake` 与 `cannon-beach` 截图点），同步 `README.md`、`Developer Guide.md`、`Design Doc.md`、`decisions.md`，跑通核心单元测试、P3–P8 浏览器验收与 `playtest:browser`，输出 `reports/eval/P8.md` 与 `READY: P8`。

## 12. P9 两个州的全部道路

> 2026-12-12 拆。目标：在两州主干路基础上补齐主要城市（Portland、Tacoma、Spokane）密集街网与特色乡道，行人扩到所有城区，支持按地名/路名搜索并直接传送，提供全图随机路段体检脚本，并验证 1 小时连续自动驾驶稳定性与内存有界。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P9-1 | 城市密集街网与乡道数据（`tools/fetch-local-roads.ts` -> `data/local-roads.json` + `data/local-heights.json`，含 Portland、Tacoma、Spokane 市区网格及 Chuckanut Dr / Deception Pass / Hood River 等乡道）合入 `cityWorld()`，保持加载速度与内存有界（F10.6） | P8-4 | Sonnet | P9-a |
| P9-2 | Portland / Tacoma / Spokane 密集路口走廊抽查 + 城区行人扩到所有城区验证（`tests/unit/local-roads.test.ts`） | P9-1 | Sonnet | P9-a |
| P9-3 | 两州地名与路名搜索传送（`src/games/rainier-drive/places.ts`、`minimap.ts` `[data-map-search]` / `[data-map-result]`、`__rd.searchPlaces()` / `__rd.teleportToPlace()`）+ `tests/e2e/place-search.spec.ts` + P9 浏览器验收绿（F10.7） | P9-1 | Sonnet | P9-b |
| P9-4 | 全图随机路段体检脚本（`tools/health-check.ts`，`npm run health-check` 随机抽 200 段逐段试驾）+ 1 小时耐力与内存稳定验收（`tests/acceptance/P9/all-roads.acceptance.test.ts` 全绿） | P9-2、P9-3 | Sonnet | P9-b |
| P9-5 | `tools/playtest/browser.ts`（`PHASE='P9'` + Portland/Tacoma 街景检查）、文档同步（`README.md`、`AGENTS.md`、`Developer Guide.md`、`decisions.md`）、P3–P9 回归与评审（`reports/eval/P9.md`、`READY: P9`） | P9-4 | Sonnet | P9-b |

## 13. P10 精修

> 2026-12-14 拆，依据已批准的 `docs/proposals/P10 Plan.md`（Jarvis `261214-0115-rd-p10-plan`）。顺序 F5 → F4 → F1 → F2 → F3；每个 feature 一条 lane、一个 PR，从 PR #12 合并后的 `main` 开新 lane（不在 `antigravity/p9-all-roads-9.1` 上写 P10 代码）。卡片答案见 `docs/decisions.md` 2026-12-14 各行。
> 2026-12-15 加 F6、F7（Jarvis `261215-0816-rd-p10-r2`，C10 到 C15 全 A）：新顺序 F5 → F4 → F6 → F1 → F2 → F3 → F7；F6、F7 也在 lane `claude/p10-f5-cars` 上做。
> 2026-12-15 加 F9 到 F12（用户，inbox 17:15）：顺序 F9 传送 → F9 地标 → F10 Seattle 到 Rainier → F11 摩托车；F12 是 Detail Plan 的 S0、S1（D7 = A：P10 之后立刻做）；S2、S3、P11、P12 已批准，开工时再拆任务。F9 起在新 lane 上做（PR #15 合并后）。
> P9 仍欠的 11 个路网数据问题在单独的 PC lane 做（提案第 2 节），不属于 P10 任务。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P10-F5-T1 | 车型清单 = 用户最终 9 个（inbox 2026-12-14 21:15）：Tesla Model Y、Cybertruck；Toyota Camry、RAV4、4Runner、Highlander、Tacoma、Tundra；Subaru Ascent。新增 6 个程序生成车型（Cybertruck、Tacoma、Tundra 用新车身 `pickup`；4Runner、Highlander、Ascent 用 `suv`），删去 Model 3、Outback、Forester（存档里的 `rd.car` 是已删车型时回到默认车）。到 `data/cars.json`，`car-visual.ts` 只加外观部件；共用物理参数与碰撞箱不变；`C` 菜单列出 9 个 | — | Sonnet | P10-F5 |
| P10-F5-T2 | NPC 车流从全部 9 个车型里挑（`engine/traffic` 的 `models` 选项与 `traffic-mesh.ts` 只在需要时改） | P10-F5-T1 | Sonnet | P10-F5 |
| P10-F4-T1 | 新模块 `src/engine/audio/`（无游戏规则）：引擎声随速度与油门变调、风声随速度、城区环境声；全部用 Web Audio 振荡器与噪声生成，无音频文件（C7 = A） | — | Sonnet | P10-F4 |
| P10-F4-T2 | 游戏接入声音：第一次按键后以低音量开启，`N` 静音（C6 = A；`M` 仍是大地图）；`__rd.audio()`（add-only）报告状态；更新 AGENTS.md 第 4 节与帮助面板按键 | P10-F4-T1 | Sonnet | P10-F4 |
| P10-F1-T1 | `tools/fetch-areas.ts`（新，需网络，PC 上跑）-> `data/areas.json`：只取三个精细区（Seattle Center、Downtown + Pike Place、SeaTac）内 OSM `amenity=parking`、`place=square` 多边形，加手写观景台清单 Kerry Park、Crater Lake Rim Village、Columbia Gorge Vista House（C2 = B）；文件 < 500 KB | — | Sonnet | P10-F1 |
| P10-F1-T2 | 区域作为可行驶多边形并入走廊（`corridor.ts` add-only：额外多边形与外墙），`city-scene.ts` 加载；路网不变（NPC 车仍只走路） | P10-F1-T1 | Opus | P10-F1 |
| P10-F2-T1 | 楼的碰撞：只给接触可行驶区域（路面 + F1 区域）的楼体轮廓生成静态盒（C3 = B），经现有 chunk 管理器按块加载（`chunks.ts` add-only），`engine/scenery/buildings.ts` 导出轮廓 | P10-F1-T2 | Opus | P10-F2 |
| P10-F2-T2 | 回归：P9 一小时耐力与内存（堆增长 < 250 MB）、`npm run health-check`、city 启动时间在加上楼碰撞后仍达标 | P10-F2-T1 | Sonnet | P10-F2 |
| P10-F3-T1 | 游戏层 `src/games/rainier-drive/environment.ts`（新）：默认时间为西雅图真实本地时间（America/Los_Angeles，C4 = B），`?time=noon` 固定正午、`?time=game` 24 分钟一天、`?time=HH:MM` 固定时刻；`?weather=clear|rain|fog`，默认 clear，天气只影响画面（C5 = A）；驱动 `engine/render/view.ts` 的光照、雾和天空；AGENTS.md 第 4 节写明新参数 | — | Opus | P10-F3 |
| P10-F3-T2 | 车灯：玩家一个 spot light，NPC 车用自发光贴片（不每车一盏灯）；夜里路灯；雨和雾的画面效果 | P10-F3-T1 | Sonnet | P10-F3 |
| P10-F3-T3 | `tools/playtest/browser.ts` `PHASE='P10'` 加正午、黄昏、夜晚、雨天截图；文档同步（README、AGENTS.md、Developer Guide、decisions）；P3–P10 回归；`reports/eval/P10.md` | P10-F3-T2、P10-F2-T2、P10-F4-T2、P10-F5-T2 | Sonnet | P10-F3 |
| P10-F6-T1 | 软路边（上）：每条边分 `soft` / `hard`（C12 = A：桥、高架、隧道、高速与匝道、水边是 hard），`buildCorridor` 加选项 `softStrip`（m，默认 0 = 今天的结果），soft 边外长出一条可行驶的带子，墙移到带子外侧；带子不碰 hard 路面 | — | Opus | P10-F6 |
| P10-F6-T2 | 软路边（下）：city 场景打开带子（约 3 m），画出路缘和人行道；车在带子上最高速约 70%（C11 = A，规则在游戏层）；新不变量 `on-road` 给自动驾驶用（C13 = A） | P10-F6-T1 | Opus | P10-F6 |
| P10-F6-T3 | 中央分隔带可以开过去：同一条路的两个方向并行、间隔不超过约 12 m、高度接近、都不是 hard 时，中间补成路面，画低路缘加草或砖，没有碰撞体 | P10-F6-T2 | Opus | P10-F6 |
| P10-F6-T4 | 车开上人行道时行人让开，不接触（C15 = A） | P10-F6-T2 | Sonnet | P10-F6 |
| P10-F6-T5 | 路缘是真实的小台阶（用户 2026-12-15）：人行道碰撞面比路面高约 12 cm，车能开上去；路口处人行道降到路面（不在横穿的路上留坎） | P10-F6-T2 | Opus | P10-F6 |
| P10-F8-T1 | 3D 画面里不再有漂浮的名字（用户 2026-12-15）：去掉地标名牌和到达横幅，保留真实路牌 | — | Sonnet | P10-F8 |
| P10-F7-T1 | 远景剪影数据与数学：`tools/fetch-backdrop.ts`（新，AWS Terrarium z8/z9，云端可用）按区域算一圈山脊高度角 -> `data/backdrop.json`；`engine/scenery/backdrop.ts`（新）由它生成剪影带 | — | Sonnet | P10-F7 |
| P10-F7-T2 | 剪影接入 city 场景：30 km 外是剪影，30 km 内换成真地形（C14 = A）；从市区看 Rainier 用柔和的剪影色（`far.ts` 雪的雾化上限） | P10-F7-T1 | Opus | P10-F7 |
| P10-F9-T1 | 大地图（`M`）里点一下（不是拖动）任意一点，车跳到最近的路上、车头沿着路；和 `__rd.teleport({lat, lon})` 同一个结果 | — | Sonnet | P10-F9 |
| P10-F9-T2 | 重要的楼和地点标在小地图和大地图上；点一个，出现一张简短的介绍卡（名字、两三句话、“开到这里”按钮）。介绍文字自己写，不抄 | P10-F9-T1 | Sonnet | P10-F9 |
| P10-F9-T3 | 下载了景色缓存时，近处地形只有 Seattle 到 SeaTac；别处的路旁也铺上和 `?tiles=off` 一样的单色地面 | — | Sonnet | P10-F9 |
| P10-F10-T1 | 从 Space Needle 经高速到 Paradise 的整条路线：量出今天的数据里车道数和宽度哪些来自 OSM、哪些是估计；工具（`tools/lib/`）能读 `lanes`、`width`、`shoulder`、`barrier=guard_rail`、`landuse` / `natural` | P10-F9-T1 | Sonnet | P10-F10 |
| P10-F10-T2 | 路线上高速和山路有路肩（白线外的一条沥青）和护栏（OSM 有的地方；数据来之前用规则：高速外侧、山路临谷侧） | P10-F10-T1 | Opus | P10-F10 |
| P10-F10-T3 | 路线两旁有树：粗略模型，但是 PNW 的样子（Douglas fir、cedar），密度按土地类型（数据来之前按地区规则：市区稀、SR 7 以后密） | P10-F10-T1 | Opus | P10-F10 |
| P10-F10-T4 | Rainier 周围 40 x 40 km 用 z12 地形（P12 Plan 第 4 节 F1），车不再开在粗网格下面 | P10-F9-T3 | Opus | P10-F10 |
| P10-F10-T5 | 自动驾驶从 Space Needle 开到 Paradise，浏览器试玩在 8 处截图给你看 | P10-F10-T2、P10-F10-T3、P10-F10-T4 | Sonnet | P10-F10 |
| P10-F10-T6 | 护栏（`barrier=guard_rail`）和土地类型（`landuse`、`natural`）改用 OSM 数据，代替现在的规则（needs PC） | P10-F10-T2、P10-F10-T3 | Sonnet | P10-F10 |
| P10-F11-T1 | 车菜单（`C`）里能选摩托车：更轻、转弯时倾斜、加速更快；碰撞规则和汽车一样 | P10-F9-T2 | Opus | P10-F11 |
| P10-F11-T2 | NPC 车流里有一些摩托车（约 5%） | P10-F11-T1 | Sonnet | P10-F11 |
| P10-F12-T1 | Detail Plan S0：在 PC 上 5 个固定地点量帧时间和内存（needs PC） | — | Sonnet | P10-F12 |
| P10-F12-T2 | Detail Plan S1：车附近 150 m 的阴影、环境光遮蔽（先用 three.js 自带的 GTAO，D6）、色调映射、抗锯齿 | P10-F12-T1 | Opus | P10-F12 |

### P10-F5-T1

- **目标**：车型清单 = 用户最终 9 个（inbox 2026-12-14 21:15，替换 20:05 的 7 个）：Tesla Model Y、Cybertruck；Toyota Camry、RAV4、4Runner、Highlander、Tacoma、Tundra；Subaru Ascent。Camry、RAV4、Model Y 已有；新增 6 个（Cybertruck、Tacoma、Tundra 用新车身 `pickup`；4Runner、Highlander、Ascent 用 `suv`）；删去 Model 3、Outback、Forester（Model 3 卡片 = B）。到 `data/cars.json`，`car-visual.ts` 只加外观部件；共用物理参数与碰撞箱不变；`C` 菜单列出 9 个。
- **验收**：`tests/unit/car-catalog.test.ts`（新）：9 个车型都有 brand/model/body/visualSize/colors（`pickup` 车身也进回放快照检查 `snapshot-check.ts`），物理参数全部共用；存档 `rd.car` 为已删车型（如 `tesla-model-3`）时回到默认车；每个车型在 P1 环线开 600 tick 0 违约；P0、P1 验收保持绿。
- **检查命令**：`npx vitest run tests/unit/car-catalog.test.ts`

### P10-F5-T2

- **目标**：NPC 车流从全部 9 个车型里挑（`engine/traffic` 的 `models` 选项与 `traffic-mesh.ts` 只在需要时改）。
- **验收**：`tests/unit/traffic-models.test.ts`（新）：固定种子生成 200 辆 NPC 车，9 个车型全部出现；`tests/e2e/traffic.spec.ts` 仍绿。
- **检查命令**：`npx vitest run tests/unit/traffic-models.test.ts`

### P10-F4-T1

- **目标**：新模块 `src/engine/audio/`（无游戏规则）：引擎声随速度与油门变调、风声随速度、城区环境声；全部用 Web Audio 振荡器与噪声生成，无音频文件（C7 = A）。
- **验收**：`tests/unit/audio.test.ts`（新）：纯映射（speed、throttle → pitch、gain）单调且有界；无 AudioContext 时模块不报错（Node 下）；`tests/unit/boundaries.test.ts` 仍绿。
- **检查命令**：`npx vitest run tests/unit/audio.test.ts`

### P10-F4-T2

- **目标**：游戏接入声音：第一次按键后以低音量开启，`N` 静音（C6 = A；`M` 仍是大地图）；`__rd.audio()`（add-only）报告状态；更新 AGENTS.md 第 4 节与帮助面板按键。
- **验收**：`tests/e2e/audio.spec.ts`（新）：按键前 `__rd.audio().running` 为 false，按键后为 true 且音量为低档，按 `N` 后 muted；0 console errors，0 非 localhost 请求。
- **检查命令**：`npx playwright test tests/e2e/audio.spec.ts`

### P10-F1-T1

- **目标**：`tools/fetch-areas.ts`（新，需网络，PC 上跑）-> `data/areas.json`：只取三个精细区（Seattle Center、Downtown + Pike Place、SeaTac）内 OSM `amenity=parking`、`place=square` 多边形，加手写观景台清单 Kerry Park、Crater Lake Rim Village、Columbia Gorge Vista House（C2 = B）；文件 < 500 KB。
- **验收**：`tests/unit/areas-data.test.ts`（新）：每个区域是闭合简单多边形、有名字与类型、落在对应精细区或观景台 300 m 内；三个观景台都在；文件 < 500 KB。
- **检查命令**：`npx vitest run tests/unit/areas-data.test.ts`

### P10-F1-T2

- **目标**：区域作为可行驶多边形并入走廊（`corridor.ts` add-only：额外多边形与外墙），`city-scene.ts` 加载；路网不变（NPC 车仍只走路）。
- **验收**：`tests/unit/off-road-areas.test.ts`（新）：无头驾驶从路上开进 3 个有名字的区域再开回，0 违约（`in-corridor` 把区域算在内）；`npm run health-check` 0 失败；city 启动时间不超过 City start time 卡 A 的预算。
- **检查命令**：`npx vitest run tests/unit/off-road-areas.test.ts`

### P10-F2-T1

- **目标**：楼的碰撞：只给接触可行驶区域（路面 + F1 区域）的楼体轮廓生成静态盒（C3 = B），经现有 chunk 管理器按块加载（`chunks.ts` add-only），`engine/scenery/buildings.ts` 导出轮廓。
- **验收**：`tests/unit/building-collision.test.ts`（新）：15 m/s 撞已知楼墙，停在墙前 1 m 内；40 m/s 不穿墙；每 2 km 块的碰撞盒数有上限（数值写在 notes）；不接触可行驶区域的楼没有碰撞盒。
- **检查命令**：`npx vitest run tests/unit/building-collision.test.ts`

### P10-F2-T2

- **目标**：回归：P9 一小时耐力与内存（堆增长 < 250 MB）、`npm run health-check`、city 启动时间在加上楼碰撞后仍达标。
- **验收**：`npx vitest run tests/acceptance/P9` 全绿；`npm run health-check` 200/200；启动时间数字写在 notes。
- **检查命令**：`npx vitest run tests/acceptance/P9`

### P10-F3-T1

- **目标**：游戏层 `src/games/rainier-drive/environment.ts`（新）：默认时间为西雅图真实本地时间（America/Los_Angeles，C4 = B），`?time=noon` 固定正午、`?time=game` 24 分钟一天、`?time=HH:MM` 固定时刻；`?weather=clear|rain|fog`，默认 clear，天气只影响画面（C5 = A）；驱动 `engine/render/view.ts` 的光照、雾和天空；AGENTS.md 第 4 节写明新参数。
- **验收**：`tests/unit/environment.test.ts`（新）：给定时刻（含夏令时切换日）算出的太阳高度与光照颜色正确；未知 `?time=` / `?weather=` 值回到默认；物理参数不随天气变化。
- **检查命令**：`npx vitest run tests/unit/environment.test.ts`

### P10-F3-T2

- **目标**：车灯：玩家一个 spot light，NPC 车用自发光贴片（不每车一盏灯）；夜里路灯；雨和雾的画面效果。
- **验收**：`tests/e2e/environment.spec.ts`（新）：`?time=22:00` 车前方框内平均亮度高于阈值（阈值写在 notes），`?time=noon` 时车灯关；`?weather=rain` 有雨效果；0 console errors。
- **检查命令**：`npx playwright test tests/e2e/environment.spec.ts`

### P10-F3-T3

- **目标**：`tools/playtest/browser.ts` `PHASE='P10'` 加正午、黄昏、夜晚、雨天截图；文档同步（README、AGENTS.md、Developer Guide、decisions）；P3–P10 回归；`reports/eval/P10.md`。
- **验收**：`npm run playtest:browser` PASS（PC 硬件 GPU，帧预算不变）；`npm run verify` 与 `npm run verify:phase` 绿；评审由 PC 上另一家模型做，同厂商只写 `READY (self-check)`。
- **检查命令**：`npm run verify`

### P10-F6-T1

- **目标**：软路边（上）：每条边分 `soft` / `hard`（C12 = A：桥、高架、隧道、高速与匝道、水边是 hard），`buildCorridor` 加选项 `softStrip`（m，默认 0 = 今天的结果），soft 边外长出一条可行驶的带子，墙移到带子外侧；带子不碰 hard 路面。
- **验收**：`tests/unit/soft-edges.test.ts`（新）：不给 `softStrip` 时输出与今天逐字节相同；给了以后街道两侧的墙外移、hard 边的墙不动；带子不会把街道和高速连通；25 m/s 撞每种 hard 边不出走廊。
- **检查命令**：`npx vitest run tests/unit/soft-edges.test.ts`

### P10-F6-T2

- **目标**：软路边（下）：city 场景打开带子（约 3 m），画出路缘和人行道；车在带子上最高速约 70%（C11 = A，规则在游戏层）；新不变量 `on-road` 给自动驾驶用（C13 = A）。
- **验收**：`tests/unit/sidewalk.test.ts`（新）：在带子上 2 s 内最高速降到约 70%，回到路上恢复；P1–P9 自动驾驶保持绿，`on-road` 0 违约；`npm run playtest` PASS；city 启动时间不超过 City start time 卡 A 的预算；NPC 车仍走车道（P4 验收绿）。
- **检查命令**：`npx vitest run tests/unit/sidewalk.test.ts`

### P10-F6-T3

- **目标**：中央分隔带可以开过去：同一条路的两个方向并行、间隔不超过约 12 m、高度接近、都不是 hard 时，中间补成路面，画低路缘加草或砖，没有碰撞体。
- **验收**：`tests/unit/median.test.ts`（新）：在一条有名字的街上以 15 m/s 横穿分隔带，3 s 内到对向车道，车身正，`on-surface` 0 违约；高速的分隔带仍是墙。
- **检查命令**：`npx vitest run tests/unit/median.test.ts`

### P10-F6-T4

- **目标**：车开上人行道时行人让开，不接触（C15 = A）。
- **验收**：`tests/unit/pedestrian-dodge.test.ts`（新）：车以 10 m/s 沿带子开过 20 个行人，车身与行人从不重叠，行人之后回到人行道继续走。
- **检查命令**：`npx vitest run tests/unit/pedestrian-dodge.test.ts`

### P10-F6-T5

- **目标**：路缘是真实的小台阶：人行道碰撞面比路面高约 12 cm，车能开上去；路口处降到路面，横穿的路上没有坎。
- **验收**：`tests/unit/curb.test.ts`（新）：8 m/s 与 20 m/s、30 到 90 度开上路缘，车身正、能开上去也能下来，车身高度变化等于台阶高度；沿路行驶的车感觉不到（路面网格与现在逐位相同，横穿处没有高于路面 5 cm 的三角形）；`surfaceHeight` 在人行道上给出台阶后的高度；P1–P9 自动驾驶保持绿。
- **检查命令**：`npx vitest run tests/unit/curb.test.ts`

### P10-F8-T1

- **目标**：3D 画面里不再有漂浮的名字：去掉地标名牌（Space Needle 等）和到达横幅，保留真实路牌。
- **验收**：`tests/e2e/city.spec.ts`：Pike Place 处画面里没有名牌的颜色，没有 `#landmark-banner`，路牌仍在；锁定的 P3 验收不改、保持绿。
- **检查命令**：`npx playwright test tests/e2e/city.spec.ts`

### P10-F7-T1

- **目标**：远景剪影数据与数学：`tools/fetch-backdrop.ts`（新，AWS Terrarium z8/z9，云端可用）按区域算一圈山脊高度角 -> `data/backdrop.json`；`engine/scenery/backdrop.ts`（新）由它生成剪影带。
- **验收**：`tests/unit/backdrop.test.ts`（新）：从 6 个地点（Space Needle、Portland、Hood River、Bend、Spokane、Olympia）看最近的大山，方位角与仰角误差 0.2 度内；每个区域一次 draw call，总共不超过 20,000 个三角形。
- **检查命令**：`npx vitest run tests/unit/backdrop.test.ts`

### P10-F7-T2

- **目标**：剪影接入 city 场景：30 km 外是剪影，30 km 内换成真地形（C14 = A）；从市区看 Rainier 用柔和的剪影色（`far.ts` 雪的雾化上限）。
- **验收**：`tests/unit/backdrop-swap.test.ts`（新）：30 km 处切换，且两侧轮廓仰角差 0.2 度内；启动时间变化不超过 0.2 s；截图对比由评审看。
- **检查命令**：`npx vitest run tests/unit/backdrop-swap.test.ts`

### P10-F9-T1

- **目标**：大地图（`M`）里点一下（不是拖动）任意一点，车跳到最近的路上、车头沿着路；和 `__rd.teleport({lat, lon})` 同一个结果。
- **验收**：`tests/e2e/map-teleport.spec.ts`（新）：点击后地图关闭，车离点击处最近的路不超过 1 m，路名更新；拖动超过 4 px 不传送；点在地图面板的按钮上不传送。`tests/unit/map-teleport.test.ts`（新）：WA、OR 各地 60 个随机点，车都在走廊里，车头与所在路段方向相差 5 度内（单行道不逆行）。
- **检查命令**：`npx playwright test tests/e2e/map-teleport.spec.ts`

### P10-F9-T2

- **目标**：重要的楼和地点标在小地图和大地图上；点一个，出现一张简短的介绍卡（名字、两三句话、“开到这里”按钮）。介绍文字自己写，不抄。
- **验收**：`tests/e2e/map-landmarks.spec.ts`（新）：大地图上点 Space Needle 出卡片、车不动；卡片按钮传送；`Esc` 先关卡片再关地图；小地图上点图标也出卡片。`tests/unit/map-landmarks.test.ts`（新）：至少 25 个地点，每个都有介绍、坐标落在路网范围内、离最近的路 1.5 km 内；拥挤时不叠字。
- **检查命令**：`npx playwright test tests/e2e/map-landmarks.spec.ts`

### P10-F9-T3

- **目标**：下载了景色缓存时，近处地形只有 Seattle 到 SeaTac；别处的路旁也铺上和 `?tiles=off` 一样的单色地面。
- **验收**：`tests/unit/ground.test.ts`：只在有近处地形的格子里不铺，别处与原来逐位相同；整块都有地形时不建网格。
- **检查命令**：`npx vitest run tests/unit/ground.test.ts`

### P10-F10-T1

- **目标**：从 Space Needle 经高速到 Paradise 的整条路线：量出今天的数据里车道数和宽度哪些来自 OSM、哪些是估计；工具（`tools/lib/`）能读 `lanes`、`width`、`shoulder`、`barrier=guard_rail`、`landuse` / `natural`。
- **验收**：`tests/unit/hero-route.test.ts`（新）：路线连通、从市区到 Paradise、每段有车道数和宽度；工具逻辑在小的手写样例上测。重新生成数据 needs PC。
- **检查命令**：`npx vitest run tests/unit/hero-route.test.ts`

### P10-F10-T2

- **目标**：路线上高速和山路有路肩（白线外的一条沥青）和护栏（OSM 有的地方；数据来之前用规则：高速外侧、山路临谷侧）。
- **验收**：`tests/unit/roadside.test.ts`（新）：护栏不在车道里、不横穿路口；可行驶走廊不变；每个 chunk 最多多 2 次 draw call。
- **检查命令**：`npx vitest run tests/unit/roadside.test.ts`

### P10-F10-T3

- **目标**：路线两旁有树：粗略模型，但是 PNW 的样子（Douglas fir、cedar），密度按土地类型（数据来之前按地区规则：市区稀、SR 7 以后密）。
- **验收**：`tests/unit/trees.test.ts`（新）：同一处每次长同样的树；任何路面 2 m 内没有树；车旁最多 20,000 棵、每种一次 draw call；树线（约 2,000 m）以上没有树。
- **检查命令**：`npx vitest run tests/unit/trees.test.ts`

### P10-F10-T4

- **目标**：Rainier 周围 40 x 40 km 用 z12 地形（P12 Plan 第 4 节 F1），车不再开在粗网格下面。
- **验收**：P12 Plan F1 的验收：`heightAt` 与画面网格差 1 m 内；Paradise 的路不被地形盖住；启动时间变化 0.2 s 内。
- **检查命令**：`npx vitest run tests/unit/terrain-boxes.test.ts`

### P10-F10-T5

- **目标**：自动驾驶从 Space Needle 开到 Paradise，浏览器试玩在 8 处截图给你看。
- **验收**：`tests/unit/hero-drive.test.ts`（新）：100% 走完，`INVARIANTS_P2` 0 违反；8 张截图在试玩报告里。
- **检查命令**：`npx vitest run tests/unit/hero-drive.test.ts`

### P10-F10-T6

- **目标**：工具从 Geofabrik 读护栏和土地类型，游戏用它们代替 `barrierRule` 和 `forestDensity` 里的规则。
- **验收**：`tests/unit/roadside-data.test.ts`（新）：小样例上工具逻辑正确；路线上 90% 的护栏与 OSM 相差 5 m 内；数据文件 < 500 KB。
- **检查命令**：`npx vitest run tests/unit/roadside-data.test.ts`

### P10-F11-T1

- **目标**：车菜单（`C`）里能选摩托车：更轻、转弯时倾斜、加速更快；碰撞规则和汽车一样。
- **验收**：`tests/unit/motorcycle.test.ts`（新）：0 到 100 km/h 比汽车快；20 m/s 转弯倾斜 15 到 45 度且不倒；100 次撞墙不出走廊、能回正；P2 环线自动驾驶走完；选汽车时物理与现在逐位相同。
- **检查命令**：`npx vitest run tests/unit/motorcycle.test.ts`

### P10-F11-T2

- **目标**：NPC 车流里有一些摩托车（约 5%）。
- **验收**：`tests/unit/traffic-motorcycle.test.ts`（新）：占比 3 到 8%，有自己的外形和碰撞盒；P4 验收保持绿。
- **检查命令**：`npx vitest run tests/unit/traffic-motorcycle.test.ts`

### P10-F12-T1

- **目标**：Detail Plan S0：在 PC 上 5 个固定地点量帧时间和内存（needs PC）。
- **验收**：试玩报告里有 5 处的数字；它们定下 S1 的预算。
- **检查命令**：`npm run playtest:browser`

### P10-F12-T2

- **目标**：Detail Plan S1：车附近 150 m 的阴影、环境光遮蔽（先用 three.js 自带的 GTAO，D6）、色调映射、抗锯齿。
- **验收**：正午、黄昏、夜晚前后对比图；帧时间在 D5 预算内（每帧最多 25 ms，在 PC 上量）。
- **检查命令**：`npx playwright test tests/e2e/light.spec.ts`

## 14. P11 步行和上车

> 2026-12-15 拆，依据已批准的 `docs/proposals/P11 Plan.md`（W1 到 W6 全 A）。lane `claude/p11-f1-on-foot`，叠在 `claude/p10-f11-motorcycle` 上（P10 剩下的任务要等 PC）。Detail Plan 的 S2、S3 仍排在 P11 前面，但它们依赖 P10-F12（needs PC），所以先做这里不依赖它们的部分。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P11-F1-T1 | 会走路的人：胶囊 + Rapier 自带的 character controller，走 1.5 m/s、跑 5 m/s，能上路缘，被墙挡住 | — | Opus | P11-F1 |
| P11-F1-T2 | 画出来的小人：低多边形，手脚随走过的路程摆动，没有动画文件 | P11-F1-T1 | Sonnet | P11-F1 |
| P11-F2-T1 | 人进入 city 场景：`possess()` 在人和车之间切换；停着的车不动、画着、是实心的，走远再回来也还在原地 | P11-F1-T2 | Opus | P11-F2 |
| P11-F2-T2 | `E` 上下车：距离和速度的规则、车旁的空位、屏幕提示；`W A S D` 按镜头方向走，`Shift` 跑；步行时镜头更近 | P11-F2-T1 | Opus | P11-F2 |
| P11-F2-T3 | F9 回放也能步行：录像里写明谁在动、车停在哪；旧录像仍能播放 | P11-F2-T2 | Sonnet | P11-F2 |
| P11-F3-T1 | 新的开始：人站在 Space Needle 下，车在 10 到 30 m 外；`?start=car` 和测试用的 server 从车里开始（W1 = A） | P11-F2-T2 | Sonnet | P11-F3 |
| P11-F3-T2 | 步行时的帮助、车菜单、传送和大地图：传送时车一起走，人坐在车里 | P11-F3-T1 | Sonnet | P11-F3 |
| P11-F4-T1 | 试玩：bot `walk-to-car`（走到车旁、上车、开 1 km、停车、下车），两张截图，文档，P11 评审 | P11-F2-T3、P11-F3-T2 | Sonnet | P11-F4 |

### P11-F1-T1

- **目标**：`src/engine/vehicle/character.ts`（新）：`createCharacter()`，一个 `kind: 'character'` 的 `Vehicle`；`ControlInput` 加可选的 `look`（镜头方向）和 `run`。
- **验收**：`tests/unit/character.test.ts`（新）：走和跑的速度误差 10% 内；真实的街上沿人行道走 200 m，过街再回来，两边的路缘都上得去，`INVARIANTS_P2` 0 违反；跑着撞墙 100 次不出走廊；同样的输入两次，结果逐位相同。
- **检查命令**：`npx vitest run tests/unit/character.test.ts`

### P11-F1-T2

- **目标**：`src/engine/render/character-mesh.ts`（新）：约 1.75 m 的小人，手脚的摆动由走过的米数和速度算出。
- **验收**：`tests/unit/character-mesh.test.ts`（新）：脚在地上，身高和碰撞体一致；左右腿相反、沿朝向摆动，跑时更大，站着不动时垂下。
- **检查命令**：`npx vitest run tests/unit/character-mesh.test.ts`

### P11-F2-T1

- **目标**：city 场景里有人和车；`possess()` 切换；停着的车成为固定的物体。
- **验收**：`tests/unit/on-foot-scene.test.ts`（新）：下车、走 20 m、走回来、上车、开 500 m，0 违反；走到 6 km 外（车所在的 chunk 已卸载）再回来，车还在原地，误差 1 cm；人撞到车会停；人行道上的 70% 限速不作用于人；NPC 车在停着的车后面停下。
- **检查命令**：`npx vitest run tests/unit/on-foot-scene.test.ts`

### P11-F2-T2

- **目标**：`E` 上车（3 m 内）和下车（低于 2 m/s）；驾驶座一侧没有空位就换另一侧，再不行就车后，都没有就不动并说明原因；`R` 在步行时把人放回人行道。
- **验收**：真实街道上 50 次随机下车（也在桥上、墙边）：人总在走廊里、不在车里；`tests/e2e/on-foot.spec.ts`（新）：按键走路、上车、下车，提示出现，0 console errors。
- **检查命令**：`npx playwright test tests/e2e/on-foot.spec.ts`

### P11-F2-T3

- **目标**：录像加可选字段：谁在动、车停在哪。
- **验收**：`tests/unit/replay-on-foot.test.ts`（新）：步行时的 F9 录像重放到同一个终点；P11 以前的录像仍能播放。
- **检查命令**：`npx vitest run tests/unit/replay-on-foot.test.ts`

### P11-F3-T1

- **目标**：游戏从步行开始；测试从车里开始。
- **验收**：`tests/e2e/start-on-foot.spec.ts`（新）：起点在走廊里，车在 10 到 30 m 外、能开走；P0 到 P10 的锁定测试不改、保持绿；AGENTS.md 第 4 节写明新参数。
- **检查命令**：`npx playwright test tests/e2e/start-on-foot.spec.ts`

### P11-F3-T2

- **目标**：`H`、`C`、`T`、`M` 在步行时也能用。
- **验收**：`tests/e2e/menus-on-foot.spec.ts`（新）：帮助显示当前的按键；传送后人在车里、车在目的地。
- **检查命令**：`npx playwright test tests/e2e/menus-on-foot.spec.ts`

### P11-F4-T1

- **目标**：试玩和阶段评审。
- **验收**：bot `walk-to-car` 0 违反；试玩报告里有两张新截图；`npm run verify:phase` 绿；评审由 PC 上另一家模型做。
- **检查命令**：`npm run playtest`

## 15. P12 滑翔伞

> 2026-12-16 拆，依据已批准的 `docs/proposals/P12 Plan.md`（G1、G3、G4、G6 = A，G2 = B，G5 = F3 手感好就 A）。lane `claude/p12-f2-wing`，叠在 `claude/p11-f1-on-foot` 上。Rainier 的真实地形（F1 的大部分）已经由 P10-F10-T4 做完。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P12-F1-T1 | Mount Si 和 Tiger Mountain 的真实地形：景色缓存多一个范围 | — | Sonnet | P12-F1 |
| P12-F2-T1 | 伞：恒定下沉、转弯、迎风坡的上升气流，"在地面以上"的约束，会找上升气流的 bot | — | Opus | P12-F2 |
| P12-F3-T1 | 起飞点、`E` 起飞、飞行镜头、落地后人和车回到最近的路、HUD 显示高度和升降 | P12-F2-T1 | Opus | P12-F3 |
| P12-F3-T2 | 浏览器里飞：菜单、提示、帮助、按键、4x 时间、F9 回放一次飞行 | P12-F3-T1 | Sonnet | P12-F3 |
| P12-F4-T1 | 从上面看的森林：1.5 km 内按种子生成，林线以下，离路 6 m 以上，最多 20,000 棵 | P12-F3-T1 | Opus | P12-F4 |
| P12-F4-T2 | 按高度的雾；离地 300 m 以上关掉车流、行人和路牌 | P12-F3-T1 | Sonnet | P12-F4 |
| P12-F4-T3 | 从高处看的地平线：3,000 m 上看，山脊剪影像台阶和方块 | P12-F4-T2 | Opus | P12-F4 |
| P12-F5-T1 | 翼装（G5；等你飞过一次再定）：同一个东西换参数，在起飞点上方 1,000 m 开始 | P12-F3-T2 | Sonnet | P12-F5 |
| P12-F6-T1 | 试玩：空中的 bot、5 张截图、文档、P12 评审 | P12-F4-T3 | Sonnet | P12-F6 |

### P12-F1-T1

- **目标**：`data/scenery-areas.json` 的 `sites` 加一个范围，同时盖住 Mount Si 和 Tiger Mountain（G1 = A）。
- **验收**：`tests/unit/terrain-boxes.test.ts`：两个起飞点都在范围里，范围不碰 near；离得远时不加载，启动时间不变。下载量先打印出来。
- **检查命令**：`npx vitest run tests/unit/terrain-boxes.test.ts`

### P12-F2-T1

- **目标**：`src/engine/vehicle/paraglider.ts`（新）、`src/engine/world/above-ground.ts`（新）、testkit 的 `soarBot` 和不变量 `above-ground`。
- **验收**：`tests/unit/paraglider.test.ts`（新）：从 Camp Muir 沿 150 度直飞，高度和时间与算出来的线差 5% 以内；bot 在山坡的上升气流里飞满 10 分钟，36,000 步 0 违反；同样的输入两次，结果逐位相同。
- **检查命令**：`npx vitest run tests/unit/paraglider.test.ts`

### P12-F3-T1

- **目标**：`src/games/rainier-drive/launches.ts`（新）；city 场景里 `toLaunch()`、`flight()`、`E` 起飞；落地按 G3 = A。
- **验收**：`tests/unit/flight-scene.test.ts`（新）：到 Camp Muir、起飞、飞 60 秒、落地、开车离开，0 违反；不知道地形的地方飞行也会结束；`R` 回到起飞点。
- **检查命令**：`npx vitest run tests/unit/flight-scene.test.ts`

### P12-F3-T2

- **目标**：浏览器里能用键盘完成一次飞行；F9 的录像能重放。
- **验收**：`tests/e2e/flight.spec.ts`（新）：`T` 菜单选起飞点，出现 "E: fly"，起飞，转弯，`Shift` 4x，HUD 有高度，0 console errors；`tests/unit/replay-flight.test.ts`（新）：飞行中的录像重放到同一个终点，旧录像仍能播放。
- **检查命令**：`npx playwright test tests/e2e/flight.spec.ts`

### P12-F4-T1

- **目标**：在空中，1.5 km 内的山坡上有树（路边的树是 P10-F10 的）。
- **验收**：`tests/unit/forest-above.test.ts`（新）：同一个地方每次长同样的树；离路 6 m 内没有；最多 20,000 棵、多 5 个 draw call。
- **检查命令**：`npx vitest run tests/unit/forest-above.test.ts`

### P12-F4-T2

- **目标**：山谷比山顶更朦胧；高处不算车流、行人和路牌。
- **验收**：`tests/unit/high-up.test.ts`（新）：离地 300 m 以上三样都关，降下来又回来；地面上的画面不变。
- **检查命令**：`npx vitest run tests/unit/high-up.test.ts`

### P12-F4-T3

- **目标**：飞行时 30 km 外的山看起来是连续的山脊。
- **验收**：`tests/e2e/backdrop.spec.ts` 加一条：眼睛在 3,000 m 时，地平线上没有竖直的台阶；地面上的画面不变。从 Camp Muir 截图看一遍。
- **检查命令**：`npx playwright test tests/e2e/backdrop.spec.ts`

### P12-F5-T1

- **目标**：翼装：45 m/s 向前、18 m/s 下沉，从起飞点上方 1,000 m 开始。
- **验收**：`tests/unit/wingsuit.test.ts`（新）：从 Camp Muir 上方的飞行时间和 P12 Plan 第 3 节的 2.8 分钟差 10% 以内。
- **检查命令**：`npx vitest run tests/unit/wingsuit.test.ts`

### P12-F6-T1

- **目标**：试玩和阶段评审。
- **验收**：空中的 bot 在 city 场景里 10 分钟 0 违反；5 张截图；`npm run verify:phase` 绿；评审由 PC 上另一家模型做。
- **检查命令**：`npm run playtest`

## 16. P13 街道细节

> 2026-12-24 拆，依据已批准的 `docs/proposals/P13 Plan.md`（用户在规划聊天里：S1 到 S8 全 A，inbox 18:22）。lane `claude/p13-plan`（PR #26）。范围：Space Needle 周围 500 m 检查和看图，规则到处都用。每个 feature 最多多 4 个 draw call、视野里 60,000 个三角形、city 启动多 0.2 s（S1 = A，等 PC 量过再调）。S5 = A：没有新数据。S6 = A：人不过马路。S7 = A 的 P10-F1-T2 归 PC 的 lane（inbox 18:22），这里不做。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P13-F0-T1 | 启动更快（S8 = A）：道路方块 1 km 代替 2 km；乡下的平地和远处地形跟着改 | — | Opus | P13-F0 |
| P13-F1-T1 | 路面标线：每条街一个横断面规则（行车道、停车带），黄色中线、白色车道线、停车带的白线；两条并行车道之间没有黄线（S2 = A：到处都有） | P13-F0-T1 | Opus | P13-F1 |
| P13-F1-T2 | 斑马线和停止线：只在镇里、3 条以上街相交的地方、长于 25 m 的街端；不互相重叠，不进路口 | P13-F1-T1 | Sonnet | P13-F1 |
| P13-F2-T1 | 街树：墙后 3.2 m、每 12 m 一棵，三种城市树，一个 instanced mesh 一种；路牌前 15 m 没有树；离楼 1 m 内没有 | P13-F1-T2 | Sonnet | P13-F2 |
| P13-F2-T2 | 街道家具：长椅、垃圾桶、消防栓、公交站，离路 2.2 到 2.6 m，不是实心的；离路口 10 m 内没有 | P13-F2-T1 | Sonnet | P13-F2 |
| P13-F3-T1 | 停着的车：14 m 以上、不是 `primary` 的街，约 60% 的位置有车（S3 = A）；用 NPC 车的形状画；最近的 12 辆是实心的（S4 = A） | P13-F2-T2 | Opus | P13-F3 |
| P13-F3-T2 | 车流和停着的车：NPC 让路只能用剩下的空间减 0.4 m；会撞上时停下；旧录像没有停着的车也能播完 | P13-F3-T1 | Opus | P13-F3 |
| P13-F4-T1 | 立面：四种样式（玻璃楼、砖楼、木房子、仓库），600 m 内的楼，底层有店面和门，上面有楼层，屋顶有边 | P13-F3-T2 | Opus | P13-F4 |
| P13-F4-T2 | 屋顶：4 个角、最高 12 m 的楼是人字顶（S5 = A：只按规则） | P13-F4-T1 | Sonnet | P13-F4 |
| P13-F4-T3 | 3 个地方的立面截图给你看（needs PC：云上没有楼的数据） | P13-F4-T2 | Sonnet | P13-F4 |
| P13-F5-T1 | Space Needle 从脚下看也对：弯的腿、窗环、电梯；最多 15,000 个三角形 | P13-F4-T2 | Sonnet | P13-F5 |
| P13-F5-T2 | 试玩和 P13 评审：中午、黄昏、夜晚的图；然后你决定：更多区域还是停 | P13-F5-T1、P13-F4-T3 | Sonnet | P13-F5 |

### P13-F0-T1

- **目标**：`REGION_M` 和 `DEFAULT_CHUNK_SIZE` 从 2,000 改成 1,000 m（Design Doc 第 11 节 P6 跟着改）。乡下的平地按方块铺，不能离路更近；远处地形压低的方块数（今天最多 49）要能装下 81 个以上。
- **验收**：`tests/e2e/city.spec.ts` 的 10 s 启动测试在云上连续绿（P13 Plan 7 节：中位数约 7.8 s）；P0 到 P9 的锁定测试不改、仍绿；`npm run verify` 绿。
- **检查命令**：`npx playwright test tests/e2e/city.spec.ts`

### P13-F1-T1

- **目标**：`src/engine/scenery/road-paint.ts`（新）：每条街一个横断面（哪条是行车道、哪条是停车带），每个道路方块一个 mesh，加载方块时生成，没有 collider，比路面高 5 cm。停车街（14 m 以上、不是 `primary`）两边各 2.2 m 是停车带。
- **验收**：`tests/unit/road-paint.test.ts`（新）：切片里 5 条有名字的街，n 条行车道就有 n - 1 条线，其中一条有停车带（John Street：每个方向 1 条车道，两边停车）；没有车道压在停车带上；没有一点标线在自己的路外面或路口里面；走廊、墙和 collider 逐位不变。
- **检查命令**：`npx vitest run tests/unit/road-paint.test.ts`

### P13-F1-T2

- **目标**：斑马线和停止线（规则在 P13 Plan F1）。
- **验收**：`tests/unit/road-paint.test.ts` 加：没有两条斑马线重叠；只在镇里、3 条以上街相交处、长于 25 m 的街端；在 5、50、200 m 看截图不闪。
- **检查命令**：`npx vitest run tests/unit/road-paint.test.ts`

### P13-F2-T1

- **目标**：`trees.ts` 加三种城市树（只加不改），`street-furniture.ts`（新）放树。
- **验收**：`tests/unit/street-furniture.test.ts`（新）：同一个地方每次一样；路牌前 15 m 没有树；离楼 1 m 内没有树；切片里最多约 1,700 棵；`trees.test.ts` 不改仍绿。
- **检查命令**：`npx vitest run tests/unit/street-furniture.test.ts tests/unit/trees.test.ts`

### P13-F2-T2

- **目标**：长椅、垃圾桶、消防栓、公交站。
- **验收**：`tests/unit/street-furniture.test.ts` 加：离路口 10 m 内、路上、离人走的线 0.5 m 内都没有；同样的种子同样的东西。
- **检查命令**：`npx vitest run tests/unit/street-furniture.test.ts`

### P13-F3-T1

- **目标**：`src/engine/traffic/parked.ts`（新）：用 F1 的横断面找停车位（6.5 m 一个，两端各留 10 m），按种子约 60% 有车；`traffic-mesh.ts` 画；12 个 box 的池子挡住玩家。
- **验收**：`tests/unit/parked.test.ts`（新）：玩家的车 25 m/s 撞停着的车 100 次，0 翻车、0 穿过；同一个种子同样的车；自动驾驶的线上没有车。
- **检查命令**：`npx vitest run tests/unit/parked.test.ts`

### P13-F3-T2

- **目标**：`vehicles.ts` 加让路的上限（只加不改）；NPC 只在自己的 box 会碰到停着的车时停下；录像的停车是可选字段。
- **验收**：`tests/unit/parked-traffic.test.ts`（新）：切片里 10 分钟车流，没有 NPC 离停着的车近于 0.4 m（玩家的车沿 14 m 街的中线迎面来时也是）；经过有车的一排位置的 NPC 不少于空位时的 90%；一个 P13 前的录像开过一个现在有车的位置，仍在原来的终点结束；P2 的一圈和 P4 的锁定测试不改仍绿。
- **检查命令**：`npx vitest run tests/unit/parked-traffic.test.ts`

### P13-F4-T1

- **目标**：`src/engine/scenery/facades.ts`（新）、`buildings.ts`（只加）：墙不动，部件最多 0.3 m 深，画在墙前面；600 m 外还是今天的盒子。
- **验收**：`tests/unit/facades.test.ts`（新）：8 个手做的轮廓（有洞、凹的、3 个角、很细）：部件之间没有缝，每个面朝外；建一个地图格的时间最多是今天的 2 倍，没有一帧等它超过 50 ms。
- **检查命令**：`npx vitest run tests/unit/facades.test.ts`

### P13-F4-T2

- **目标**：人字顶：4 个角、最高 12 m 的楼。
- **验收**：`tests/unit/facades.test.ts` 加：只有这样的楼有人字顶；屋顶盖住整个轮廓，没有缝。
- **检查命令**：`npx vitest run tests/unit/facades.test.ts`

### P13-F4-T3

- **目标**：3 个地方的截图（needs PC：要景色缓存里的楼）。
- **验收**：截图在试玩报告里，你看过。
- **检查命令**：`npm run playtest:browser`

### P13-F5-T1

- **目标**：`landmarks.ts` 里 Space Needle 更多更细的部件，高度和位置不变。
- **验收**：最多 15,000 个三角形；`landmarks.test.ts` 不改仍绿；中午、黄昏、夜晚前后对比图。
- **检查命令**：`npx vitest run tests/unit/landmarks.test.ts`

### P13-F5-T2

- **目标**：试玩和阶段评审（P13 Plan 第 8 节）。
- **验收**：F1 到 F5 的检查和所有锁定测试绿；试玩 PASS；报告里有中午、黄昏、夜晚的切片图；评审由 PC 上另一家模型做；你在 Space Needle 周围开车、步行 10 分钟后打 `p13-done`。
- **检查命令**：`npm run playtest`

## 17. P14 更多区域

> 2026-12-29 拆，依据已批准的 `docs/proposals/P14 Plan.md`（用户：Z0 = A 更多区域，Z1 = A 顺序 Downtown、SeaTac、Paradise，Z2 = A 大道上不停车，Z3 = B PC 重新拿楼的 tag，Z4 = A 自己的朴素字，Z5 = B 灯光并行；inbox 2026-12-29 16:55）。lane `claude/p14-f1-zones`，叠在 `claude/p13-plan` 上。风格和 P13 一样：低多边形、纯色、运行时生成。每个地标最多 15,000 个三角形，按颜色合并（`mergeByColor`）。云上看不到地标（它们是景色缓存的一层），所以图都在 PC 上拍。

| 编号 | 做什么 | 依赖 | 模型 | 组 |
|---|---|---|---|---|
| P14-F1-T1 | Pike Place Market 的街角：沿 Pike Place 的拱廊，Pike Street 尽头屋顶上的市场招牌（自己的朴素字，没有 logo）和钟 | P13-F5-T1 | Sonnet | P14-F1 |
| P14-F1-T2 | Great Wheel：42 个吊舱、成对的辐条、灯环，按颜色合并 | P14-F1-T1 | Sonnet | P14-F1 |
| P14-F1-T3 | Downtown 和 Pike Place 中午、黄昏、夜晚的图（needs PC） | P14-F1-T2 | Sonnet | P14-F1 |
| P14-F2-T1 | SeaTac 航站楼：玻璃正面、停车楼、送客路的雨棚（离路面至少 5 m）；下面的 OSM 盒子不画 | P14-F1-T2 | Sonnet | P14-F2 |
| P14-F2-T2 | SeaTac 中午、黄昏、夜晚的图（needs PC） | P14-F2-T1 | Sonnet | P14-F2 |
| P14-F3-T1 | Paradise：Paradise Inn 和游客中心在真实的位置，屋顶有雪；没有模型在路上 | P14-F2-T1 | Sonnet | P14-F3 |
| P14-F3-T2 | Paradise 中午、黄昏、夜晚的图（needs PC） | P14-F3-T1 | Sonnet | P14-F3 |
| P14-F4-T1 | 楼的 tag（Z3 = B）：PC 重新拿楼，带 `roof:shape`、`building:material`、`building:colour`（缓存多 3 个可选字段）；立面和屋顶有就用 | P13-F4-T2 | Opus | P14-F4 |
| P14-F5-T1 | 坡上的楼：墙一直到楼脚下最低的地面，底面不悬空（Pike Place 的 Elliott Way 陡坡） | P14-F4-T1 | Sonnet | P14-F5 |
| P14-F5-T2 | 街树的树冠不碰公交站、路牌、路灯和墙；城里人行道上是紧凑的圆树、高树干，没有宽的针叶树 | P14-F5-T1 | Sonnet | P14-F5 |
| P14-F5-T3 | 抬高的人行道和楼脚、地形之间没有黑沟：人行道外沿往下有一圈裙边 | P14-F5-T2 | Opus | P14-F5 |
| P14-F5-T4 | 夜里有亮的窗：每栋楼固定比例的窗亮着，由 OSM id 决定 | P14-F5-T3 | Opus | P14-F5 |
| P14-F5-T5 | 人字顶只给窄的楼：又宽又矮的商业楼保持平顶，除非 `roofShape` tag 说是坡顶 | P14-F5-T4 | Sonnet | P14-F5 |
| P14-F5-T6 | Elliott Way 山坡上没有悬空的一条墙：先找出是哪个物体，再修那个原因 | P14-F5-T1 | Opus | P14-F5 |
| P14-F5-T7 | 精细区里 3 层以上或有商业 tag 的楼保持平顶，除非 `roofShape` 说是坡顶 | P14-F5-T5 | Sonnet | P14-F5 |
| P14-F5-T8 | 从环路能看见 Paradise Inn：最近的路和每栋 Paradise 楼正面之间没有生成的树 | P14-F3-T1 | Sonnet | P14-F5 |
| P14-F5-T9 | 夜里自己做的模型有亮窗（Pike Place 街角、SeaTac 航站楼、Paradise 的楼），Great Wheel 有一圈灯 | P14-F5-T4 | Sonnet | P14-F5 |
| P14-F4-T2 | 区域检查和 P14 评审：PC 上每个区域的帧时间和内存（25 ms、1.5 GB）、试玩 PASS、另一家模型评审；你每个区域开 5 分钟 | P14-F1-T3、P14-F2-T2、P14-F3-T2、P14-F4-T1、P14-F5-T5 到 T9 | Sonnet | P14-F4 |

### P14-F1-T1

- **目标**：`landmarks.ts` 加 P14 的地标（只加）：Pike Street 和 Pike Place 交叉口西边的街角楼，屋顶上招牌和钟面朝 Pike Street；沿 Pike Place 西南边的拱廊（店面、柱子、雨棚）。今天的 `pike-place` 模型不动。
- **验收**：`tests/unit/pike-place.test.ts`（新）：最多 15,000 个三角形，一种颜色一个 mesh；没有一个部件在路面上；招牌面朝从 Pike Street 来的车（夹角 20° 内），离路口 10 到 40 m；招牌上的字是自己画的（canvas，没有图片文件）。`landmarks.test.ts`、`landmark-clear.test.ts` 不改仍绿。
- **检查命令**：`npx vitest run tests/unit/pike-place.test.ts tests/unit/landmarks.test.ts tests/unit/landmark-clear.test.ts`

### P14-F1-T2

- **目标**：`greatWheelParts()` 更细：42 个吊舱、成对的辐条、轮缘上的灯环；`mergeByColor`。
- **验收**：`tests/unit/great-wheel.test.ts`（新）：42 个吊舱都在轮缘上、都在底座之上；最多 15,000 个三角形；`landmarks.test.ts` 不改仍绿（高 53 到 62 m，半径 26 到 32 m）。
- **检查命令**：`npx vitest run tests/unit/great-wheel.test.ts tests/unit/landmarks.test.ts`

### P14-F1-T3

- **目标**：Downtown 和 Pike Place 的试玩截图（needs PC：要景色缓存）。
- **验收**：中午、黄昏、夜晚的图在试玩报告里，你看过，再开始 F2 的图。
- **检查命令**：`npm run playtest:browser`

### P14-F2-T1

- **目标**：SeaTac 航站楼（真实的轮廓位置，像 Needle 一样把下面的 OSM 盒子去掉）：玻璃正面、停车楼、送客路上的雨棚，画在路墙高度之上，车从下面过。
- **验收**：`tests/unit/seatac-terminal.test.ts`（新）：雨棚处处离路面至少 5 m；墙、柱子不在路上；最多 15,000 个三角形；P2 的一圈和 SeaTac 传送开车的锁定测试不改仍绿。
- **检查命令**：`npx vitest run tests/unit/seatac-terminal.test.ts tests/unit/landmarks.test.ts`

### P14-F2-T2

- **目标**：SeaTac 的截图（needs PC）。
- **验收**：中午、黄昏、夜晚的图在试玩报告里，你看过。
- **检查命令**：`npm run playtest:browser`

### P14-F3-T1

- **目标**：Paradise Inn 和 Henry M. Jackson 游客中心，在真实的位置，屋顶有雪（颜色是那里地面的雪色）。
- **验收**：`tests/unit/paradise.test.ts`（新）：hero 路线的终点离 inn 50 到 150 m；没有一个部件在路面上；最多 15,000 个三角形。
- **检查命令**：`npx vitest run tests/unit/paradise.test.ts tests/unit/landmarks.test.ts`

### P14-F3-T2

- **目标**：Paradise 的截图（needs PC）。
- **验收**：中午、黄昏、夜晚的图在试玩报告里，你看过。
- **检查命令**：`npm run playtest:browser`

### P14-F4-T1

- **目标**：楼的缓存多 3 个可选字段（`roofShape`、`material`、`colour`），PC 跑 `npm run fetch:scenery` 重新拿；`facades.ts` 和人字顶有 tag 就用 tag，没有就用今天的规则。
- **验收**：`tests/unit/facades.test.ts` 加：旧缓存（没有字段）画出来逐位不变；有 `roof:shape=flat` 的小楼没有人字顶；有 `building:colour` 的楼用那个颜色。
- **检查命令**：`npx vitest run tests/unit/facades.test.ts`

> P14-F5 画面瑕疵（2026-12-31 用户批准，inbox 21:25）：Gemini 看了 `844257f` 的 14 张图。每个任务先有一个改之前红的无头检查；图在 PC 上重拍。

### P14-F5-T1

- **目标**：楼的墙从楼脚下最低的地面开始（今天从一个高度开始，坡上露出平的底面）。屋顶高度不变。
- **验收**：`tests/unit/buildings.test.ts` 加：坡上的一栋楼，每个墙角的墙底不高于那里的地面（改之前红）；平地上的楼和今天一样。
- **检查命令**：`npx vitest run tests/unit/buildings.test.ts`

### P14-F5-T2

- **目标**：街树离公交站、路牌、路灯、墙至少一个树冠半径；城里人行道旁只有街树的三种（紧凑的圆树冠、树干高于 2.2 m），没有冷杉和雪松。
- **验收**：`tests/unit/street-furniture.test.ts` 加：Space Needle 和 Downtown 周围，没有一棵街树的树冠碰到公交站、路牌、路灯或墙（改之前红）；人行道 6 m 内没有针叶树（改之前红）。
- **检查命令**：`npx vitest run tests/unit/street-furniture.test.ts tests/unit/trees.test.ts`

### P14-F5-T3

- **目标**：人行道外沿往下加一圈裙边（或让地形接到外沿），从上面看不到缝。
- **验收**：`tests/unit/sidewalk.test.ts` 加：Downtown 一个 chunk 里，人行道外沿的每一段下面都有裙边，一直到比路面低的地方（改之前红）；路面和碰撞不变。
- **检查命令**：`npx vitest run tests/unit/sidewalk.test.ts`

### P14-F5-T4

- **目标**：夜里每栋楼固定比例（约三分之一）的窗亮着，哪些亮由楼的 OSM id 决定，每次一样；白天不亮。
- **验收**：`tests/unit/facades.test.ts` 加：有窗的楼里亮窗的比例在 20% 到 45% 之间，同一个 id 两次一样，不同 id 不一样（改之前红：没有亮窗）；白天的几何不变（金哈希不变）。
- **检查命令**：`npx vitest run tests/unit/facades.test.ts`

### P14-F5-T5

- **目标**：没有 `roofShape` 的楼，只有短边不超过 12 m 才有人字顶；有 tag 的按 tag。
- **验收**：`tests/unit/facades.test.ts` 加：30 x 50 m、6 m 高、没有 tag 的楼没有人字顶（改之前红）；8 x 12 m 的仍有；有 `roofShape: gabled` 的宽楼仍有。
- **检查命令**：`npx vitest run tests/unit/facades.test.ts`

> P14-F5 第二轮（2027-01-01，inbox 02:50）：Gemini 看了 `77e2aad` 的图，瑕疵 2 和 4 没有了；剩下的一个任务一个红测试。

### P14-F5-T6

- **目标**：Elliott Way 右边山坡上，一条一层高、有窗的棕色墙悬在陡坡上面（T1 之后还在）。先找出是哪个物体（有 `min_height` 的楼的一部分、地标，或者画出来的地形比 DEM 采样低），再修那个原因。
- **验收**：一个改之前红的无头检查，写在找到的原因所在的模块的测试里：那个物体的底不高于它下面的地面；别处的楼和今天一样。图：PC。
- **检查命令**：`npx vitest run tests/unit/buildings.test.ts`（原因在别的模块时，换成那个模块的测试）

### P14-F5-T7

- **目标**：精细区（Seattle Center、Downtown + Pike Place、SeaTac）里，3 层以上或有商业 tag 的楼没有人字顶，除非 `roofShape` 说是坡顶。精细区外不变。
- **验收**：`tests/unit/facades.test.ts` 加：精细区里 10 x 8 m、3 层的楼保持平顶（改之前红）；精细区里 2 层的住宅仍有人字顶；有 `roofShape: gabled` 的仍有；精细区外的同一栋楼和今天一样（金哈希不变）。
- **检查命令**：`npx vitest run tests/unit/facades.test.ts`

### P14-F5-T8

- **目标**：从环路看得见 Paradise Inn 和另外四栋楼：最近的路到每栋楼正面的视线上没有生成的针叶树。
- **验收**：`tests/unit/paradise.test.ts` 加：用真的路数据和树的规则，从最近的路上的点到每栋 Paradise 楼正面的线段，离它一个树冠半径内没有树（改之前红）；别处的树不变。
- **检查命令**：`npx vitest run tests/unit/paradise.test.ts`

### P14-F5-T9

- **目标**：夜里自己做的模型不再是黑的：Pike Place 街角、SeaTac 航站楼、Paradise 的楼有亮窗（T4 的规则和比例），Great Wheel 有一圈灯；白天不亮。
- **验收**：`tests/unit/landmark-lights.test.ts`：这些模型各有亮的面，放在和路灯一起显示的组里（改之前红：没有）；同一个模型两次一样；白天的几何不变。
- **检查命令**：`npx vitest run tests/unit/landmark-lights.test.ts`

### P14-F4-T2

- **目标**：区域检查和阶段评审（P14 Plan 第 7 节）。
- **验收**：F1 到 F3 的检查和所有锁定测试绿；PC 量过每个区域最多 25 ms、1.5 GB；试玩 PASS；另一家模型在 PC 上评审；你每个区域开 5 分钟后打 `p14-done`。
- **检查命令**：`npm run playtest`
