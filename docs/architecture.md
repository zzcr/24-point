# 星芽探知馆技术架构

本文描述当前应用的技术架构、模块边界和验证策略。日常开发先阅读仓库总入口 `AGENTS.md` 与本文（体验准则与历史复盘见 `docs/engineering/ux-principles.md`）；修改浏览器存储、路由计时器或 3D 舞台前，必须先确认相关边界。

## 架构总览

应用是单包 Vue 3 SPA，采用 Hash Router，不需要服务端运行时。业务逻辑尽量保持纯函数，浏览器能力集中在 infrastructure 层，界面只负责状态呈现与用户意图分发。可变内容与玩家数据通过端口访问，由装配入口决定使用 mock、IndexedDB 还是后台 HTTP 服务。

```mermaid
flowchart TB
  user["用户 / 输入设备"]

  subgraph ui["UI 层"]
    views["views / components"]
    stores["Pinia stores"]
  end

  subgraph app["应用层"]
    catalog["contentCatalog"]
    gameStore["GameStore"]
    quizCopy["quizCopy"]
  end

  subgraph core["核心领域层"]
    math["24 点运算"]
    quiz["通用赛题引擎"]
    puzzles["思维题求解"]
    achievements["成长与成就"]
    ports["core/ports 数据端口"]
  end

  subgraph infra["基础设施层"]
    data["data 可插拔数据"]
    canvas["Canvas / 3D"]
    audio["Web Audio / Speech"]
    storage["IndexedDB"]
  end

  subgraph sources["数据实现"]
    mock["mock 静态内容"]
    idb["IndexedDB / localStorage"]
    http["HTTP 适配器 (ofetch)"]
  end

  user --> views
  views --> stores
  views --> app
  stores --> app
  app --> core
  app --> ports
  ports --> data
  data --> mock
  data --> idb
  data --> http
  stores --> infra
  views --> infra
  infra --> user
```

## 分层职责

| 层       | 目录                                       | 职责                                            | 关键约束                                                       |
| -------- | ------------------------------------------ | ----------------------------------------------- | -------------------------------------------------------------- |
| UI       | `src/views`、`src/components`              | 路由页面、组件、交互状态                        | 不得直接实现算法；复杂流程下沉到 composable 或 core            |
| 应用状态 | `src/stores`                               | Pinia store，衔接 UI 与领域/数据端口            | 只通过端口读写数据，存储写入前必须纯化响应式代理               |
| 应用服务 | `src/application`                          | 同步内容目录、赛题文案、24 点游戏流程编排       | `contentCatalog` 是运行时读取内容的唯一入口                    |
| 领域     | `src/core`                                 | 24 点、思维题、赛题、成就等纯逻辑与数据端口契约 | 不依赖 Vue、DOM、浏览器 API，可被 Vitest 直接覆盖              |
| 静态内容 | `src/data`                                 | mock 使用的题库、图鉴、城市与模块配置           | 仅 mock 适配器可运行时引用；原创儿童向内容，引用关系必须可测试 |
| 基础设施 | `src/infrastructure`                       | 可插拔数据、IndexedDB、Canvas、音频、语音       | 集中处理浏览器差异、降级与清理；数据实现只实现端口契约         |
| 共享交互 | `src/composables`、`src/components/common` | 跨页面复用的交互与控件                          | 同类交互必须复用组件，禁止复制私有变体                         |

依赖方向固定为：`views/components -> stores -> application -> core`，数据访问统一经 `core/ports` 由 `infrastructure/data` 实现。`core` 不得反向 import UI、store 或 application；`infrastructure` 不理解业务流程，只提供能力与数据适配。

数据引用约束：视图、store、composable 与 `src/core` 禁止运行时 `import` `src/data` 下的题库、图鉴和配置（仅允许 `import type`）。需要内容时读取 `contentCatalog`，需要玩家进度或缓存时调用 `GameRepositoryPort` / `ActivityCacheRepository`。当前只有 `infrastructure/data/mock` 允许引用 `src/data`。

## 主题与样式架构

样式按三层 Token 组织，业务样式只允许消费语义层：

