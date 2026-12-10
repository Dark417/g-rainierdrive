# Rainier Drive Tasks：P0 + P1

> 把 Design Doc 的 P0（物理试验场）和 P1（道路走廊）拆成一个 task 一个 commit 的清单，给开发 agent 照着做。
> 依据：Design Doc 第 2 节全部决策（2026-12-09 确认）。P2 起另拆。
> 第 2 节（P0）已按 Design Doc v2 重拆（2026-12-09），和 `.agents/state/tasks.json` 一致。⚠️ 第 0、3、4 节仍是按 v1 写的（旧目录、旧帧率），P1 开工时重拆；第 1 节的数据结构仍然有效。

## Index

- [0. 通用约定](#0-通用约定)
- [1. 共享数据结构](#1-共享数据结构)
- [2. P0 物理试验场](#2-p0-物理试验场)
- [3. P1 道路走廊](#3-p1-道路走廊)
- [4. 给实现者的风险清单](#4-给实现者的风险清单)

---

## 0. 通用约定

- **每个 task**：一个 commit；commit 前 `npm run typecheck && npm test` 全绿。
- **代码规则**：最少的代码解决问题；不加没要求的功能；只用一次的东西不抽象。
- **目录**：严格按 Design Doc 3.1。3.1 没列出的东西放这里：
  - 场景搭建（`physicsScene()`、`corridorScene()`）写在 `src/main.ts`。
  - 自动驾驶的纯追踪算法写在 `src/sim/vehicle.ts`（要在 Node 里测）。
  - F9 的 dev-server middleware 写在 `vite.config.ts`。
  - `playwright.config.ts`、`start.cmd` 放仓库根目录。
- **`src/sim/` 不准 import three**：由 `tests/unit/boundaries.test.ts` 守住。
- **坐标**：本地 ENU 米制，原点 Space Needle（47.6205, -122.3493）。
  - three 和 Rapier 同一套轴：x = 东，y = 上，z = 南（北是 -z）。
  - 朝向 `heading`：弧度，0 = 朝北（-z），顺时针为正。
- **固定步长**：`STEP = 1/60` 秒。所有 sim 只按步数推进，不读墙钟时间。
- **沙盒限制**：Linux、有 npm、没有 GPU、连不到 Google。浏览器测试用无头 Chromium + SwiftShader。

## 1. 共享数据结构

多个 task 依赖这些形状，先定死，改动要同步改本节。

### 1.1 `data/loop-roads.json`（P1-1 生成，提交进仓库）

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
- `oneway`：已经归一化。`oneway=-1` 时 Python 把 `nodes` 反转，再记成 `true`。`motorway` 和 `junction=roundabout` 默认单行。
- `ref`：OSM 原样（如 `"I 5"`、`"SR 99"`）；整条 way 要么收要么不收，不按 bbox 裁剪。

### 1.2 道路图（`src/map/roadgraph.ts`）

```ts
type Pt = [number, number];            // [x, z]，米
interface RoadNode { id: number; x: number; z: number; edges: number[] } // edges = 下标
interface RoadEdge {
  id: number; wayId: number; from: number; to: number; // from/to = OSM 节点 id
  pts: Pt[];          // 含两端点
  name: string; ref: string; highway: string;
  lanes: number;      // 已补默认值
  width: number;      // lanes * 3.5
  oneway: boolean;    // true = 只能 from → to
  length: number;     // 米
}
interface RoadGraph { nodes: Map<number, RoadNode>; edges: RoadEdge[] }
```

- 图节点 = way 端点 + 被两条及以上 way 共用的节点；way 在这些点切成多条 edge。
- 默认车道数（`lanes` 为 null 时）：

| highway | 默认 lanes | 说明 |
|---|---|---|
| motorway | 3 | 单向一幅 |
| trunk、primary | 4 | 双向合计；单行时取 2 |
| secondary、tertiary | 2 | |
| residential、unclassified、living_street | 2 | |
| `*_link` | 1 | |

### 1.3 走廊（`src/map/corridor.ts`）

```ts
type Ring = Pt[];                       // 不重复首点
interface Corridor {
  polygons: Ring[][];                   // 并集结果：每个 = [外环, ...洞]
  walls: Float32Array;                  // 墙段 x1,z1,x2,z2 连续排列
  bands: Map<number, number[]>;         // floor(z/20) → 墙段下标，给 insideCorridor 用
}
```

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

| ID | Task | 依赖 | 模型 | 大小 |
|---|---|---|---|---|
| P1-1 | `tools/fetch_osm.py` → `data/loop-roads.json` | — | Sonnet | M |
| P1-2 | 道路图 `buildGraph`、最短路、最近边 | P0-8, P1-1 | Sonnet | M |
| P1-3 | 环线路线 `loopRoute` | P1-2 | Sonnet | S |
| P1-4 | 折线偏移 `offsetPolyline` | P0-1 | Opus | M |
| P1-5 | 走廊：并集、路口、墙段、`insideCorridor` | P1-2, P1-4 | Opus | L |
| P1-6 | 走廊物理世界 + 撞墙 100 次 | P1-5, P0-4 | Sonnet | M |
| P1-7 | 自动驾驶跑完整圈（Node） | P1-3, P1-6, P0-7 | Opus | M |
| P1-8 | corridor 场景渲染 + 贴路传送 | P1-5, P0-8 | Sonnet | M |
| P1-9 | HUD：路名、车速 | P1-8 | Sonnet | S |
| P1-10 | corridor e2e | P1-9 | Sonnet | S |

### P1-1 拉 OSM 数据

- **目标**：一次性拉数据，结果提交进仓库，游戏运行时不再调 Overpass。
- **文件**：`tools/fetch_osm.py`、`data/loop-roads.json`、`tests/unit/loopdata.test.ts`。
- **做什么**
  - 只用 Python 标准库（`urllib`、`json`）；`out json; [timeout:180]`。
  - 分 3 个查询，合并去重：
    1. 高速：`ref` 为 `I 5`、`SR 518`、`SR 509`、`SR 99` 的 motorway/trunk/primary，限在环线 bbox（约 47.43–47.63，-122.36 – -122.28）；排除 `tunnel=yes`。
    2. 匝道和连接路：上面结果 300 m 内的 `*_link`，加 SeaTac 航站楼周边 bbox 里的 trunk/primary/secondary（Airport Expressway、到达/出发层）。
    3. 城区网格：`gridBbox` 内 `highway` 属于 motorway…residential、unclassified、living_street、`*_link`；不收 service、footway、cycleway、track。
  - 镜像：`overpass-api.de` 失败换 `overpass.kumi.systems`；每查询最多重试 2 次，间隔 30 s。
  - 按 1.1 节输出，`nodes`、`ways` 按 id 排序，重跑 diff 最小。
- **不做**：高度、地标、Geofabrik。
- **验收**：`python3 tools/fetch_osm.py` 退出码 0；`loopdata.test.ts` 断言：
  - 每个 way 的节点都在 `nodes` 里；文件 < 15 MB。
  - 存在 ref 含 `I 5`、`SR 518`、`SR 509`、`SR 99` 的 way，和 name 为 `Alaskan Way` 的 way。
  - 没有 `tunnel: true` 的 `SR 99` way。

### P1-2 道路图

- **目标**：从 JSON 得到可查询、可寻路的图。
- **文件**：`src/map/roadgraph.ts`、`tests/unit/roadgraph.test.ts`。
- **做什么**
  - `buildGraph(data): RoadGraph`，按 1.2 节切边、补车道数、算宽度和长度。
  - `shortestPath(g, fromNode, toNode): number[]`：Dijkstra，按长度，遵守 `oneway`，返回 edge 下标序列（可能为空）。
  - `nearestNode(g, x, z)`、`nearestEdge(g, x, z): { edge: number; dist: number }`：线性扫描。
  - `pathPolyline(g, edges, startNode): Pt[]`：按行驶方向拼折线，去掉重复点。
- **不做**：空间索引（等慢了再加）、转弯限制。
- **验收**：`roadgraph.test.ts`：
  - 合成数据：两条交叉 way 切成 4 条边；单行边反向不可达。
  - 真实数据：Space Needle 最近节点 → SeaTac（47.4430, -122.2961）最近节点有路径；反向也有。
  - 真实数据 `buildGraph` < 300 ms。

### P1-3 环线路线

- **目标**：给自动驾驶一条确定的"官方环线"。
- **文件**：`src/map/roadgraph.ts`（加函数）、`tests/unit/roadgraph.test.ts`（加用例）。
- **做什么**
  - 常量 `LOOP_VIA: [number, number][]`：约 8 个经纬度途经点，依次落在 I-5（Boeing Field 段）、SR-518 中段、SeaTac 航站楼前、SR-509 中段、1st Ave S Bridge、Alaskan Way（Pier 62 附近），最后回到 Space Needle。
  - `loopRoute(g): Pt[]`：相邻途经点之间 `shortestPath`，拼成一条闭合折线。
- **不做**：多条路线、路线编辑。
- **验收**：用例断言：路线连续（相邻点 < 50 m）；经过的 edge 的 ref 集合包含 `I 5`、`SR 518`、`SR 509`、`SR 99`，name 集合包含 `Alaskan Way`；总长 ∈ [35, 60] km。

### P1-4 折线偏移（Opus）

- **目标**：把一条中心线变成两侧的边线，转角不打结。
- **文件**：`src/map/corridor.ts`、`tests/unit/offset.test.ts`。
- **做什么**
  - `offsetPolyline(pts: Pt[], d: number): Pt[]`：d > 0 向行驶方向左侧。
  - 拐角用 miter，miter 长度超过 `2 * |d|` 时改成 bevel（两点）。
  - 先去掉相距 < 0.05 m 的重复点。
  - `ribbon(pts, halfWidth): Ring` = 左偏移 + 反向的右偏移。
- **不做**：圆角、可变宽度。
- **验收**：`offset.test.ts`：直线偏移后每点到原线距离 = |d|（误差 1e-6）；90° 拐角 miter 点在 (d, d) 方向；170° 回头弯走 bevel，所有偏移点到原线距离 ≤ 2|d|；锯齿线输出点数 ≤ 输入点数 × 2。

### P1-5 走廊生成（Opus）

- **目标**：路网变成一整块路面多边形和一组墙段，路口内部没有墙。
- **文件**：`src/map/corridor.ts`、`tests/unit/corridor.test.ts`，依赖 `polygon-clipping`（见第 4 节风险 R3）。
- **做什么**
  - `buildCorridor(g: RoadGraph): Corridor`：
    1. 每条 edge 生成 `ribbon(pts, width/2)`。
    2. 每个度数 ≥ 3 的节点加一个 12 边形，半径 = 相连 edge 最大半宽，补住路口外角的缺口。
    3. 全部 `union`，得到 `polygons`。
    4. 每个环 Douglas-Peucker 简化（容差 0.3 m），丢掉面积 < 20 m² 的洞。
    5. 环的边写进 `walls`，建 `bands`。
  - `insideCorridor(c, x, z): boolean`：向 +x 的射线，只数 `bands` 里那一行的墙段交点，奇偶判断。
- **不做**：高度、车道线、按 tunnel 特殊处理（P2）。
- **验收**：`corridor.test.ts`：
  - 合成 T 字路口：路口中心在走廊内；没有墙段离中心 < 半宽 - 0.1 m。
  - 合成十字路口：4 个路口外角各 1 个点在走廊外。
  - 两条重叠的平行 ribbon：结果只有 1 个多边形，中间没有墙。
  - 真实数据：`buildCorridor` < 1000 ms；`loopRoute` 的每个点都在走廊内；墙段数 < 40000。

### P1-6 走廊物理世界

- **目标**：corridor 场景的 Rapier 世界：平地 + 隐形墙，车蹭墙滑行。
- **文件**：`src/sim/world.ts`（加函数）、`tests/unit/walls.test.ts`。
- **做什么**
  - `buildCorridorWorld(world, walls: Float32Array)`：覆盖路网 bbox 的地面（y = 0），每个墙段 `addWall`，墙摩擦 0（蹭墙滑行）。
  - `src/sim/` 只收 `Float32Array`，不 import `map/`。
- **不做**：路面三角网格碰撞体（P1 全平，地面平板就够；P2 要高度时再换）。
- **验收**：`walls.test.ts`：用固定种子随机选 100 个墙段，每次把车放在墙段内侧 15 m、朝墙 30°–90°、初速 25 m/s，跑 180 步；每一步 `insideCorridor` 都为 true；全部 100 次通过；同时断言 30° 入射的那几次结束时 speed > 5（滑行，不是卡死）。

### P1-7 整圈自动驾驶（Opus）

- **目标**：证明整条环线能开完、不出走廊。
- **文件**：`tests/unit/loop-drive.test.ts`，必要时调 `src/sim/vehicle.ts` 的 `autopilot` 参数。
- **做什么**
  - Node 里：`buildGraph` → `buildCorridor` → `buildCorridorWorld` → 车放在 `loopRoute` 起点 → `autopilot` 一直跑到终点。
  - 目标速度 22 m/s，匝道（`*_link`）和城区网格 12 m/s（按最近 edge 的 highway 决定）。
  - 浏览器里实时跑一圈要 30 分钟，所以整圈只在 Node 跑。
- **不做**：浏览器里的整圈。
- **验收**：`loop-drive.test.ts`（timeout 600 s）：到达终点 50 m 内；每一步 `insideCorridor` 为 true；记录并打印用时（步数 / 60）和最大偏离路线距离。

### P1-8 corridor 场景渲染

- **目标**：`?scene=corridor` 看到灰路面、白边线、车在 Space Needle 旁边。
- **文件**：`src/main.ts`、`src/core/debug.ts`。
- **做什么**
  - `corridorScene()`：`fetch('/data/loop-roads.json')`（或 `import` JSON）→ `buildGraph` → `buildCorridor` → `buildCorridorWorld`。
  - 路面：`polygons` → `THREE.Shape`（洞进 `holes`）→ `ShapeGeometry`，放到 xz 平面 y = 0.01，灰 `0x555555`；地面深绿灰，y = 0。
  - 边线：`walls` → 白色 `LineSegments`，y = 0.02；墙本身不画。
  - 起点和 `teleport`：贴到最近 edge，朝向沿 edge；`routes` 提供 `loop`。
  - `state().inCorridor` = `insideCorridor`。
- **不做**：车道线、路牌、高度。
- **验收**：`npm run build` 通过；启动到第一帧 < 3 s（沙盒里 Playwright 计时，P1-10 覆盖）。

### P1-9 HUD

- **目标**：屏幕上看到当前路名和车速。
- **文件**：`src/ui/hud.ts`、`src/main.ts`、`src/core/debug.ts`。
- **做什么**
  - `createHud()`：左下角一个 DOM 块，`update({ road, speed, fps })`。
  - 路名：每 6 步（10 Hz）`nearestEdge`，显示 `name`，没有就显示 `ref`，都没有显示 `—`。
  - 车速 km/h 整数；`state().road` 用同一个值；physics 场景只显示车速和 fps。
- **不做**：小地图（P3）、样式打磨。
- **验收**：P1-10 里断言 HUD 文本。

### P1-10 corridor e2e

- **目标**：沙盒里的浏览器证明走廊场景能开、不出界。
- **文件**：`tests/e2e/corridor.spec.ts`。
- **做什么**
  - 打开 `?scene=corridor`，依次 teleport 到 Space Needle、I-5（47.55, -122.32）、SeaTac 航站楼前。
  - 每个点 `autopilot('loop')` 30 秒，每 250 ms 读一次 `state()`。
  - 每个点存一张截图到 `test-results/corridor-*.png`，给我看画面。
- **验收**：`npm run test:e2e` 通过；断言 `errors` 为空；所有采样 `inCorridor === true`；HUD 文本含 `km/h` 且路名不为 `—`；三个点各 30 秒内都移动了 > 200 m。

### P1 退出清单

| Design Doc P1 验收 / 交付 | 对应 |
|---|---|
| `fetch_osm.py` 拉环线 + 城区网格，存 `data/loop-roads.json` | P1-1 |
| 道路图：节点、边、名字、等级、车道数、单行 | P1-2 |
| 道路图连通：Space Needle ↔ SeaTac 来回都有路径 | P1-2 测试 |
| 走廊：路面 + 2 m 隐形墙，路口合并不立墙 | P1-4、P1-5 |
| 自动驾驶沿环线跑完一圈，始终在走廊内 | P1-7（Node 整圈）+ P1-10（浏览器分段） |
| 朝墙撞 100 次，没有一次穿出去 | P1-6 |
| 灰路面、白边线、全平 | P1-8 |
| HUD：路名、车速 | P1-9 |
| 启动时构建 < 1 秒 | P1-5 测试（走廊）+ P1-2 测试（图） |
| 运行时不调 Overpass | `loop-roads.json` 已提交；P1-10 期间网络请求只有 localhost |

---

## 4. 给实现者的风险清单

| # | 风险 | 可能的表现 | 出路 |
|---|---|---|---|
| R1 | Rapier WASM 在 Vitest 里初始化 | `init` 报错或每个测试文件重复加载变慢 | 用 `-compat` 包（WASM 内联）；`beforeAll(initPhysics)`；`initPhysics` 内部缓存 Promise |
| R2 | 确定性被破坏 | 重放测试偶尔不相等 | 每次测试新建 world；不读 `performance.now()`；输入序列用固定种子；只比同一进程内的结果 |
| R3 | 路口合并要新依赖 `polygon-clipping` | Design Doc 依赖清单里没有它 | 开工前进 Jarvis 问一句；不批就退回手写：路口节点按角度排序相邻 ribbon，连角点成凸多边形 |
| R4 | 大并集太慢或出现精度异常 | `buildCorridor` > 1 s，或结果有碎片、自交 | 坐标先四舍五入到 1 cm；按 500 m 格子分块并集，再删掉落在格子边界上的墙段 |
| R5 | OSM 双幅高速（I-5 两个方向是两条 way） | 中间分隔带成了细长的洞，或两幅重叠 | 细洞保留（就是中央护栏）；面积 < 20 m² 的碎洞丢掉 |
| R6 | 单行和可逆车道 | I-5 express lanes 是 `oneway=reversible` 或带条件，寻路走不通 | Python 里把 `reversible` 当作排除；寻路失败时先打印断开处的 edge id |
| R7 | 匝道没有 `ref` | 环线在立交处断开 | 查询 2 用 300 m `around` 收 `*_link`；`loopRoute` 测试能定位到断开的途经段 |
| R8 | Overpass 查询太大或超时 | 504、`runtime error: Query timed out` | 拆成 3 个查询；`[timeout:180][maxsize:536870912]`；换镜像；最后退路是缩小 bbox 分片查 |
| R9 | 沙盒连不到 Overpass | P1-1 卡住 | 在验收记录里写明，进 Jarvis 请用户在自己机器上跑一次 `python tools/fetch_osm.py` |
| R10 | 薄墙被高速车穿过 | 100 次撞墙里偶尔出界 | 底盘开 CCD；墙厚 0.5 m 不够就加到 1 m |
| R11 | SwiftShader 下帧率很低 | e2e 里 30 秒开不出 200 m | sim 按步数推进，不受帧率影响；必要时 e2e 等待改成按 `state().step` 判断 |
| R12 | Playwright 浏览器下载 | `npx playwright install` 失败 | 走 npm 的代理设置；不行就用系统 Chromium，`executablePath` 指过去 |
| R13 | 整圈测试太慢 | `loop-drive.test.ts` 超过 10 分钟 | 墙段按 `bands` 已经很少；仍慢就只把车 300 m 内的墙段加进世界（按需增删） |
