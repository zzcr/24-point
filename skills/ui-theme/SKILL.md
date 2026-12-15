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

## 移动端密度与布局（390/375 实测验收）

桌面布局原样压到窄屏是本项目反复踩过的坑（头部占首屏 1/3、卡片又高又空、整页 3.4 屏）。移动端（`≤640px`）单独收紧，不要只靠缩放：

- **头部紧凑**：标题降一档、副标题隐藏或截一行、面板 padding 收紧；正文尽早进入首屏（档案页头部曾 204px 占首屏 35%，收紧后约 104px）。
- **tab 栏单行**：多 tab 用等分 grid 一行排完（计数改小徽标不撑宽），禁止 flex-wrap 折成参差两行；pill 高 ≥44px。
- **卡片不双层嵌套**：面板 padding + section padding 叠加曾把内容宽吃到 298/390（76%）；移动端收紧双层 padding，内容宽占比目标 ≥85%（约 ≥330px @390）。
- **统计卡/数字卡收紧**：一个数字 + 一行标签的卡片不要 100px 高；指标行用 grid 排齐，不让最后一项被挤成孤行；整页高度要量化对比改前/改后。
- **空状态收敛**：无数据时只显示空态引导 + 必要块，其余折叠；禁止 6 个块全按 0 渲染出和有数据一样长的页面（曾空报告 2654px）。
- **零行折叠**：分布列表里全零的行折叠为一行小字，不稀释有效信息；占比等关键信息移动端不得直接 `display:none` 隐藏（曾与口径文案对不上），靠窄标签列腾位置。
- **文字不逐字折行**：pill/按钮内短文案加 `white-space: nowrap` 兜底并给足宽度（曾「家长报告」折成「家长报/告」）；独占一行的入口用整宽 grid 跨列。
- **主 CTA 进首屏**：核心按钮不得落在首屏外，必要时 footer 粘底（适配安全区）。
- 验收：390×844 与 375×667 无横向溢出（`scrollWidth == innerWidth`、`scrollX == 0`）、左右内容完整可见、桌面 1280 不回归；改前/改后同数据截图对比，高度/宽度数值写进 PR。

## 触控、字号与对比度

- 可点元素触控目标 **≥44px**（按钮、页签、chips、图标钮、滑块命中高、关闭钮全算）；逐页测量列数验收，不凭感觉。棋盘格受屏宽物理上限时（如数独 9×9 @390 约 41px、数织 10×10 约 31px）用扩大热区、拖涂连涂、分组线降低误触，并在 PR 描述写明取舍。
- 字号 **≥12px** 且只走 `--ss-font-size-*` token；禁止内联 `style="font-size: 1.2rem"` 等绕过 token 的写法（token 检查只查新增行，旧内联要顺手清）。正文默认 14px。
- 图标按钮加 12px 微文字标签（赛题/全屏/收起等），纯图标必须有 `aria-label` + `title`；未选中态文字对比度不低于 `--text-secondary`，正文对比度不低于 WCAG AA。
- 样式不写 `font-size` 字面量兜底（如 `var(--x, 14px)`），会触发 `pnpm run check:visual-tokens`。

## 动效与庆祝

- 动效只走 transform/opacity，时长/缓动取 `--ss-duration-*` / `--ss-easing-*`；减弱动效（系统 `prefers-reduced-motion` 与站内开关同等生效）降为 150ms 纯淡入，不直接删除全部反馈。
- 庆祝克制：只在有意义时刻（通关、集齐、新纪录），按表现分档强度；低分/失败不撒满屏纸屑，改温和鼓励。反馈即时：答对脉冲、答错轻抖动，错误不用红叉。
- 3D/canvas 动画离屏或切后台必须停绘（IntersectionObserver + `visibilitychange`），回来自动恢复不跳帧；骨架屏与模块相关（舞台形骨架），不给无关的通用骨架。

## 同排等高（同区域按钮一样大）

- 同一区域/同一排按钮**高度必须一致**（移动端统一 44px），宽度要么等分（grid 等分或 flex:1），要么图标钮全等宽 44×44；主 CTA 可独占一行，但高仍 44。
- 有意例外：游戏操作坞等高频操作区，宽度可按使用频率分级（最常用键接触面积最大、次常用收窄但仍 ≥44px，如星块下落左右移动约 77px、加速约 50px @390），高度仍须一致，PR 写明分级理由与量测。
- 禁止移动端反向压缩：不得用 `≤400px/≤780px` 规则把按钮压到 44 以下（曾顶栏压 28、专注页压 32，移动端比桌面还小）；头部高度靠收紧 padding/gap 吸收，预算：非专注顶栏 ≤60px、专注页顶栏 ≤112px。
- 禁止隐藏按钮文字后让高度塌陷（曾「换个数字」文字隐藏后 40×17px，同排 99×40px）；窄屏放不下就等分整宽或换行，不缩单个按钮。
- 进度段/细条类可点元素视觉可细（5px），但热区必须 ≥44px 高（伪元素画视觉段 + 按钮本体撑热区，负边距收回布局高度）。
- 验收：390/375 逐页量测同排按钮宽高写进 PR（参照 `tests/integration/header-unify.spec.ts`），不凭感觉。

