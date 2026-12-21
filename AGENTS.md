# AGENTS.md — 星芽探知馆 (StarSprout) Agent 唯一入口

本文件是本仓库面向 AI Agent 与开发者的**唯一总入口**：先读本文掌握项目全貌、架构边界、红线与工作流，再按任务类型按需读取对应 **Skill** 或 **分层文档**。

---

## 一、项目定位、结构划分与模块概览

面向小学与初中（1–9 年级）学生的**综合性分学科学段交互科普与思维训练平台**——「**星芽探知馆（StarSprout）**」，双模式运行（GitHub Pages `mock` 本地游客、自部署 `api` 家长账号，无广告无内购）。

> **重要定位约束**：仓库名 `24-point` 仅是早期历史代号，**本产品不是单一的 24 点小游戏**。凡全站级文案与入口（顶栏「探索与平台指南」弹窗、首页品牌介绍、对外文档与 README 等），必须站在**综合探知平台**的维度平等覆盖「年级 → 学科 → 模块 / 课间益智 / 个人与家长端」，禁止把全站介绍写成单一 24 点玩法说明；各模块的具体操作规则留在对应模块页与局内引导中按需呈现。

### 整体结构划分（年级 1–9 → 学科 → 专题模块）

1. **学科探索域（7 大学科，统一入口 `/subjects/:subject`）**
   - **数学（`math`）**：速算 24 点（5 档难度星球）+ 思维动画馆（136 题 / 16 种经典题型）。
   - **语文（`chinese`）**：语文精练（首批 12 题，覆盖低/中/高/初中四学段，支持后台扩题）。
   - **英语（`english`）**：英语词句（首批 12 题，词汇/对话/语法，支持后台扩题）。
   - **地理（`geography`）**：归并原有 3D 交互科普三模块——地球课堂（48 题）、世界之最（52 题）、宇宙科普（48 题）。
   - **历史（`history`）**：历史长河（72 题，低段故事启蒙、中高段朝代脉络、初中课标六板块）。
   - **化学（`chemistry`）**：化学探秘（首批 12 题，生活启蒙与初中元素/酸碱/反应）。
   - **生物（`biology`）**：生物探索（首批 12 题，动植物/人体/细胞/生态）。
2. **课间益智专区（独立于学科区并列展示）**
   - **益智游戏馆**：12 款轻量逻辑/空间/记忆益智游戏，支持每步自动存档与 tap-tap 操作。
3. **个人与家长端**
   - **个人中心**：学习总览、收藏与错题间隔复习、战绩与勋章、学期计划、本地家长报告与账号同步。
   - **全局系统设置**（桌面/移动端顶栏常驻齿轮入口）：6 套主题（星空深色默认 / 护眼浅色 / 苹果风 / 暖阳 / 薄荷 / 深海）、三档字号、音效/朗读/减弱动效。
4. **管理后台（`packages/admin`）**
   - Naive UI 侧边栏多页中后台：数据总览（Dashboard）、学科与模块层级配置、五维筛选题库管理中心（含 JSON 批量导入导出与草稿/发布态）、操作审计日志。

题量与模块数以代码为准，改动时同步更新本文与 [`README.md`](README.md)。

---

## 二、总体架构与 Monorepo 地图

本仓库为 **pnpm monorepo**（`pnpm@10.25.0`，Node `>= 22.20.0`，禁止提交 npm/yarn/bun 锁文件）：

```text
packages/
├── web/        # 主前端 SPA（Vue 3 <script setup lang="ts"> + Pinia + Vue Router Hash + Vite + IndexedDB）
│   └── src/
│       ├── core/            # 纯领域逻辑与算法（无 Vue/DOM 依赖，必须可单测）
│       ├── application/     # 应用服务（contentCatalog、GameStore、赛题文案）
│       ├── infrastructure/  # 浏览器基础设施（IndexedDB、HTTP/mock 适配器、Canvas、音频/语音）
│       ├── stores/          # Pinia 状态管理
│       ├── components/      # 通用组件（AppHeader、QuizArenaPanel、ControlIconSvg 等）
│       ├── views/           # 路由页面（portal / subjects / math24 / puzzles / games / science / world / cosmos / me / archive / account）
│       └── styles/          # 设计 Token（tokens.css / theme.css）与全局样式
├── content/    # 共享题库、图鉴与内容源
├── mock/       # Pages / 本地 mock 适配器
├── shared/     # 前后端共享契约与工具类型
├── server/     # 自部署后端服务（家长账号与聚合同步）
└── admin/      # 管理后台前端
```

