---
name: new-feature
description: 在本仓库开发非琐碎新功能或跨模块体验优化时使用；琐碎文案与局部样式调整不需要此流程。
---

## 流程

1. 先阅读 `AGENTS.md`、`docs/architecture.md` 与相关模块代码，确认已有交互和分层边界。
2. 创建 `docs/specs/REQ-YYYYMMDD-<slug>/requirements.md`，使用仓库模板写用户故事、输入输出契约、范围外和可测试的验收标准。
3. 涉及跨模块、存储、路由、新依赖或复杂状态流转时，再写同目录 `design.md`；单点改动可省略。
4. 先为验收标准补测试，再实现。核心逻辑测试放在 `src/__tests__` 或 `tests/unit`，跨层用户流程放在 `tests/integration`。
5. 完成后回填 requirements 的验证表，并同步更新 `AGENTS.md`、`docs/engineering/ux-principles.md` 或架构文档中已过期的约定。
6. 提交前按影响面运行 `npm test`、`npm run test:integration`（涉及用户流程时）和 `npm run build`。

## 本仓库约束

- 题库内容必须原创且儿童友好，沿用既有 TypeScript 类型和 ID 前缀，并更新题库数量与引用测试。
- UI 控件图标使用 `ControlIconSvg.vue` / `ModuleIconSvg.vue`；移动端遵守 `docs/engineering/ux-principles.md` 的 3D 舞台、Focus Mode 和安全区规范。
- IndexedDB 结构变更必须更新 `STORES`、`ensureStores` 和 `DB_VERSION`，不得绕过 `Star24Database`。
