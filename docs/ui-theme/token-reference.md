# 主题 Token 参考手册

本手册是「星芽探知馆」样式取值的唯一查阅入口。所有 `.vue` / `.css` 的颜色、字号、字重、间距、圆角、阴影与动效都必须从这里列出的变量中取值。需求契约见 [REQ-20261207-theme-tokens](../specs/REQ-20261207-theme-tokens/requirements.md)，流程规范见项目 skill [ui-theme](../../.agents/skills/ui-theme/SKILL.md)。

## 1. 三层架构

| 层      | 文件                    | 变量前缀                                                                                       | 谁可以引用                           |
| ------- | ----------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------ |
| L1 色板 | `src/styles/tokens.css` | `--ss-color-*`                                                                                 | 仅 `theme.css`，业务样式禁止直接使用 |
| L2 刻度 | `src/styles/tokens.css` | `--ss-*`（字号、间距、圆角、字重、阴影、动效、层级）                                           | 业务样式直接使用                     |
| L3 语义 | `src/styles/theme.css`  | `--text-*`、`--bg-*`、`--surface-*`、`--border-*`、`--accent-*`、`--action-*`、`--status-*` 等 | 业务样式的唯一颜色来源               |

规则：

- L3 只能引用 L1/L2，不得在语义层写 hex / rgba 字面量；L2 也不得引用 L1 以外的颜色值。
- 两套基础主题（`cosmic` 深空、`eye-care` 护眼）必须定义完全相同的变量名集合，`themeTokens.test.ts` 会守护。
- 强调主题（`sunset` 暖阳、`mint` 薄荷、`ocean` 深海）只覆盖已有语义变量，不得新增变量名；新增主题只新增 `:root[data-theme='xxx']` 语义变量块，不在组件里写 `body.xxx` 或 `[data-theme]` 覆盖。
- `--radius-*`、`--font-*`、`--shadow-flat*`、`--transition-*` 等旧别名仅为兼容保留，新代码禁止使用。

## 2. 颜色语义决策表

配色参考 Duolingo、Khan Academy Kids、ABCmouse 等儿童教育产品的共同做法：一个高识别度主色承担品牌与主操作，少量辅助色只用于学科区分、奖励和状态，内容区保持低饱和中性底，避免每张卡片各自发明一种颜色。本工程对应为：深空蓝紫作为品牌底，青色作为主强调，金色只用于奖励与选中，翠绿/玫红只用于正误与危险，其余页面通过 `--surface-*` 中性层次区分，而不是新增色相。

| 要表达的                                   | 使用                                                                                      |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| 标题、正文                                 | `--text-primary`                                                                          |
| 说明、辅助、占位                           | `--text-secondary`；更弱一级用 `--text-muted`                                             |
| 禁用文字                                   | `--text-disabled`                                                                         |
| 链接、选中强调                             | `--text-link` / `--border-focus` / `--accent-cyan`                                        |
| 页面底 / 卡片底                            | `--bg-page` / `--surface-card`                                                            |
| 玻璃面板 / 强化面板                        | `--surface-glass` / `--surface-glass-strong`                                              |
| hover / 凹陷底 / 选中底                    | `--surface-hover` / `--surface-sunken` / `--surface-selected`                             |
| 选项卡（答题选项）                         | `--surface-option`、`--surface-option-hover`、`--surface-option-border`                   |
| 选中选项                                   | `--surface-option-active` + `--surface-option-active-border`                              |
| 分割线、描边                               | `--border-soft`；强调描边 `--border-strong`；聚焦描边 `--border-focus`                    |
| 主按钮                                     | `--action-primary-bg(-hover/-active)` + `--action-primary-text`                           |
| 奖励 / 金色按钮                            | `--action-gold-bg(-hover/-active)` + `--action-gold-text`                                 |
| 次要按钮                                   | `--action-secondary-*`                                                                    |
| 危险操作                                   | `--action-danger-*`                                                                       |
| 成功 / 警告 / 危险 / 信息                  | `--status-{success,warning,danger,info}-{text,bg,border,solid}`                           |
| 答题正误反馈                               | `--feedback-correct-*` / `--feedback-wrong-*`                                             |
| 强调色（青/金/翠绿/紫/粉/橙/危险）         | `--accent-{cyan,gold,emerald,purple,pink,orange,danger}`                                  |
| 强调色的弱底 / 亮色 / 深色                 | `--accent-*-soft` / `--accent-*-bright` / `--accent-*-deep`                               |
| 白字叠在品牌底上                           | `--text-on-brand`；反转文字 `--text-inverse`                                              |
| 数字卡小标签（槽位号 / 扑克 / 表达式）文字 | `--text-on-card-label`（深色底浅字、浅色底深字，随主题翻转）                              |
| 遮罩 / 弹层 / 提示 / Toast                 | `--surface-backdrop` / `--surface-overlay` / `--surface-tooltip` / `--surface-toast`      |
| 滚动条                                     | 滑块 `--scrollbar-thumb`，悬停 `--scrollbar-thumb-hover`                                  |
| 光晕                                       | `--glow-{cyan,gold,emerald,purple,pink,danger}`                                           |
| 首页五模块                                 | `--module-{math24,puzzles,science,world,cosmos}-{bg,accent}`                              |
| 思维动画工作台（深色=深空玻璃，浅色=纸面） | `--paper-*`                                                                               |
| 弹窗底 / 描边 / 内嵌底                     | `--surface-modal-sheet` / `--surface-modal-border` / `--surface-modal-inset(-strong)`     |
| 弹窗文字                                   | `--text-modal-primary` / `--text-modal-secondary` / `--text-modal-muted`                  |
| 弹窗选项与选中态                           | `--surface-modal-option(-hover/-border)` / `--surface-modal-option-active(-border/-text)` |
| 弹窗主按钮 / 金色按钮                      | `--action-modal-primary-*` / `--action-modal-gold-*`                                      |
| 弹窗主按钮强调混合比例                     | `--modal-action-mix(-hover/-active)` / `--modal-action-mix-base`                          |

