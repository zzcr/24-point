# 星芽探知馆服务后台运维文档

第一期：题库内容服务 + 管理后台。GitHub Pages 部署走 mock 打包题库、不依赖本服务；
自部署走真实后端，管理员在后台改题后前端刷新即见（内容版本递增）。

## 架构

- pnpm monorepo（统一位于 `packages/*`）：`packages/web`（主前端）、`packages/server`（Hono + Drizzle + SQLite）、`packages/admin`（管理后台）、
  `packages/shared`（Zod 契约）、`packages/content`（题库单一数据源）、`packages/mock`（浏览器内 mock）。
- 前端双模式：`VITE_DATA_MODE=mock`（Pages，永不联网）/ `api`（自部署拉 `/api/banks/:bank`，
  失败回退打包题库）。进度双模式都存本机 IndexedDB/localStorage，无儿童账号、无上报。

## 本地开发

```bash
pnpm install
# 生成管理员口令哈希（至少 12 位）
pnpm --filter @starsprout/server exec tsx src/hash-password.ts '你的强口令'
ADMIN_PASSWORD_HASH='<上一步输出>' SESSION_SECRET='<至少16位随机串>' \
  pnpm --filter @starsprout/server run dev
pnpm --filter @starsprout/admin run dev   # http://localhost:5174/admin/
VITE_DATA_MODE=api pnpm run dev           # 前端 api 模式（需代理或同源部署）
```

## 自部署（Docker Compose）

前置：一台装了 Docker 的服务器、域名解析到服务器（国内服务器需 ICP 备案）。

```bash
cp .env.example .env
# 编辑 .env：SITE_ADDRESS=你的域名、ADMIN_PASSWORD_HASH、SESSION_SECRET
docker compose up -d --build
curl https://你的域名/api/health
```

Caddy 自动申请 HTTPS 证书并同源托管：`/` 前端、`/admin` 管理后台、`/api/*` 反代 server。
首次启动 server 自动从 `packages/content` 种子导入 148 题（库非空不覆盖）。

## 备份与恢复

```bash
sh deploy/backup.sh ./backups        # VACUUM INTO 一致快照，保留最近 11 份
# 建议 crontab 每日执行，并把 backups 同步到对象存储/另一台机器
```

恢复演练：停服务 → 把快照拷回数据卷覆盖 `starsprout.db` → 起服务 → 查 `/api/health`
与 `/api/content/version`。至少手动演练一次再上线。

## 升级与回滚

```bash
git pull && docker compose up -d --build   # 升级（先跑一次 backup.sh）
```

回滚：切回旧代码 tag 重新 build，并按需恢复升级前快照。

## 安全基线

- 密钥只在服务器 `.env`，不进仓库；管理员口令只存 scrypt 哈希。
- 登录限流（同 IP 5 次失败锁 15 分钟）、会话 HttpOnly Cookie、改题全审计。
- 公开接口只读；管理接口全鉴权；未配置管理员时 admin 接口 503。

## 家长账号与同步（api 模式）

- 家长邮箱+密码注册，监护人同意版本 `2026-12-26-v2` 落库；每账号最多 3 个孩子档案（昵称+年级）。
- 会话 Cookie `starsprout_user_session`（HttpOnly，30 天，可撤销），与管理员会话隔离；登录限流 5 次失败锁 15 分钟。
- 同步接口 `GET/PUT /api/sync/:profileId` 只同步档案/学期计划/学习聚合，单局进度不上云；冲突 409 需先拉取。
- 找回密码首期管理员协助：核实邮箱后在数据库重置 `parent_accounts.password_hash`（用 server 的 hash-password 工具生成）并删除该账号全部 `user_sessions`。
- 删除账号级联删除档案、计划、聚合与会话；备份恢复后须复核删除请求是否被旧备份带回。
