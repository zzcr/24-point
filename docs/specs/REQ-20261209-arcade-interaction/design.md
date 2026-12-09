# 设计：益智游戏馆移动端交互与动画反馈

## 业界参考

| 产品 / 方案                                   | 可借鉴的做法                                                                          | 本项目的取舍                                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 原版 2048（Gabriele Cirulli）                 | 方块绝对定位，用 CSS transform 过渡滑动；新块与合并块分别播放 pop；滑动阈值约 30~50px | 采用同样的「稳定身份 + 位移过渡 + 合并弹跳」结构，阈值取 20px，更适合手机小棋盘          |
| Threes                                        | 数字块滑动与合并使用缓出曲线，合并瞬间有轻微放大                                      | 过渡使用 `--ss-easing-out`，合并弹跳使用 `--ss-easing-bounce`                            |
| Sudoku.com / Conceptis                        | 单行 9 个数字键，键高 44~56px，数字字号明显大于正文；笔记、擦除、提示保持独立按钮     | 数字键提升到 44~48px 高、18~20px 字号，保留单行布局与现有操作行                          |
| 华容道类 App                                  | 棋子支持拖动或滑动，松手后吸附到网格；非法移动抖动                                    | 保持单步规则，滑动方向即移动方向，用 `TransitionGroup` FLIP 做吸附动画                   |
| 手势库（`@use-gesture/vanilla`、interact.js） | 封装指针捕获、方向判定与惯性                                                          | 本项目只需单向滑动，原生 Pointer Events 足够，避免新增依赖；Hammer.js 已停止维护，不采用 |
| 动画库（anime.js、GSAP、Motion）              | 时间线编排复杂动画                                                                    | 仓库已有 anime.js，但本场景用 CSS transform / keyframes 更轻，且自动继承全局「减弱动画」 |

## 模块交互

```mermaid
flowchart TB
  view["Game2048Board / SudokuBoard / KlotskiBoard"]
  core["core/games 纯规则引擎"]
  css["CSS transform / keyframes"]
  view -->|"move2048 / moveKlotskiPiece"| core
  core -->|"board + transitions + spawn"| view
  view --> css
```

## 关键设计决策

| 决策点            | 选定方案                                                                    | 备选方案                 | 选择依据                                                    |
| ----------------- | --------------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------- |
| 2048 动画数据来源 | 引擎在 `move2048` 结果中返回 `transitions` 与 `spawn`，视图维护稳定 tile id | 视图对比前后棋盘猜测移动 | 合并时同一格会出现两个来源，猜测不可靠；引擎返回轨迹最准确  |
| 方块定位          | 绝对定位 + `transform: translate(calc(...))` 过渡                           | 重建 DOM 后播放 pop      | 保持元素身份才能产生连续位移过渡，且只对新块/合并块加动画类 |
| 手势实现          | 原生 Pointer Events + `setPointerCapture`                                   | 引入手势库               | 无需新增依赖，手势简单可控                                  |
| 华容道移动动画    | `TransitionGroup` FLIP                                                      | 手写 transform 计算      | 网格布局变化由 Vue 自动测量首末位置，代码量最小             |
| 触觉反馈          | `navigator.vibrate` 特性检测                                                | 第三方 haptics 库        | 仅合并与胜利触发，原生 API 足够                             |

## 数据与状态

- `Move2048Result` 新增 `transitions: TileTransition2048[]` 与 `spawn: { index, value } | null`；`board` 仍是规则与存档的唯一事实来源。
- 视图层 `tiles` 为渲染模型，包含 `id / value / row / col / phase`；`phase` 取 `idle | new | merged | ghost`。
- 合并时两块来源都移动到目标格，`removed` 的一块标记为 `ghost`，滑动结束后移除；存活块在滑动结束后写入合并值并播放弹跳。
- 快速连续移动时先结算上一轮待处理动画，保证 `tiles` 与 `state.board` 始终一致。
- 所有 `setTimeout` 在新局、组件卸载时清理。

## 已知约束与风险

- `calc()` 中使用乘法与 `var()` 组合定位方块，需在 Chrome / Safari / Firefox 现代版本验证。
- 320px 下 9 个数字键并排，单键宽度约 30px，宽度受物理限制，通过增加高度与字号提升可点性。
- 触觉反馈仅在支持 `navigator.vibrate` 的 Android Chrome 等环境生效，iOS Safari 静默忽略。

## 验证策略

| 风险                   | 验证方式                                            |
| ---------------------- | --------------------------------------------------- |
| 合并轨迹与生成位置正确 | Vitest 断言 `transitions` / `spawn`                 |
| 滑动手势可用           | Playwright 鼠标拖动模拟 Pointer 序列                |
| 数字键尺寸与窄屏布局   | Playwright 读取 `boundingBox` 与 `getComputedStyle` |
| 动画与主题一致         | 桌面 / 手机截图，深空与护眼主题目测                 |