业务需要新颜色时，先在语义层新增变量（深色与浅色基础主题同时补齐），命名沿用 `--<类别>-<语义>`，禁止把 L1 色板直接写进组件。

弹窗是独立的配色域：`.modal-card` 与 `.launch-modal-sheet` 会在自身作用域内把 `--text-*`、`--surface-*`、`--border-*`、`--action-*` 重映射到 `--*-modal-*`，因此弹窗内部继续使用通用语义变量即可自动获得统一的深海军蓝（深色主题）或纸色（浅色主题）外观，不需要为单个弹窗写专属颜色。

## 3. 字号、字重与行高

| Token                 | 值   | 典型用途                 |
| --------------------- | ---- | ------------------------ |
| `--ss-font-size-xs`   | 12px | 徽标、标签、计数（下限） |
| `--ss-font-size-sm`   | 13px | 辅助说明                 |
| `--ss-font-size-base` | 15px | 正文默认                 |
| `--ss-font-size-md`   | 15px | 题干/字幕语义档          |
| `--ss-font-size-lg`   | 17px | 小标题、按钮             |
| `--ss-font-size-xl`   | 18px | L1 得分、卡片标题        |
| `--ss-font-size-2xl`  | 20px | 区块标题                 |
| `--ss-font-size-3xl`  | 24px | 页面标题                 |
| `--ss-font-size-4xl`  | 32px | 大数字                   |
| `--ss-font-size-5xl`  | 40px | 舞台主数字               |
| `--ss-font-size-6xl`  | 48px | 展示型标题               |
| `--ss-font-size-7xl`  | 56px | 首页主标题               |

阶梯 12/13/15/17/20/24/32（2026-12-19 苹果字体统一）；3xs/2xs 为旧名别名（同 xs 12px）勿新用。禁止 rem/px 字号字面量。
字重使用 `--ss-weight-{regular,medium,semibold,bold,extrabold,black}`；行高只走四档 `--ss-leading-{none 1,tight 1.25,snug 1.45,relaxed 1.6}`，禁止行高数字字面量。响应式流式标题可以保留 `clamp()`，但端点仍取字号 token。

## 4. 间距与圆角

间距网格 8 为主、4 为辅、12 为紧凑档、2 为发丝档（`--ss-space-hairline`）：`--ss-space-1` ~ `--ss-space-12` 对应 4px ~ 48px，语义别名 `--ss-inset-page/card` 16、`--ss-inset-card-compact` 12、`--ss-gap-section` 16、`--ss-gap-row/inline` 8。padding、margin、gap 只用 token，新增行出现 >2px 间距字面量会被 visual-tokens 检查拦截（物理例外加 `visual-tokens-allow` 注释写明原因）。

| Token              | 值     | 典型用途                 |
| ------------------ | ------ | ------------------------ |
| `--ss-radius-sm`   | 8px    | 小按钮、输入框、内层元素 |
| `--ss-radius-md`   | 12px   | 面板、嵌套内卡           |
| `--ss-radius-lg`   | 18px   | 大卡片                   |
| `--ss-radius-2xl`  | 26px   | 抽屉、弹层               |
| `--ss-radius-pill` | 9999px | 胶囊、圆形按钮           |

圆角五档 8/12/18/26/pill（2026-12-19 苹果布局统一），嵌套同心（外 18 内 12）；2xs/xs/xl/3xl 与 `--radius-*` 为旧名别名勿新用。内距定式：页边距 16、卡片 16/紧凑 12、列表行 12×16、按钮横向 16/chips 12、组标题-卡片 gap 8、区块 gap 16。

## 5. 阴影、层级与动效

