# 贡献指南

本仓库是单包 Vue 3 SPA，统一使用 **npm** 管理依赖。请使用 Node `>= 22.20.0`，不要同时提交或更新 `pnpm-lock.yaml`、`yarn.lock` 等其他锁文件。

## 本地准备

```bash
npm install
npm run skills:sync
```

`npm install` 会安装依赖并初始化 Git hooks；`skills:sync` 会把 `skills/` 中的项目自有 skill 发布到 `.agents/skills/` 与 `.claude/skills/`，并按 `skills-lock.json` 还原第三方 skill。这两个生成目录已忽略，不要直接修改。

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

允许的 type：`build`、`chore`、`ci`、`docs`、`feat`、`fix`、`perf`、`refactor`、`revert`、`style`、`test`。常用 scope：`math24`、`puzzles`、`science`、`world`、`cosmos`、`archive`、`ui`、`storage`、`harness`。

本地 `commit-msg` hook 和 CI 使用 `.github/scripts/check-commit-subject.mjs` 做同一套校验。示例：

```text
feat(world): 优化移动端章节坞交互
fix(storage): 修复收藏记录无法写入的问题
docs(harness): 补充测试管理规范
```

## 测试

```bash
npm test                         # Vitest：业务单元测试 + harness 测试
npm run test:unit               # 只运行业务单元测试
npm run test:integration        # Playwright：真实浏览器冒烟与关键流程
npm run test:all                # 单元/harness + 集成
npm run build                   # vue-tsc 类型检查 + Vite 构建
```

提交前按影响面选择验证：核心逻辑和题库跑 `npm test`；路由、渲染、存储或用户流程追加集成测试并跑 `npm run test:integration`；每次代码提交都跑 `npm run build`。

## PR 要求

- 标题遵守 Conventional Commits，正文包含 Why 与 Verification。
- Verification 只写实际执行过的命令和结果，不要预填结论。
- bug 修复列出关键回归测试路径；新功能列出覆盖验收标准的测试。
- 有可见界面变化时提供桌面与手机截图；涉及 3D 页面时补充主要交互状态。
- 同步更新 `AGENT.md`、`docs/architecture.md` 或相关 Spec 中已经过期的内容。
