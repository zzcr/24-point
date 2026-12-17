# 星芽探知馆 server 镜像：多阶段构建，非 root 运行
FROM node:24-alpine AS build
RUN corepack enable && corepack prepare pnpm@10.25.0 --activate
WORKDIR /repo
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/content/package.json packages/content/
COPY packages/mock/package.json packages/mock/
COPY apps/server/package.json apps/server/
COPY apps/admin/package.json apps/admin/
RUN pnpm install --frozen-lockfile --filter @starsprout/server... --ignore-scripts
COPY packages/shared packages/shared
COPY packages/content packages/content
COPY apps/server apps/server
# better-sqlite3 原生模块在镜像内构建
RUN pnpm rebuild better-sqlite3

FROM node:24-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /repo
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/packages ./packages
COPY --from=build /repo/apps/server ./apps/server
COPY --from=build /repo/package.json /repo/pnpm-workspace.yaml ./
ENV NODE_ENV=production PORT=3000 DATABASE_PATH=/data/starsprout.db
RUN mkdir -p /data && chown app:app /data
USER app
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:3000/api/health || exit 1
# tsx 是 apps/server 的依赖，bin 不在根 node_modules/.bin，直接走其 cli 入口
CMD ["node", "apps/server/node_modules/tsx/dist/cli.mjs", "apps/server/src/main.ts"]