| 层级    | 文件                                      | 内容                                                 | 引用约束                |
| ------- | ----------------------------------------- | ---------------------------------------------------- | ----------------------- |
| L1 色板 | `src/styles/tokens.css` 的 `--ss-color-*` | 深空、护眼纸色、墨绿文本、品牌色与中性色阶           | 只允许 `theme.css` 引用 |
| L2 刻度 | `src/styles/tokens.css` 的 `--ss-*`       | 字号、间距、圆角、阴影、动效与静态层级               | 业务样式可直接使用      |
| L3 语义 | `src/styles/theme.css`                    | 文本、背景、表面、边框、强调色、按钮、状态与舞台道具 | 业务样式的唯一颜色来源  |

- `main.ts` 按 `tokens -> theme -> base -> layout -> components -> puzzles` 的顺序引入样式，保证语义变量先于消费者解析。
- 默认 `:root` 为星空深色基础主题；`:root[data-theme='eye-care'], :root[data-theme='sunset'], :root[data-theme='mint']` 共用浅色基础变量块。深色与浅色基础主题必须定义完全相同的变量名集合，只替换取值。
- 语义变量只定义在 `:root[data-theme]` 上；`body.eye-care-mode` 仅作旧样式的兼容钩子，不得承载变量，否则会截断 `sunset` / `mint` 等强调主题从根节点继承的覆盖值。
- 强调主题 `sunset` / `mint` / `ocean` 只覆盖已有语义变量（强调色、主按钮、弹窗描边、模块色与进度渐变），不得新增变量名。
- `src/core/game/theme.ts` 定义 `ThemeId`、`isLightTheme()` 与 `nextToggleTheme()`；`src/composables/useTheme.ts` 导出 `applyThemeToDocument()` 与主题色板选项。`useAppStore.syncVisualSettings()` 统一写入 `data-theme`、`body.eye-care-mode` 与 `color-scheme`，并按明暗归一同步 Canvas 背景，组件不得各自切换主题。
- 设置弹窗提供五套主题的色板选择器，持久化字段为 `settings.themeId`；`settings.eyeCareMode` 仅作旧存档兼容，由 `normalizeUserSettings()` 在仓库读取时补齐并同步。
- 弹窗统一使用 `--surface-modal-*` / `--text-modal-*` / `--action-modal-*` 色板，`.modal-card` 与 `.launch-modal-sheet` 在自身作用域内重映射通用语义变量。
- 新增主题只新增语义变量块；禁止在组件内新增 `body.xxx` / `[data-theme]` 逐条覆盖，禁止硬编码 hex / rgba 颜色。
- 弹窗层级是唯一例外：`z-index` 由 `useOverlayLayer` 按打开顺序动态管理，不使用静态主题 token。

## 运行时主流程

1. `main.ts` 先调用 `loadContentCatalog(dataServices.content)` 加载全量内容；失败时渲染中文错误提示，不挂载空白应用。
2. 内容就绪后安装 Pinia 与 Router，挂载应用。
3. 路由懒加载由 `src/router/prefetch.ts` 预热；全局 loading 细线由 `isRouteLoading` 驱动。
4. 各模块 store 通过共享的 `dataServices.game` 读写玩家进度，通过 `dataServices.activity` 读写活动缓存。
5. 答题页通过 `meta.focusMode` 隐藏全局导航，并在路由守卫中同步计时器。
6. 3D 探索页由 Canvas controller 渲染舞台，所需数据经构造函数注入，移动端章节坞与桌面侧栏共享同一份领域数据。

## 数据与持久化

