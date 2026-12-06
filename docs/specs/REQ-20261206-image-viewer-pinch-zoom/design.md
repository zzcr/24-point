# 设计：图片查看器手机端双指缩放

## 模块交互

```mermaid
flowchart TB
  view["ImageViewerOverlay.vue"]
  gesture["Pointer Events 状态机"]
  core["imageViewerZoom 纯计算"]
  registry["useImageViewer registry"]

  view --> gesture
  gesture --> core
  view --> registry
```

## 关键设计决策

| 决策点   | 选定方案              | 备选方案               | 选择依据                                   |
| -------- | --------------------- | ---------------------- | ------------------------------------------ |
| 手势实现 | 原生 Pointer Events   | 引入手势库 / Touch API | 不新增依赖，可统一鼠标、触控与触控笔指针   |
| 缩放状态 | 组件局部响应式状态    | 写入全局 registry      | 缩放只属于当前查看会话，不应污染图片注册表 |
| 计算边界 | `src/core` 纯函数     | 组件内散落计算         | 缩放比例、双指中心与平移限制可稳定单测     |
| 变换方式 | `translate3d + scale` | 修改宽高               | 保留图片布局尺寸，动画性能更好             |

## 数据与状态

- 状态包含 `scale`、`translateX`、`translateY` 和手势是否进行中。
- 缩放范围为 `1x` 到 `5x`；平移范围根据当前图片布局尺寸与舞台尺寸计算。
- 切换图片、关闭查看器或重新打开时重置为 `1x / 0 / 0`。
- 不持久化缩放状态，不写入 IndexedDB。

## 已知约束与风险

- 图片舞台设置 `touch-action: none`，避免手机页面滚动与手势冲突。
- 指针取消时保留已达到的缩放，只清理活动指针，避免系统来电等中断造成状态错乱。
- 手势期间禁用 transform 过渡，减少拖动迟滞；减弱动画模式关闭过渡。
- 图片布局尺寸使用 `offsetWidth / offsetHeight`，避免 CSS transform 影响边界计算。

## 验证策略

| 风险           | 验证方式                       |
| -------------- | ------------------------------ |
| 缩放与边界正确 | Vitest 纯函数用例              |
| 真实触控流程   | Playwright CDP 双指事件        |
| 双端体验       | 手机、桌面、护眼与减弱动画视口 |
