FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY gateway ./gateway
RUN pnpm install --frozen-lockfile --filter gateway...
RUN pnpm --filter gateway build
RUN pnpm --filter gateway deploy --prod /out

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/gateway/dist ./dist
COPY --from=build /repo/gateway/package.json ./
USER node
CMD ["node", "dist/index.js"]
