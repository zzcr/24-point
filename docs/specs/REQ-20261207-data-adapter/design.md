# 设计：可插拔数据访问架构

## 模块交互

```mermaid
flowchart TB
  views["views / components"]
  stores["Pinia stores"]
  app["application / GameStore / contentCatalog"]
  ports["core/ports 数据访问接口"]
  factory["infrastructure/data/createDataServices"]
  mock["mock 内容仓库"]
  idb["IndexedDB 玩家数据仓库"]
  local["localStorage 活动缓存"]
  http["HTTP 适配器 (ofetch)"]
  backend["未来后台服务"]

  views --> stores
  stores --> app
  app --> ports
  app --> factory
  views --> app
  factory --> mock
  factory --> idb
  factory --> local
  factory --> http
  http --> backend
  idb --> idb
  local --> local
```

## 关键设计决策

| 决策点         | 选定方案                         | 备选方案             | 选择依据                                                   |
| -------------- | -------------------------------- | -------------------- | ---------------------------------------------------------- |
| 内容加载       | 启动时异步加载到同步目录         | 每个组件自行异步请求 | 避免视图到处处理 loading 与空状态，保持现有同步渲染体验    |
| 接口位置       | `src/core/ports`                 | 放在 infrastructure  | 端口属于领域契约，核心与应用层不应依赖具体实现             |
| 实现选择       | 工厂根据环境变量装配             | 每个模块手动选择     | 单一入口、可测试、后续切换成本低                           |
| HTTP 客户端    | `ofetch`                         | axios / 原生 fetch   | 体积小、API 简洁、支持拦截器与 SSR，适合 Vite SPA          |
| 活动缓存       | 独立 `ActivityCacheRepository`   | 并入玩家仓库         | 最近题目与已听题目是可丢失缓存，不应与权威进度共用生命周期 |
| 运行时数据引用 | 仅 mock 适配器 import `src/data` | 保留 core 转发       | 彻底切断运行时数据与核心算法、Canvas、视图的耦合           |

## 数据与状态

- `AppContent` 聚合 24 点、思维题、地球、世界、宇宙和站点配置，由 `ContentRepository.load()` 返回。
- `contentCatalog` 在 `main.ts` 挂载前完成加载，提供同步 getter、按年级筛选和按 ID 查询。
- `GameRepositoryPort` 覆盖档案、设置、会话、历史、错题、成就与三科赛题统计；`IndexedDbGameRepository` 继续使用 `Star24Database`。
- `ActivityCacheRepository` 覆盖最近题目键和已听题目 ID；本地实现继续使用 localStorage，HTTP 实现走 `/activity/*`。
- 写入 IndexedDB 前沿用 `toCloneable` 纯化；Vue 响应式对象不得越过存储边界。
- HTTP 适配器接收可注入的请求函数，默认使用 `ofetch`，便于单元测试与后续替换鉴权、重试等策略。

## 已知约束与风险

- 内容目录是启动期一次性加载，后续热更新需要扩展刷新接口；当前范围外。
- HTTP 契约尚未与真实后台联调，路径与载荷以本设计为准，后续对接时只改适配器。
- IndexedDB 不可用时玩家数据初始化会失败，沿用现有异常处理与控制台记录。
- 3D Canvas controller 的数据通过构造函数注入，页面卸载时仍需停止 RAF 并清理事件。

## 验证策略

| 风险            | 验证方式                                                                           |
| --------------- | ---------------------------------------------------------------------------------- |
| 适配器选择错误  | `dataServices.test.ts` 覆盖 mock/local/http 组合                                   |
| 内容契约缺失    | `contentRepository.test.ts` 校验题库、图鉴、配置完整性                             |
| HTTP 载荷不一致 | `httpDataRepositories.test.ts` 使用假请求函数校验 URL、方法和 body                 |
| 玩家流程回归    | `gameFlow.test.ts` 使用 IndexedDB + 本地缓存 + mock 内容跑通开局、答题、收藏、结算 |
| 视图启动空白    | `pnpm run build` + 桌面/手机手动冒烟                                               |
