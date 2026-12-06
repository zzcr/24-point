# 全局图片查看器设计

## 结构

- `src/composables/useImageViewer.ts`
  - `createImageViewerRegistry()` 提供可单测的注册、打开、切换、关闭和卸载清理逻辑。
  - 应用级单例由指令使用；`useImageViewer()` 暴露给全局查看器组件。
- `src/directives/imageViewer.ts`
  - `v-image-viewer` 只用于内容 `<img>`，负责注册源数据、设置可访问标签、绑定点击与键盘事件。
  - 更新时同步 `src` / `alt` / 指令元数据；卸载时解绑并移出队列。
- `src/components/common/ImageViewerOverlay.vue`
  - 全局挂载到 `App.vue`，使用 `useOverlayLayer` 管理层级。
  - 提供大图、标题、说明、序号、上一张、下一张、关闭和焦点恢复。

## 交互细节

- 点击图片打开查看器；指令阻止事件冒泡，避免图片所在卡片同时执行原有点击逻辑。
- 多张图片按当前页面挂载顺序组成浏览队列，支持循环切换。
- `Escape` 关闭，`ArrowLeft` / `ArrowRight` 切换；关闭后焦点返回触发图片。
- 查看器图片使用 `v-img-fade`，保持既有图片加载不跳动规范。

## 测试策略

- Vitest 覆盖注册、打开、循环切换、卸载当前图片与队列清空。
- Playwright 覆盖真实路由中的点击打开、前后切换、键盘关闭与焦点恢复。
