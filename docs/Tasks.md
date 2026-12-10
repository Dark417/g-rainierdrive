# Rainier Drive Tasks：P0 + P1

> 把 Design Doc 的 P0（物理试验场）和 P1（道路走廊）拆成一个 task 一个 commit 的清单，给开发 agent 照着做。
> 依据：Design Doc 第 2 节全部决策（2026-12-09 确认）。P2 起另拆。
> ⚠️ 过时：本文按 Design Doc v1 拆的。v2 改了目录（`src/engine/*` + `src/games/rainier-drive`）、帧率（渲染 30 fps）、车辆（共用物理）、并加了 testkit 和 playtester。开工前要按 v2 重拆，并生成 `.agents/state/tasks.json`。第 1 节的数据结构仍然有效。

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

| ID | Task | 依赖 | 模型 | 大小 |
|---|---|---|---|---|
| P0-1 | Vite + TS 骨架、npm scripts、边界测试 | — | Sonnet | S |
| P0-2 | 固定步长循环 `core/loop.ts` | P0-1 | Sonnet | S |
| P0-3 | Rapier 世界：地面、墙 `sim/world.ts` | P0-1 | Sonnet | S |
| P0-4 | Raycast 车辆和调参 `sim/vehicle.ts` | P0-3 | Opus | L |
| P0-5 | 渲染外壳：physics 场景、方块车、键盘 | P0-2, P0-4 | Sonnet | M |
| P0-6 | GTA 追车镜头 `game/camera.ts` | P0-5 | Sonnet | S |
| P0-7 | 自动驾驶控制器（纯追踪） | P0-4 | Sonnet | S |
| P0-8 | `map/geo.ts` + `window.__rd` | P0-5, P0-7 | Sonnet | M |
| P0-9 | Playwright 设置 + physics e2e | P0-8 | Sonnet | M |
| P0-10 | F9 报告 + Vite middleware | P0-9 | Sonnet | S |
| P0-11 | `start.cmd` | P0-1 | Sonnet | S |

### P0-1 骨架

- **目标**：`npm run dev` 能打开空白页，`?scene=` 能被读到。
- **文件**：`package.json`、`tsconfig.json`、`vite.config.ts`、`index.html`、`src/main.ts`、`.gitignore`、`.gitattributes`、`tests/unit/boundaries.test.ts`。
- **做什么**
  - 依赖：`three`、`@dimforge/rapier3d-compat`；dev：`vite`、`typescript`、`vitest`、`@playwright/test`、`@types/three`。
  - scripts：`dev`、`build`、`typecheck`（`tsc --noEmit`）、`test`（`vitest run`）、`test:e2e`（`playwright test`）。
  - Vitest 配置放 `vite.config.ts` 的 `test` 字段：`environment: 'node'`，`include: ['tests/unit/**/*.test.ts']`。
  - `main.ts`：读 `new URLSearchParams(location.search).get('scene')`，`physics`（默认）或 `corridor`，其它值报错显示在页面上。
  - `.gitignore`：`node_modules/ dist/ debug/ test-results/ .env.local`。
  - `.gitattributes`：`*.cmd text eol=crlf`。
- **验收**：`npm run typecheck && npm run build && npm test` 退出码 0；`boundaries.test.ts` 扫描 `src/sim/**/*.ts`，断言没有一行匹配 `from ['"]three`（现在空目录也要通过）。

### P0-2 固定步长循环

- **目标**：画面帧率和物理步数解耦。
- **文件**：`src/core/loop.ts`、`tests/unit/loop.test.ts`。
- **做什么**
  - `export const STEP = 1 / 60`；纯函数 `advance(acc: number, dt: number): { steps: number; acc: number }`：累加，`dt` 先夹到 0.25 s，单帧最多 5 步，余量留在 `acc`。
  - `startLoop(step: () => void, render: (alpha: number) => void)`：`requestAnimationFrame` 外壳，调 `advance`。
- **验收**：`loop.test.ts` 断言：1 秒内 60 次 `dt=1/60` 共 60 步；1 次 `dt=1` 只给 5 步；`dt=0.01` 连续 5 次得 3 步且余量正确。

### P0-3 Rapier 世界

- **目标**：Node 里能建世界、加地面和墙。
- **文件**：`src/sim/world.ts`、`tests/unit/world.test.ts`。
- **做什么**
  - `initPhysics(): Promise<void>`：只调一次 `RAPIER.init()`，重复调用直接返回。
  - `createWorld()`：重力 -9.81，`timestep = STEP`。
  - `addGround(world, halfSize)`：固定 cuboid，上表面在 y = 0。
  - `addWall(world, x1, z1, x2, z2)`：固定 cuboid，半尺寸 (长/2, 1, 0.25)，底在 y = 0，绕 y 轴转到线段方向。
  - `buildPhysicsWorld(world)`：500 m 见方地面 + 四周边墙 + 场内 3 面测试墙（固定坐标写成常量，P0-4 测试要用）。
