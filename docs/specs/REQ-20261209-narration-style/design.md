# 设计：思维动画讲解语气风格

## 方案

继续使用浏览器 `SpeechSynthesis`。风格预设是纯数据（rate / pitch / 音色关键词 / 句间停顿），保存在 `UserSettings.narrationStyle`。朗读前用纯函数 `prepareNarrationText` 做口语化与分句，由 `Narrator` 按句排队并插入停顿。

## 模块边界

| 层       | 文件                                   | 职责                                 |
| -------- | -------------------------------------- | ------------------------------------ |
| 领域     | `src/core/game/narrationStyle.ts`      | 风格枚举、配置、文本预处理（可单测） |
| 基础设施 | `src/infrastructure/audio/narrator.ts` | 选声、排队朗读、试听                 |
| 应用     | `gameStore.updateSettings` / `init`    | 持久化并同步到 narrator              |
| UI       | `AppModals.vue`                        | 选项组 + 试听                        |

## 风险

本机中文音色因系统而异；童声关键词可能匹配失败，必须有中文声线回退。
