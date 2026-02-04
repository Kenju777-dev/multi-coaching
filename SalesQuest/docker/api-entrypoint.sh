#!/bin/sh
set -e

echo "=== SalesQuest API Startup ==="

# Run Prisma schema push (creates/updates tables)
echo "[1/3] Applying database schema..."
npx prisma db push --schema=packages/db/prisma/schema.prisma --skip-generate

# Run seed (idempotent - skips if data exists)
echo "[2/3] Seeding database..."
npx tsx packages/db/src/seed.ts || echo "Seed completed (or already seeded)"

# Start API server
echo "[3/3] Starting API server..."
exec node apps/api/dist/index.js