- **不做**：车辆。
- **验收**：`world.test.ts`：1 m 方块从 y=5 落下，120 步后 y ∈ [0.45, 0.55]；方块以 30 m/s 射向一面墙，180 步内始终没越过墙中线。

### P0-4 Raycast 车辆（Opus）

- **目标**：车能开、能刹、撞墙不穿不飞、可重放。
- **文件**：`src/sim/vehicle.ts`、`tests/unit/vehicle.test.ts`。
- **做什么**
  - `type Controls = { throttle: number; steer: number; brake: number }`：throttle、steer ∈ [-1, 1]，brake ∈ [0, 1]。
  - `createVehicle(world, x, z, heading): Vehicle`：底盘 cuboid 半尺寸 (0.9, 0.5, 2.2)，质量 1200 kg，开 CCD；`world.createVehicleController(chassis)`，四个轮子，半径 0.35 m，悬挂静长 0.3 m，后驱。
  - `vehicleStep(v, c: Controls)`：设引擎力、转向、刹车，`updateVehicle(STEP)`；调用方随后 `world.step()`。
  - 极速 `MAX_SPEED = 30` m/s：引擎力按 `1 - speed/MAX_SPEED` 衰减。
  - 转向角 `0.5 rad * steer / (1 + speed/15)`。
  - `vehicleState(v): { x, y, z, heading, speed, upY }`，speed 单位 m/s，`upY` = 车顶方向的 y 分量。
  - `teleportVehicle(v, x, z, heading, speed = 0)`：放到 y = 1，速度沿车头方向。
- **不做**：车型参数、档位、轮胎模型以外的手感细节。
- **验收**：`vehicle.test.ts`（在 `buildPhysicsWorld` 里跑）：
  - 油门 1 跑 600 步，速度 ∈ [27, 33] m/s。
  - 30 m/s 时 brake=1，停下距离 ∈ [45, 80] m，横向偏移 < 1 m。
  - 30 m/s 正对测试墙，跑 180 步：车心从未越过墙中线；每步 y < 2；结束时 `upY > 0.5`。
  - 同一组 1200 步的输入序列（固定种子生成）在两个全新世界里跑，终点 x、z、heading 用 `toBe` 严格相等。
  - 上面 600 步油门测试打印平均每步耗时；断言 < 2 ms（留余量，目标 < 1 ms）。

### P0-5 渲染外壳

- **目标**：浏览器里看到平地、墙、方块车，WASD 能开。
- **文件**：`src/main.ts`、`src/core/input.ts`、`src/game/cars.ts`。
- **做什么**
  - `main.ts` 的 `physicsScene()`：`WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })`，地面 + `GridHelper(500, 50)`，墙画成灰色盒子（physics 场景的墙可见），环境光 + 平行光。
  - `game/cars.ts`：`createCarMesh(color = 0xd03030)`：1.8 × 1.0 × 4.4 的盒子，车头加一块浅色标记。
  - `core/input.ts`：`readControls(): Controls`：W/S 油门倒车，A/D 转向，空格刹车；`setOverride(c: Controls | null)` 给 `__rd.input` 用，非 null 时键盘失效。
  - 每步：`vehicleStep` → `world.step()`；每帧把车的位置和旋转拷到网格。镜头先固定在车后。
- **不做**：鼠标镜头（P0-6）、HUD（P1-9）。
- **验收**：`npm run build` 通过；沙盒无头 Chromium 截图能看到车和网格（自动化在 P0-9）。

### P0-6 追车镜头

- **目标**：GTA 式俯视追车，鼠标左右转，松手回车尾。
- **文件**：`src/game/camera.ts`、`tests/unit/camera.test.ts`。
- **做什么**
  - 纯函数 `chasePose(car: { x, z, heading }, yaw: number): { pos: [x, y, z]; target: [x, y, z] }`：车后 20 m、高 18 m，看向车前 5 m。
  - 纯函数 `relaxYaw(yaw, dt)`：松开鼠标后按时间常数 0.6 s 指数回 0。
  - 左键拖动 `yaw += dx * 0.005`，松开回正；`camera.position` 按 `1 - exp(-dt/0.15)` 平滑跟随。
- **不做**：缩放、上下俯仰、车内视角。
- **验收**：`camera.test.ts`：heading=0 时镜头在车的 +z 方向 20 m、y=18；yaw=π/2 时在车的侧面；`relaxYaw(1, 1.8)` < 0.06。

### P0-7 自动驾驶控制器

- **目标**：脚本能沿一条折线开车，给所有"跑一圈"的测试用。
- **文件**：`src/sim/vehicle.ts`（加函数）、`tests/unit/autopilot.test.ts`。
- **做什么**
  - `autopilot(s: VehicleState, route: Pt[], cursor: number, targetSpeed = 22): { controls: Controls; cursor: number }`。
  - 纯追踪：前视距离 `max(8, speed * 0.8)` m；`cursor` 只往前走，不回头搜索。
  - 速度：P 控制到 `targetSpeed`；前方 30 m 内转角 > 30° 时目标降到 12 m/s。
  - 到达终点后 brake=1。
