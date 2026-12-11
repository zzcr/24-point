# 星芽探知馆 · StarSprout

面向小学生的**交互科普与趣味赛题平台**：玩 24 点练心算，逛 3D 地球与太阳系学生物、地理与天文，全部进度都保存在孩子自己的设备上。

👉 **线上体验：<https://zzcr.github.io/24-point/>**（手机与电脑浏览器都能打开，无需安装）

![探索首页](docs/assets/readme/01-homepage-hero-desktop.png)

![10 秒解题演示：选卡 → 融合 → 算出 24](docs/assets/readme/demo-solve-24.gif)

## 怎么玩（3 步）

1. **打开首页**，看看今天的推荐与每日目标。
2. **点「今日主推」进入 24 点**，选一个难度星球开始第一局。
3. **按新手引导算出 24**：选两张数字卡 → 选一个运算符 → 融合成一张新牌，重复直到只剩一张 24。

![新手引导第 1 步](docs/assets/readme/03-guide-step1.png)

算不出来时可以点**提示**（3 级分步提示，从“先算哪两张”到完整算式）；答完还能看**多解学习**，同一道题的其他算式。

![解题完成](docs/assets/readme/06-guide-done.png)

## 模块一览

| 模块 | 内容 |
| --- | --- |
| 🧮 **速算 24 点竞技场** | 上手 / 容易 / 中等 / 困难 / 专业 5 个难度；星际训练营（闯关 25 题、无限自由练）与银河速算赛（标准赛、3 分钟极限赛）；3 级分步提示、多解学习、真分数渲染、每日目标与连续打卡 |
| 🌍 **地球课堂** | 3D 地球昼夜与四季实验室：手势拖拽自转 / 公转、地轴倾角对比实验、中国 8 座代表城市定位；**48 道**地球天文赛题，答后可一键跳转 3D 时刻验证 |
| 🏔️ **世界之最** | 双轴拖拽 3D 地球仪 + 12 大世界之最实景图 + 从珠峰（+8,849 m）到马里亚纳海沟（−10,984 m）的垂直探险尺；**52 道**分级地理赛题，含训练营、限时速答与错题专攻 |
| 🌌 **宇宙科普馆** | 60fps 实时 3D 太阳系：八大行星运行、太阳光晕、地月系统、小行星带与行星光环，可点行星查看档案；深空百科（太阳系、银河系、黑洞、可观测宇宙）；**26 道**「宇宙之最」分级赛题 |
| 🎲 **益智游戏馆** | 2048、数独、华容道、记忆翻牌、数字华容道、颜色排序 6 款经典，随时来一局 |
| 💡 **思维动画馆** | 1~6 年级《举一反三》互动讲解，把奥数思路讲成动画 |
| 📓 **星芽成长档案** | 进度、战绩、错题复习与 8 枚成就勋章，都存在本机，可随时回顾 |

手机上同样完整可用：

![移动端首页](docs/assets/readme/02-homepage-hero-mobile.png)

![成长档案徽章墙](docs/assets/readme/03-archive-badge-wall.png)

## 给家长的话

- **纯本地，无账号**：不用注册、不用登录，没有任何数据上传到服务器。
- **无广告、无内购**：没有广告位，也没有付费内容，孩子不会在玩的过程中被打断或诱导消费。
- **数据只存在这台设备**：进度、战绩、错题与勋章都保存在浏览器本地 IndexedDB（`star24_cosmos_db` v4）里；换设备、清浏览器数据后看不到，请家长注意不要误删。
- **护眼模式**：顶部一键切换低蓝光豆沙绿暖色调与防闪烁动效；另有深色模式可选。
- **本地家长报告页**：[打卡与目标、错题掌握情况、各模块游玩分布与本周小结](https://zzcr.github.io/24-point/#/archive?tab=report)，全部本地聚合、不上传；也可以在首页点「家长报告」进入。

## 技术栈

- **Vue 3**（3.5）+ **Pinia 4** + **Vue Router 5**（Hash 路由）+ **TypeScript**
- **Vite 8** 构建，**Vitest** 单元测试 + **Playwright** 集成测试
- **IndexedDB（v4）** 本地持久化，数据库名 `star24_cosmos_db`
- 动画：**animejs**；网络请求：**ofetch**
- **PWA**：可添加到手机主屏幕，离线也能打开首页（见 `public/manifest.webmanifest` 与 `public/sw.js`）

## 本地开发

环境要求：**Node.js ≥ 22.20.0**、**pnpm 10.25.0**（仓库锁定 `pnpm-lock.yaml`，请用 pnpm 安装依赖）。

```bash
pnpm install                # 安装依赖、初始化 hooks、同步 skills
pnpm run dev                 # 启动开发服务器
pnpm test                    # 运行单元测试与 harness 测试
pnpm run test:integration    # 运行 Playwright 集成测试
pnpm run build               # TypeScript 类型检查 + 生产构建
```

## 工程文档

- 架构分层、测试架构与变更影响面：[docs/architecture.md](docs/architecture.md)
- 需求、bug、提交与 skill 治理规范：[docs/engineering/harness.md](docs/engineering/harness.md)
- 贡献指南：[CONTRIBUTING.md](CONTRIBUTING.md)
