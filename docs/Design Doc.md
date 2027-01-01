# Rainier Drive Design Doc

> 怎么做：架构、模块和接口、数据、帧率、车辆、背景（Scenery）、反馈闭环（测试 + 自己玩游戏的 playtester agent）、AI 开发流程。
> 做什么见 [Requirements](Requirements.md)；分几步见 [Roadmap](Roadmap.md)；细到 commit 见 [Tasks](Tasks.md)；开发循环见 [Dev Loop](Dev%20Loop.md)。
> 状态：v2（2026-12-09）；P0、P1 已做完（2026-12-10），第 4 节的接口描述和代码一致。2026-12-10 开工 P2 前做了一次设计复查，结论在 2.4。v1 的阶段描述已移到 Roadmap；本文是 coding agent 的技术依据。

## Index

- [1. 文档地图和目录约定](#1-文档地图和目录约定)
- [2. 决策](#2-决策)
- [3. 架构总览](#3-架构总览)
- [4. 模块设计](#4-模块设计)
- [5. 帧率和步长](#5-帧率和步长)
- [6. 车辆](#6-车辆)
- [7. 可开区域：道路走廊](#7-可开区域道路走廊)
- [8. 背景（Scenery）](#8-背景scenery)
- [9. 反馈闭环](#9-反馈闭环)
- [10. AI 开发流程](#10-ai-开发流程)
- [11. 各阶段的技术方案](#11-各阶段的技术方案)
- [12. 风险](#12-风险)
- [13. Where This Fits](#13-where-this-fits)
- [14. References](#14-references)

---

## 1. 文档地图和目录约定

平白地说：`docs/` 只放人写给人和 agent 看的设计和计划；跑出来的东西（测试报告、截图、日志）放别处。

### 1.1 文档各管什么

| 文档 | 回答的问题 | 冲突时 |
|---|---|---|
| [Requirements](Requirements.md) | 玩家能做什么、看到什么 | 最高 |
| [Design Doc](Design%20Doc.md)（本文） | 怎么实现：模块、接口、闭环 | 服从 Requirements |
| [Roadmap](Roadmap.md) | 分几个阶段、每阶段做完的标志 | 阶段编号以它为准 |
| [Tasks](Tasks.md) | 当前阶段细到 commit 的任务 | 服从本文 |
| [Dev Loop](Dev%20Loop.md) | 开发循环：谁、什么顺序、怎么算完、怎么发起 | 流程以它为准 |
| [Project Study](project-study.md) | 研究结论：为什么这样测、这样跑 | 只作参考 |

### 1.2 目录

```text
docs/                 设计和计划（提交）
.agents/              agent 规则、历史、运行状态
  rules/              始终加载的规则
  state/              PROGRESS.md、tasks.json（循环的外部记忆）
.claude/              Claude Code 配置：settings.json、agents/、hooks/（提交）
src/
  engine/             可复用的引擎，不含任何游戏规则
  games/rainier-drive/  这个游戏
data/                 提交进仓库的输入数据：cars.json、motorcycles.json；loop-roads.json 由 P1-2 生成
tools/                脚本：拉数据、playtest
tests/                unit/、e2e/、acceptance/
scripts/              autorun.ps1
reports/              agent 生成：playtest/、eval/（git-ignore）
debug/                你按 F9 生成的报告（git-ignore）
.chat-log/            chat 账本（git-ignore）
```

- 判断一个文件放哪：人写的计划进 `docs/`；程序或 agent 跑出来的进 `reports/` 或 `debug/`。
- `reports/` 里值得长期保留的东西要"升级"：失败回放变成 `tests/fixtures/` 里的回归夹具；结论写进 `.agents/history.md`。

## 2. 决策

### 2.1 已定

| 项 | 决定 | 来源 |
|---|---|---|
| 地图路线 | OSM 道路图负责逻辑（不变）。背景默认用可下载的公开数据；Google 3D Tiles 降为可选模式 | chat 12-09 22:12，改掉了原来的"Google 负责看" |
| 镜头 | GTA 式俯视追车，鼠标转视角，无车内视角 | chat |
| 可开区域 | 只有车道，封闭区域 | chat |
| 起步范围 | Space Needle ↔ SeaTac 一圈 | chat |
| 环线 | 去程 I-5 → SR-518；回程 SR-509 → SR-99 → Alaskan Way | 14million 第 1 轮 |
| 路边 | 城市里是软边：路旁 2.8 m 人行道可以开上去，墙在人行道外侧；桥、隧道、高速、匝道、岸边仍是路边的墙，蹭着滑行 | 第 1 轮；P10 卡 C10 到 C13 |
| 物理引擎 | Rapier | 第 1 轮 |
| 精细区 | Seattle Center、Downtown + Pike Place、SeaTac 航站楼 | 第 1 轮 |
| 城区范围 | 环线 + Seattle Center 到 Downtown 的街道网格 | 第 1 轮 |
| 帧率 | 默认 30 fps，可调 | chat 12-09 晚 |
| 车 | 可选 Toyota、Subaru、Tesla 的常见车型，可换色；物理完全相同，只有外观不同 | chat 12-09 晚 |
| 模块化 | 引擎和游戏分开，之后能做飞机、滑翔伞 | chat 12-09 晚 |
| Playtester | 一个会自己玩游戏、写报告的 agent，和游戏一起开发 | chat 12-09 晚 |
| 文档分类 | `docs/` 只放设计和计划 | chat 12-09 晚 |

### 2.2 我定的（记录在此，可改）

| 项 | 选择 | 原因 |
|---|---|---|
| 物理步长 | 固定 60 Hz，不随帧率变 | 见第 5 节：步长降到 30 Hz 高速时容易穿墙 |
| `reports/` | 整个 git-ignore | 含 Google 瓦片的截图不该进仓库；有价值的升级成夹具 |
| 共用车身 | 4.6 × 1.8 × 1.5 m，1500 kg | 普通轿车的量级；所有车共用 |
| HUD 车速 | mph 为主 | 西雅图的路牌是 mph |
| Playtester 怎么操作游戏 | 仓库自己的 Playwright 脚本 + `window.__rd` | 不引入额外的 MCP 工具，可重放 |

### 2.3 还没确认

- ~~14million「开工前 第2轮」：路网谁来拉；`polygon-clipping`~~ 已定（2026-12-10，chat）：agent 自己从 Overpass 拉；`polygon-clipping` 批准。
- 14million「AI 开发流程 · 第3轮」：文档语言、规则放哪层、0base 加什么。
  - 其中"在哪跑"和"自主模式"，按你 12-09 晚的话（去 IDE 里写、让它自己滚）当作已定：本地为主、任务范围内不停。

### 2.4 设计复查（2026-12-10）

平白地说：开工 P2 之前，把 P1 到 P12 的设计对着代码和数据查了一遍。方向可行；有 7 处要补，都写回了对应的小节。

| # | 问题 | 证据 | 怎么改 | 阶段 |
|---|---|---|---|---|
| D1 | 立交被合并成平面路口 | 走廊是一次 2D 并集；`data/loop-roads.json` 里有 474 对上下交叉、没有共用节点的路 | 走廊按 OSM `layer` 分层，各层各自并集，只在共用节点处连通（第 7 节） | P2 |
| D2 | 桥面没有高度来源 | 公开高程是地面高度；桥下是水面或下层的路 | 桥和隧道的高度在两端之间插值，并压在下层路之上至少 5.5 m（第 7 节） | P2 |
| D3 | 物理用的高度绑在画面模块上 | `on-surface` 不变量和整圈测试要在 Node 里跑，不能依赖 three 和缓存的瓦片 | 高度烤进路网文件：每个节点带 `ele`；`Scenery.heightAt` 只给画面用（4.5、4.6） | P2 |
| D4 | 大数据放哪没写 | 航拍图、楼、地形瓦片：环线估计几百 MB，两个州只能按需下载 | 不进 git：放 `data/cache/`，由 `npm run fetch:scenery` 下载；进 git 的只有路网文件（8.1） | P2 起 |
| D5 | 投影只在西雅图附近准 | `createEnu` 用原点处固定的经度比例；到 OR 南端（42°N）东西向被拉长约 10% | P7 换成覆盖两个州的等角投影，接口不变（4.4） | P7 |
| D6 | floating origin 只写了画面 | Rapier 是 32 位浮点；离原点 100 km 时分辨率约 1 cm | 挪原点时物理世界一起平移：刚体平移，碰撞体按块重建（第 11 节 P6） | P6 |
| D7 | NPC "不走物理" 和 "撞上被挡住" 矛盾 | 4.8 对 Requirements F8.5 | 玩家附近的 NPC 各配一个运动学碰撞盒，数量有上限（4.8） | P4 |

- 查过没问题的：引擎和游戏分层、固定 60 Hz 物理、复合碰撞体的墙、`followRoute`、回放和不变量、阶段顺序。
- 公开数据的三个来源（8.1）在 2026-12-10 实测能访问，不需要 key。

## 3. 架构总览

平白地说：下面是一台通用的"3D 世界 + 交通工具"引擎，上面插一个具体的游戏。换一个游戏（飞机、滑翔伞）只换上面那一层和一种交通工具。

```mermaid
flowchart TD
  subgraph GAME["games/rainier-drive（游戏层）"]
    DEF["GameDefinition: 场景、路线、车、按键、HUD"]
  end
  subgraph ENGINE["engine（引擎层，可复用）"]
    CORE["core: 固定步长循环、输入、随机数、调试接口"]
    SIM["sim: 物理世界（Rapier）"]
    VEH["vehicle: Vehicle 接口 + CarVehicle"]
    GEO["geo: 经纬度 ↔ 本地米"]
    WORLD["world: 道路图、走廊、约束"]
    SCN["scenery: 背景（公开数据；Google 可选）、地面高度"]
    REN["render: three.js 渲染、镜头"]
    TRF["traffic: NPC 车和行人"]
    KIT["testkit: bot、不变量、回放、报告"]
  end
  DEF --> CORE
  DEF --> VEH
  DEF --> WORLD
  CORE --> SIM
  VEH --> SIM
  WORLD --> SIM
  WORLD --> GEO
  SCN --> GEO
  TRF --> WORLD
  REN --> SCN
  KIT --> CORE
  KIT --> VEH
  KIT --> WORLD
```

### 3.1 三条依赖规则（由测试守住）

1. `engine/**` 不 import `games/**`。引擎不知道有哪个游戏。
2. 只有 `engine/render` 和 `engine/scenery` 可以 import `three`。
   - 其余模块能在 Node 里跑，所以物理和道路逻辑可以不开浏览器、快进着测。
3. 模块之间只通过各自的 `index.ts` 引用，不伸手拿内部文件。

- 守护：`tests/unit/boundaries.test.ts` 扫描 import，违反就失败。

### 3.2 为换游戏留的三个接口

- `Vehicle`：车、飞机、滑翔伞都实现它。
- `WorldConstraint`：车用"道路走廊"；飞机可以用"最低高度"；也可以没有约束。
- `GameDefinition`：一个游戏 = 一组场景 + 一份交通工具目录 + 按键映射 + HUD。

**现在只实现车。** 其余的不写任何代码，只保证接口不把它们堵死。

### 3.3 以后的玩法（现在不做，只留口子）

平白地说：以后"玩家控制的东西"不只是车，还可以是一个小人、一顶滑翔伞。所以代码里不能把"玩家 = 车"写死。

| 以后的玩法 | 是什么 | 需要新加什么 | 现在要留的口子 |
|---|---|---|---|
| 步行和上车 | 小人在路上走，走到车旁按键上车；有固定的出生点 | `character` 这种控制对象（胶囊体 + 行走）；上下车的交互；人行区域的约束 | `Scene.active` + `possess()`：控制对象可以换 |
| 滑翔伞 / 翼装 | 视角拉高，在天上慢慢飘；操作很简单：左右转、收放 | `paraglider` 控制对象（下沉率 + 转弯，简化的空气动力）；高空镜头；起飞点 | `Vehicle` 接口不假设有轮子、不假设在地面 |
| 高空的景色 | 城市只显示模糊的轮廓，重点是山的脉络；树随机生成 | 背景按高度分级：高空只画地形和粗略的楼；树用种子随机、成批绘制 | `Scenery.heightAt` 对任意位置可用，不只沿着路；背景默认用公开地形数据（8.1），正好适合 |

- **对 P0 的全部要求只有三条**，都已经写进第 4 节的接口：
  1. 场景里用 `active` 和 `possess()`，不直接写死一辆车。
  2. 镜头的参数（距离、高度）是配置，不是常量；以后每种控制对象一套。
  3. 按键到 `ControlInput` 的映射在游戏层，不在引擎里。
- 除此之外 P0 到 P10 的内容和顺序都不变。这两个玩法排在 [Roadmap](Roadmap.md) 的 P11、P12。
- 滑翔伞的物理：不做真实的翼型计算。一个恒定的下沉率、一个前进速度、压一边就转弯，再加上山坡附近的上升气流。够"在天上晃一晃"。

## 4. 模块设计

每个模块：职责、公开接口、不做什么、怎么测。接口是契约，名字和形状照这里来；内部实现由实现者定。

### 4.1 `engine/core`

- **职责**：主循环、输入、随机数、配置、调试接口的注册表。
- **接口**

```ts
export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;

/** 一帧的控制量。车只用前四个；飞行器用后三个。回放文件记录的就是它。 */
export interface ControlInput {
  throttle: number;   // 0..1
  brake: number;      // 0..1
  steer: number;      // -1..1，正为右
  handbrake: number;  // 0 或 1
  pitch?: number;     // -1..1
  roll?: number;      // -1..1
  yaw?: number;       // -1..1
}

export interface Stepper { step(input: ControlInput): void }   // 推进一个 SIM_DT

/** 累加器循环：每个渲染帧补足该走的物理步数，再调用 render。 */
export function createLoop(opts: {
  stepper: Stepper;
  readInput: () => ControlInput;
  render: (alpha: number) => void;      // alpha 现在没用上：画的是最新的物理状态，不插值
  fpsCap: () => number;                 // 0 = 不限
}): { start(): void; stop(): void; stepManually(n: number): void; setPaused(paused: boolean): void };

export function createLoopCore(opts: LoopOptions): LoopCore;   // 不带时钟和 requestAnimationFrame，调用方给 dt；测试用
export function createRng(seed: number): () => number;   // 唯一允许的随机数来源
export function createKeyboardInput(/* ... */): KeyboardInput;
export function createStepRecorder(scene: Scene, capacity?: number): Stepper & { recording(sceneName: string, seed: number): DebugRecording };
export function createFrameStats(): { mark(nowMs: number): void; read(): { fps: number; frameMsP95: number } };
export function createDebugApi(/* ... */): DebugApi;     // 形状见 4.9 的 window.__rd

// engine/core/game.ts：游戏和引擎之间的类型放在这里，因为引擎不能 import 游戏
export interface EngineContext { physics: PhysicsWorld; view: SceneView | null }   // null = 无头（Node）
export interface GameDefinition { /* 见 4.10 */ }
export interface Scene { /* 见 4.10 */ }
export type { PhysicsWorld, Vehicle, Scenery, SceneView, LatLon, WorldConstraint };   // 只转出，定义在各自的模块
```

- **帧率上限**：离该画的时刻不到 10% 间隔就画；物理步允许提前 10%，欠的时间留在累加器里。所以上限在不是整数倍的屏幕上会超出最多约 10%（165 Hz 屏、上限 30 时约 32.8 fps）。

- **不做**：不读墙钟时间来推进物理；不碰 three。
- **测**：给定输入序列，`stepManually` 的结果和循环跑出来的一致；同一 seed 的随机序列相同。

### 4.2 `engine/sim`

- **职责**：把 Rapier 包一层：建世界、加刚体和碰撞体、推进一步、射线查询。
- **接口**

```ts
export interface Vec3 { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }
export interface Pose { position: Vec3; rotation: Quat }

export async function createPhysicsWorld(): Promise<PhysicsWorld>;   // 负责 Rapier WASM 初始化

export interface PhysicsWorld {
  readonly raw: unknown;                         // Rapier World，只给 vehicle 模块用
  addStaticBox(center: Vec3, halfExtents: Vec3, rotationY?: number): ColliderHandle;
  addStaticBoxes(boxes: readonly StaticBox[], opts?: { friction?: number }): ColliderHandle;   // 许多盒子合成一个复合碰撞体
  addStaticTrimesh(vertices: Float32Array, indices: Uint32Array): ColliderHandle;
  addKinematicBox(center: Vec3, halfExtents: Vec3, opts?: { friction?: number }): KinematicBoxHandle; // P4-2：NPC 运动学碰撞盒（setPose / remove）
  remove(handle: ColliderHandle): void;
  raycastDown(from: Vec3, maxDist: number): { point: Vec3; normal: Vec3 } | null;
  step(): void;                                  // 固定 SIM_DT
  dispose(): void;
}
```

- `addStaticBoxes`：每盒一个碰撞体时 40000 个墙段每步约 5 ms，复合体与数量无关（约 20 us）。
  - 给了 `friction` 时接触取两者中较小的摩擦（墙面不拉车）。
  - 空数组什么都不加，返回 -1。
  - `StaticBox = { center, halfExtents, rotationY?, rotation? }`；给了 `rotation`（整个四元数，P2-4 沿坡倾斜的墙）就不看 `rotationY`。
- **不做**：不认识"车"和"路"。
- **测**：一个盒子从 10 m 落到地面，停住的高度正确；两次运行逐步相同。

### 4.3 `engine/vehicle`

- **职责**：交通工具的统一接口，和车的实现。
- **接口**

```ts
export interface VehicleState {
  pose: Pose;
  velocity: Vec3;
  speed: number;          // m/s，沿车头方向为正
  heading: number;        // 弧度，0 = 北，顺时针为正
  onGround: boolean;
  upright: number;        // 车顶方向和世界向上的点积，1 = 正
}

export interface Vehicle {
  readonly kind: 'car' | 'character' | 'paraglider' | 'aircraft';
  readonly topSpeed: number;               // m/s，这辆车自己的极速；speed-cap 不变量读它
  spawn(pose: Pose, forwardSpeed?: number): void;   // forwardSpeed：沿车头的初速（m/s），默认 0
  applyInput(input: ControlInput): void;   // 每个物理步调用一次，在 world.step() 之前
  postStep(): void;                        // world.step() 之后，更新内部状态
  state(): VehicleState;
  dispose(): void;
  hold?(pose: Pose | null): void;          // 车：固定在 pose（停着的车，P11）；null = 放开
}

/** 所有车共用的一份物理参数（见第 6 节）。 */
export interface CarPhysicsSpec {
  massKg: number;
  halfExtents: Vec3;          // 画出来的车身盒；碰撞体是它的下半，边圆角 0.35 m，质心在碰撞体中心（P1-14）
  wheelRadius: number;
  suspensionRest: number; suspensionStiffness: number; suspensionDamping: number;
  engineForce: number; brakeForce: number; handbrakeForce: number;
  maxSteer: number;           // 低速时的最大转向角（弧度）
  steerAtTopSpeed: number;    // 极速时最大转向角的比例，0..1
  steerRate: number;          // 前轮每秒最多转多少弧度（现为 3）
  topSpeed: number;           // m/s
  drag: number; rollingResistance: number;
}

export function createCar(world: PhysicsWorld, spec: CarPhysicsSpec): Vehicle;
export function createCharacter(world: PhysicsWorld, spec?: CharacterSpec): Vehicle;   // 步行的人（P11），Rapier 的 character controller
export function createParaglider(air: Air, spec?: ParagliderSpec): Vehicle;             // 滑翔伞（P12），不进物理世界
```

- **滑翔伞**（P12-F2）：不用物理引擎，每步直接算速度和位置（世界坐标，f64）。
  - 三个点定速度和下沉（m/s）：慢 8 / 1.1，常速 10.5 / 1.17，快 13 / 1.9；转弯最多倾斜 30 度，倾斜时下沉按 `1 / cos^1.5` 变大。
  - 上升气流 = 风速 x 迎风的坡度（最多等于风速），离地 200 m 处减到 0；背风面没有下沉气流。
  - 身体中心离地 2 m 以内 = 落地（`onGround`），再 `spawn` 才能飞。地面高度由 `Air.groundAt` 给；约束是 `createAboveGround`（4.5）。

- **实现要点**（Rapier 的 raycast vehicle controller）
  - 四个轮子是四条向下的射线加弹簧。
  - 转向角随速度线性收小：`maxSteer * lerp(1, steerAtTopSpeed, speed / topSpeed)`。
  - 松油门靠 `drag` 和 `rollingResistance` 滑行停下。
  - 重心放低，避免翻车。
  - 四轮离地时转动有阻尼（3 /s）：市区路口有 25% 的坎，车速 20 m/s 会飞起来，没有阻尼会翻着落地（P10）。
  - 拉手刹时后轮断开驱动（Rapier 的轮子有驱动力时忽略刹车）。
  - 非有限数的输入当 0。
- **不做**：不读键盘；不知道走廊；不知道外观。
- **测**（`tests/unit/car.test.ts`，在 Node 里）
  - 油门到底 10 秒：速度在 `topSpeed` 的 90%–100%。
  - 全速刹车：停下距离在预期范围。
  - 全速撞静态墙：不穿、不飞（`position.y` 变化小于 0.5 m）。
  - 同一输入序列跑两次：最终位置逐位相同。

### 4.4 `engine/geo`

- **职责**：经纬度和本地米制坐标（ENU）互转。
- **接口**

```ts
export interface LatLon { lat: number; lon: number }
export interface Enu {
  toLocal(p: LatLon): Vec3;     // x = 东，y = 上，z = 南（北是 -z）
  toLatLon(p: Vec3): LatLon;
}
export function createEnu(origin: LatLon): Enu;
```

- `LatLon` 定义在这里，`engine/core` 只转出它的类型。

- 原点：Space Needle（47.6205, -122.3493）。
- 现在的实现是原点处的等距圆柱近似：环线范围内误差约 0.3%，够用。P7 扩到两个州时换成一个等角投影（Lambert conformal conic），`toLocal` / `toLatLon` 的形状不变；floating origin 只做平移。
- **测**：原点映射到 (0,0,0)；往返误差小于 1 cm；向北 1 km 的点 z 约为 -1000。

### 4.5 `engine/world`

- **职责**：道路图、走廊、世界约束；P6 起负责分块加载。
- **接口**

```ts
export interface RoadGraph {
  nodes: Map<number, { id: number; pos: Vec3 }>;
  edges: RoadEdge[];
  nearestEdge(p: Vec3): { edge: RoadEdge; t: number; dist: number };
  edgesNear(x0: number, z0: number, x1: number, z1: number): RoadEdge[]; // 方框附近的边（按边的顺序，最多多出 200 m 内的边）
  nearestNode(p: Vec3): number;                             // 最近的节点 id
  route(fromNode: number, toNode: number): number[];        // 节点 id 序列；最短（按长度），单行线按方向；够不到或 id 不存在给 []；route(a, a) = [a]
}
export interface RoadEdge {
  id: number; from: number; to: number;   // id = 在 graph.edges 里的下标；from / to 是 OSM 节点 id
  points: Vec3[];                 // 折线
  length: number;                 // 米
  name: string; ref: string; highway: string;
  lanes: number; oneway: boolean; width: number;            // 米
  bridge: boolean; tunnel: boolean; covered: boolean;
  layer: number;                  // OSM layer（P2）
}

/** 每条 way 沿长度每 step 米一个采样，加上终点，单位分米（data/loop-heights.json，P2）。 */
export interface LoopHeightsJson { meta: { step: number; source: string; fetchedAt: string }; ways: Record<string, number[]> }

/** 世界对交通工具的约束。车用走廊；飞行器可以换别的。 */
export interface WorldConstraint {
  contains(p: Vec3, margin?: number): boolean;
  nearestValidPose(p: Vec3): Pose;                          // 复位用
  addColliders(world: PhysicsWorld): void;
}

export function buildRoadGraph(data: LoopRoadsJson, enu: ReturnType<typeof createEnu>, opts?: { heights?: LoopHeightsJson }): RoadGraph;
export function buildCorridor(graph: RoadGraph, opts?: { spawnY?: number; layered?: boolean }): Corridor;   // spawnY 默认 1（分层时是路面以上）

export interface Corridor extends WorldConstraint {
  readonly polygons: Vec3[][][];     // 每块 = [外环, ...洞]；环是闭合的但不重复首点，y = 0
  drawPolygons?(): Vec3[][][];      // 仅平面走廊：同一片路面切成约 2 km 的块，相邻块重叠，只用来画
  readonly polygonLayer: number[];   // 每块的层（不分层时全 0），按层排序（P2）
  readonly walls: Float32Array;      // 墙段 x1, z1, x2, z2 连续排列，每个环的每条边一段（分层时去掉换层口）
  readonly wallY: Float32Array;      // 每个墙段两端的路面高度 y1, y2（P2）
  readonly polygonGroup: number[];   // 每块的路面组 = layer × 100 + 子层（不分层时全 0）（P2）
  readonly edgeGroup: number[];      // 每条边的路面组，顺序同 graph.edges（P2）
  surface(): { positions: Float32Array; indices: Uint32Array; groups: Int32Array };   // 路面三角网格，法线 +y；groups = 每个三角形的组（P2）
  surfaceHeight(p: Vec3, group?: number): number | null;          // (x, z) 处离 p.y 最近那一组的路面高度；给 group 时只看那一组；走廊外 null（P2）
}
```

- `WorldConstraint` 定义在这里，`engine/core` 只转出它的类型。
- `nearestEdge().t` 是沿边按长度的 0..1。空图上的最近查询会抛错。
- 带 `heights`（P2-2，`profile.ts`）：每条边每 20 m 至少一个点，`y` = 路面高度。做法：节点高度 = 经过它的 way 的采样平均；桥（隧道、有盖）串在锚节点之间按沿路距离的反比加权（一条串上就是线性插值）；其他边内部 ±30 m 滑动平均。然后在整张点图上（边上相邻的点相连，边在节点处相连）限坡：取 12% 上包络和下包络的平均（挖填各半），所以节点高度不再等于原始地形。不同 `layer`、平面相交、无共用节点的边对，交点处上层至少高 5.5 m：抬上层（下层是隧道时压低下层），抬（压）的量按 6% 衰减地加上去，之后只升的 12% 限坡（压低之后只降的），一轮轮加到够为止。结果：每段坡度不超过 12%，节点处各边同高。`nearestEdge` 的 `dist` 加上 `|p.y - 路面高度|`。不带 `heights` 时和 P1 完全一样。
- 上层路（`layer` 更高）的边缘伸进下层路的车道、而且只高 0.9 到 2.6 m 时（P10，`clearOfDecks`）：下层路最多横移 1.5 m 让开，两端节点不动，交叉处净空仍保持 5.5 m。
- 节点 = 路的端点和被 2 条以上路用到的点；`oneway` 的边只能从 `from` 走到 `to`。
- 走廊的做法：每 100 m 一块先合并，再合并各块；带子在度数大于 1 的节点处多伸出 0.5 m（端点完全重合时 polygon-clipping 会抛错）；路口用 12 边形，转 0.1 rad。
- `contains` 用奇偶射线法，按 `floor(z / 20)` 的墙段分带。
- `nearestValidPose` 是 `nearestEdge` 的中心线点，车头沿边的点序。
- 分层（P2-3，`layered: true`）：边先分路面组。同一 `layer`、没有共用节点、带子（加 0.3 m）平面上不到 5 m、最近处高差超过 1 m 的两条边不能同组：高的那条子层加一，重复到没有冲突（确定性的贪心）；组 = layer × 100 + 子层。带子和路口圆盘按组各并集一次，节点的圆盘进它所有边的组；`polygonLayer` 仍是 OSM 层。每组的路面高度 H_g(x, z) 是中心线小段纵断面的加权平均：小段过了端点沿自己的坡度外推；权重在半宽（路宽/2 + 0.3 m）内为 1，再往外 5 m 内 smoothstep 到 0。不同组在点上互相混合：两组各自的平均相差 0.9 m 以内全混，1.1 m 以上不混；两组在同一个节点相接时，节点圆盘内全混、外 5 m 渐出；混合关系取 max-min 传递闭包（每条链受中间组自己权重的限制）。`contains` 要 `(x, z)` 在某组的多边形里，并且 `p.y` 在那组 H 之上 -1 到 +4 m；`surfaceHeight` 取离 `p.y` 最近的组。开口：一组 A 的墙按 0.5 m 一小段检查，落在另一组 B 的多边形内部（离 B 边界 0.2 m 以上）、并且小段起点、中点、终点上 |H_A − H_B| < 0.1 m 的小段去掉，剩下的相邻小段合回一段；墙再按每 2 m 的探针拆开，让 `wallY` 沿墙线性插值时离 H 不超过 0.05 m。`surface()`：每条边每组一条带子（宽 = 路宽 + 2 × 0.3 m，从节点圆盘外开始），截面按 2 m 探针二分到线性误差 ≤ 0.05 m（最短 0.25 m），每段列数加倍到 16，相邻行拉链三角化；每个节点每组一个扇，k 圈（1、2、3、4、6、8 里第一个够用的，第 j 圈 12j 个点）。所有顶点都取 H_g，所以同组的块在节点处一致。不分层时所有边进同一组，多边形、墙、`contains`、`nearestValidPose` 和 P1 逐位相同，网格、H 和 `wallY` 用到时才建。分层走廊的 `addColliders` 见下一条（P2-4）。
- 软路边（P10-F6，`softStrip` 选项，`soft-edges.ts`）：每条 soft 边外加一条带子，只加进轮廓和路面网格，不改路面高度、路面组和车道，所以路面与不加时逐位相同；带子离 hard 路面和别的路面组（高差 4 m 内）留 1.5 m。`onRoad(p)` 说一点在路上还是在带子上；`region()` 多给 `roadIndices`（前面是路，后面是带子）和 `edgeLines`（画在路边的线）。限速 70% 在游戏层（`sidewalk.ts`）。
- 路缘台阶（P10-F6-T5，`softStrip.curb`，城市 0.08 m，低于车底 0.12 m，否则车底先撞上路缘会翻车）：带子比路面高 `curb`，路缘斜面宽 0.18 m（24 度；轮子射线不认 60 度以上的面）。离另一条路的边 6 m 内与路面齐平，9 m 起全高，所以路口和横穿的路上没有坎。`surfaceHeight(p)` 含台阶，`surfaceHeight(p, group)` 不含；`curbRise(p)` 只给台阶高度（地形贴路用）。
- 中央分隔带（P10-F6-T3，`softStrip.medians`）：同名、同路面组、反向（20 度内）的两条单行 soft 路，间隔 0.3 到 10 m、高差不超过 0.25 × (10.6 − 间隔) 时，中间补成齐平的路面（归 id 小的那条边）。`region().median` 是画在上面的草（宽 3 m 起）和砖，没有碰撞体。间隔上限 10 m：路面高度只在路边 5.3 m 内有定义。
- 分层的 `addColliders`（P2-4）：路面 = `surface()` 整个一个静态 trimesh（49 万个三角形，建 0.44 s，带车一步约 0.07 ms；分块对轮子射线的保护没有好处，见下）；墙 = 一个复合碰撞体，每段一个盒子：高 3 m，底在路面下 1 m，沿墙的坡度倾斜（平放的盒子在 12% 的长墙高的一端会沉到路面下），摩擦 0；变薄和转角多伸 0.5 m 的规则同平的走廊，要让开的路面 = 自己那一组，加上在那里路面高度落在盒子高度范围里的别的组（拐角的邻居按端点相同找）。没有地面板。轮子射线的保护一次藏起整个碰撞体：撞到陡于 60 度的三角形（真实数据 551 个，K2）时那一步四个轮子都不着地。
- `addColliders`：一块地面板，加所有墙段合成的一个复合碰撞体（`addStaticBoxes`，1 m 厚，内面贴着环边，摩擦 0）。墙段的盒子在转向路面的一端多伸出 0.5 m，免得 7 度的小折角处车被"幽灵"挡住。

- `LoopRoadsJson` 的形状在 [Tasks](Tasks.md) 1.1。偏移的符号：正的 `d` 在行进方向的左边。
- **P2 起**：节点带高度（`pos.y`，来自路网文件里的 `ele`），边带 `layer`；走廊分层，`contains` 看 `p.y` 选层（第 7 节）。`corridor` 场景保持全平，带高度的是 `city` 场景。
- **不做**：不渲染。路面的显示由游戏层拿 `Corridor` 的多边形去画。
- **测**：见第 7 节。

### 4.6 `engine/scenery`

- **职责**：背景和地面高度查询。默认实现用公开数据（8.1）；Google 3D Tiles 是可选实现。
- **接口**

```ts
export interface SceneryStats {
  ready: boolean; tiles: number; buildings: number; landmarks: number;
}
export interface Scenery {
  readonly object3d: unknown;                    // three.Object3D
  update(focus: Vec3, eye?: Vec3): void;
  heightAt(x: number, z: number): number | null; // 画出来的三角形的高度；瓦片没加载好时返回 null
  coarseHeightAt?(x: number, z: number): number | null; // 画出来的粗地形的高度；近处瓦片也画出来时照样返回（看得见的是较高的那个），粗地形隐藏时返回 null（P12，PR #20、#23 评审）
  setDetail(zone: 'fine' | 'medium' | 'coarse'): void;
  ready(): boolean;
  progress?(): number;                           // P2-13：0..1，周围景色的加载进度
  stats?(): SceneryStats;                        // P2-8..11：`__rd.sceneryStats()` 的数据源
  dispose?(): void;
}
export function createFlatScenery(): Scenery;                                            // tiles=off：一块平地
export function createOpenDataScenery(enu, opts?: OpenDataSceneryOptions): OpenDataScenery; // P2-8..13，默认
export function createGoogleTilesScenery(apiKey: string, enu): Scenery;                  // 可选模式，不在 P2 必做范围
```

- P2 落地补充（已并入 `engine/scenery`）：
  - `OpenDataScenery` 扩展 `Scenery`，增加 `addLayer(object3d: unknown, counts?: Partial<Pick<SceneryStats, 'buildings' | 'landmarks'>>)`（P2-11 把地标挂进同一背景组并计入 `stats().landmarks`）。`OpenDataSceneryOptions` 可传入 `fineZones`（z17 精细区）、`roadHeights`（路下地形避让，避免地形穿出路面）、`excludeBuilding`（地标占地内不重复拉 OSM 楼）。
  - 瓦片与预载（`tiles.ts`）：`selectQuadtreeTiles` 按镜头位置和三档 `detail`（`fine`/`medium`/`coarse`）选块；`preloadFocus(cameraPos, heading, speed)` 按当前车速前瞻 `PRELOAD_LOOKAHEAD_S = 4` s。
  - 远景剪影（`backdrop.ts`，P10-F7）：`data/backdrop.json` 给 9 个区域（中心城市）各三圈山脊（30 到 60、60 到 110、110 到 190 km），`buildBackdropStrip` 把它变成一个竖幕网格，每区域约 2,200 个三角形。山脊点放在真实位置，所以在区域里任何地方看，方位和高度角都对（6 个城市误差 0.2 度内）。场景里由 `backdrop-layer.ts` 画（只画最近的区域，一次 draw call）：离镜头 30 km 外是剪影，30 km 内且有远景地形的地方换成真地形（C14）；没有地形的地方（俄勒冈、东华盛顿）剪影留到 2 km。远景地形瓦片只在 30 km 内显示，不再扣地球曲率；剪影从 30 km 起才扣，所以交接处高度一致。
  - 飞行时的远景（`high-horizon.ts`，P12-F4-T3）：竖幕是按城里低处的视点算的，从 3,000 m 看会变成台阶。所以每个起飞点另有一张连续的地面网格：`data/high-horizon.json`，5 到 190 km 分 13 圈，每圈 720 个方向，各取看上去最高的点。`Scenery.fromAbove(true)` 时画它、藏起竖幕和平的海面；它从 20 km 处由地形下面升上来，30 km 处接替地形，中间没有缝。它最先画，画完清掉深度，所以有真实地形的地方总是地形盖住它。
  - 楼（`buildings.ts`）：`createBuildingCellChunk` / `buildBuildingChunkData` 按格子加载 OSM 建筑并合批绘制；地标组合几何（`parts.ts`）：`buildCompoundModel`、`buildLandmarksGroup`、`partsBounds`；远山与 Rainier（`far.ts`）：`farPoint`（地球曲率修正）、`RAINIER_SUMMIT`、天空盒与雾。
  - P3 路牌与地标名：`createSignLayer(signs, radius)`（`signs.ts`，2D canvas 生成绿底白字街名牌与高速出口牌，200–250 m 空间索引按需挂载）（头顶地标名已在 P10-F8 去掉）。
- `createFlatScenery().object3d` 是 `null`（无头路径不能依赖 three），地面由游戏层用 `SceneView.addBox` 画；`heightAt` 恒为 0，`progress()` 恒为 1，`stats()` 为 `{ ready: true, tiles: 0, buildings: 0, landmarks: 0 }`。
- **规则**：默认用公开数据背景，不需要 API key；URL 带 `?tiles=off` 时用 `createFlatScenery`；只有显式打开 Google 模式且有 key 才用 Google。P0、P1 只有平地。
- **不做**：不参与碰撞，也不给物理提供高度。路面的高度来自路网文件里每个节点的 `ele`（D3）；`heightAt` 只用来画地形和摆楼。
- **数据**：从 `data/cache/` 读（8.1）。缓存里没有的块就不画，不报错。

### 4.7 `engine/render`

- **职责**：three.js 渲染器、灯光、镜头。
- **接口**

```ts
export interface ChaseCameraConfig {
  distance: number; height: number;       // 默认 12 m 后、8 m 高，滚轮缩放 0.5x..3.75x（~4 m 到 ~30 m 高，P3-1）
  positionLag: number;                    // 秒
  recenterDelay: number; recenterTime: number;
  minPitch?: number; maxPitch?: number;   // 镜头仰角范围，默认 5° 和 80°
  lookAhead?: number; lookUp?: number;    // 看向目标前方和上方多少米，默认 18 和 2.5
  followTurn?: number;                    // 步行镜头（P11）：鼠标直接转视角，不回正；人横着走时视角最多每秒转这么多弧度
}
export function createChaseCamera(cfg: ChaseCameraConfig): {
  update(target: VehicleState, dt: number): void;
  orbit(deltaYaw: number, deltaPitch?: number): void;   // 鼠标拖动；deltaPitch 默认 0
  zoom(delta: number): void;              // 滚轮缩放（P3-1 实现，范围 MIN_ZOOM=0.5..MAX_ZOOM=3.75）
  getZoom(): number;                      // 当前缩放倍率（默认 1）
  readonly camera: unknown;               // three.PerspectiveCamera
};
```

- 游戏层只看得到 `SceneView`，看不到 three：

```ts
export interface SceneView {
  addBox(spec: BoxSpec): BoxHandle;                                   // BoxHandle = { setPose, remove }；BoxSpec 有可选的 grid、marker、occludedSilhouette（P2-12，被遮挡时画青色剪影）
  addPolygons(polygons: Vec3[][][], opts: { color: number; y: number }): void;   // 带洞多边形，合成一个 mesh
  addLines(segments: Float32Array, opts: { color: number; y: number }): void;    // x1, z1, x2, z2 …，一个 LineSegments
  setFog(near: number, far: number): void;
  addMesh(positions: Float32Array, indices: Uint32Array, opts: { color: number; uvs?: Float32Array; texture?: unknown }): void;   // 一个 mesh（P2-4 画路面、P2-12 画桥侧裙）
  addLines3d(segments: Float32Array, opts: { color: number }): void;   // x1, y1, z1, x2, y2, z2 …，一个 LineSegments
  attach(object3d: unknown): void;                                      // 挂上 Scenery.object3d
}
export function createView(canvas, cameraConfig): View;   // View = SceneView + follow、orbit、zoom、cameraZoom、render、resize、dispose、snapCamera、cameraPos、project
export function createCarMesh(spec: CarMeshSpec): CarMesh; // P5-2：车身+车厢+4 轮+车头标记，sedan/suv/wagon/pickup，setAppearance 换外观；SceneView.addCar 包装它
export function createTrafficMesh(maxVehicles?: number, maxPedestrians?: number): TrafficMeshHandle; // P4-4：5 个 InstancedMesh 批量绘制 NPC 车与行人（P10-F5：皮卡多一个货斗）；P5-3 按每辆车的 visualSize/body 缩放
```

- 人和车之间换镜头（P11）：`View.useCamera(config)`，距离在约 0.25 秒内平滑过渡；`View.lookHeading()` 是 `W` 走的方向。
- 镜头是纯数学，可以把计算部分抽成不依赖 three 的函数来测：松手 `recenterDelay` 秒后，偏航角在 `recenterTime` 内回到 0。

### 4.8 `engine/traffic`（P4）

- **职责**：NPC 车和行人。只沿道路图移动，不走物理引擎。
- **规则**：在玩家 320 m 环上生成、380 m 外删除；按车道偏移、路口加权转弯、同车道跟车减速（硬间隔 5.4 m）与 1.8 s 迎面死锁疏散；行人仅生成在非高速城区道路人行道（排除 `motorway`/`trunk`/桥/隧道）；总数有上限（默认 36 车 / 44 行人）。
- **步行时**（P11）：`step(..., { parked, onFoot })`：NPC 在停着的车后面停下；对步行的人只在离自己路线 1.75 m 内时刹车；停住 8 秒后消失（开车时 1.5 秒）。
- **碰撞**（D7）：离玩家最近的 12 辆车共享 `createTrafficColliders(physics, 12)` 运动学碰撞盒池（槽位按 NPC `id` 稳定绑定，高盒零摩擦且用 `setTranslation`/`setRotation` 避免槽位切换产生速度脉冲）。
- **接口**

```ts
export function createVehicleTraffic(graph: RoadGraph, opts?: VehicleTrafficOptions): VehicleTrafficHandle;
export function createPedestrianTraffic(graph: RoadGraph, opts?: PedestrianOptions): PedestrianTrafficHandle;
export function createTrafficSystem(graph: RoadGraph, opts?: TrafficOptions): TrafficSystem; // step / vehicles / pedestrians / stats / reset
export function createTrafficColliders(physics: PhysicsWorld, maxColliders?: number): TrafficColliderPool; // sync / activeCount / dispose
```

### 4.9 `engine/testkit`

- **职责**：让程序自己开车、自己判断对错、自己写报告。它是 playtester agent 的手和眼。
- **接口**

```ts
/** bot：看状态，出控制量。纯函数 + seed，所以可重放。 */
export type Bot = (s: VehicleState, tick: number) => ControlInput;
export function followRoute(route: Vec3[], opts?: { cruise?: number; start?: Vec3 }): Bot & { progress(): number };  // pure pursuit，P1-8
export function monkey(seed: number): Bot;                           // 随机油门和转向
export function wallHugger(side: 'left' | 'right'): Bot;             // 一直往一边蹭（未实现，没排进任务）
export function stopAndGo(seed: number): Bot;                        // 未实现，没排进任务
export function replayBot(rec: Recording): Bot;

export interface Recording { seed: number; scene: string; spawn: Pose; speed?: number; inputs: ControlInput[]; flight?: … }   // speed = 起始的沿车头速度（m/s）；F9 的 DebugRecording 另有可选字段 traffic、vehicle、jumps、onFoot、flight（`debug.ts`）

export interface Invariant { id: string; check(ctx: RunContext): string | null }   // 返回违规说明
export const INVARIANTS: Invariant[];      // P0/P1 不变量，见 9.3
export const INVARIANTS_P2: Invariant[];   // P2-5：在 INVARIANTS 上加 on-surface、elevation-step 等高度不变量

export function runHeadless(opts: {
  game: GameDefinition;                 // 必填：引擎不知道有哪个游戏
  scene: string; bot: Bot; ticks: number; seed: number; invariants: Invariant[];
  topSpeed?: number;                    // speed-cap 用，默认取车自己的极速
}): Promise<RunResult>;                 // Node 里快进跑，不渲染；出现违规的那一 tick 就停

export interface RunResult {
  ok: boolean; ticks: number; topSpeed: number; distanceM: number;
  violations: { id: string; tick: number; detail: string; state: VehicleState }[];
  recording: Recording;                 // 出问题时存下来就是回放
}
```

- `followRoute(route, { start })`：给了 `start` 就从离它最近的路段开始（闭合路线旋转到那里），`progress()` 从那里算。闭合路线（首尾相距不到 1 m）按环处理。
- **浏览器里的调试接口** `window.__rd`（只在 dev 构建里有）

```ts
interface RdDebug {
  state(): VehicleState & { roadName: string; inConstraint: boolean; fps: number; frameMsP95: number };
  input(i: Partial<ControlInput> | null): void;   // null = 交还给键盘
  teleport(lat: number, lon: number): void;       // 同下，两个数字的写法（P10-F9-T1）
  teleport(p: LatLon | string): void;             // 名字 = 场景 safePoses 里的；经纬度落到 constraint.nearestValidPose(scene.toLocal(p))，场景没有 toLocal 时抛错
  autopilot(route: string | null): void;          // 用 game.routes[name] 和外壳注入的 followRoute（core 不 import testkit）；任何按键（F9 除外）接管
  setSeed(n: number): void;                       // 现在抛 "not available yet"
  pause(): void; step(n: number): void; resume(): void;
  replay(rec: Recording): void;
  report(note?: string): Promise<string>;         // 写 F9 报告，返回文件路径
  scene(): string;
  map(): { open: boolean; zoom: number; view?: { lat: number; lon: number; mPerPx: number } }; // P2-M：小地图和大地图状态；view 只在大地图打开时有（P10-F9-T1）
  sceneryStats(): { ready: boolean; tiles: number; buildings: number; landmarks: number }; // P2-8..11
  project(p: { lat: number; lon: number; alt: number }): { x: number; y: number; visible: boolean }; // P2-10
  cameraZoom(): number;                           // P3-1：当前镜头缩放倍率（0.5..3.75）
  ui(): { hidden: boolean; helpOpen: boolean; teleportOpen: boolean; carMenuOpen?: boolean }; // P3-3：界面显隐与面板状态；P5-4 加 carMenuOpen
  vehicle(): { id: string; brand: string; model: string; body: string; color: string }; // P5-4：当前选的车与颜色(#rrggbb)
  setVehicle(id: string, color?: string): void;   // P5-4：选车（未知 id 或坏颜色抛错）
  signs(): { street: string[]; landmarks: string[] }; // P3-4/P3-5：附近可读路牌与地标名
  trafficStats(): { vehicles: number; pedestrians: number }; // P4-4：活跃 NPC 车与行人数
  chunks(): { loaded: number; total: number; originShifts: number; origin: Vec3 }; // P6-3：1 km 分块（P13-F0-T1 起）与 floating origin 状态
  timeScale(): number; // P6-5：当前时间倍率（正常 1，按住 Shift 为 4）
  environment(): { time: string; weather: string; sunElevation: number; lamps: boolean } | null; // P10-F3：西雅图时刻、天气、太阳高度、车灯路灯是否亮
  audio(): { running: boolean; muted: boolean; volume: number; mix: object | null }; // P10-F4：声音是否真的在放、静音、主音量、上一次混音
  ferry(id: string): { from: string; to: string }; // P7-3：Puget Sound 渡轮跨海传送
}
```

- `DebugRecording`（core）和 `Recording`（testkit）形状相同但各自定义，因为 core 不能 import testkit。
- `R` 调 `scene.reset()`；键名 `RESET_KEY` 在游戏层 `bindings.ts`，由外壳监听。

### 4.12 时间与天气（P10 F3）

- **数据流**：`?time=` / `?weather=` → `games/rainier-drive/environment.ts`（纯计算：西雅图时区、太阳高度与方位、光照颜色）→ 外壳每 250 ms 调 `View.setEnvironment(ViewEnvironment)` → 光、天空、雾。场景、车和物理都读不到它（C5 = A，单测守住）。
- **默认**：西雅图真实时间（C4 = B）。`noon` 与 P10 以前的画面逐项相同。
- **不受光的东西**由 `view.ts` 自己调暗：路边线、天空穹顶、水面（`userData.daylight = 'sky'`）。雨和雾里远山与穹顶不画（`userData.clearOnly`），因为它们不吃雾。标牌不变暗，夜里要能读。
- **灯**（F3-T2）：玩家车一盏 spot light（`view.ts` 跟车，白天不在场景里）；NPC 车头灯尾灯是不受光的贴片；路灯在 `engine/scenery/street-lamps.ts`，按路网放在城区街道边（每 400 m 方格里街道 ≥ 1000 m 才算城区），地上的光是叠加贴片，不是真灯。`userData.shownWith = 'lamps' | 'streetLights'` 的物体只在灯亮时显示。
- **近处地形的其它地点**（P10-F10-T4）：`data/scenery-areas.json` 的 `sites`（Rainier，约 36 x 37 km；Mount Si 和 Tiger Mountain，约 36 x 20 km，P12-F1，离它 12 km 内才加载；高程到 z12，影像到 z13），随 `fetch:scenery` 下载，写进 manifest 的 `areas.sites`。这些地点按整块 z12 瓦片铺（`SITE_WHOLE_ZOOM`），粗地形按同样的边界切开，自己的地形画出来的地方粗地形就隐藏，两层不重叠。
  - 镜头离方框 32 km 内才加载，用和西雅图同一套瓦片；瓦片全部建好后，方框里的粗网格（`far.ts`，单独的子 mesh）隐藏。
  - 没有近处地形的地方画单色地面的路块，粗网格在那里压低 150 m（`setPlainGround`），否则它会盖住路。
- **路边**（P10-F10）：都只是画面，按路网的规则放，只画玩家附近的，每次移动一段距离重排一次实例。
  - 树 `engine/scenery/trees.ts`：每 100 m 一格，一个种子，同一处永远长同样的树；fir、cedar 各一次 draw call。密度规则在游戏层 `forest.ts`，城乡判断在 `town.ts`。
  - 护栏 `engine/scenery/guard-rails.ts`：规则 `barrierRule` 在 `sidewalk.ts`；站在走廊的墙的位置，挡车的还是墙。
  - 路肩：`SoftStrip.curbed`（add-only）为 false 的边，带子和路面齐平（没有路缘），画成沥青色；可行驶轮廓不变。
- **雨**（F3-T2）：`engine/render/rain.ts`，一个按 16 m 重复的线段图案，整格跟着镜头走。
- **测试**：Playwright 启动的服务器带 `VITE_RD_TIME=noon`，读像素的测试不随运行时刻变。

### 4.11 `engine/audio`（P10）

- **职责**：引擎声、风声、城区环境声，全部用 Web Audio 振荡器和噪声生成，没有音频文件（C7 = A）。没有游戏规则。
- **规则**：`mixFor` 是纯函数，各值随速度、油门单调不减；浏览器在第一次按键前不许出声，所以 `start()` 从按键里调用；没有 `AudioContext` 时全部静默；标签页隐藏时暂停。
- **游戏侧**：音量、静音键 `N`、城区繁忙度在 `games/rainier-drive/sound.ts`，经 `ShellExtras.sound` 交给外壳。

```ts
export function mixFor(i: AudioInput): AudioMix; // speed, topSpeed, throttle, city → 频率与音量
export function createCarAudio(volume: number, createContext?: () => AudioContext | null): CarAudio; // start / update / setMuted / setPaused / state / dispose
```

### 4.10 `games/rainier-drive`

- **职责**：这个游戏的全部"内容"：场景、路线、车的目录、按键、HUD、菜单、传送点。
- **接口**

```ts
export interface GameDefinition {
  id: string;
  defaultScene: string;                                             // P2-15 起默认 'city'
  scenes: Record<string, (ctx: EngineContext) => Promise<Scene>>;  // 'physics' | 'corridor' | 'city'
  vehicles: VehicleCatalogEntry[];                                  // 见第 6 节
  bindings: (keys: ReadonlySet<string>) => ControlInput;
  routes: Record<string, LatLon[]>;                                 // 'loop'、'needle-to-seatac' …
  teleports: Record<string, LatLon>;
}
export interface Scene {
  active: Vehicle;                          // 玩家当前控制的东西：车，或步行的人（P11）
  possess(next: Vehicle): void;             // 换控制对象：下车（车固定在原地）、上车（人离开物理世界）；以后还有起飞
  car?: Vehicle; person?: Vehicle;          // 能下车的场景才有（P11）
  getInOut?(): string | null;               // `E`：上车或下车；不行时返回原因
  startOnFoot?(): void;                     // 开局：人站在离车几步远的地方
  launches?; toLaunch?(id: string): void;   // P12：起飞点；站好以后 `getInOut()` 起飞，落地 1.5 秒后人在车里、车在最近的路上
  flight?(): { waiting: boolean; height: number; climb: number } | null; // P12：离地高度和升降；不在飞 = null
  flightState?(); restoreFlight?(to);       // P12：F9 录像里的飞行
  constraint: WorldConstraint | null; scenery: Scenery;
  safePoses?: Record<string, Pose>;         // `__rd.teleport(name)` 能用的名字，每个都要能安全落车
  toLocal?(p: LatLon): Vec3;                // 在地图上的场景才有；按经纬度 teleport 要用
  roadName?(): string;                      // 车下面的路名，场景每 6 步更新一次；HUD 和 `__rd.state().roadName` 读它
  signs?(): { street: string[]; landmarks: string[] }; // P3-4/P3-5：车附近可读街牌与地标名
  trafficStats?(): { vehicles: number; pedestrians: number }; // P4-4：活跃 NPC 车与行人数
  chunkStats?(): { loaded: number; total: number; originShifts: number; origin: Vec3 }; // P6-3：活跃分块与 floating origin 统计
  setVehicleAppearance?(a: VehicleAppearance): void;         // P5-2：只换玩家车的外观（车身/尺寸/颜色），物理不变
  vehicleAppearance?(): VehicleAppearance | null;
  step(input: ControlInput): void;
  reset?(): void;                           // 把当前的车摆回 constraint.nearestValidPose，摆正、速度清零
  dispose(): void;
}
```

- 游戏层的导出（`src/games/rainier-drive/index.ts`）：`game`、`carPhysics`、`chaseCameraConfig`、`createHud`、`createMap`（P2-M）、`createUiControls` / `createUiState` / `CONTROLS_HELP`（P3-3）、`createTeleportMenu` / `TELEPORT_MENU_ITEMS` / `teleportToTarget`（P3-2）、`extractRoadSigns` / `nearbySigns`（P3-4）、`RESET_KEY`、`ORIGIN`、`TELEPORTS`（`spaceNeedle`、`pikePlace`、`stadiums`、`seatac`、`i5`）、`LOOP_VIA`、`FINE_ZONES`、`buildLoopRoute`、`roadWorld()`、`createCorridorScene`、`cityWorld()`、`createCityWorld(data, heights)`、`createCityScene`、`BRIDGE_SIDE_DEPTH`、`CAR_SILHOUETTE_COLOR`、`buildBridgeSides`、`LANDMARK_LOCATIONS`、`LANDMARK_LABELS`、`createLandmarks`、`createP3Landmarks`、`resolveLandmarkLabels`、`nearbyLandmarkLabels`、`isInsideLandmark`。
- `game.routes.loop`：闭合的稠密折线（经纬度）；`game.teleports`：`spaceNeedle`、`pikePlace`、`stadiums`、`seatac`、`i5`。
- `src/shell.ts` 的 `startShell(game, { cameraConfig, createHud, createMap, createUi, resetKey, sound, createEnvironment })` 是浏览器外壳：读 `?scene=`、`?tiles=`、`?fps=`、`?detail=`，建场景、加载条（`#loading`）、循环、HUD、小地图/大地图（`#minimap`/`#bigmap`）、P3 浮层（`T` `#teleport-menu`、`H`/`?` `#help-overlay`、`U` `body.ui-hidden`、右上角 `#ui-hint`）、鼠标滚轮缩放、`__rd`、F9。`index.html` 右下角显示公开数据署名（`#attribution`）。
- HUD：左上角车速与路名；右上角快捷键提示；左下角 GTA 风格小地图（`=`/`-` 缩放，`M` 大地图；大地图上点一下就传送到最近的路）；右下角数据署名；按 `U` 一键隐藏全部 UI。
- 场景
  - `physics`：500 m 平地 + 几面墙。P0。用 `?scene=physics` 打开。
  - `corridor`：平面上的真实路网，灰色路面。P1。用 `?scene=corridor` 打开。
  - `city`：默认场景。`cityWorld()` 上的分层走廊 + 公开数据背景（地形、航拍、OSM 楼、6 座手建地标、远山与 Mount Rainier、天空盒与雾）+ 桥面 1.2 m 侧裙 + 遮挡路段车辆青色剪影 + 路口街名牌/高速出口牌 + 地标头顶名字 + 活跃 NPC 车流（近距运动学碰撞池）与城区人行道行人。

## 5. 帧率和步长

平白地说：有两个"每秒多少次"。一个是画面刷新（你看到的），一个是物理计算（车怎么动）。你说的 30 帧是前一个。

| | 是什么 | 值 | 能不能调 |
|---|---|---|---|
| 渲染帧率 | 每秒画多少张画面 | 默认上限 30 fps | 能：现在只有 URL `?fps=`（0 = 不限，5 到 240），记在 `localStorage`；设置菜单以后做 |
| 物理步长 | 每秒算多少次物理 | 固定 60 次 | 不调 |

- **为什么物理不跟着降到 30**
  - 车以 30 m/s 行驶，30 Hz 时一步走 1 m，薄墙和路缘容易被"跨过去"；60 Hz 一步 0.5 m，稳得多。
  - 物理固定，所有测试和回放的结果才不随你选的帧率变。
  - 物理一步不到 1 ms，60 Hz 不费性能。
- **怎么做**：累加器循环。每个渲染帧先补足该走的物理步数（30 fps 时每帧走 2 步），再画一帧。
- **性能目标**：环线全程在 RTX 3080 上稳定 30 fps，即 p95 帧时间 ≤ 33 ms。
  - 设置存在 `localStorage`，读写包在 try/catch 里。

## 6. 车辆

平白地说：所有车在物理上是同一辆车，只是"皮"不同。

- **可选的车**（P5；P10 F5 起为用户定的 9 款）

| 品牌 | 车型 | 外形类别 |
|---|---|---|
| Toyota | Camry；RAV4、4Runner、Highlander；Tacoma、Tundra | 轿车；SUV；皮卡 |
| Subaru | Ascent | SUV |
| Tesla | Model Y、Cybertruck | SUV、皮卡 |

- **物理完全相同**：一份 `CarPhysicsSpec`，所有车共用。
  - 质量 1500 kg；碰撞盒 4.6 × 1.8 × 1.5 m。
  - 极速 30 m/s（约 67 mph / 108 km/h）；0 到极速约 10 秒。
  - 这些是设计值，P0 调手感时可以改，改了同步到这里。
- **只有显示不同**：每辆车一个低模外形，按真车公开的长宽高缩放；颜色可换。
  - 外形比碰撞盒大一点或小一点都可以，碰撞只认碰撞盒。
  - 用通用的低模外形，不做车标；想要真车模型，把 glTF 放进 `data/models/`，在目录里指过去。
- **数据**（`data/cars.json`）

```json
{
  "physics": { "massKg": 1500, "halfExtents": [0.9, 0.75, 2.3], "topSpeed": 30 },
  "cars": [
    { "id": "toyota-camry", "brand": "Toyota", "model": "Camry", "body": "sedan",
      "visualSize": [1.84, 1.45, 4.88], "model3d": null, "colors": ["#c0c0c0", "#1f3a93", "#8b0000"] }
  ]
}
```

- **换色**：车身用一个单独的材质，改它的颜色值。
- **以后**：想让车开起来有区别，把 `physics` 从"全局一份"改成"每车可覆盖"。接口不用变。

## 7. 可开区域：道路走廊

平白地说：把每条路变成一条有宽度的带子，带子两边立看不见的墙。车在带子上开，出不去。

- **生成**
  1. 取 OSM 的中心线、车道数、是否单行。
  2. 宽度 = 车道数 × 3.5 m；没有车道数按道路等级给默认值。
  3. 中心线向两侧各偏移半个宽度，得到带子多边形。
  4. 路口：相交的带子合并成一块，路口内部不立墙。
  5. 合并后的外轮廓立 2 m 高的隐形墙。城市场景里 soft 边先加人行道再立墙（P10-F6，见第 4 节走廊的「软路边」）。
- **碰撞**：P1 全平，一块地面板 + 墙盒子。P2 起路面改成带高度的三角网格（每条边一条带子），墙盒子放在所在路面的高度上，没有整块地面板。
- **分层**（P2，D1）：每条边有 `layer`（OSM 的 `layer`；没写时桥算 1、隧道算 -1、其余 0）。
  - 同一层的带子才合并；不同层的带子上下交叉时互不相干，各有各的墙。
  - 两层只在共用节点处连通：那个节点的路口圆盘同时属于两层，落在圆盘里的端墙去掉。
  - 上下两层靠高度分开：上层的路面和墙在上面，下层的车从底下过。
- **桥和隧道的高度**（P2，D2）：一串连续的桥（或隧道）边，高度在两端节点之间按长度线性插值；和下层的路交叉处，如果净空不到 5.5 m，把桥面抬到够。
- **高度**（P2）：`npm run fetch:osm` 下载路网时顺带查公开高程，给每个节点写上 `ele`，并把长于 25 m 的线段加密。建图时沿每条路平滑一次（坡度不超过 12%）。
  - 所以物理和测试不需要地形瓦片，离线、可重放。
- **有盖路段**：OSM 标了 `tunnel` 或 `covered` 的，高度在两端之间线性插值；车在下面时画轮廓。
- **复位**：按 R 调 `constraint.nearestValidPose`，把车摆回最近的路中间。
- **测**（`tests/unit/corridor.test.ts`）
  - 道路图连通：Space Needle 到 SeaTac 有路径，回来也有。
  - 每条边的中心线上的点都 `contains`；带子外 1 m 的点不 `contains`。
  - 路口中心 `contains`，且附近没有墙。

## 8. 背景（Scenery）

> 2026-12-09 22:12 起，Google 3D Tiles 不再是默认背景，只是可选模式。默认背景见 8.1。本节其余内容只在打开 Google 模式时适用。

### 8.1 默认背景：公开数据

平白地说：路、楼的轮廓、地形、航拍图都来自可以合法下载的公开数据。下载一次，放在本地，之后不联网、不花钱，公开发布也没有按次收费。

| 数据 | 用来做什么 | 来源 | 许可 |
|---|---|---|---|
| OSM 建筑轮廓和高度 | 楼：拉高成盒子 | Overpass | ODbL，要署名 |
| 高程 | 地形、山、路面高度 | AWS Terrain Tiles（terrarium 格式，美国部分来自 USGS 3DEP） | 公开，要署名 |
| 航拍图 | 铺在地面上 | USGS National Map 的影像瓦片（NAIP） | 公共领域 |
| 地标 | Space Needle 等少数几个 | 手工放低模（CC0 或自己做） | — |

- **代价**：市区没有真实的外墙和纹理，比 Google 差一截。"一眼看出是西雅图"要靠天际线形状、地标模型、水岸和远山来撑。
- **实现**：`engine/scenery` 多一个 `createOpenDataScenery()`，和 Google 的实现用同一个 `Scenery` 接口，可以切换。
- **存放**（D4）：`data/cache/`，不进 git。`npm run fetch:scenery` 一次下载环线周围的全部数据，之后离线。地形和航拍图按网络地图通用的 z/x/y 瓦片存，P6 起扩大范围时沿用同一套。
- **抓取礼貌**：只在你的 PC 上跑；并发不超过 8；User-Agent 用通用名字，不带个人信息；已有的文件不重下。
- 细到任务见 [Tasks](Tasks.md) 的 P2 一节。

### 8.2 可选模式：Google

平白地说：Google Earth 里那个 3D 的城市，Google 把它切成很多小块（tile）放在服务器上。游戏运行时，镜头看向哪里，就把那里的小块下载下来显示。

- **它干什么**：只负责好看。楼、山、水都是它。车撞不到它，路也不靠它。
- **什么时候用**
  - 只在你显式打开 Google 模式的时候（P2 之后才有这个模式）。
  - P0、P1 完全不用。自动测试默认也不用（`?tiles=off`）。
- **要不要登录 Google、要不要 API key**
  - 游戏里不需要登录。
  - 只有想打开 Google 模式时，才需要你做一次准备（约 15 分钟）：
    1. 用 Google 账号进 Google Cloud Console，建一个项目，开通 billing（要绑卡）。
    2. 启用 Map Tiles API。
    3. 建一个 API key，限制为只能调 Map Tiles API、只允许 `localhost`。
    4. 把 key 写进项目根目录的 `.env.local`。这个文件不进 git，agent 不读它。
- **怎么计费**
  - 只有"开始一次会话"收费（root tileset 请求）：基本上是每打开或刷新一次游戏页面算一次。
  - 之后下载多少小块都不另收费；一次会话最长约 3 小时。
  - 每月前 1,000 次免费，超出每 1,000 次 6 美元（来源：[Google Maps Platform 价格表](https://developers.google.com/maps/billing-and-pricing/pricing)，2026-12 查阅；开工前再查一次）。
  - 你自己玩，一天开几次，一个月几十到一两百次，在免费额度内。
- **唯一会花钱的情况**：自动测试每个用例都刷新页面、都加载瓦片，一晚上能刷掉上千次。
  - 对策一：测试默认 `?tiles=off`；带瓦片的检查每天限量。
  - 对策二：在 Google Cloud Console 给 Map Tiles API 设每日配额上限，再设一个 5 美元的预算告警。
- **限制**：Google 的条款禁止缓存和离线使用，所以瓦片和由它算出的高度都不写硬盘（来源：[Photorealistic 3D Tiles 常见问题](https://mapsplatform.google.com/resources/blog/commonly-asked-questions-about-our-recently-launched-photorealistic-3d-tiles/)）。

## 9. 反馈闭环

平白地说：除了"写代码时顺手测一下"，再造一个专门玩游戏的测试员。它自己开车、自己找毛病、写报告；开发的 agent 照报告修；修完它再玩。你只在每个阶段最后玩十分钟。

### 9.1 四个反馈来源

| 来源 | 谁 | 多快 | 抓什么 |
|---|---|---|---|
| `npm run verify` | 程序 | 每个任务 | 类型错误、单元测试、端到端测试 |
| Playtest bot | 程序（testkit） | 每组任务后几分钟 | 出界、穿墙、卡住、翻车、NaN、掉帧 |
| Playtester agent | AI | 每组任务后 | bot 抓不到的：画面不对、镜头被挡、"这里很怪" |
| 你（F9） | 人 | 每阶段 10 分钟 | 手感、像不像西雅图 |

### 9.2 闭环

```mermaid
flowchart TD
  T["任务清单 tasks.json"] --> I["implementer 做一个任务"]
  I --> V{"npm run verify"}
  V -- 不过 --> I
  V -- 过 --> C["提交"]
  C --> B["playtest bot 跑一轮"]
  B --> P["playtester agent 自己玩 + 看截图"]
  P --> R["报告 reports/playtest/..."]
  R --> G{"有严重问题?"}
  G -- 有 --> X["每个问题先写成一条会失败的回归测试"]
  X --> T
  G -- 没有 --> E["阶段末: evaluator 独立评审"]
  E -- 不过 --> T
  E -- 过 --> H["你玩 10 分钟, 按 F9"]
  H --> D["debug/ 里的报告"]
  D --> X
```

- **关键规则：先复现再修。** 每个严重问题，先从回放文件生成一条会失败的测试，再改代码。修好后这条测试永久留下。
- **谁也不自己宣布"做完了"。** 任务完成看 `verify` 的退出码；阶段完成看 evaluator 和 playtest 报告。

### 9.3 不变量（bot 每一步都检查）

| id | 检查 | 从哪个阶段起 |
|---|---|---|
| `finite` | 位置、速度没有 NaN 或无穷大 | P0 |
| `no-tunnel` | 没有穿过墙（P0 的围墙；P1 起是走廊） | P0 |
| `upright` | 没翻车（`upright > 0.3`） | P0 |
| `speed-cap` | 速度不超过极速的 1.2 倍 | P0 |
| `in-corridor` | 在走廊内（容差 0.5 m） | P2（P1 由 `no-tunnel` 查走廊） |
| `not-stuck` | 油门大于 0.5 却连续 5 秒速度小于 0.5 m/s | P2 |
| `progress` | 跟路线的 bot 每 60 秒至少前进 200 m | P2（P1 用 `followRoute().progress()`） |
| `on-surface` | 离路面高度差小于 0.5 m | P2 |
| `on-road`（`ON_ROAD`，单独导出） | 自动驾驶没有连续 1 秒开在人行道上；city 圈的 playtest 用它 | P10（卡 C13） |
| `frame-budget` | p95 帧时间 ≤ 33 ms（只在真显卡上算数） | P2 |
| `npc-on-road` | 没有 NPC 离开路面 | P4 |

### 9.4 Playtest 的两种跑法

- **无头快进**（`tools/playtest/headless.ts`，在 Node 里）
  - 不渲染，一分钟能跑游戏里的几十分钟。
  - 场景矩阵：bot（跟路线、随机猴子、蹭墙、走走停停）× 场景 × seed。
  - 现在的一轮（`npm run playtest`）：每个场景 20,000 tick，共 18 个，另加一次回放确定性检查。
    - `physics` 场景：随机猴子 5 个 seed，加 5 个固定动作（加速刹车、满舵转圈、撞墙、手刹滑行、手刹加油门）。
    - `corridor` 场景：跟路线整圈 3 次（从 `spaceNeedle`、`i5`、`seatac` 起步）、随机猴子 3 个 seed、100 次撞墙、复位 1 次。
    - 蹭墙左右（`wallHugger`）、走走停停（`stopAndGo`）还没做。
- **浏览器里**（`tools/playtest/browser.ts`，Playwright）
  - 打开真页面，用同样的 bot 通过 `window.__rd` 开车。
  - 在固定检查点截图（Space Needle、I-5 匝道、SeaTac、每个传送点），出问题时也截图。
  - 收集帧时间、console 报错。
  - 第一条用例 `gpu-probe`：不是真显卡就把性能检查标为"跳过"，不算通过。
  - 默认 `?tiles=off`。带瓦片的一轮每天最多跑一次。

### 9.5 Playtester agent（`.claude/agents/playtester.md`）

- **它做什么**
  1. 跑上面两种 playtest，读结果。
  2. 自己"玩"：写一小段脚本做 bot 不会做的事，比如倒着开进匝道、在路口打转、贴着墙角挤。
  3. 看截图，按评分表判断：车在不在路面上、镜头有没有被挡、有没有黑屏或缺一块、HUD 能不能读。
  4. 写报告。
- **它不做什么**：不改 `src/`。只写 `reports/` 和 `tools/playtest/` 里它自己的探索脚本。
- **报告**：`reports/playtest/<YYMMDD-HHMM>/`

```text
Report.md        给人和 implementer 读
summary.json     给程序读：每个场景的结果、统计
replays/*.json   每个违规一份回放（seed + 输入序列）
shots/*.png      检查点和出问题时的截图
```

- **`Report.md` 的格式**（英文，方便对上测试名）

```markdown
# Playtest 261210-1432 · phase P1 · commit abc1234
## Verdict: FAIL (2 blockers)
## Findings
### F1 · S1 · car escapes corridor at I-5 / Mercer ramp merge
- Evidence: replays/f1.json (seed 7, tick 18422), shots/f1.png
- Invariant: in-corridor (0.9 m outside)
- Suspect: engine/world corridor union at ramp merge
- Proposed regression test: tests/unit/corridor.ramp-merge.test.ts replays f1.json and expects in-corridor
## Stats
| scenario | ticks | distance | violations |
```

- **严重程度**
  - S1：崩溃、出界、穿墙、卡死。必须修，修完才能进下一组任务。
  - S2：明显不对但能继续玩（镜头被挡、路牌位置错）。和 S1 一样先写回归测试、排到队列最前（以 [Dev Loop](Dev%20Loop.md) 为准）。
  - S3：手感和小瑕疵。记进任务清单，排在后面。

### 9.6 它和游戏一起长大

每个阶段，除了游戏功能，也要给 playtester 加能力。写进每个阶段的任务里。

| 阶段 | 游戏加什么 | playtester 加什么 |
|---|---|---|
| P0 | 车、镜头 | 无头快进、`finite` / `no-tunnel` / `upright` / `speed-cap`、随机猴子、报告生成 |
| P1 | 走廊 | 跟路线 bot（`followRoute`）、100 次撞墙场景、`no-tunnel` 改查走廊 |
| P2 | 3D 城市 | 浏览器跑法和截图、`in-corridor` / `not-stuck` / `progress`、`on-surface`、`frame-budget`、`gpu-probe`、带瓦片的截图评分表 |
| P3 | 路牌、地标 | 截图里读街名并核对 |
| P4 | NPC | `npc-on-road`、数量稳定、5 分钟 soak |
| P6 | 长途 | SeaTac → Paradise 整程、内存不增长 |

### 9.7 你的反馈：F9

- 游戏里按 F9：把截图、当前状态、最近 10 秒的输入回放、一行备注，存进 `debug/<时间>/`。
  - 备注现在是固定文字 `F9`。
  - `replay.json` 存起始的沿车头速度 `speed`；侧向速度和角速度不存，所以从打滑中途开始的回放是接近而不是逐位相同。
- 你在 chat 里说"看一下"，agent 读 `debug/` 里最新的报告，按 9.2 的规则处理。
- 按 1 / 2 可以在两套参数之间切换（A/B），你只需要回答"1 还是 2"。（还没做。）

### 9.8 Evaluator（`.claude/agents/evaluator.md`）

- 阶段末尾运行。只读，不看实现过程，只拿三样东西：Requirements、Roadmap 里这个阶段"做完的标志"、最新的 playtest 报告。
- 它自己再跑一遍 `npm run verify` 和 playtest，不信别人给的结果。
- 输出逐条的通过 / 不通过和证据。不通过的条目变成新任务。最多 3 轮。

## 10. AI 开发流程

循环本身（谁、按什么顺序、怎么算完、怎么发起）定义在 [Dev Loop](Dev%20Loop.md)，那里是唯一出处。这里只写本项目特有的部分。

- **发起**：在 Claude Code 里说 `开工 P0`；或无人值守运行 `pwsh scripts/autorun.ps1 -Phase P0`。
- **在哪跑**：你的 PC 为主（只有这里有显卡）。纯逻辑任务可以在云端会话做，见 `.agents/state/PROGRESS.md` 的 How to resume。
- **命令契约**

| 命令 | 内容 | 用在哪 |
|---|---|---|
| `npm run verify:logic` | 类型检查 + 单元测试 | Stop hook，几十秒 |
| `npm run verify` | 上面 + 端到端（软件渲染，`tiles=off`） | 每个任务完成的判定 |
| `npm run playtest` | 无头快进的一轮 playtest | 每组任务后 |
| `npm run playtest:browser` | 浏览器里的一轮（还不存在，P2 才加） | 每组任务后 |
| `npm run verify:phase` | `verify` + `tests/acceptance/` 的验收测试（还没有真显卡性能用例） | 阶段末 |
| `npm run fetch:osm` | 调 Overpass 重建 `data/loop-roads.json`（只有它联网） | 要更新路网时 |

- **预先批准的依赖**：`three`、`3d-tiles-renderer`、`@dimforge/rapier3d-compat`、`lil-gui`、`vite`、`typescript`、`vitest`、`@playwright/test`、`tsx`、`@types/three`、`@types/node`、`polygon-clipping`（2026-12-10 批准，P1 用）。清单以外的要问你。
- **本项目的试玩方式**：见第 9 节（开车的 bot、不变量、截图评分表）。
- **更多依据**：[Project Study](project-study.md) 和 `D:\2Alfred\1D\2C\Gen AI Coding.md`。

## 11. 各阶段的技术方案

阶段的目标和"做完的标志"在 [Roadmap](Roadmap.md)。这里只补技术上怎么做。

### P0 物理试验场

- 建：`engine/core`、`engine/sim`、`engine/vehicle`（车）、`engine/render`（镜头）、`engine/testkit`（无头快进、四个不变量、随机猴子、报告）、`games/rainier-drive` 的 `physics` 场景。
- 不用任何外部服务。`npm install` 之后离线可跑。
- 另做：`start.cmd`、F9 报告、`window.__rd`。

### P1 道路走廊

- 建：`engine/geo`、`engine/world`（道路图、走廊）、`corridor` 场景、HUD（路名、车速）、按 R 复位。
- 数据：`tools/fetch-osm.ts`（`npm run fetch:osm`）调 Overpass 一次，存成 `data/loop-roads.json` 并提交。游戏运行时不联网拉路。
- Playtester：跟路线 bot 跑完整圈（浏览器跑法挪到 P2）。

### P2 西雅图景色

- 建：`engine/scenery` 的 `createOpenDataScenery()`（OSM 楼、公开高程、航拍图、地标，见 8.1）；走廊带高度；三档精细度；有盖路段的轮廓；加载进度。
- Rainier：来自公开高程数据；不够就按真实方位放一张远山贴图。
- 可选 Google 模式（不在 P2 必做范围）：把地球模型旋转平移，使原点处地面朝上、和 ENU 重合；远处保留最粗一级瓦片。
- 需要你：看画面。不需要 API key。

### P3 到 P5

- P3：文字贴图用 canvas 生成，只做 200 m 内的；小地图用道路图画。
- P4：`engine/traffic`，NPC 用 instancing 一次绘制。
- P5：选车菜单、`data/cars.json`、换色。物理不变。

### P6 起

- 路网切成 1 km 小块（P13-F0-T1 起；之前 2 km），按需加载和卸载，车周围 2 块以内加载、3 块以外卸载（`tools/build-chunks.ts`，用 tsx 跑；具体的库到 P6 拆任务时定）。
  - P15-F1-T1 起：排队的小块分很多 tick 建（`deferBudget`，数的是工作量不是毫秒），然后碰撞体和 `onLoad` 各占一个 tick；车 50 m 内的小块仍然当场建完。
- Floating origin：每开出约 5 km，把世界原点挪到车的位置。画面和物理一起挪（D6）：刚体平移，碰撞体按块用新原点重建；挪动发生在固定的 tick，回放仍然可重放。
- 之后见 Roadmap。

## 12. 风险

| 风险 | 影响 | 对策 |
|---|---|---|
| 🟡 仅 Google 模式：网格贴地看很糊 | 像不像西雅图 | 镜头在车后上方；精细区加路牌和标注 |
| 🔴 路面被停着的车、树冠弄得凹凸 | 车颠 | 高度沿中心线取并平滑 |
| 🟡 仅 Google 模式：自动测试刷掉瓦片额度 | 花钱 | 默认 `tiles=off`；每日配额；预算告警 |
| 🟡 路口合并出缝 | 车卡住或穿出去 | `in-corridor` 不变量 + 蹭墙 bot 专门找这种地方 |
| 🟡 有盖路段 | 车被盖住 | 高度插值；画轮廓 |
| 🟡 远处的 Rainier 不加载 | 少了关键一笔 | 远山贴图兜底 |
| 🟡 agent 为了通过而削弱测试 | 假完成 | Stop hook 拦 `.skip`；验收测试锁定；独立 evaluator |
| 🟡 为"以后的飞机"过度设计 | 现在写得慢 | 只定三个接口，不写飞行器代码 |
| ⚪ PC 睡眠打断长时间运行 | 循环停 | 每个任务提交一次，重启后接着跑 |

## 13. Where This Fits

- **定位**：玩具项目，同时是"让 agent 自己把一个项目做完"的试验场。引擎层以后可以拿去做别的游戏。
- **值得的时间**：你这边每阶段约 20 分钟（选几道题、玩一局）；agent 这边按阶段跑。
- **我应该能说出**
  - "引擎和游戏分开：换游戏只换一层和一种交通工具。"
  - "视觉默认用公开数据（OSM 楼、高程、航拍图），逻辑用 OSM 道路图，两层解耦；Google 3D Tiles 只是可选模式。"
  - "画面 30 帧，物理固定 60 步，所以测试能重放。"
  - "有一个自己玩游戏的测试员：先把 bug 变成一条会失败的测试，再修。"

## 14. References

- [3DTilesRendererJS (NASA-AMMOS)](https://github.com/NASA-AMMOS/3DTilesRendererJS)
- [anthropics/cwc-long-running-agents](https://github.com/anthropics/cwc-long-running-agents)
- [Rapier 物理引擎](https://rapier.rs/)
- [Google Photorealistic 3D Tiles](https://developers.google.com/maps/documentation/tile/3d-tiles)、[计费说明](https://developers.google.com/maps/documentation/tile/usage-and-billing)
- [Claude Code：权限规则](https://code.claude.com/docs/en/permissions)、[hooks](https://code.claude.com/docs/en/hooks)、[subagents](https://code.claude.com/docs/en/sub-agents)、[/goal](https://code.claude.com/docs/en/goal)
- [Harness design for long-running application development (Anthropic)](https://www.anthropic.com/research/harness-design-long-running-apps)
