# AGENT.md — 星芽探知馆 (StarSprout / 24-Point) 开发与体验指南

本文件面向在本仓库协作的 AI Agent 与开发者，沉淀项目架构、从真实迭代中总结出的**「好用户体验」设计原则**，以及 **PC + 移动端双端工程注意事项**。后续所有功能开发、交互优化与重构均应遵循本指南。

---

## 1. 项目概览与技术栈

- **产品定位**：面向小学生的交互式科普与数学思维训练平台，包含五大核心模块：
  1. **速算 24 点**（`/math24` → `/math24/play`）：5 档难度星球、训练/比赛、分数精确运算、能量融合动效。
  2. **思维动画馆**（`/puzzles` → `/puzzles/:id`）：参考《小学奥数举一反三》1~6 年级 48 道原创题、9 大可交互可视化舞台与中文语音讲解。
  3. **地球课堂**（`/science` → `/science/quiz`）：3D 地球昼夜与四季实验室 + 天文分级赛题。
  4. **世界之最**（`/world` → `/world/quiz`）：3D 交互地球仪实景图鉴 + 地理分级赛题。
  5. **宇宙科普**（`/cosmos` → `/cosmos/quiz`）：3D 太阳系八大行星与深空百科 + 宇宙之最赛题。
- **技术栈**：Vue 3 (`<script setup lang="ts">`) + TypeScript + Pinia + Vue Router (Hash History) + Vite + Vitest + anime.js + IndexedDB + Web Audio / SpeechSynthesis。
- **核心命令**：
  - `npm run dev`：本地开发服务器
  - `npm run build`：`vue-tsc --noEmit && vite build`（类型检查 + 生产构建）
  - `npm test`：`vitest run`（单元测试）

---

## 2. 什么是好的用户体验？（本项目迭代沉淀的核心原则）

经过多轮 PC 与手机端实测优化，我们总结出以下 **8 条黄金体验准则**：

### 2.1 聚焦即减法（Focus Mode & 零滚动答题）
- **问题**：答题区与导航栏、统计、介绍混在一页，会导致答完一题就得滚到底部找「下一题」，焦点频繁被打断。
- **准则**：所有答题与核心互动页必须独立路由并标记 `meta: { focusMode: true }`，自动隐藏全局 `AppHeader`，采用 **`100dvh` 三段式零滚动布局**：
  1. **顶部精简状态栏（Sticky Topbar）**：返回/退出、首页快捷入口、进度条、得分/计时、护眼与音效快捷开关。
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
  - 打开思维题默认进入 **「独立思考模式」**：隐藏答案、隐藏算式、隐藏总数剧透，但开放舞台直接交互（点格子、翻鸡兔卡、点坑种树、搬积木、拖时间轴）。
  - 点击「开始分步引导」后才按步骤推进动画与语音，**逐层揭秘**，直到推导/验算步骤（或孩子自己动手配平）才展示完整公式与口诀。
  - 底部讲解控制栏保持极简单行（进度点 + 字幕 + 播放/上下步/重播/更多气泡），把至少 75% 的屏幕空间留给题目与动画。

### 2.5 PC 与移动端双端一等公民
- **移动端防崩规范**：
  - 顶部主导航在 `≤ 640px` 默认折叠为单行精简栏，提供清晰的线形展开/收起按钮，切换路由自动收起。
  - 任何头部/状态栏容器必须设置 `min-width: 0`、`box-sizing: border-box`，按钮和徽章必须 `white-space: nowrap; flex-shrink: 0;`，窄屏（375px）隐藏次要冗余徽章，杜绝按钮重叠或竖排挤压。
  - 底部固定栏必须适配 iOS 安全区：`padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px))`。
  - 避免两行参差不齐的工具按钮，优先使用单行等宽 Grid + 矢量 SVG 图标（比系统 Emoji 更干净统一）。
- **桌面端体验**：利用横向空间展示快捷键提示、居中弹窗与舒适留白，同时保留顶部导航折叠能力。

### 2.6 儿童友好、统一线形图标与护眼无障碍
- **统一线形图标规范**：
  - 所有 UI 控件、徽章、状态、数据 `icon` 字段、Toast 与 Canvas 提示一律使用语义化线形 SVG，不使用系统 Emoji。
  - 通用 UI 图标统一由 `src/components/common/ControlIconSvg.vue` 渲染：24x24 viewBox、`stroke-width: 2.1`、圆角端点、`currentColor`、`aria-hidden="true"`。
  - 新增数据字段时直接引用 `ControlIconId`，不要手写字符串或 Emoji。
  - 模块身份图标使用 `src/components/common/ModuleIconSvg.vue`；题目内的事物、角色和教学插画可保留 Emoji 或舞台专属 SVG，因为它属于内容，不是界面控件。
  - 纯图标按钮必须同时提供 `aria-label` 和 `title`；带文字按钮使用 `display: inline-flex; align-items: center; gap: 4px;`，防止图标与文字基线错位。
- 反馈明确（答对脉冲、答错轻抖动、音效区分），并完整支持 **豆沙绿护眼模式**（`body.eye-care-mode`）与 **减弱动画模式**（`body.reduced-motion`）。

