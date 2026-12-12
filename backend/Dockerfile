FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY backend ./backend
RUN pnpm install --frozen-lockfile --filter backend...
RUN pnpm --filter backend build
RUN pnpm --filter backend deploy --prod /out

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/backend/dist ./dist
COPY --from=build /repo/backend/package.json ./
USER node
CMD ["node", "dist/index.js"]
