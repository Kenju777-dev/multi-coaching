# ==============================================
# SalesQuest Docker Build (pnpm monorepo)
# ==============================================

FROM node:20-slim AS base

# System dependencies for Prisma (openssl) and bcrypt (python3, make, g++)
RUN apt-get update && \
    apt-get install -y openssl python3 make g++ && \
    rm -rf /var/lib/apt/lists/*

# Enable pnpm via corepack
RUN corepack enable && corepack prepare pnpm@10.28.2 --activate

WORKDIR /app

# ----------------------------------------------
# Stage: deps - Install dependencies (cached)
# ----------------------------------------------
FROM base AS deps

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/db/package.json packages/db/
COPY packages/spec/package.json packages/spec/

# Use hoisted node_modules for Docker compatibility
# (pnpm's strict symlink isolation doesn't work well in Docker layers)
RUN echo "shamefully-hoist=true" > .npmrc
RUN pnpm install

# ----------------------------------------------
# Stage: builder - Build all packages
# ----------------------------------------------
FROM deps AS builder

# Next.js needs NEXT_PUBLIC_ vars at build time
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

# Copy all source code
COPY . .

# Restore .npmrc (overwritten by COPY)
RUN echo "shamefully-hoist=true" > .npmrc

# Generate Prisma client
RUN npx prisma generate --schema=packages/db/prisma/schema.prisma

# Build all packages (db -> spec -> api -> web)
RUN pnpm run build

# ----------------------------------------------
# Stage: api - API server
# ----------------------------------------------
FROM builder AS api

COPY docker/api-entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 3001

ENTRYPOINT ["/entrypoint.sh"]

# ----------------------------------------------
# Stage: web - Next.js frontend
# ----------------------------------------------
FROM builder AS web

EXPOSE 3000

CMD ["pnpm", "--filter", "@SalesQuest/web", "start"]

# ----------------------------------------------
# Stage: seed - Database seeder (one-off)
# ----------------------------------------------
FROM builder AS seed

CMD ["sh", "-c", "npx prisma db push --schema=packages/db/prisma/schema.prisma --skip-generate && npx tsx packages/db/src/seed.ts"]
