# 设计：统一主题 Token 与多主题切换

## 模块交互

```mermaid
flowchart TB
  settings["math24.settings.themeId"]
  app["App.vue watchEffect"]
  store["useAppStore.syncVisualSettings"]
  theme["useTheme.applyThemeToDocument"]
  dom["html[data-theme] + body.eye-care-mode"]
  canvas["StarfieldCanvas / CosmicFxCanvas"]
  css["theme.css 语义变量"]
  ui["全局与组件样式"]

  settings --> app --> store
  store --> theme --> dom --> css --> ui
  store --> canvas
```

## 关键设计决策

| 决策点     | 选定方案                                                         | 备选方案             | 选择依据                                                          |
| ---------- | ---------------------------------------------------------------- | -------------------- | ----------------------------------------------------------------- |
| Token 分层 | L1 色板 `--ss-color-*`、L2 刻度 `--ss-*`、L3 语义变量            | 单层变量             | 与参考工程 robot-wxt 一致，色板不直接被业务引用，主题只覆盖语义层 |
| 主题标识   | `html[data-theme]` 为主，`body.eye-care-mode` 为兼容             | 只保留 body class    | `data-theme` 可同时驱动 `color-scheme` 与主题选择器，旧样式仍可用 |
| 旧变量     | 在 `theme.css` 保留兼容别名                                      | 一次性全量改名       | 降低 53 个文件的迁移风险，新增代码禁止使用旧别名                  |
| 设置入口   | 「界面主题」色板选择器                                           | 继续使用单个开关     | 五套主题可预览，底层写 `themeId` 并同步 `eyeCareMode` 兼容旧存档  |
| 弹窗配色   | 统一 `--surface-modal-*` / `--text-modal-*` / `--action-modal-*` | 每个弹窗单独配色     | 所有弹窗共享深海军蓝或纸色玻璃底，避免刺眼蓝色与风格漂移          |
| 迁移范围   | 全局样式的颜色、字号、字重、圆角、精确间距 + Vue 模板内联色      | 全量重写 8526 行 CSS | 先建立系统与防回归门禁，页面专属样式后续渐进迁移                  |

## 数据与状态

- `ThemeId = 'cosmic' | 'eye-care' | 'sunset' | 'mint' | 'ocean'`，持久化字段为 `settings.themeId`；`normalizeUserSettings()` 负责补齐旧存档并同步 `eyeCareMode`。
- `applyThemeToDocument(doc, theme)` 同时维护 `doc.documentElement.dataset.theme` 与 `body.eye-care-mode`，并按 `isLightTheme()` 设置 `color-scheme` 对应的原生控件外观。
- `syncVisualSettings` 继续负责 `reduced-motion` 与 Canvas 同步，主题应用集中在该入口，避免组件各自切换。

## Token 结构

1. **L1 色板**：深空、护眼纸色、墨绿文本、靛蓝、青、金、翠绿、紫、玫红、橙、危险红与 Slate 中性色阶，只允许 `theme.css` 引用。
2. **L2 刻度**：4px 基准间距、9~56px 字号、字重、行高、圆角、阴影、动效时长与缓动、静态 z-index。
3. **L3 语义**：文本、背景、边框、强调色、操作按钮、状态、答题反馈、光晕、舞台卡片、首页模块色与弹窗色板；深色与浅色基础主题必须定义同一组变量名，强调主题只覆盖已有变量。
4. **兼容别名**：`--radius-*`、`--shadow-*`、`--transition-*`、`--font-display/number`、`--bg-deep/mid/nebula` 等指向新 token，供未迁移文件使用。

## 已知约束与风险

- 全局样式已无硬编码颜色、字号、字重与圆角；部分 Vue SFC `<style>` 中的页面专属色值与 SVG 插画色值仍待渐进迁移，它们已有护眼覆盖或属于插画资产，不阻塞主题切换。
- 模板内联颜色已全部替换为语义变量；后续新增内联样式由测试守护，禁止回潮。
- 护眼模式原有 `background: ... !important` 会压过页面局部背景，改为由 `--bg-page-gradient` 驱动后需截图确认。
- 主题切换不重建 Canvas 实例，只调用已有 `setEyeCareMode`，需确认星空粒子在浅色背景下不过曝。

## 验证策略

| 风险                   | 验证方式                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 基础主题变量缺失       | 解析 `theme.css`，对比深色与浅色基础主题变量名集合                                                                       |
| 强调主题越界           | 断言 `sunset` / `mint` / `ocean` 只引用基础块已有变量名                                                                  |
| 业务样式引用未定义变量 | 扫描 `var(--...)` 与全部自定义属性定义                                                                                   |
| 全局样式硬编码回潮     | 断言 `base.css`、`layout.css`、`components.css`、`puzzles.css` 无 hex/rgb 字面量、无 px/rem 字号、无数字字重、无 px 圆角 |
| 模板内联颜色回潮       | 扫描全部 Vue 模板 `style` / `:style`，断言无 hex/rgba 字面量                                                             |
| 主题切换不同步         | fake document 单测 `data-theme` 与 body class                                                                            |
| 移动端布局回归         | Playwright 首页冒烟与 320px 截图                                                                                         |