### 2.7 即时响应与零卡顿感知（Perceived Performance）
- **空闲预加载 + 悬停预取**（[src/router/prefetch.ts](src/router/prefetch.ts)）：首屏渲染完毕后，利用 `requestIdleCallback` 在空闲时静默预热全部核心路由分包；用户鼠标悬停模块卡片或导航项时立即触发 `prefetchRoute()`，实现点击秒开。
- **顶部全局路由 Loading 细线**（[src/App.vue](src/App.vue)）：由 `isRouteLoading` 驱动 3px 顶部渐变进度条，即使在弱网首次加载分包时，用户也能立刻看到系统正在响应，彻底消除「点不动/卡死了」的焦虑。
- **乐观更新（Optimistic UI）**：保存档案、修改设置等高频操作必须先即时更新内存状态、关闭弹窗并给出 Toast 提示，再后台异步写入 IndexedDB 并兜底异常处理，绝不因异步存储阻塞导致按钮看似无反应。

### 2.8 长页可回顶、图片不跳版（Stable Long Page）
- **全局回顶入口**：非 Focus Mode 的长页面必须提供固定右下角「返回顶部」按钮；滚动超过约一屏（420px）后出现，点击平滑回顶，并尊重 `prefers-reduced-motion` 与移动端安全区域。
- **图片不产生布局跳动**：所有内容图片必须放在有稳定宽高或 `aspect-ratio` 的容器中，优先懒加载；图片加载前显示骨架微光，加载后淡入，失败时保持占位而不是突然塌陷。
- **卡片重点优先**：信息密集卡片默认只展示标题、关键指标、地点和短摘要；正文超过两行必须截断，更多冷知识、攻略等通过展开按钮渐进披露，避免孩子和家长在长卡片里迷失。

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
4. **题库扩展与版权规范**
   - 新增科普赛题必须使用原创儿童向表述，不得直接复制无许可证仓库、网页题库或受版权保护的试卷题目。
   - 外部题库只能作为「知识盲区研究」参考，用来发现主题覆盖不足；确认许可证前不能搬运题目文本、选项或解析。
   - 本次扩展前检索过中文地理题库仓库（如 `jimmyhk0918-design/geography-question-bank`、`dlovew/GeoBank`），均未提供可复用的开源许可证，因此题面与解析均按本项目风格重新撰写。
   - 题目必须沿用既有 TypeScript 类型、`eq_*` / `wq_*` ID、三档难度和儿童友好提示；地球题要配置可用的 `demoPreset.cityId`，世界题要配置图鉴中真实存在的 `landmarkId`，答题后才能定位到正确演示目标。
   - 每档题库数量必须大于对应比赛抽题数，保证 `generateQuizSession()` 的随机抽取有实际变化；新增题目后必须同步更新 `src/__tests__/quizBanks.test.ts` 的数量校验。
5. **纯逻辑与测试先行**
   - 新增思维题或算法模块时，必须在 `src/core/` 编写纯函数求解器，并在 `src/__tests__/` 中补充单元测试（如校验题库每道题均有整数解且语音脚本包含正确答案）。
   - **提交代码前必须运行并通过**：
     ```bash
     npm run build
     npm test
     ```

---

## 5. 体验问题复盘与修复记录

| 体验问题 | 用户感受 | 修复方式 | 后续约定 |
| --- | --- | --- | --- |
| **卡片信息过载** | 世界之最与深空卡片内容太多，重点被长摘要和冷知识淹没，找核心信息困难。 | 图鉴卡片单行标题/地点省略、摘要固定两行截断；深空卡片默认只保留摘要和第一条亮点，其余冷知识与「星宝秘籍」通过展开按钮渐进披露。 | 新增内容型卡片时先分层：标题、核心指标、短摘要默认展示，长解释与趣味补充必须可展开。 |
| **长页面缺少回顶入口** | 世界、宇宙等内容页下滑很长后，需要连续滚动很久才能回到顶部。 | 新增全局 `BackToTop` 组件，滚动超过 420px 显示，点击平滑回顶；答题 Focus Mode 保持零滚动布局，不显示该按钮。 | 非答题长页面默认接入全局回顶；若新增独立长页，也必须检查 Focus Mode 与普通长页的显示策略。 |
| **图片加载后跳版** | 图片没有 loading 状态，加载完成瞬间把下方内容顶开，页面看起来抖了一下。 | 所有内容图片套上稳定宽高比容器，加载前显示骨架微光，加载后淡入；`src` 切换时自动重置状态，失败保留占位。 | 新增图片必须同时处理容器尺寸、懒加载、骨架与淡入，不允许裸图直接插入长页面。 |
| **手机端难度卡片过高** | 24 点大厅的难度卡片在手机端纵向堆叠过多，一屏只能看到一两张，扫视困难。 | 手机端难度卡改为“图标 + 三行信息”的横向紧凑布局，隐藏冗余的“选择模式”提示，缩小字号与间距；第五张 Boss 卡保留整行。 | 移动端内容型选择卡优先使用横向紧凑布局，控制单卡高度，避免一屏只容纳 1~2 张。 |
| **图标语言混杂** | 部分按钮、徽章、数据字段和 Canvas 提示仍使用系统 Emoji，不同平台渲染差异明显，界面显得杂乱且不专业。 | 统一替换为 `ControlIconSvg.vue` 线形图标；数据 `icon` 字段改为 `ControlIconId`；Canvas 文案改为纯文本；仅保留题目素材与舞台角色 Emoji。 | UI 图标必须走 `ControlIconSvg.vue` / `ModuleIconSvg.vue`；新增纯图标按钮补 `aria-label` 与 `title`；题目内容与角色插画除外。 |
