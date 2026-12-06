# 设计：3D 舞台全屏横屏观看

## 模块交互

```mermaid
flowchart TB
  stage["Earth / World / Cosmos Stage"]
  store["Pinia fullscreen state"]
  composable["useStageNativeFullscreen"]
  browser["Fullscreen + Screen Orientation API"]
  hint["StageLandscapeHint"]

  stage --> store
  stage --> composable
  composable --> browser
  stage --> hint
  composable --> hint
```

## 关键设计决策

| 决策点       | 选定方案                      | 备选方案                   | 选择依据                         |
| ------------ | ----------------------------- | -------------------------- | -------------------------------- |
| 能力封装位置 | `src/composables`             | 三个舞台各自实现           | 同类 3D 舞台必须保持交互一致     |
| 状态来源     | 继续使用各 Pinia store        | 迁移到 composable 内部状态 | 减少路由与状态迁移影响面         |
| 降级策略     | 锁定失败仍保留原生全屏 + 提示 | 失败时退出全屏             | 方向锁定是增强能力，不应阻断全屏 |

## 数据与状态

- `fullscreen` 继续由各舞台 store 管理，用于 Teleport 与 HUD 渲染。
- composable 内部维护方向锁定是否成功，不持久化。
- `isLandscape` 通过 `matchMedia('(orientation: landscape)')` 驱动提示显隐。

## 已知约束与风险

- iOS Safari 不支持 Screen Orientation Lock，只能提示用户手动旋转。
- `screen.orientation.lock` 必须在进入全屏后调用，且失败是可预期分支。
- 浏览器未提供标准 `requestFullscreen` 时保留舞台自身的全屏状态，避免旧机型直接退出影院模式。
- 卸载时需要同时移除 fullscreen/orientation 监听并释放方向状态。

## 验证策略

| 风险       | 验证方式                 |
| ---------- | ------------------------ |
| API 降级   | Vitest mock 多浏览器能力 |
| 用户流程   | Playwright 双方向视口    |
| 交互一致性 | 地球、世界、宇宙同测     |
| 布局稳定性 | HUD 与提示不遮挡断言     |