- **不做**：避障、路径规划。
- **验收**：`autopilot.test.ts`：physics 世界里一个 150 m 见方的方形路线，跑 60 秒，车心到路线的最大距离 < 3 m，且绕完至少一圈。

### P0-8 geo 与调试接口

- **目标**：脚本能读状态、给输入、传送、开自动驾驶。
- **文件**：`src/map/geo.ts`、`src/core/debug.ts`、`src/main.ts`、`tests/unit/geo.test.ts`。
- **做什么**
  - `geo.ts`：WGS84 → ECEF → ENU，`latLonToLocal(lat, lon): Pt`、`localToLatLon(x, z): [lat, lon]`，原点常量 `ORIGIN = [47.6205, -122.3493]`。
  - `debug.ts` 的 `installDebug(ctx)`，挂 `window.__rd`：
    - `state()` → `{ scene, step, x, y, z, lat, lon, heading, speed, road, inCorridor, fps, errors }`；P0 里 `road = null`、`inCorridor = null`。
    - `input(c: Controls | null)` → `setOverride`。
    - `teleport(lat, lon, heading = 0)` → `latLonToLocal` 后 `teleportVehicle`（P1-8 加贴路）。
    - `autopilot(name: string | null)` → 从场景提供的 `routes: Record<string, Pt[]>` 取；physics 场景提供 `square`（P0-7 那条）。
  - `errors`：`window.onerror`、`unhandledrejection`、`console.error` 收进最近 20 条。
- **不做**：P1 的路名和走廊判断。
- **验收**：`geo.test.ts`：原点 → (0, 0)；SeaTac (47.4502, -122.3088) → x ≈ 3040、z ≈ 18940，误差 < 50 m；任意点往返误差 < 0.01 m。

### P0-9 Playwright + physics e2e

- **目标**：沙盒里无头浏览器能脚本开车。
- **文件**：`playwright.config.ts`、`tests/e2e/physics.spec.ts`。
- **做什么**
  - `webServer: { command: 'npm run dev -- --port 5173 --strictPort', url: 'http://localhost:5173' }`。
  - Chromium 参数 `--use-angle=swiftshader`、`--enable-unsafe-swiftshader`；首次 `npx playwright install chromium`。
- **不做**：corridor 场景（P1-10）。
- **验收**：`npm run test:e2e` 通过；`physics.spec.ts` 断言：页面加载后 `__rd.state().errors` 为空；`input({throttle:1,steer:0,brake:0})` 3 秒后 speed > 5；`autopilot('square')` 20 秒后车仍在场地内；最后截图存 `test-results/physics.png`。

### P0-10 F9 报告

- **目标**：用户按 F9，截图和状态落到 `debug/`。
- **文件**：`src/core/debug.ts`、`vite.config.ts`、`tests/e2e/physics.spec.ts`（加用例）。
- **做什么**
  - 客户端：F9 → `canvas.toDataURL('image/png')` + `__rd.state()`，`POST /__rd/report`。
  - `vite.config.ts` 里一个 inline plugin，`configureServer` 加 middleware：写 `debug/<YYYYMMDD-HHmmss>.png` 和同名 `.json`，返回 `{ ok: true, name }`。
- **不做**：上传、历史管理、生产构建里的支持（只在 dev server 有）。
- **验收**：e2e 用例按 F9，断言 `debug/` 里新出现一对同名 `.png`（> 1 KB）和 `.json`（含 `speed` 字段）。

### P0-11 start.cmd

- **目标**：用户双击就能玩。
- **文件**：`start.cmd`、`tests/unit/startcmd.test.ts`。
- **做什么**
  - `cd /d "%~dp0"`；找不到 `node` 就提示、打开 `https://nodejs.org/`、`pause` 退出。
  - 没有 `node_modules` 就 `call npm install`，失败 `pause` 退出；然后 `call npm run dev -- --open`。
- **不做**：自动装 Node、更新检测、后台服务。
- **验收**：`startcmd.test.ts`：文件是 CRLF 行尾；含 `%~dp0`、`npm install`、`npm run dev -- --open`；`node_modules` 判断在 `npm install` 之前。真机验证由用户在 P0 结束时双击一次。

### P0 退出清单

| Design Doc P0 验收 / 交付 | 对应 |
|---|---|
| 油门到底 10 秒，速度到目标值 ±10% | P0-4 测试（目标 30 m/s） |
| 全速刹车，停车距离在预期范围 | P0-4 测试（45–80 m） |
| 全速撞墙，不穿墙、不飞起来 | P0-3、P0-4 测试 |
| 同一组输入重放两次，终点一致 | P0-4 测试（严格相等） |
| `npm run dev` 打开，500 m 平地 + 墙 + 方块车 | P0-5、P0-9 |
| GTA 镜头，鼠标转、松手回车尾 | P0-6 |
| `window.__rd` 和 `?scene=` | P0-1、P0-8、P0-9 |
| 每帧物理 < 1 ms | P0-4 测试打印每步耗时；记进验收记录 |
| F9、`start.cmd` | P0-10、P0-11 |
| `src/sim/` 不依赖 three | `boundaries.test.ts` |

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
