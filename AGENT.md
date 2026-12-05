# AGENT.md — 星芽探知馆 (StarSprout / 24-Point) 开发与体验指南

本文件面向在本仓库协作的 AI Agent 与开发者，沉淀项目架构、从真实迭代中总结出的**「好用户体验」设计原则**，以及 **PC + 移动端双端工程注意事项**。后续所有功能开发、交互优化与重构均应遵循本指南。

---

## 1. 项目概览与技术栈

- **产品定位**：面向小学生的交互式科普与数学思维训练平台，包含五大核心模块：
  1. **🧮 速算 24 点**（`/math24` → `/math24/play`）：5 档难度星球、训练/比赛、分数精确运算、能量融合动效。
  2. **🎬 思维动画馆**（`/puzzles` → `/puzzles/:id`）：参考《小学奥数举一反三》1~6 年级 48 道原创题、9 大可交互可视化舞台与中文语音讲解。
  3. **🌍 地球课堂**（`/science` → `/science/quiz`）：3D 地球昼夜与四季实验室 + 天文分级赛题。
  4. **🏔️ 世界之最**（`/world` → `/world/quiz`）：3D 交互地球仪实景图鉴 + 地理分级赛题。
  5. **🌌 宇宙科普**（`/cosmos` → `/cosmos/quiz`）：3D 太阳系八大行星与深空百科 + 宇宙之最赛题。
- **技术栈**：Vue 3 (`<script setup lang="ts">`) + TypeScript + Pinia + Vue Router (Hash History) + Vite + Vitest + anime.js + IndexedDB + Web Audio / SpeechSynthesis。
- **核心命令**：
  - `npm run dev`：本地开发服务器
  - `npm run build`：`vue-tsc --noEmit && vite build`（类型检查 + 生产构建）
  - `npm test`：`vitest run`（单元测试）

---

## 2. 什么是好的用户体验？（本项目迭代沉淀的核心原则）

经过多轮 PC 与手机端实测优化，我们总结出以下 **6 条黄金体验准则**：

### 2.1 聚焦即减法（Focus Mode & 零滚动答题）
- **问题**：答题区与导航栏、统计、介绍混在一页，会导致答完一题就得滚到底部找「下一题」，焦点频繁被打断。
- **准则**：所有答题与核心互动页必须独立路由并标记 `meta: { focusMode: true }`，自动隐藏全局 `AppHeader`，采用 **`100dvh` 三段式零滚动布局**：
  1. **顶部精简状态栏（Sticky Topbar）**：返回/暂停、进度条、得分/计时、护眼与音效快捷开关。
  2. **中央自适应舞台**：垂直居中，图片/卡片按视口高度自适应限高，确保主体与选项同屏可见。
  3. **底部固定反馈/操作坞（Duolingo 风格 Bottom Dock）**：作答前放精简工具栏，作答后原地变形为绿色/暖橙反馈条与「下一题 →」主按钮，拇指和鼠标零额外移动。

### 2.2 渐进式披露（Progressive Disclosure）
- **问题**：首页堆砌大段文字简介、标签、卖点卡片；大厅页把难度、模式、规则竖向铺开，手机端滑半天才能点「开始」。
- **准则**：
  - **首页极简**：只保留欢迎/核心进度、未完成续玩入口，以及清晰的模块启动卡片（一屏尽览）。详细介绍下沉到对应二级页面。
  - **卡片 → 分步弹窗 / 底部抽屉**：所有模块的难度/年级与模式选择统一采用「点卡片即弹抽屉」交互（桌面端居中毛玻璃弹窗，手机端贴合底部 Bottom Sheet），抽屉内自带快捷切换条，选完一步直达开战。

### 2.3 减少无效点击（Frictionless Flow）
- **能省一步是一步**：例如 24 点两数合并后，自动选中新生成的数字卡，用户直接点运算符即可连算，每题少点 2~3 次；若想先算另外两张卡，直接点其他卡片即可无缝切换。
- **双端高效输入**：桌面端全面提供键盘快捷键（`1~4`/`A~D`/`+-*/`/`Enter`/`Space`/`Esc`）与 `<kbd>` 轻提示；移动端隐藏无意义的快捷键文字，放大触控目标并做单行等宽图标工具栏。

### 2.4 教学优先：先思考、再引导、不剧透（Pedagogy First）
- **问题**：思维题刚打开就把答案、算式、总数全部亮出来，剥夺了孩子独立思考的过程。
- **准则**：
  - 打开思维题默认进入 **「🤔 独立思考模式」**：隐藏答案、隐藏算式、隐藏总数剧透，但开放舞台直接交互（点格子、翻鸡兔卡、点坑种树、搬积木、拖时间轴）。
  - 点击「✨ 开始分步引导」后才按步骤推进动画与语音，**逐层揭秘**，直到推导/验算步骤（或孩子自己动手配平）才展示完整公式与口诀。
  - 底部讲解控制栏保持极简单行（进度点 + 字幕 + 播放/上下步/重播/更多气泡），把至少 75% 的屏幕空间留给题目与动画。

