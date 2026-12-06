# 星芽探知馆技术架构

本文描述当前应用的技术架构、模块边界和验证策略。日常开发先阅读本文与 `AGENT.md`；修改浏览器存储、路由计时器或 3D 舞台前，必须先确认相关边界。

## 架构总览

应用是单包 Vue 3 SPA，采用 Hash Router，不需要服务端运行时。业务逻辑尽量保持纯函数，浏览器能力集中在 infrastructure 层，界面只负责状态呈现与用户意图分发。

```mermaid
flowchart TB
  user["用户 / 输入设备"]

  subgraph ui["UI 层"]
    views["views / components"]
    stores["Pinia stores"]
  end

  subgraph core["核心领域层"]
    math["24 点运算"]
    quiz["通用赛题引擎"]
    puzzles["思维题求解"]
    achievements["成长与成就"]
  end

  subgraph data["静态内容层"]
    banks["题库 / 图鉴 / 配置"]
  end

  subgraph infra["浏览器基础设施层"]
    canvas["Canvas / 3D"]
    audio["Web Audio / Speech"]
    storage["IndexedDB"]
  end

  user --> views
  views --> stores
  stores --> core
  stores --> infra
  core --> data
  views --> infra
  infra --> user
```

## 分层职责

| 层       | 目录                                       | 职责                              | 关键约束                                            |
| -------- | ------------------------------------------ | --------------------------------- | --------------------------------------------------- |
| UI       | `src/views`、`src/components`              | 路由页面、组件、交互状态          | 不得直接实现算法；复杂流程下沉到 composable 或 core |
| 应用状态 | `src/stores`                               | Pinia store，衔接 UI 与领域/存储  | 存储写入前必须纯化响应式代理                        |
| 领域     | `src/core`                                 | 24 点、思维题、赛题、成就等纯逻辑 | 不依赖 Vue、DOM、浏览器 API，可被 Vitest 直接覆盖   |
| 静态内容 | `src/data`                                 | 题库、图鉴、城市与模块配置        | 原创儿童向内容，引用关系必须可测试                  |
| 基础设施 | `src/infrastructure`                       | IndexedDB、Canvas、音频、语音     | 集中处理浏览器差异、降级与清理                      |
| 共享交互 | `src/composables`、`src/components/common` | 跨页面复用的交互与控件            | 同类交互必须复用组件，禁止复制私有变体              |

依赖方向固定为：`views/components -> stores -> core/data/infrastructure`。`core` 不得反向 import UI 或 store；`infrastructure` 不理解业务流程，只提供能力封装。

## 运行时主流程

1. `main.ts` 安装 Pinia 与 Router，初始化全局应用状态。
2. 路由懒加载由 `src/router/prefetch.ts` 预热；全局 loading 细线由 `isRouteLoading` 驱动。
3. 各模块 store 在初始化或开局时读写 IndexedDB，持久化进度、错题、收藏和档案。
4. 答题页通过 `meta.focusMode` 隐藏全局导航，并在路由守卫中同步计时器。
5. 3D 探索页由 Canvas controller 渲染舞台，移动端章节坞与桌面侧栏共享同一份领域数据。

## 数据与持久化

- 数据库名称与版本集中在 `src/infrastructure/storage/db.ts`。
- 新增对象仓库必须同时更新 `STORES`、`ensureStores` 并递增 `DB_VERSION`。
- 不允许绕过 `Star24Database` 直接打开 IndexedDB。
- 所有入库对象必须是可结构化克隆的普通对象；Pinia/Vue 响应式代理必须在存储边界解包。
- 收藏语义以 `reason === 'bookmark'` 为准，错题、攻克与收藏可以共存。

## 浏览器能力边界

| 能力            | 处理位置                                                                       | 降级策略                                                                                             |
| --------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| IndexedDB       | `storage/db.ts`、`storage/repository.ts`                                       | 自动补缺失对象仓库；调用方处理初始化异常                                                             |
| Canvas / WebGL  | `infrastructure/canvas`                                                        | controller 统一管理 RAF 与清理；页面卸载必须停止循环                                                 |
| Web Audio       | `infrastructure/audio`                                                         | 不可用时保持静默，不阻断答题                                                                         |
| SpeechSynthesis | `infrastructure/audio/narrator.ts`                                             | 不支持或被取消时静默结束                                                                             |
| 全屏            | `useStageSheetFullscreen`、`useStageNativeFullscreen`、`StageFullscreenButton` | 章节阅读全屏统一状态、文案、图标与安全区；原生 3D 全屏后尝试锁定横屏，不支持时保留全屏并显示横屏提示 |

## 测试架构

| 测试类型     | 位置                          | 工具             | 覆盖对象                               |
| ------------ | ----------------------------- | ---------------- | -------------------------------------- |
| 单元测试     | `src/__tests__`、`tests/unit` | Vitest           | 纯函数、状态机、存储仓库、题库契约     |
| Harness 测试 | `scripts/tests`               | Vitest           | 提交规则与 skill 同步脚本              |
| 集成测试     | `tests/integration`           | Playwright       | 真实浏览器中的路由、渲染与关键用户流程 |
| 类型与构建   | `pnpm run build`              | `vue-tsc` + Vite | 全量类型检查与生产构建                 |

测试边界：单元测试不启动 Vite；集成测试不 mock Vue Router；涉及 IndexedDB 的单元测试使用 `fake-indexeddb` 并使用独立数据库名，避免测试间污染。

## 变更影响面

| 改动                     | 必须验证                                     |
| ------------------------ | -------------------------------------------- |
| `src/core/**`            | 相关单元测试；题库变化必须更新数量与引用校验 |
| `src/stores/**` 或存储层 | 单元测试、集成冒烟、`pnpm run build`         |
| 路由或 Focus Mode        | Playwright 路由流程；确认计时器启停          |
| Canvas / 3D              | 桌面与手机截图或手动验证；检查卸载清理       |
| 全局样式                 | 普通模式、护眼模式、320px 与桌面视口         |
| harness / skill          | `pnpm test`、`pnpm run skills:sync`          |
