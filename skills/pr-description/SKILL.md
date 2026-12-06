---
name: pr-description
description: 为本仓库创建或更新 PR 标题和正文时使用；不用于代码审查或自动修复。
---

## 写法

1. 标题遵守 Conventional Commits，由 `.github/scripts/check-commit-subject.mjs` 校验。
2. 正文至少包含 `Why` 与 `Verification`，按 `.github/PULL_REQUEST_TEMPLATE.md` 组织。
3. `Why` 用 1-3 句说明问题、关键改动和结果；非琐碎新功能引用对应 `docs/specs/REQ-.../requirements.md`。
4. `Verification` 只写真实执行过的命令、结果和未验证项；bug 修复列出回归测试路径和关键用例名。
5. 有可见界面变化时附桌面与手机截图；3D 交互补充展开、折叠或全屏状态。
6. 更新已有 PR 时，用当前结论替换旧结论，不要逐轮追加修复过程。
