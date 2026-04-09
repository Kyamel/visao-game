FROM docker.io/library/node:22-bookworm-slim AS deps

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build

WORKDIR /app

COPY . .

ENV NODE_ENV=production
ENV DEPLOY_TARGET=node

RUN npm run build:node

FROM docker.io/library/node:22-bookworm-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV DEPLOY_TARGET=node
ENV HOST=0.0.0.0
ENV PORT=3000
ENV DATABASE_URL=file:/data/visao-game.db

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/build ./build
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/scripts/import-d1-dump.mjs ./scripts/import-d1-dump.mjs
COPY --from=build /app/scripts/migrate-node-db.mjs ./scripts/migrate-node-db.mjs
COPY --from=build /app/scripts/node-db-utils.mjs ./scripts/node-db-utils.mjs
COPY --from=build /app/ops/container/entrypoint.sh ./ops/container/entrypoint.sh

RUN chmod +x ./ops/container/entrypoint.sh && mkdir -p /data

EXPOSE 3000

CMD ["./ops/container/entrypoint.sh"]
