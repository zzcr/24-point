---
name: architecture
description: 修改本仓库存储、题库、游戏引擎、注册表、路由或新增游戏/模块时使用；含模块地图、localStorage key 清单、PR 流程、CI 已知抖动与测试教训。样式见 ui-theme，交互行为见 interaction。
---

# architecture：架构与工程规范

## 技术栈与结构

- Vue 3（`<script setup lang="ts">`）+ TypeScript + Pinia + Vue Router（Hash History）+ Vite + Vitest + Playwright；动效 anime.js，请求 ofetch（无业务联网），语音 `SpeechSynthesis`，音效 Web Audio。
- pnpm 唯一包管理（`pnpm@10.25.0`，Node `>= 22.20.0`），唯一锁文件 `pnpm-lock.yaml`；`skills-lock.json` 只是第三方 skill 清单。
- 分层：`src/core/` 纯逻辑（引擎、题库、聚合，尽量纯函数可单测）、`src/stores/` Pinia、`src/views/` 页面、`src/components/` 组件、`src/composables/` 组合式逻辑、`src/infrastructure/` 存储等基础设施、`src/styles/` 全局样式与 token。核心逻辑不要写进组件；棋盘/舞台组件只做呈现与手势，规则在 `src/core` 纯函数引擎里。
- 详细目录与架构约定见 [`AGENTS.md`](../../AGENTS.md) 与 [`docs/architecture.md`](../../docs/architecture.md)。

## 模块地图（数量以代码为准，改动同步更新）

| 模块              | 路由                           | 内容                                                                                                                      |
| ----------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| 速算 24 点        | `/math24` → `/math24/play`     | 5 档难度、训练/比赛、每日一题、错题间隔复习、新手引导                                                                     |
| 思维动画馆        | `/puzzles` → `/puzzles/:id`    | 136 题 / 16 种题型 / 21 专题，动画讲解 + 语音 + 检查点 + 掌握度                                                           |
| 地球课堂          | `/science` → `/science/quiz`   | 3D 昼夜四季实验室 + 48 题、引导路线、点亮图鉴、先猜后看实验                                                               |
| 世界之最          | `/world` → `/world/quiz`       | 3D 地球仪地标图鉴 + 52 题、引导路线、点亮图鉴                                                                             |
| 宇宙科普          | `/cosmos` → `/cosmos/quiz`     | 3D 太阳系/深空 + 48 题、引导路线、点亮图鉴                                                                                |
| 益智游戏馆        | `/games` → `/games/:gameId`    | 12 款：2048、华容道、数独、记忆翻牌、数字华容道、颜色排序、星芽方块、彩虹连线、星芽三图消、数织涂画、星块下落、星芽消消乐 |
| 成长档案/家长报告 | `/archive`（含 `?tab=report`） | 统计、收藏、错题、战绩、勋章、本地家长报告（纯本地，无上报）                                                              |

## 服务后台与双模式（第一期）

- pnpm monorepo（统一收口在 `packages/*`）：`packages/web`（`@starsprout/web` 主前端应用）、`packages/server`（Hono + Drizzle + SQLite，题库只读 API + 管理员鉴权 CRUD + 审计）、`packages/admin`（管理后台独立 app，Naive UI 组件库；内部分层 api/stores/views/components/theme，主题单一源头 `theme/tokens.ts` 与主站色板对齐，NConfigProvider 深浅色+品牌色可定制、偏好本地持久化）、`packages/shared`（Zod API 契约单一源头）、`packages/content`（三套科普赛题单一数据源，题干答案只搬运不改字）、`packages/mock`（浏览器内 mock 适配器，与 server 同路由同契约，契约测试双跑防漂移）。
- 双模式：`VITE_DATA_MODE=mock` 为 GitHub Pages 构建（工作流写死，永不联网、打包题库、体验不变）；`api` 为自部署（拉同源 `/api/banks/:bank` 契约校验，失败回退打包题库）。进度双模式都留本地，IndexedDB v4 不动；儿童不注册；家长账号仅 api 模式，mock 只有本地游客（localStorage `starsprout.account.guest.v1`）永不联网；api 仅同步档案/计划/聚合/错题收藏 id，单局进度只存本机；离线 outbox 队列恢复自动同步；管理员与家长用户会话隔离。
- 依赖方向：应用包（`packages/web`、`packages/admin`、`packages/server`）→ 基础包（`packages/shared`、`packages/content`、`packages/mock`），基础包不得反向依赖应用包，`shared` 不依赖业务包；内部依赖 `workspace:*`，公共版本走 pnpm catalog（钉住与根锁文件一致，防连带升级前端依赖）。
- 自部署：根目录 `docker-compose.yml`（Caddy 同源托管 `/`、`/admin`、`/api/*` + server + SQLite 卷），运维见 `docs/backend-operations.md`。密钥只走环境变量（`.env.example` 占位）。
- 每 PR 合并后核实 Pages 部署成功且线上可用；Pages 构建永远走 mock，不依赖后端可用性。