## 去「AI 味」：高光留给内容，chrome 保持安静（unslop 适配版）

> 来源：本节规则提炼自 [heydamir/unslop](https://github.com/heydamir/unslop)（Damir Sokolovsky），许可证 [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/)；此处为针对本项目儿童星空主题的适配改写，非原文复制，未引入其 scripts。与本项目红线冲突处（触控 ≥44px、字号 ≥12px、错误不惩罚、移动端禁缩放等）一律以本项目为准——例如 unslop 的导航行高 32–36px、成人仪表盘中性灰表面、字重上限等建议在本项目**不适用**，不得照搬。

核心思想：**丰富度只放进一两个内容高光时刻，chrome（导航、顶栏、边框、标签、普通卡片、次要按钮）保持安静。** 深蓝星空是本项目的产品世界观（地球/宇宙模块的「世界」本身就是星空），不要把主题全砍成中性灰；要收敛的是无节制的渐变与发光堆叠（2026-12-13 实测全站 183 处 gradient、53 处发光类阴影），让高光真正成为高光。

### 高光 vs chrome 分界

| 区域 | 定位 | 视觉预算 |
| --- | --- | --- |
| 3D 舞台（地球/世界/宇宙）、通关/集齐庆祝、主 CTA、星芽吉祥物（签名细节） | 内容高光 | 可用渐变、发光、庆祝动效；每屏至多一两个 |
| 顶栏、导航、tab、chips、普通卡片、列表行、次要/幽灵按钮、表单、档案与报告 | chrome | 安静表面：语义 token 纯色底（`--surface-*`）、`--border-soft` 描边、无发光阴影、无渐变字 |

### 渐变与发光使用清单

- 渐变只用于：页面星空背景、3D 舞台氛围、主 CTA、庆祝层、吉祥物/奖牌等高光元素；普通卡片、列表、次要按钮、标签一律纯色 token 表面，不叠蓝紫渐变。
- 发光（glow 类 `box-shadow`、光晕 blob、色影）只用于高光元素且一屏至多一处主发光；chrome 元素禁用发光阴影，投影只用 `--ss-shadow-*` 中性档。
- 禁止渐变文字（`background-clip: text`）作标题/数字的常规手法；标题靠字重与字号层级区分。
- 新增渐变/发光前先自问：这是本屏的高光吗？不是就用安静表面。评审时数一数同屏渐变与发光处数，写进 PR 描述。

### 数字、圆角与强调色

- **数字等宽对齐**：分数、步数、计时、题数、统计数字一律 `font-variant-numeric: tabular-nums`，避免跳动与错位。已在 `src/styles/base.css` 的 `html, body` 一处声明继承全站，新组件不要再逐处重复声明，也不要用 `proportional-nums` 覆盖。
- **嵌套圆角**：内层圆角 = 外层圆角 − 内外间距，视觉上同心；用 `--ss-radius-*` 刻度就近取值（如外层 `lg` 18px、间距 6px 时内层取 `md` 12px），不要内外同值硬套。
- **一个强调色克制**：每屏一个主强调色承担选中/主操作，其余 `--accent-*` 只作模块性格色小面积点缀（图标、徽标、进度），不同时满屏多色发光；中性层级靠 `--text-primary/secondary/muted` 与 `--surface-*` 色阶拉开。
- 间距继续走 4px 基准 token（`--ss-space-*`），同类元素同尺寸（见「同排等高」）。

### 动效与文案

- **循环动效逐个甄别**：`infinite` 的 pulse/float/shimmer 只保留给真正需要吸引注意或表达状态的元素（如当前可操作提示、加载中）；纯装饰循环一律去掉或改为入场一次。新增循环动效必须在 PR 里说明理由，并遵守减弱动效降级（150ms 淡入）。2026-12-13 已全站甄别（20→15 处）：去掉难度卡星球漂浮、勋章墙浮动、反应堆流光/轨道环旋转、无引用死样式格子跳动；保留选中/锁定/可操作提示/等待/计时紧急/引导高亮/可投放目标/骨架加载/路由进度/先猜后看公转（内容）/星芽待机（签名细节，3.5s 轻漂浮）。
- 动效只解释状态变化（出现、完成、选中、位移），不为热闹而动；庆祝分档见「动效与庆祝」。
- 文案去 hype：不用营销腔与空泛形容词堆砌；儿童鼓励语（「排好啦！」等）是产品语气，保留但克制——一屏至多一处感叹号式庆祝文案，说明性文字不用感叹号。
- 图标用统一图标集/SVG，不用 emoji 当功能图标；星芽吉祥物是签名细节，可在欢迎/思考/庆祝/鼓励时刻出现，不作装饰滥用。

### CJK 排版

- 中文标题字重 600–700 正常（走 `--ss-weight-semibold/bold`），不要为了「轻」把中文标题压到 400；中文不用斜体（`font-style: italic` 禁用于中文，强调靠字重/颜色）。
- 中文正文行高 1.5–1.7（取 `--ss-leading-*` 对应档），长段落不要单倍行高挤压；`lang` 保持 `zh-CN` 以便浏览器选对字形与断行。
- 中英混排数字与单位之间留一致间距，数字走 tabular-nums（见上）。
