# Spec：统一使用 pnpm 管理依赖

## 元信息

- 状态：稳定
- 主责模块：`infrastructure`
- 关联 Issue/PR：#

## 背景

仓库当前同时存在 `package-lock.json` 与 `pnpm-lock.yaml`，文档、脚本与 CI 仍指向 npm。新协作者可能按不同入口安装依赖，导致依赖树不一致、锁文件互相覆盖，也让 `packageManager` 约定失效。

## 用户故事

```text
作为开发者，
我希望仓库只维护一份 pnpm 锁文件，并且所有文档、脚本和 CI 都使用 pnpm，
以便任何环境下安装和验证的依赖版本保持一致。
```

## 输入 / 输出契约

| 类型   | 内容                             | 说明                                    |
| ------ | -------------------------------- | --------------------------------------- |
| 输入   | `pnpm install`                   | 唯一允许的依赖安装入口                  |
| 输入   | `npm install`、`yarn install` 等 | `preinstall` 校验失败，并提示 pnpm 命令 |
| 输出   | 依赖锁文件                       | 仅保留 `pnpm-lock.yaml`                 |
| 副作用 | CI 与本地 hooks                  | 安装、测试、构建与 skill 同步均走 pnpm  |

## 边界与异常

- `skills-lock.json` 是第三方 skill 清单，不是包管理器锁文件，必须保留。
- CI 需要显式安装 `packageManager` 声明的 pnpm 版本，并使用 pnpm lock 缓存。
- 误用 npm、yarn、bun 或引入其他包管理器锁文件时，应给出可直接执行的修复命令。

## 范围外

- 不迁移依赖版本或新增运行时依赖。
- 不改变现有测试内容与构建产物。

## 验收标准

1. 当使用 pnpm 安装依赖时，仓库校验脚本应该通过。
2. 当使用 npm、yarn 或 bun 安装依赖时，仓库校验脚本应该失败，并提示 `pnpm install`。
3. 当仓库存在 `package-lock.json`、`yarn.lock` 或 `bun.lock` 时，校验脚本应该失败。
4. 当仓库只存在 `pnpm-lock.yaml` 时，校验脚本不应该把 `skills-lock.json` 误判为包管理器锁文件。
5. 文档、脚本、CI、部署流程与 Playwright WebServer 应该统一使用 pnpm，并声明唯一包管理器。

## 稳定性与输出验证

| 验证手段 | 文件路径                                       | 对应验收标准 |
| -------- | ---------------------------------------------- | ------------ |
| 单元测试 | `scripts/tests/verify-package-manager.test.ts` | AC1-AC4      |
| 命令验证 | `pnpm install --frozen-lockfile`               | AC1、AC3     |
| 文档检查 | README / AGENT / harness / CI                  | AC5          |

## 验证结果

| 时间       | 验证命令                                                                                               | 结果                                  |
| ---------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| 2026-12-06 | `pnpm vitest run scripts/tests/verify-package-manager.test.ts scripts/tests/sync-agent-skills.test.ts` | 通过，10 条用例                       |
| 2026-12-06 | `pnpm install --frozen-lockfile`                                                                       | 通过，`preinstall` 与 skills 同步正常 |
| 2026-12-06 | `pnpm test`                                                                                            | 通过，12 个文件、74 条用例            |
| 2026-12-06 | `pnpm run build`                                                                                       | 通过                                  |
| 2026-12-06 | `pnpm run test:integration`                                                                            | 通过，10 条用例                       |
| 2026-12-06 | `git diff --check`                                                                                     | 通过                                  |
