# 星芽探知馆 server 镜像：多阶段构建，非 root 运行
FROM node:24-alpine AS build
# better-sqlite3 原生模块编译工具（仅构建阶段，运行时镜像不带）
RUN apk add --no-cache python3 make g++
RUN corepack enable && corepack prepare pnpm@10.25.0 --activate
WORKDIR /repo
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/content/package.json packages/content/
COPY packages/mock/package.json packages/mock/
COPY packages/web/package.json packages/web/
COPY packages/server/package.json packages/server/
COPY packages/admin/package.json packages/admin/
RUN pnpm install --frozen-lockfile --filter @starsprout/server... --ignore-scripts
COPY packages/shared packages/shared
COPY packages/content packages/content
COPY packages/server packages/server
# better-sqlite3 原生模块在镜像内构建（--ignore-scripts 跳过了 install 脚本；
# 必须在 server 包内 rebuild，根目录 rebuild 找不到该依赖会静默跳过）
RUN pnpm --filter @starsprout/server rebuild better-sqlite3 \
  && node -e "require('/repo/packages/server/node_modules/better-sqlite3')(':memory:').close(); console.log('better-sqlite3 ok')"

FROM node:24-alpine
RUN addgroup -S app && adduser -S app -G app
WORKDIR /repo
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/packages/shared ./packages/shared
COPY --from=build /repo/packages/content ./packages/content
COPY --from=build /repo/packages/server ./packages/server
COPY --from=build /repo/package.json /repo/pnpm-workspace.yaml ./
ENV NODE_ENV=production PORT=3000 DATABASE_PATH=/data/starsprout.db
RUN mkdir -p /data && chown app:app /data
USER app
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:3000/api/health || exit 1
# tsx 是 packages/server 的依赖，bin 不在根 node_modules/.bin，直接走其 cli 入口
CMD ["node", "packages/server/node_modules/tsx/dist/cli.mjs", "packages/server/src/main.ts"]