| 用途                   | Token                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| 扁平层次               | `--ss-shadow-flat` / `--ss-shadow-flat-hover`                                                 |
| 柔和阴影 / 玻璃 / 弹出 | `--ss-shadow-soft` / `--ss-shadow-glass` / `--ss-shadow-pop`                                  |
| 主题化阴影             | `--shadow-surface` / `--shadow-glass` / `--shadow-pop` / `--shadow-modal` / `--shadow-topbar` |
| 动效时长               | `--ss-duration-{fast,base,slow}`                                                              |
| 缓动                   | `--ss-easing-{standard,bounce,out}`                                                           |
| 静态层级               | `--ss-z-{canvas,app,header,dock,confetti,toast,flying-card,route-progress}`                   |

弹窗 `z-index` 不在静态 token 内，统一由 `useOverlayLayer` 按打开顺序动态管理。

## 6. 主题切换

- 主题入口集中在设置弹窗「界面主题」色板选择器：星空深色 / 护眼浅色 / 暖阳 / 薄荷 / 深海。
- 持久化字段为 `settings.themeId`；`settings.eyeCareMode` 仅作旧存档兼容，由 `normalizeUserSettings()` 在读取时补齐并保持同步。
- `applyThemeToDocument()` 同步维护 `html[data-theme]`、`body.eye-care-mode` 与 `color-scheme`；浅色主题（`eye-care` / `sunset` / `mint`）使用 `color-scheme: light` 并保留兼容类。
- 顶栏快捷按钮通过 `nextToggleTheme()` 在深色与浅色之间切换，完整主题列表只在设置弹窗中选择。
- `body.eye-care-mode` 仅作兼容保留，供尚未迁移的旧样式使用；新样式禁止依赖它。该类不得承载语义变量，否则会覆盖根节点上 `sunset` / `mint` 的强调主题取值。

## 7. 缺 token 时

1. 对照本手册确认现有语义变量无法表达。
2. 在 `theme.css` 的 `:root` 与浅色基础块（`:root[data-theme='eye-care'], :root[data-theme='sunset'], :root[data-theme='mint']`）同时新增，命名沿用 `--<类别>-<语义>`。
3. 如需新刻度，在 `tokens.css` 的 L2 区块新增，保持 4px 或既有字号序列。
4. 同步更新本手册。
5. 运行 `pnpm test`，确认 `themeTokens.test.ts` 通过。

## 8. 自检清单

- [ ] 新增样式没有 hex / `rgb()` / `rgba()` 字面量（仅 `tokens.css` / `theme.css` 允许）
- [ ] 颜色只引用 L3 语义变量，不直接引用 `--ss-color-*`
- [ ] 字号、字重、圆角、精确间距均使用 `--ss-*` token
- [ ] 深色与浅色基础主题变量名集合一致，新增变量两套基础主题均已补齐
- [ ] 强调主题只覆盖已有变量，未新增变量名
- [ ] 未在组件内写 `body.eye-care-mode` / `[data-theme]` 分支或覆盖旧别名
- [ ] Vue 模板内联 `style` 没有颜色字面量，改用 `--accent-*` / `--surface-*`
- [ ] 五套主题与弹窗在深色 / 浅色下目测协调、正文对比度达标
- [ ] `pnpm run check:visual-tokens` 通过（见第 10 节，CI 同样会跑）

## 9. 渐进迁移范围

当前已完成：全局样式（`base.css`、`layout.css`、`components.css`、`puzzles.css`）的颜色、字号、字重、圆角与精确间距，以及 Vue 模板内联颜色。

仍可渐进迁移：部分 Vue SFC `<style>` 中的页面专属色值与 SVG 插画色值。它们已有护眼覆盖或属于插画资产，不阻塞主题切换；后续改动这些文件时应顺手迁移到语义变量，不要新增硬编码。

## 10. 自动化检查（体验优化第 20 项①）

人工自查之外，`scripts/check-visual-tokens.mjs` 在 CI 里强制执行本约定：

- 只检查 PR diff 相对 `origin/main` 的**新增行**，不追溯历史遗留硬编码（审计时 `src/views` + `src/components` 有 325 处硬编码色值、330 处内联样式，见 `ux-upgrade-audit.md` 第 4.1 节），老代码逐批迁移，不阻塞新 PR。
- 检查范围：`src/**/*.vue` 与 `src/**/*.css` 的新增行；`.vue` 只查 `<style>` 块与模板内联 `style` 属性，模板其余部分不查（数据驱动的颜色如天体 `body.color`、SVG 插画色值不在此列）；`tokens.css` / `theme.css` 是 token 定义处，不查。
- 命中即失败：十六进制色值、`rgb()` / `rgba()` 字面量、`font-size:` 后跟 px / rem / em 数字。
- 本地运行：`pnpm run check:visual-tokens`（对比 `origin/main...HEAD`）；只想查已暂存的改动时用 `node scripts/check-visual-tokens.mjs --staged`；本地没有 `origin/main` 引用时脚本会跳过并提示，CI 上不会跳过。
- 确需例外时，在行尾加 `/* visual-tokens-allow: 原因 */`，并在 PR 描述里说明原因。