## 存储

### IndexedDB（跨局数据）

- 库 `star24_cosmos_db`，**版本固定 v4，绝不改**（改版本会让老用户存档出问题且无迁移收益）。新字段 additive only，读取时 normalize 补默认，旧存档必须能打开。
- 24 点进行中会话、答题会话（`world_quiz` 的 `quizStats.activeSession`）、档案/成就/错题/收藏等跨局数据走 IndexedDB；响应式对象入库存前先纯化（去 Proxy）。
- 单局游戏进度不要走 IndexedDB 异步防抖（刷新丢最后一步），走 localStorage 同步落盘，见 interaction skill。

### localStorage key 清单（以代码为准，新增 key 必须登记到这里）

| Key                                      | 用途                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------- |
| `starsprout.arcade.progress.v1`          | 益智游戏单局进度，每游戏一槽位，严格校验、损坏静默丢弃                |
| `starsprout.arcade.guideSeen.v1`         | 益智游戏首次引导已看标记                                              |
| `starsprout.science.explore.v1`          | 科普三模块探索进度：引导路线、点亮图鉴、每日盖章、行为徽章            |
| `starsprout.puzzle.seen.v1`              | 思维动画馆听过标记                                                    |
| `starsprout.puzzle.mastery.v1`           | 思维动画馆掌握标记（与听过分开统计）                                  |
| `starsprout.puzzle.stats.v1`             | 思维动画馆学习统计（次数/时长/分布）                                  |
| `starsprout.landscape-hint.dismissed.v1` | 横屏提示已读标记，重置全部数据时一并清空                              |
| `starsprout.pwa.iosGuide.dismissed.v1`    | iOS 添加到主屏幕引导已关闭标记，设置页离线包行内                         |
| `starsprout.account.guest.v1`            | 本地游客档案+年级+学期计划，mock 永不联网，退出保留、删除数据独立操作 |
| `starsprout.history.map.v1`              | 历史地图已点亮朝代 id 列表，校验过滤非法值                       |
| `starsprout.subjects.progress.v1`        | 通用学科聚合：掌握/错题题 id、轮次与答对数，校验 normalize      |
| `starsprout.life.theatre.v1`            | 生活小剧场：已完成情景、进行中对话会话、生活任务完成 id，校验 normalize |
| `starsprout.subjects.session.v1`         | 通用学科进行中一轮会话，同步落盘、刷新恢复、结算清槽             |
| `starsprout.sync.outbox.v1`              | api 家长待同步快照队列（档案/计划/聚合/错题收藏 id），服务端确认才清，mock 永不写 |
| `starsprout.sync.state.v1`               | 同步设备 id/基线/按日聚合账本/上次同步/冲突副本，mock 永不写 |
| `starsprout.admin.theme.v1`              | 管理后台主题偏好（深浅色 + 品牌色），仅 admin app 读写，不进儿童端    |

约定：key 用 `starsprout.<域>.<名>.v<N>`；读档一律校验 + normalize，存储不可用静默降级不白屏；「重置全部数据」必须清掉所有 key 与 IndexedDB 数据。

## 注册表数据驱动（新增游戏/模块照此接入）

