# 设计：益智游戏馆

## 模块交互

```mermaid
flowchart TB
  portal["PortalHomeView 模块卡"]
  lobby["GameLobbyView"]
  play["GamePlayView (Focus Mode)"]
  boards["Game2048Board / SudokuBoard / KlotskiBoard"]
  store["useArcadeStore"]
  engines["core/games 纯规则引擎"]
  ports["GameRepositoryPort"]
  idb[("IndexedDB arcade_stats")]

  portal --> lobby
  lobby --> play
  play --> boards
  boards --> store
  store --> engines
  store --> ports
  ports --> idb
```

## 关键设计决策

| 决策点     | 选定方案                                     | 备选方案                             | 选择依据                                                       |
| ---------- | -------------------------------------------- | ------------------------------------ | -------------------------------------------------------------- |
| 游戏运行时 | Vue DOM/CSS + 纯 TypeScript 规则引擎         | Phaser、PixiJS、Konva                | 三个游戏都是网格与离散状态，不需要 WebGL；避免引入 80MB 级依赖 |
| 数独生成   | 种子随机 + 回溯求解 + 唯一解校验             | `sudoku-gen`、`@algorithm.ts/sudoku` | 规则可控、可测试、无额外依赖；生成结果可复现                   |
| 华容道布局 | 经典「横刀立马」10 子布局                    | `klotski` npm 包                     | 布局与目标简单明确，自研引擎约 100 行，便于和 UI 状态结合      |
| 动效       | CSS transition / keyframes + 现有 anime.js   | GSAP、Lottie、Rive                   | 本期只需要合并、出现、胜利反馈，现有依赖足够                   |
| 状态位置   | 对局状态留在棋盘组件，最佳成绩进 Pinia store | 全部塞进全局 store                   | 对局生命周期短，组件卸载即清理；跨局数据才需要持久化           |
| 持久化     | 新增 `arcade_stats` IndexedDB 仓库           | 复用 localStorage                    | 与玩家档案同一数据库和版本管理，支持重置与后续 HTTP 同步       |

## 业界开源方案调研

| 方案                 | 许可证 | 最新版本 | 体积 / 维护          | 结论                                       |
| -------------------- | ------ | -------- | -------------------- | ------------------------------------------ |
| Phaser               | MIT    | 4.2.1    | 约 112.5 MB unpacked | 完整游戏引擎，本项目用不上                 |
| PixiJS               | MIT    | 8.23.0   | 约 80.4 MB unpacked  | WebGL 渲染器，网格游戏收益低               |
| Konva                | MIT    | 10.13.0  | 约 2 MB              | Canvas 场景库，仍需自写规则                |
| anime.js（已在用）   | MIT    | 5.0.1    | 约 2.5 MB            | 继续用于轻量动效                           |
| sudoku-gen           | MIT    | 1.0.3    | 2026-09 更新         | 可作参考，但本项目需要唯一解校验与种子复现 |
| @algorithm.ts/sudoku | MIT    | 4.0.4    | 2026-03 更新         | 算法完整，但引入依赖不如自研可控           |
| klotski              | MIT    | 4.0.0    | 2026-07 更新         | 求解器为主，UI 状态仍需自建                |

## 数据与状态

- `ArcadeStatsRecord` 按 `2048 / sudoku / klotski` 保存 `plays`、`wins`、`bestScore`、`bestTimeSeconds`、`bestMoves`。
- `IndexedDbGameRepository` 新增 `ARCADE_STATS` 仓库，`DB_VERSION` 由 3 升到 4；`resetAllData()` 同步清空。
- `HttpGameRepository` 增加 `GET/PUT /game/arcade`，保持本地与远端契约一致。
- 游戏内容元数据进入 `AppContent.arcade`，由 `contentCatalog.arcade` 读取，视图不直接 import `src/data`。
- 写入前沿用 `toCloneable` 纯化，避免 Vue 响应式代理触发 `DataCloneError`。

## 已知约束与风险

- 数独三档对应 4×4 / 6×6 / 9×9；困难档（9×9）需要多次唯一解校验，生成耗时高于小棋盘；在进入棋盘前生成，失败时回退固定种子。
- 华容道三档各含 3 局公开传统名局（按参考最少步数递进），布局数据固化在 `klotskiLayouts.generated.ts`，不引入求解依赖。
- 2048 触控滑动与页面滚动冲突，游玩页锁定纵向滚动，只在棋盘区域识别滑动。
- 手机端数字键盘与方向按钮较多，底部操作坞使用固定高度网格，避免因文字换行撑高。
- 计时器在路由离开、游戏结束和组件卸载时必须清理。

## 验证策略

| 风险           | 验证方式                                            |
| -------------- | --------------------------------------------------- |
| 合并与胜负规则 | Vitest 覆盖移动、合并、生成、胜利、结束             |
| 数独唯一解     | Vitest 对三档难度生成题目并统计解数                 |
| 华容道合法性   | Vitest 覆盖越界、占用、胜利布局                     |
| 持久化         | fake-indexeddb 覆盖保存、读取、重置                 |
| 双端体验       | Playwright 320px / 375px 与桌面截图，检查无横向滚动 |
