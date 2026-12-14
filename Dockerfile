ARG NODE_VERSION=22-bookworm-slim

FROM node:${NODE_VERSION} AS stage1

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma

RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# stage 2
FROM node:${NODE_VERSION} AS stage2

WORKDIR /app

COPY --from=stage1 /app/node_modules ./node_modules

COPY . .
# Dummy DATABASE_URL so Prisma & Next.js can generate types & build
ENV DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy"

RUN corepack enable

RUN pnpm exec prisma generate

RUN pnpm run build

# stage 3
FROM node:${NODE_VERSION} AS stage3

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3140
ENV HOSTNAME=0.0.0.0

COPY --from=stage2 --chown=node:node /app/public ./public
COPY --from=stage2 --chown=node:node /app/.next/standalone ./
COPY --from=stage2 --chown=node:node /app/.next/static ./.next/static

# The employee sync (scripts/load-emp-master.mjs) runs in this container, started by ofelia
# (infrastructure/ofelia/config.ini, job "employee-master-sync"); it pipes into psql.
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client && rm -rf /var/lib/apt/lists/*
COPY --from=stage2 --chown=node:node /app/scripts ./scripts
COPY --from=stage2 --chown=node:node /app/db ./db
# scripts/create-user.mjs imports bcryptjs, which the standalone build bundles instead of shipping.
COPY --from=stage1 /app/node_modules/.pnpm/bcryptjs*/node_modules/bcryptjs ./node_modules/bcryptjs

USER node

EXPOSE 3140

CMD ["node", "server.js"]