- 数据端口定义在 `src/core/ports`，实现位于 `src/infrastructure/data`，装配入口是 `createDataServices()`，结果在 `src/stores/index.ts` 导出为 `dataServices`。
- 内容源由 `VITE_CONTENT_SOURCE` 控制，默认 `mock`；玩家数据源由 `VITE_USER_DATA_SOURCE` 控制，默认 `local`；两者都支持切换为 `http`，并使用 `VITE_API_BASE_URL`（默认 `/api`）作为后台根地址。
- 切换后台时只调整环境变量或 `createDataServices()` 的装配逻辑，不修改视图、store、`core` 与 Canvas。
- 内容实现必须满足 `ContentRepository.load(): Promise<AppContent>`；玩家数据实现必须满足 `GameRepositoryPort`；活动缓存实现必须满足 `ActivityCacheRepository`。
- HTTP 适配器统一使用 `ofetch`，鉴权、重试与错误映射后续集中在 `infrastructure/data/http/request.ts`。
- IndexedDB 数据库名称与版本集中在 `src/infrastructure/storage/db.ts`。新增对象仓库必须同时更新 `STORES`、`ensureStores` 并递增 `DB_VERSION`；不允许绕过 `Star24Database` 直接打开 IndexedDB。
- 所有入库对象必须是可结构化克隆的普通对象；Pinia/Vue 响应式代理必须在存储边界通过 `toCloneable` 解包。
- 收藏语义以 `reason === 'bookmark'` 为准，错题、攻克与收藏可以共存。

## 浏览器能力边界

| 能力            | 处理位置                                                                       | 降级策略                                                                                             |
| --------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| IndexedDB       | `infrastructure/storage/db.ts`、`infrastructure/data/indexeddb`                | 自动补缺失对象仓库；调用方处理初始化异常                                                             |
| 后台数据服务    | `infrastructure/data/http`                                                     | 当前仅定义契约，后台不可用时内容加载失败会显示中文提示                                               |
| Canvas / WebGL  | `infrastructure/canvas`                                                        | controller 统一管理 RAF 与清理；页面卸载必须停止循环                                                 |
| Web Audio       | `infrastructure/audio`                                                         | 不可用时保持静默，不阻断答题                                                                         |
| SpeechSynthesis | `infrastructure/audio/narrator.ts`                                             | 不支持或被取消时静默结束                                                                             |
| 全屏            | `useStageSheetFullscreen`、`useStageNativeFullscreen`、`StageFullscreenButton` | 章节阅读全屏统一状态、文案、图标与安全区；原生 3D 全屏后尝试锁定横屏，不支持时保留全屏并显示横屏提示 |

## 测试架构

| 测试类型     | 位置                                                    | 工具             | 覆盖对象                                                                         |
| ------------ | ------------------------------------------------------- | ---------------- | -------------------------------------------------------------------------------- |
| 单元测试     | `src/__tests__`、`tests/unit`                           | Vitest           | 纯函数、状态机、存储仓库、题库契约                                               |
| 主题门禁     | `src/__tests__/themeTokens.test.ts`、`useTheme.test.ts` | Vitest           | 两套主题变量名一致、样式引用变量均有定义、全局壳无硬编码颜色、主题切换不残留状态 |
| Harness 测试 | `scripts/tests`                                         | Vitest           | 提交规则与 skill 同步脚本                                                        |
| 集成测试     | `tests/integration`                                     | Playwright       | 真实浏览器中的路由、渲染与关键用户流程                                           |
| 类型与构建   | `pnpm run build`                                        | `vue-tsc` + Vite | 全量类型检查与生产构建                                                           |

测试边界：单元测试不启动 Vite；集成测试不 mock Vue Router；涉及 IndexedDB 的单元测试使用 `fake-indexeddb` 并使用独立数据库名，避免测试间污染。

## 变更影响面

| 改动                       | 必须验证                                                                            |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `src/core/**`              | 相关单元测试；题库变化必须更新数量与引用校验                                        |
| 数据端口或数据适配器       | `contentRepository`、`dataServices`、`httpDataRepositories` 测试与 `pnpm run build` |
| `src/stores/**` 或存储层   | 单元测试、集成冒烟、`pnpm run build`                                                |
| `src/styles/**` 或主题相关 | `themeTokens` / `useTheme` 测试、深色与护眼截图、`pnpm run build`                   |
| 路由或 Focus Mode          | Playwright 路由流程；确认计时器启停                                                 |
| Canvas / 3D                | 桌面与手机截图或手动验证；检查卸载清理                                              |
| 全局样式                   | 普通模式、护眼模式、320px 与桌面视口                                                |
| harness / skill            | `pnpm test`、`pnpm run skills:sync`                                                 |
