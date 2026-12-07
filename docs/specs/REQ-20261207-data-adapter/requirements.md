# Spec：可插拔数据访问架构

## 元信息

- 状态：稳定
- 主责模块：`infrastructure`
- 关联 Issue/PR：#

## 背景

当前题库、图鉴、难度配置等可变内容被核心算法、Canvas 和视图直接 import，玩家进度则由 `GameStore` 直接依赖具体的 IndexedDB 仓库。数据来源与界面、领域逻辑强耦合，导致：

- 后续接入后台服务时需要大面积修改 UI、核心算法和存储代码。
- 题库无法在不发版的情况下更新，也无法在 mock、本地缓存和远程接口之间切换。
- 本地活动缓存（最近题目、已听题目）散落在视图和工具函数中，缺少统一边界。

需要建立稳定的数据访问层，让当前 mock / IndexedDB 实现与未来的 HTTP 后台服务可以互换，而不影响上层业务。

## 用户故事

```text
作为小学生 / 家长，
我希望题库、图鉴和个人进度始终可用，
以便无论数据来自本地还是后台，都能获得一致的答题与探索体验。
```

```text
作为项目开发者，
我希望通过统一接口和配置切换数据来源，
以便现阶段使用 mock 与 IndexedDB，后续无痛接入后台数据服务。
```

## 输入 / 输出契约

| 类型   | 内容                                                                         | 说明                                       |
| ------ | ---------------------------------------------------------------------------- | ------------------------------------------ |
| 输入   | 环境变量 `VITE_CONTENT_SOURCE`、`VITE_USER_DATA_SOURCE`、`VITE_API_BASE_URL` | 默认 `mock`、`local`、`/api`               |
| 输入   | `ContentRepository.load()`                                                   | 返回题库、图鉴、难度与站点配置             |
| 输入   | `GameRepositoryPort` / `ActivityCacheRepository`                             | 玩家进度、赛题统计、最近题目与已听题目缓存 |
| 输出   | 应用启动前完成内容目录加载                                                   | 视图和 store 通过同步目录读取内容          |
| 副作用 | IndexedDB / localStorage / HTTP 请求                                         | 由适配器实现统一封装，上层不感知           |

## 边界与异常

- 内容仓库加载失败时应用不进入空白页，必须显示中文错误提示并记录控制台错误。
- HTTP 适配器在当前阶段只提供契约与测试，不要求真实后台可用；默认仍使用 mock / local。
- IndexedDB 继续遵守现有 schema 与自愈规则，不新增对象仓库。
- 写入 IndexedDB 前继续纯化 Vue 响应式代理，避免 `DataCloneError`。
- 最近题目与已听题目属于可丢失的推荐缓存，读写失败不得阻断答题。

## 范围外

- 不实现真实后台服务、鉴权、离线同步队列和冲突合并。
- 不改变现有题库内容、难度数值与答题规则。
- 不新增 UI 页面或改变现有路由。

## 验收标准

1. 当应用启动时，系统应通过内容仓库加载全部可变内容，并让视图、store、核心算法和 Canvas 不再直接依赖 `src/data` 的运行时数据。
2. 当 `VITE_CONTENT_SOURCE=mock` 且 `VITE_USER_DATA_SOURCE=local` 时，系统应使用 mock 内容仓库、IndexedDB 玩家数据仓库和本地活动缓存。
3. 当 `VITE_CONTENT_SOURCE=http` 或 `VITE_USER_DATA_SOURCE=http` 时，系统应创建基于 `ofetch` 的 HTTP 适配器。
4. 当调用赛题生成、评分或 24 点出题时，系统应显式接收题库 / 难度配置，而不是从静态数据模块读取。
5. 当玩家答题、收藏或查看档案时，系统应通过 `GameRepositoryPort` 持久化，行为与改造前一致。
6. 当思维题或 3D 舞台渲染时，系统应从内容目录获取图形、地标、城市和天体数据。
7. 在 320px 手机视口与桌面视口下，现有页面应正常渲染，不出现因内容加载顺序导致的空白或报错。

## 稳定性与输出验证

| 验证手段 | 文件路径                                     | 对应验收标准 |
| -------- | -------------------------------------------- | ------------ |
| 单元测试 | `src/__tests__/dataServices.test.ts`         | AC2、AC3     |
| 单元测试 | `src/__tests__/contentRepository.test.ts`    | AC1、AC6     |
| 单元测试 | `src/__tests__/httpDataRepositories.test.ts` | AC3          |
| 单元测试 | `src/__tests__/gameFlow.test.ts`             | AC4、AC5     |
| 构建验证 | `pnpm run build`                             | AC1、AC7     |
| 手动验证 | 桌面与 320px 手机视口各模块冒烟              | AC7          |
