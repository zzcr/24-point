---
name: ui-theme
description: 新增或修改本仓库 .vue/.css 样式、页面、弹窗、设置页与主题时使用。规定统一 design token 的用法：颜色、字号、字重、间距、圆角只取 --ss-* 与语义变量，禁止硬编码。
---

# ui-theme：统一主题 Token 规范

样式取值对齐 `src/styles/tokens.css`（L1 色板 + L2 刻度）与 `src/styles/theme.css`（L3 语义变量）。完整变量清单与决策表见 [`docs/ui-theme/token-reference.md`](../../docs/ui-theme/token-reference.md)，需求契约见 [`docs/specs/REQ-20261207-theme-tokens/`](../../docs/specs/REQ-20261207-theme-tokens/)。

## 分层（只能向下引用一层）

| 层                                                                                | 文件                               | 谁可以引用                         |
| --------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------- |
| L1 色板 `--ss-color-*`                                                            | `src/styles/tokens.css`            | 仅 `theme.css`                     |
| L2 刻度（字号/间距/圆角/字重/阴影/动效/层级）                                     | `tokens.css`                       | 业务样式直接使用                   |
| L3 语义 `--text-* / bg-* / surface-* / border-* / accent-* / action-* / status-*` | `theme.css`（深空默认 + 护眼覆盖） | 业务样式直接使用（颜色只走这一层） |

## 取值决策

| 要表达的                       | 使用                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| 标题、正文                     | `var(--text-primary)`                                                              |
| 说明、辅助、占位               | `var(--text-secondary)`，更弱用 `var(--text-muted)`                                |
| 链接、选中强调                 | `var(--text-link)` / `var(--border-focus)` / `var(--accent-cyan)`                  |
| 页面底 / 卡片底                | `var(--bg-page)` / `var(--surface-card)`                                           |
| 玻璃面板 / 强化面板            | `var(--surface-glass)` / `var(--surface-glass-strong)`                             |
| hover / 凹陷底 / 选中底        | `var(--surface-hover)` / `var(--surface-sunken)` / `var(--surface-selected)`       |
| 分割线、描边                   | `var(--border-soft)`；强调 `var(--border-strong)`                                  |
| 主按钮                         | `--action-primary-bg(-hover/-active)` + `--action-primary-text`                    |
| 奖励按钮 / 次要按钮 / 危险操作 | `--action-gold-*` / `--action-secondary-*` / `--action-danger-*`                   |
| 成功 / 警告 / 危险 / 信息      | `--status-{success,warning,danger,info}-{text,bg,border,solid}`                    |
| 答题正误                       | `--feedback-correct-*` / `--feedback-wrong-*`                                      |
| 强调色                         | `--accent-{cyan,gold,emerald,purple,pink,orange,danger}`，弱底用 `--accent-*-soft` |
| 白字叠在品牌底上               | `var(--text-on-brand)`；反转文字 `var(--text-inverse)`                             |
| 遮罩 / 弹层 / Toast            | `--surface-backdrop` / `--surface-overlay` / `--surface-toast`                     |
| 滚动条                         | `--scrollbar-thumb` / `--scrollbar-thumb-hover`                                    |

## 规则

1. **颜色**：业务样式不写 hex / `rgb()` / `rgba()` 字面量，不直接引用 `--ss-color-*`。语义表里没有的先补 L3 变量（两套主题同时补，变量名集合保持一致），再使用。
2. **字号**：只用 `--ss-font-size-*` 刻度（9/11/12/13/14/15/16/18/20/24/32/40/48/56px），正文默认 14px（`--ss-font-size-base`）。禁止写 `13.5px`、`1.05rem` 等刻度外字号；流式标题可用 `clamp()`，端点仍取 token。
3. **字重**：只用 `--ss-weight-{regular,medium,semibold,bold,extrabold,black}`；行高用 `--ss-leading-*`。
4. **圆角**：只用 `--ss-radius-{2xs,xs,sm,md,lg,xl,2xl,3xl,pill}`（4/6/8/12/18/22/26/32/9999px）。
5. **间距**：`--ss-space-1` ~ `--ss-space-12`（4px 基准）；命中刻度的 padding / margin / gap 必须用 token，禁止新造一次性数值。
6. **阴影 / 动效 / 层级**：`--ss-shadow-*`、`--shadow-*`、`--ss-duration-*`、`--ss-easing-*`、`--ss-z-*`。弹窗 `z-index` 仍由 `useOverlayLayer` 动态管理。
7. **主题**：不在组件里写 `body.eye-care-mode` 或 `[data-theme]` 分支；主题差异只体现在 `theme.css` 的语义变量。`body.eye-care-mode` 仅作兼容保留。尤其禁止在 `<style scoped>` 中用 `:global(body.xxx)` 作祖先选择器：Vue 会把它编译成裸 `body.xxx`，污染全局 `body`。
8. **旧变量**：`--radius-*`、`--font-display/number`、`--shadow-flat*`、`--transition-*` 仅为兼容保留，新代码禁止使用。
9. **Vue 内联样式**：模板 `style` / `:style` 不得出现颜色字面量，统一使用 `--accent-*` / `--surface-*` 等语义变量。
10. **引用必须已定义**：禁止引用未定义变量，禁止写带硬编码值的 fallback（如 `var(--accent-gold, #f59e0b)`）。

## 缺 token 时

1. 对照 token-reference 确认现有变量无法表达。
2. 在 `theme.css` 深色与护眼块同时新增，命名沿用 `--<类别>-<语义>`；新刻度加到 `tokens.css` 的 L2 区块。
3. 同步更新 `docs/ui-theme/token-reference.md`。
4. 运行 `pnpm test`，确认 `src/__tests__/themeTokens.test.ts` 通过。

## 自检清单

- [ ] 新增样式没有 `#xxx` / `rgb(` / `rgba(` 字面量（仅 token 文件允许）
- [ ] 颜色只引用 L3 语义变量，未直接引用 `--ss-color-*`
- [ ] 字号、字重、圆角、精确间距均使用 `--ss-*` token
- [ ] 两套主题变量名集合一致，新增变量两套主题均已补齐
- [ ] 未在组件内写 `body.eye-care-mode` 分支或覆盖旧别名
- [ ] Vue 模板内联样式没有颜色字面量
- [ ] 深空与护眼模式下目测无硬编码残留
