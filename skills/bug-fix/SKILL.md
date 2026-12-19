---
name: bug-fix
description: 修复本仓库功能缺陷、存储异常或用户可感知体验问题时使用；纯文档错字可直接修改。
---

## 流程

1. 先确定用户可感知的缺陷和触发路径，不要把修复目标写成实现细节。
2. 新增或修改一个会先失败的回归测试；核心逻辑放 `src/__tests__` 或 `tests/unit`，跨层流程放 `tests/integration`。测试名使用「当 X 时应该 Y」。
3. 只做修复根因所需的最小实现改动，不夹带无关重构或格式化。
4. 检查响应式对象入 IndexedDB 前是否已纯化、路由计时器是否启停、3D RAF/事件监听是否清理。
5. 跑相关测试，再按影响面跑 `npm test`、`npm run test:integration` 和 `npm run build`。
6. 无法自动化的视觉问题，记录视口、浏览器、操作步骤和截图，并在 PR Verification 中说明原因。

## 边界

如果缺陷涉及通用体验规则，修复后同步更新 `docs/engineering/ux-principles.md` 的体验复盘表，防止同类页面复发。
