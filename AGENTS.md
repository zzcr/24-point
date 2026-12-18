# AGENTS.md — 星芽探知馆 (StarSprout) Agent 入口

本文件是给 AI Agent 的**总入口**：先读这里，再按任务类型读对应 skill；项目详细开发与体验指南在 [`AGENT.md`](AGENT.md)（单数，历史文件，内容继续有效，不要删除或改名——多处文档与 skill 引用它）。

## 项目一句话

面向小学生的交互式科普与数学思维训练平台，双模式运行（Pages mock 本地游客、自部署 api 家长账号，无广告内购），部署在 GitHub Pages。模块：速算 24 点、思维动画馆（136 题 / 16 种题型）、地球课堂（48 题）、世界之最（52 题）、宇宙科普（48 题）、益智游戏馆（12 款游戏）、成长档案与家长报告。题量与模块数以代码为准，改动时同步更新本文与 `AGENT.md`。

技术栈：Vue 3（`<script setup lang="ts">`）+ TypeScript + Pinia + Vue Router（Hash History）+ Vite + Vitest + Playwright + IndexedDB。包管理只用 pnpm（`pnpm@10.25.0`，Node `>= 22.20.0`），禁止提交其他锁文件。

## 红线（任何任务不得违反）

1. **IndexedDB 版本绝不改**：`star24_cosmos_db` 固定 v4。新字段只能 additive，旧存档必须 normalize 升级，不得让老用户存档白屏或错位。
2. **24 点规则与计分不动**；现有题目题干/答案不改（呈现、交互、元数据、新题除外）。
3. **儿童不注册**：家长账号仅自部署 api 模式，Pages/mock 只有本地游客档案且永不联网；api 仅同步档案/学期计划/学习聚合（监护人同意后），单局进度只存本机；无广告、无内购、无社交分享；最小化收集，不收真名/学校/生日/手机号。
4. **移动端禁缩放、锁横移**：这是用户明确的产品决定（缩放误触后孩子找不到内容），不要以无障碍为由擅自放开。可读性靠字号分档承担。细节见 interaction skill。
5. **错误不惩罚**：答错不扣命、不清零、不用红叉羞辱；庆祝克制，只在有意义的时刻出现；声音默认关，解题时静默。
6. **一切提示不遮操作区域**：提示不常现、可关闭、自动消失、点击穿透。细节见 interaction skill。
7. **视觉 token**：颜色/字号/间距/圆角只走 `--ss-*` 与语义变量，禁止硬编码；`pnpm run check:visual-tokens` 必须绿。细节见 ui-theme skill。
8. **触控目标 ≥44px、字号 ≥12px**（棋盘格等物理上限场景的取舍必须在 PR 描述写明）。
9. **减弱动效**：`prefers-reduced-motion` 与站内开关同等生效，动效降为 150ms 纯淡入，不直接删除全部反馈。
10. **题库与素材原创**：借鉴玩法模式可以，名称、文案、素材不得抄外部产品；天文/地理事实拿不准就不要写。

## 工作流程

1. **先方案、后实施**：非琐碎功能或跨模块优化，先调研审计出方案（问题清单带证据、拆批、量化验收），用户批准后再逐批实施；不要擅自扩范围、不要跳过审批开新批次。琐碎文案/局部样式可直接改。
2. **一分支一 PR**：每项独立分支独立 PR，顺序合并；后一个 PR 从合入后的新 `main` 建分支。禁止直接推 `main`，禁止 force push（变基后用 `--force-with-lease` 且先确认远程 head）。
3. **CI 绿才合并**：本地先跑 `pnpm test`、`pnpm run build`、涉及用户流程时 `pnpm run test:integration`；CI 红了先读失败原文——本项回归就修，已知基线抖动（见 architecture skill 清单）重跑一次，不要无限重跑，不要合红 PR（用户当次明确指示除外，且不构成长期许可）。
4. **PR 标题**用 Conventional Commits 前缀（`feat/fix/docs/perf/refactor/test/chore/ci/build/style/revert`），CI 会校验；`ux:` 等自创前缀会被拒。改标题后需 close+reopen 才会以新标题触发 CI。
5. **PR 描述**含 Why 与 Verification（只写真实执行过的结果）；有可见界面变化必须附截图（桌面 + 390px 移动端），用 `gh pr edit --attach` 附图并读回核对图片数量；偏差与取舍写进描述。
6. **GitHub 写操作全走 `gh`**，不用连接器逐个确认。
7. 非琐碎功能按 `docs/specs-template/` 建 Spec（见 new-feature skill）；bug 修复先写能复现的回归测试（见 bug-fix skill）。

## Skills 索引（何时读哪个）

项目 skills 的权威源在仓库根 `skills/<name>/SKILL.md`，`pnpm run skills:sync` 会把它们链接发布到 `.agents/skills/` 与 `.claude/skills/`（两目录已 gitignore，不要手改、不要提交）。新增 skill 必须带 frontmatter `name` + `description`，目录名与 `name` 一致。

| Skill | 何时读 |
| --- | --- |
| [`skills/ui-theme`](skills/ui-theme/SKILL.md) | 改任何 `.vue/.css` 样式、页面、弹窗、主题；移动端密度、触控、字号、溢出验收；去「AI 味」高光/chrome 分界（unslop 适配版） |
| [`skills/interaction`](skills/interaction/SKILL.md) | 改交互行为：手势、提示、引导、存档恢复、答题/游戏流程、反馈与庆祝 |
| [`skills/architecture`](skills/architecture/SKILL.md) | 改存储、题库、引擎、注册表、路由；新增游戏/模块；查 localStorage key、CI 抖动、测试教训 |
| [`skills/new-feature`](skills/new-feature/SKILL.md) | 开发非琐碎新功能或跨模块优化（Spec 流程） |
| [`skills/bug-fix`](skills/bug-fix/SKILL.md) | 修功能缺陷、存储异常、体验问题（先写回归测试） |
| [`skills/pr-description`](skills/pr-description/SKILL.md) | 写或更新 PR 标题与正文 |

跨界任务（如新游戏）通常要同时读 ui-theme + interaction + architecture。

## 验收基线（移动端改动默认全查）

- 390×844 与 375×667：无横向溢出（`scrollWidth == innerWidth`、`scrollX == 0`），内容完整落在屏内。
- 可点元素 ≥44px、字号 ≥12px 且走 token；桌面 1280 不回归。
- 改前/改后同数据同视口截图对比贴 PR；量化数值（高度、宽度、点击数）写进 PR 描述，不要凭感觉说「更好了」。