### 2.5 PC 与移动端双端一等公民
- **移动端防崩规范**：
  - 顶部主导航在 `≤ 640px` 默认折叠为单行精简栏，提供清晰的 `☰` 展开/收起按钮，切换路由自动收起。
  - 任何头部/状态栏容器必须设置 `min-width: 0`、`box-sizing: border-box`，按钮和徽章必须 `white-space: nowrap; flex-shrink: 0;`，窄屏（375px）隐藏次要冗余徽章，杜绝按钮重叠或竖排挤压。
  - 底部固定栏必须适配 iOS 安全区：`padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px))`。
  - 避免两行参差不齐的工具按钮，优先使用单行等宽 Grid + 矢量 SVG 图标（比系统 Emoji 更干净统一）。
- **桌面端体验**：利用横向空间展示快捷键提示、居中弹窗与舒适留白，同时保留顶部导航折叠能力。

### 2.6 儿童友好、去「AI 味」视觉与护眼无障碍
- **拒绝廉价系统 Emoji 堆砌**：导航栏、模块入口、底部工具栏等核心视觉位置禁止直接使用粗糙的原生系统 Emoji（在 Windows 上锯齿严重且 AI 味重），统一使用自定义几何风格矢量 SVG（如 `ModuleIconSvg.vue`、大号卡通泡泡运算符 SVG），保证全平台精致一致。
- 反馈明确（答对脉冲、答错轻抖动、音效区分），并完整支持 **豆沙绿护眼模式**（`body.eye-care-mode`）与 **减弱动画模式**（`body.reduced-motion`）。

### 2.7 即时响应与零卡顿感知（Perceived Performance）
- **空闲预加载 + 悬停预取**（[src/router/prefetch.ts](src/router/prefetch.ts)）：首屏渲染完毕后，利用 `requestIdleCallback` 在空闲时静默预热全部核心路由分包；用户鼠标悬停模块卡片或导航项时立即触发 `prefetchRoute()`，实现点击秒开。
- **顶部全局路由 Loading 细线**（[src/App.vue](src/App.vue)）：由 `isRouteLoading` 驱动 3px 顶部渐变进度条，即使在弱网首次加载分包时，用户也能立刻看到系统正在响应，彻底消除「点不动/卡死了」的焦虑。
- **乐观更新（Optimistic UI）**：保存档案、修改设置等高频操作必须先即时更新内存状态、关闭弹窗并给出 Toast 提示，再后台异步写入 IndexedDB 并兜底异常处理，绝不因异步存储阻塞导致按钮看似无反应。

---

## 3. 目录结构与架构约定

```text
src/
├── core/            # 纯业务逻辑与算法（无 Vue/DOM 依赖，必须可单测）
│   ├── math/        # 24点精确分数运算、求解器、5档难度生成器
│   ├── game/        # 24点状态机 reducer、积分、成就
│   ├── puzzles/     # 思维题类型、几何枚举、应用题求解器、分步脚本生成
│   └── quiz/        # 通用问答引擎（地球/世界/宇宙复用）
├── data/            # 静态题库与配置（如 moduleQuizConfig.ts、puzzles/bank.ts）
├── infrastructure/  # 浏览器基础设施（IndexedDB、Canvas 粒子/3D地球、音效/语音）
├── stores/          # Pinia 状态管理（useAppStore / useMath24Store / useScienceStore / ...）
├── components/      # 通用组件（AppHeader / QuizArenaPanel / MascotBar 等）
├── views/           # 路由页面（portal / math24 / puzzles / science / world / cosmos / quiz）
├── styles/          # 全局样式（tokens / base / layout / components / puzzles）
└── __tests__/       # Vitest 单元测试
```

---

## 4. 工程注意事项与防坑指南

1. **IndexedDB Schema 与自愈机制（[src/infrastructure/storage/db.ts](src/infrastructure/storage/db.ts)）**
   - 所有对象仓库集中在 `STORES` 和 `ensureStores(db)` 中维护。
   - 新增对象仓库时，**必须同时更新 `STORES`、`ensureStores` 并递增 `DB_VERSION`**。
   - `Star24Database.open()` 内置了缺失表检测与自动升版自愈，严禁绕过 `Star24Database` 直接裸开 `indexedDB`。
2. **Focus Mode 路由与计时器联动（[src/router/index.ts](src/router/index.ts)）**
   - 独立答题页必须配置 `meta: { focusMode: true }`，并在 `router.beforeEach` / `router.afterEach` 中处理未开局重定向与计时器启停（`syncQuizTimer` / `pauseActiveSession`）。
3. **样式可靠性与护眼模式同步**
   - 与单一页面强绑定的布局样式优先写在对应 `.vue` 的 `<style scoped>` 中（护眼模式用 `:global(body.eye-care-mode)`），随页面分包原子更新，避免全局大 CSS 缓存不同步导致样式错乱。
   - 新增任何卡片、弹窗、按钮或舞台样式时，**必须同步补充 `body.eye-care-mode` 覆盖样式**与 `@media (max-width: 780px)` / `(max-width: 640px)` 移动端响应式规则。
   - 不要把大段内联样式写死在模板里，优先复用 `.glass-panel`、`.launch-modal-sheet`、`.focus-arena-shell` 等既有设计系统类名。
4. **纯逻辑与测试先行**
   - 新增思维题或算法模块时，必须在 `src/core/` 编写纯函数求解器，并在 `src/__tests__/` 中补充单元测试（如校验题库每道题均有整数解且语音脚本包含正确答案）。
   - **提交代码前必须运行并通过**：
     ```bash
     npm run build
     npm test
     ```
