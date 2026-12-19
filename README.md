# 星芽探知馆 · StarSprout

面向小学生的**交互科普与数学思维训练平台**：玩 24 点练心算，看思维动画学奥数思路，逛 3D 地球与太阳系学地理与天文，还有 12 款轻量益智小游戏。无广告、无内购。

👉 **线上体验：<https://zzcr.github.io/24-point/>**（手机与电脑浏览器都能打开，无需安装）

![探索首页](docs/assets/readme/01-homepage-hero-desktop.png)

![10 秒解题演示：选卡 → 融合 → 算出 24](docs/assets/readme/demo-solve-24.gif)

## 怎么玩（3 步）

1. **打开首页**，查看今日推荐、续玩入口与学习进度。
2. **点「速算 24 点」或任一模块**，选择难度或年级直接开练。
3. **24 点玩法**：选两张数字卡 → 选一个运算符 → 融合成一张新牌，重复直到只剩一张 24。

![新手引导第 1 步](docs/assets/readme/03-guide-step1.png)

算不出来时可以点**提示**（3 级分步提示，从“先算哪两张”到完整算式）；答完还能看**多解学习**，了解同一道题的其他算式。

![解题完成](docs/assets/readme/06-guide-done.png)

## 模块一览

| 模块                    | 内容                                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🧮 **速算 24 点竞技场** | 上手 / 容易 / 中等 / 困难 / 专业 5 个难度；星际训练营（闯关、无限自由练）与银河速算赛（标准赛、3 分钟极限赛）；3 级分步提示、多解学习、真分数渲染、每日目标与连续打卡 |
| 💡 **思维动画馆**       | 1~6 年级 **136 道原创例题 / 16 种题型**，每题配固定变式与随机参数变式；可交互可视化舞台 + 分步中文语音讲解                                                            |
| 🌍 **地球课堂**         | 3D 地球昼夜与四季实验室：手势拖拽自转/公转、地轴倾角对比实验、中国代表城市定位；**48 道**地球天文赛题，答后可一键跳转 3D 时刻验证                                     |
| 🏔️ **世界之最**         | 双轴拖拽 3D 地球仪 + 12 大世界之最实景图 + 珠峰到马里亚纳海沟垂直探险尺；**52 道**分级地理赛题                                                                        |
| 🌌 **宇宙科普馆**       | 60fps 实时 3D 太阳系（八大行星运行、地月系统、小行星带与行星光环）+ 深空百科；**48 道**「宇宙之最」分级赛题                                                           |
| 🎲 **益智游戏馆**       | **12 款**轻量益智游戏：2048、数独、华容道、记忆翻牌、数字华容道、颜色排序、星芽方块、彩虹连线、星芽三图消、数织涂画、星块下落、星芽消消乐（单局进度本地自动保存）     |
| 📓 **星芽成长档案**     | 进度、战绩、错题与收藏复习、学期计划、成就勋章与本地家长报告                                                                                                          |

手机上同样完整可用：

![移动端首页](docs/assets/readme/02-homepage-hero-mobile.png)

![成长档案徽章墙](docs/assets/readme/03-archive-badge-wall.png)

## 给家长的话

- **双模式运行，儿童不注册**：GitHub Pages 线上版为纯本地游客模式、永不联网上传；自部署 `api` 模式仅提供家长账号（需监护人同意，仅同步档案/学期计划/学习聚合，单局进度始终只存本机，不收集真名/学校/生日/手机号）。
- **无广告、无内购、错误不惩罚**：没有广告位和付费墙；答错不扣命、不用红叉羞辱，声音默认关闭。
- **数据本地存储**：进度、战绩、错题与勋章保存在浏览器本地 IndexedDB（`star24_cosmos_db` v4），请避免误清站点数据。
- **6 套界面主题**：在「我的 → 设置」中可切换星空深色（默认）、护眼浅色、苹果风、暖阳、薄荷、深海，并支持字号分档与减弱动效。
- **家长报告页**：[打卡与目标、错题掌握情况、各模块分布与本周小结](https://zzcr.github.io/24-point/#/archive?tab=report)，本地聚合呈现。

## 技术栈与仓库结构

pnpm monorepo（`packages/*`）：

- `packages/web`：**Vue 3** + **Pinia** + **Vue Router**（Hash 路由）+ **TypeScript** + **Vite** + **IndexedDB（v4）** + PWA
- `packages/content` / `packages/mock` / `packages/shared`：共享题库、本地 mock 适配与契约类型
- `packages/server` / `packages/admin`：自部署家长账号后端与管理后台
- 测试与质量守卫：**Vitest**（单元 + harness）+ **Playwright**（集成）+ `check:visual-tokens`

## 本地开发

环境要求：**Node.js ≥ 22.20.0**、**pnpm 10.25.0**（仓库锁定 `pnpm-lock.yaml`，仅使用 pnpm）。

```bash
pnpm install                     # 安装依赖、初始化 hooks、同步 skills
pnpm run dev                     # 启动主前端开发服务器（packages/web）
pnpm test                        # 运行单元测试与 harness 测试
pnpm run check:visual-tokens     # 校验视觉 token（禁止硬编码颜色/字号/间距）
pnpm run test:integration        # 运行 Playwright 集成测试
pnpm run build                   # TypeScript 类型检查 + 主前端生产构建
```

## 工程文档

- Agent 与开发者唯一总入口（架构地图、红线、工作流、Skills 索引）：[AGENTS.md](AGENTS.md)
- 架构分层与模块边界：[docs/architecture.md](docs/architecture.md)
- 产品体验准则与历史复盘：[docs/engineering/ux-principles.md](docs/engineering/ux-principles.md)
- 需求、bug、提交与 skill 治理规范：[docs/engineering/harness.md](docs/engineering/harness.md)
- 贡献指南：[CONTRIBUTING.md](CONTRIBUTING.md)