- 益智游戏走注册表（id、元数据、goalText、bestMetric、hasDifficulty、预览图等），大厅文案计数、继续徽标、最佳成绩、家长报告自动计入；禁止在页面里硬编码游戏清单、「六款」之类数量文案、预览图 `v-else` 分支。
- 新游戏接入清单：注册 ID 与元数据 → `src/core` 纯函数引擎 + 单测（生成保解/计分/死局等批量验证）→ 存档校验器 → 棋盘组件 → 路由/大厅卡片 → 持久化底座（`arcadeProgress.ts` + `useArcadeProgress.ts`）→ 最佳成绩按难度 → 首次引导 → 家长报告核对 → 集成测试（刷新恢复/通关清槽/重开新局/损坏回新局）。
- 持久化底座已提供读档、每步落盘、清槽、`visibilitychange` 补写、计时 provide/inject，新游戏沿用同一套，不要另起一套。

## 题库规范

- 内容原创、儿童友好、事实准确；沿用既有 TypeScript 类型与 ID 前缀；扩题同步更新题量引用与测试。
- 每题 4 选项 + 解析（科普赛题另有提示）；难度分档均衡，保证抽题去重约束下可组局；答案位置不刻意偏置（引擎生成会话时洗牌，见 interaction skill）。
- 思维动画馆新题：题型全覆盖（讲解步骤、检查点、掌握检查、脚手架、提示、注意力信号、目标句、变式），步骤旁白单步长度受控（约 ≤60 字，计数口径以现有测试为准），随机变式必须保证数值合法（如移多补少不得生成负数，生成器约束 + 求解器防御双保险，并用多 seed 批量扫描验证）。
- 生成类内容必须保证有解并用单测批量验证（如彩虹连线哈密顿切分、三图消逆向生成、数织唯一解、星芽方块友好发块保放）。

## PR 与 CI

- 一分支一 PR，顺序合并；标题 Conventional Commits 前缀（`feat/fix/docs/perf/refactor/test/chore/ci/build/style/revert`），CI 校验标题，改标题后 close+reopen 才以新标题跑 CI。
- CI 含：标题校验、`pnpm install --frozen-lockfile`、`pnpm run skills:sync`、`pnpm test`、`pnpm run build`、Playwright 集成、`check:visual-tokens`。本地先跑通再推。
- GitHub 写操作全走 `gh`；截图用 `gh pr edit --attach` 并读回核对数量；有可见变化附桌面 + 390px 截图，纯文档 PR 在描述说明无截图。
- CI 绿才合并（`gh pr merge --merge`），不合红 PR；不 force push（变基后 `--force-with-lease` 且先 `ls-remote` 确认）；不直接推 `main`。

### 已知 CI 抖动（先读失败原文再决定）

华容道拖拽、2048 滑动、倒计时 blitz 进入、3D 全屏（headless Chromium 原生全屏会拒绝，断言已放宽，不要改回）、remainder 时序、puzzle-guided 自动播放/手动步竞态、journey 动画采样、first-screen-slimming、games 引导、arcade-progress 偶发。处理：与本项改动相关先怀疑本项回归并修复；确认是基线抖动才重跑一次，不要无限重跑。测试不稳定就修测试本身（等动画真正 settle、断言写对随机性），不要靠反复重跑掩盖。

## 测试教训（已付学费，勿重蹈）

- 截图路径绝不写死本机绝对路径，用 Playwright `testInfo.outputPath(...)`。
- `waitForFunction` 用三参数形式 `(fn, undefined, { timeout })`；两参数 `(fn, { timeout })` 会把对象当函数参数、超时永不生效。
- 预览服务用自管端口、测完清理；`reuseExistingServer: true` 曾导致测到别的 worktree 的旧构建，怀疑结果时先查端口与构建新鲜度。
- 不用裸 `git stash`（用具名 stash、patch 文件或临时提交）。
- `pnpm` 二进制曾从 PATH 消失，`npm install -g pnpm@10.25.0` 可恢复。
- 样式里不写 `font-size` 字面量兜底、不写硬编码颜色，会触发视觉 token 检查（见 ui-theme skill）。
- 随机性断言要写对：如 2048 滑动可能合并/无操作，断言前先确认是有效移动；手势测试等动画 settle（`getAnimations()` + 稳定性检查）再抓位置。
