# 贡献指南

本仓库是 **pnpm monorepo**（`packages/{web,content,mock,shared,server,admin}`），统一使用 **pnpm** 管理依赖。请使用 Node `>= 22.20.0` 与仓库声明的 pnpm 版本（`pnpm@10.25.0`），只提交和更新 `pnpm-lock.yaml`，不要提交 `package-lock.json`、`yarn.lock`、`bun.lock` 等其他包管理器锁文件。

开发前请先阅读仓库唯一总入口 [AGENTS.md](AGENTS.md)。

## 本地准备

```bash
pnpm install
pnpm run skills:sync
```

`pnpm install` 会安装依赖并初始化 Git hooks；`skills:sync` 会把 `skills/` 中的项目自有 skill 发布到 `.agents/skills/` 与 `.claude/skills/`，并按 `skills-lock.json` 还原第三方 skill。这两个生成目录已忽略，不要直接修改。`skills-lock.json` 是第三方 skill 清单，不是包管理器锁文件。

## 需求与 Bug

- 非琐碎新功能先创建 `docs/specs/REQ-YYYYMMDD-<slug>/requirements.md`，按模板写清用户故事、输入输出契约、范围外和验收标准；涉及跨模块、存储、路由、新依赖或复杂状态流转时补 `design.md`。
- bug 修复优先关联 Issue；没有 Issue 时在 PR 描述中写清用户可感知的缺陷、复现步骤和根因。
- 回归测试必须先复现原失败行为，测试名使用「当 X 时应该 Y」。
- 无法自动化的视觉或交互问题，说明视口、浏览器、操作步骤，并提供截图或录屏。

## 提交规则

提交标题和 PR 标题使用同一份 Conventional Commits 规则：

```text
<type>[(scope)][!]: <description>
```

允许的 type：`build`、`chore`、`ci`、`docs`、`feat`、`fix`、`perf`、`refactor`、`revert`、`style`、`test`。常用 scope：`math24`、`puzzles`、`science`、`world`、`cosmos`、`games`、`archive`、`ui`、`storage`、`harness`。

本地 `commit-msg` hook 和 CI 使用 `.github/scripts/check-commit-subject.mjs` 做同一套校验。示例：

```text
feat(world): 优化移动端章节坞交互
fix(storage): 修复收藏记录无法写入的问题
docs(harness): 补充测试管理规范
```

## 测试与校验

```bash
pnpm test                        # Vitest：业务单元测试 + harness 测试
pnpm run test:unit               # 只运行主前端单元测试（packages/web）
pnpm run check:visual-tokens     # 视觉 token 守卫（禁止硬编码颜色/字号/间距）
pnpm run test:integration        # Playwright：真实浏览器冒烟与关键流程
pnpm run test:all                # 单元/harness + 集成
pnpm run build                   # vue-tsc 类型检查 + Vite 构建
pnpm run typecheck               # 全 monorepo 类型检查
```

提交前按影响面选择验证：核心逻辑和题库跑 `pnpm test`；涉及 `.vue`/`.css` 改动跑 `pnpm run check:visual-tokens`；路由、渲染、存储或用户流程追加集成测试并跑 `pnpm run test:integration`；每次代码提交都跑 `pnpm run build`。

## PR 要求

- 标题遵守 Conventional Commits，正文包含 Why 与 Verification。
- Verification 只写实际执行过的命令和结果，不要预填结论。
- bug 修复列出关键回归测试路径；新功能列出覆盖验收标准的测试。
- 有可见界面变化时提供桌面（1280px）与手机（390px）截图，并量化改前/改后对比；涉及 3D 页面时补充主要交互状态。
- 同步更新 [AGENTS.md](AGENTS.md)、[docs/architecture.md](docs/architecture.md)、[docs/engineering/ux-principles.md](docs/engineering/ux-principles.md) 或相关 Spec 中已经过期的内容。
