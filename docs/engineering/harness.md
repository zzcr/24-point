# Harness 工程架构

本仓库的 harness 由规范文档、需求与缺陷流程、项目 skills、第三方 skills、Git hooks、CI 和分层测试组成。目标是让 AI 与人类在同一套证据链下协作，而不是只依赖口头约定。

## 组成

| 组成           | 位置                                       | 作用                                            |
| -------------- | ------------------------------------------ | ----------------------------------------------- |
| 技术架构       | `docs/architecture.md`                     | 分层边界、运行时流程与测试架构                  |
| 开发与提交规则 | `CONTRIBUTING.md`                          | 分支、提交、验证与 PR 标准                      |
| 需求模板       | `docs/specs-template/requirements.md`      | 定义用户价值、契约、范围与验收标准              |
| 设计模板       | `docs/specs-template/design.md`            | 记录模块交互、关键取舍和风险                    |
| Issue 模板     | `.github/ISSUE_TEMPLATE`                   | 需求与 bug 的信息输入标准                       |
| 项目 skills    | `skills/`                                  | 新功能、bug 修复、PR 描述、主题样式的可复用流程 |
| 第三方 skills  | `skills-lock.json`                         | 锁定外部 skill 的来源、提交与哈希               |
| skill 同步     | `scripts/sync-agent-skills.mjs`            | 从权威源生成分发目录                            |
| 提交校验       | `.github/scripts/check-commit-subject.mjs` | 本地 commit 与 PR 标题统一 Conventional Commits |
| Git hooks      | `.husky`                                   | 暂存区格式化与提交标题检查                      |
| CI             | `.github/workflows/ci.yml`                 | 安装、同步、测试、构建、集成测试                |

## 开发工作流

1. 需求先进入 `docs/specs/REQ-YYYYMMDD-<slug>/requirements.md`，明确用户价值、输入输出契约、范围外和验收标准。
2. 涉及跨模块、存储、路由、新依赖或复杂状态流转时补 `design.md`。
3. 先写覆盖验收标准的测试，再写实现。可使用项目内 `new-feature` skill 与外部 `tdd` skill。
4. 修复 bug 时必须先写能复现缺陷的回归测试，再最小化修复；使用 `bug-fix` skill。
5. 提交前按影响面运行 `pnpm test`、`pnpm run test:integration`（涉及用户流程）和 `pnpm run build`。
6. PR 描述按模板说明 Why、Verification 与风险；使用 `pr-description` skill。

依赖统一使用 pnpm 和 `pnpm-lock.yaml`，不要提交 `package-lock.json`、`yarn.lock`、`bun.lock` 等其他包管理器锁文件。`skills/` 与 `skills-lock.json` 是版本纳管的权威源，其中 `skills-lock.json` 是第三方 skill 清单而非包管理器锁文件；`.agents/skills/` 和 `.claude/skills/` 是生成产物，直接修改会在下次同步时丢失。

## 需求与 Bug 管理

- 非琐碎需求必须引用 Spec，并把最终测试文件路径回填到 Spec 的验证表。
- bug 修复必须引用 Issue 或在 PR 描述中说明用户可感知的缺陷。
- 回归测试必须优先复现原失败行为，测试名描述“当 X 时应该 Y”。
- 无法自动化验证的 UI 问题需提供视口、操作步骤、截图或录屏，并说明为什么无法自动化。
- 体验类修复若形成通用规则，需要同步更新 `docs/engineering/ux-principles.md` 的体验复盘表，避免同类问题复发。

## 测试管理

| 命令                        | 范围                    | 使用时机                       |
| --------------------------- | ----------------------- | ------------------------------ |
| `pnpm test`                 | 单元测试与 harness 测试 | 每次代码提交                   |
| `pnpm run test:unit`        | 只跑 Vitest             | 定位单元逻辑问题               |
| `pnpm run test:integration` | Playwright 集成测试     | 用户流程、路由、渲染、存储集成 |
| `pnpm run test:all`         | 单元 + 集成             | 合并前完整验证                 |
| `pnpm run build`            | 类型检查 + 生产构建     | 每次提交                       |

单元测试关注确定性输入输出；集成测试只覆盖跨层用户流程，不重复断言纯函数细节。集成测试由 Playwright 启动或复用本地 Vite 服务，CI 中不依赖外部网络。

## Skill 治理

- 项目自有 skill 的唯一权威源是 `skills/`。
- `skills-lock.json` 是第三方 skill 的唯一声明；上游由 commit 与 computedHash 锁定。
- `.agents/skills/` 与 `.claude/skills/` 是生成产物，已加入 `.gitignore`，不得直接修改。
- 同步脚本在 CI 中不访问网络，只发布仓库内自有 skill；本地安装时才还原第三方 skill。
- 新增或更新第三方 skill 必须完整阅读 `SKILL.md`，并让 lockfile diff 进入代码评审。

## CI 门禁

`ci.yml` 在 PR 和 main push 上执行：

1. `pnpm install --frozen-lockfile`
2. `pnpm run skills:sync`
3. `pnpm test`
4. `pnpm run build`
5. `pnpm run test:integration`

Pages 部署工作流保持独立，只负责构建并发布 `dist`。

## Definition of Done

- 验收标准全部可追溯，对应测试已通过。
- 无未解释的测试跳过、类型错误或构建告警。
- 需求文档、架构文档、`AGENTS.md` 中的相关约定已同步。
- 手机端与桌面端的关键交互已验证。
- 提交标题符合 Conventional Commits，PR Verification 记录真实命令与结果。