常用根命令：
- `pnpm run dev` / `pnpm run build` / `pnpm run typecheck`
- `pnpm test`（Vitest 单元 + harness）/ `pnpm run test:integration`（Playwright 集成）
- `pnpm run check:visual-tokens`（视觉 token 硬编码守卫）
- `pnpm run skills:sync`（将 `skills/` 发布到 `.agents/skills/` 与 `.claude/skills/`）

---

## 三、红线（任何任务不得违反）

1. **IndexedDB 版本绝不改**：`star24_cosmos_db` 固定 v4。新字段只能 additive，旧存档必须 normalize 升级，不得让老用户存档白屏或错位。
2. **24 点规则与计分不动**；现有题目题干/答案不改（呈现、交互、元数据、新题除外）。
3. **儿童不注册**：家长账号仅自部署 api 模式，Pages/mock 只有本地游客档案且永不联网；api 仅同步档案/学期计划/学习聚合（监护人同意后），单局进度只存本机；无广告、无内购、无社交分享；最小化收集，不收真名/学校/生日/手机号。
4. **移动端禁缩放、锁横移**：这是用户明确的产品决定（缩放误触后孩子找不到内容），不要以无障碍为由擅自放开。可读性靠字号分档承担。细节见 `skills/interaction`。
5. **错误不惩罚**：答错不扣命、不清零、不用红叉羞辱；庆祝克制，只在有意义的时刻出现；声音默认关，解题时静默。
6. **一切提示不遮操作区域**：提示不常现、可关闭、自动消失、点击穿透。细节见 `skills/interaction`。
7. **视觉 token**：颜色/字号/间距/圆角/阴影只走 `--ss-*` 与语义变量，禁止硬编码；`pnpm run check:visual-tokens` 必须绿。细节见 `skills/ui-theme` 与 `skills/apple-design`。
8. **触控目标 ≥44px、字号 ≥12px**（棋盘格等物理上限场景的取舍必须在 PR 描述写明）。
9. **减弱动效**：`prefers-reduced-motion` 与站内开关同等生效，动效降为 150ms 纯淡入，不直接删除全部反馈。
10. **题库与素材原创**：借鉴玩法模式可以，名称、文案、素材不得抄外部产品；天文/地理事实拿不准就不要写。
11. **全站介绍维度均衡**：全站级指南、简介与导航不得以 24 点代表整个平台，须按「数学思维 / 3D 互动科普 / 益智游戏 / 个人与家长端」综合维度呈现；具体单模块玩法留在各自页面内讲解。

---

## 四、工作流程

1. **先方案、后实施**：非琐碎功能或跨模块优化，先调研审计出方案（问题清单带证据、拆批、量化验收），用户批准后再逐批实施；不要擅自扩范围、不要跳过审批开新批次。琐碎文案/局部样式可直接改。
2. **一分支一 PR**：每项独立分支独立 PR，顺序合并；后一个 PR 从合入后的新 `main` 建分支。禁止直接推 `main`，禁止 force push（变基后用 `--force-with-lease` 且先确认远程 head）。
3. **CI 绿才合并**：本地先跑 `pnpm test`、`pnpm run build`、涉及样式跑 `pnpm run check:visual-tokens`、涉及用户流程跑 `pnpm run test:integration`；CI 红了先读失败原文——本项回归就修，已知基线抖动（见 `skills/architecture` 清单）重跑一次，不要无限重跑，不要合红 PR（用户当次明确指示除外，且不构成长期许可）。
4. **PR 标题**用 Conventional Commits 前缀（`feat/fix/docs/perf/refactor/test/chore/ci/build/style/revert`），CI 会校验；`ux:` 等自创前缀会被拒。改标题后需 close+reopen 才会以新标题触发 CI。
5. **PR 描述**含 Why 与 Verification（只写真实执行过的结果）；有可见界面变化必须附截图（桌面 + 390px 移动端），用 `gh pr edit --attach` 附图并读回核对图片数量；偏差与取舍写进描述。
6. **GitHub 写操作全走 `gh`**，不用连接器逐个确认。
7. 非琐碎功能按 `docs/specs-template/` 建 Spec（见 `skills/new-feature`）；bug 修复先写能复现的回归测试（见 `skills/bug-fix`）。

