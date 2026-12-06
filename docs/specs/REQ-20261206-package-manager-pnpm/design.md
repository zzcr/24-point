# 设计：统一使用 pnpm 管理依赖

## 模块交互

```mermaid
flowchart TB
  developer["Developer"]
  pnpm["pnpm install"]
  preinstall["verify-package-manager.mjs"]
  lock["pnpm-lock.yaml"]
  hooks["Husky + skills sync"]
  ci["GitHub Actions"]

  developer --> pnpm --> preinstall --> hooks
  preinstall --> lock
  ci --> preinstall
  ci --> hooks
```

## 关键设计决策

| 决策点   | 选定方案                           | 备选方案          | 选择依据                       |
| -------- | ---------------------------------- | ----------------- | ------------------------------ |
| 管理器   | `packageManager: pnpm@10.25.0`     | 只写文档约定      | Corepack 与 CI 可执行同一版本  |
| 校验位置 | `preinstall`                       | 只依赖 CI         | 本地误安装能第一时间收到提示   |
| 识别方式 | `npm_config_user_agent` / execpath | 解析命令行参数    | 兼容 pnpm 直接调用与脚本内调用 |
| 锁文件   | 仅 `pnpm-lock.yaml`                | 同时保留 npm lock | 单一权威源，避免依赖树分叉     |

## 数据与状态

- `pnpm-lock.yaml` 是唯一包管理器锁文件。
- `skills-lock.json` 继续作为第三方 skill 的独立清单，不参与包管理器判断。
- `packageManager` 固定 pnpm 主版本为本地与 CI 声明的 `10.25.0`。

## 已知约束与风险

- pnpm 与 npm 的环境变量名称兼容，但必须显式识别 `npm_config_user_agent` 的 pnpm 前缀。
- CI 的 Node cache 依赖 pnpm lock，Playwright 浏览器缓存 key 也必须同步替换。
- 仓库历史上已提交过 npm lock；迁移后必须从 Git 索引删除，避免再次被 npm 更新。

## 验证策略

| 风险             | 验证方式                              |
| ---------------- | ------------------------------------- |
| 误用包管理器     | Vitest 驱动校验脚本的多种环境变量用例 |
| 锁文件混用       | 临时目录中的锁文件存在性用例          |
| CI 缓存与安装    | `pnpm install --frozen-lockfile`      |
| 文档与命令一致性 | `rg` 全局检查当前文档与工作流入口     |