---

## 五、Skills 索引（按任务读取）

项目 skills 的权威源在仓库根 `skills/<name>/SKILL.md`，`pnpm run skills:sync` 会把它们链接发布到 `.agents/skills/` 与 `.claude/skills/`（两目录已 gitignore，不要手改、不要提交）。新增 skill 必须带 frontmatter `name` + `description`，目录名与 `name` 一致。

| Skill | 何时读 |
| --- | --- |
| [`skills/ui-theme`](skills/ui-theme/SKILL.md) | 改任何 `.vue/.css` 样式、主题、对比度与视觉 Token；去「AI 味」高光/chrome 分界 |
| [`skills/apple-design`](skills/apple-design/SKILL.md) | 按 Apple HIG 调整页面布局、分组间隔、无框大标题、搜索槽/分段控件、轻阴影与同心圆角 |
| [`skills/interaction`](skills/interaction/SKILL.md) | 改交互行为：手势、提示、引导、存档恢复、答题/游戏流程、反馈与庆祝 |
| [`skills/architecture`](skills/architecture/SKILL.md) | 改存储、题库、引擎、注册表、路由；新增游戏/模块；查 localStorage key、CI 抖动、测试教训 |
| [`skills/new-feature`](skills/new-feature/SKILL.md) | 开发非琐碎新功能或跨模块优化（Spec 流程） |
| [`skills/bug-fix`](skills/bug-fix/SKILL.md) | 修功能缺陷、存储异常、体验问题（先写回归测试） |
| [`skills/pr-description`](skills/pr-description/SKILL.md) | 写或更新 PR 标题与正文 |

跨界任务（如新游戏或页面重构）通常需要同时读 `ui-theme` + `apple-design` + `interaction` + `architecture`。

---

## 六、分层文档导航（按需深入）

| 文档 | 内容 |
| --- | --- |
| [`docs/architecture.md`](docs/architecture.md) | 应用分层边界、数据端口、路由计时器与测试架构 |
| [`docs/engineering/ux-principles.md`](docs/engineering/ux-principles.md) | 9 条产品体验准则与 20+ 条历史体验问题复盘表 |
| [`docs/engineering/harness.md`](docs/engineering/harness.md) | 需求契约（Spec）、Bug 治理、提交规则与测试分层 |
| [`docs/ui-theme/token-reference.md`](docs/ui-theme/token-reference.md) | 完整视觉 Token 清单与取值决策表 |
| [`docs/backend-operations.md`](docs/backend-operations.md) | 自部署后端（`packages/server`）运维说明 |
| [`docs/privacy-consent.md`](docs/privacy-consent.md) | 隐私最小化与监护人同意说明 |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | 开发者贡献指南与提交/测试命令 |

---

## 七、验收基线（移动端改动默认全查）

- 390×844 与 375×667：无横向溢出（`scrollWidth == innerWidth`、`scrollX == 0`），内容完整落在屏内。
- 可点元素 ≥44px、字号 ≥12px 且走 token；桌面 1280 不回归。
- 改前/改后同数据同视口截图对比贴 PR；量化数值（高度、宽度、间距、点击数）写进 PR 描述，不要凭感觉说「更好了」。
