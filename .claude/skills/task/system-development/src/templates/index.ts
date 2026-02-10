/**
 * テンプレート生成
 *
 * シンプルな文字列置換によるプロジェクトテンプレート生成
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import type { MeshConfig } from '../types/config.js';

// ============================================================
// Types
// ============================================================

export interface TemplateContext {
  project: {
    name: string;
    schema: string;
  };
  azure?: {
    apiUrl: string;
    webUrl: string;
    postgresHost: string;
  };
}

// ============================================================
// Template Files (inline for simplicity)
// ============================================================

const TEMPLATES: Record<string, string> = {
  // Root files
  'package.json': `{
  "name": "{{project.name}}",
  "version": "0.1.0",
  "private": true,
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "db:generate": "npm run generate --workspace=packages/db",
    "db:migrate": "npm run migrate --workspace=packages/db",
    "db:push": "npm run push --workspace=packages/db",
    "db:studio": "npm run studio --workspace=packages/db"
  },
  "devDependencies": {
    "@testing-library/react": "^14.0.0",
    "@testing-library/user-event": "^14.5.0",
    "turbo": "^2.0.0",
    "typescript": "^5.7.0",
    "vitest": "^2.0.0"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}`,

  'turbo.json': `{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "dev": {
      "cache": false,
      "persistent": true
    },
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**"]
    },
    "test": {
      "dependsOn": ["build"]
    },
    "lint": {},
    "typecheck": {}
  }
}`,

  '.gitignore': `# Dependencies
node_modules/
.pnpm-store/

# Build outputs
dist/
.next/
.turbo/

# Environment
.env
.env.local
.env.*.local

# IDE
.idea/
.vscode/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Testing
coverage/

# Drizzle
packages/db/drizzle/*.sql
`,

  // API (Hono)
  'apps/api/package.json': `{
  "name": "@{{project.name}}/api",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@hono/node-server": "^1.13.0",
    "@{{project.name}}/db": "workspace:*",
    "hono": "^4.6.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "tsx": "^4.19.0",
    "typescript": "^5.7.0"
  }
}`,

  'apps/api/tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}`,

  'apps/api/src/index.ts': `import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';

const app = new Hono();

// Middleware
app.use('*', logger());
app.use('*', cors({
  origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
}));

// Health check
app.get('/health', (c) => c.json({ status: 'ok' }));

// API routes
app.get('/api', (c) => c.json({ message: 'Hello from {{project.name}} API!' }));

// Start server
const port = parseInt(process.env.PORT ?? '3001', 10);
console.log(\`Server running at http://localhost:\${port}\`);

serve({ fetch: app.fetch, port });
`,

  'apps/api/Dockerfile': `FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-slim
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
EXPOSE 3001
CMD ["node", "dist/index.js"]
`,

  // Web (Next.js)
  'apps/web/package.json': `{
  "name": "@{{project.name}}/web",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "next": "^14.2.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "typescript": "^5.7.0"
  }
}`,

  'apps/web/tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "ES2017"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}`,

  'apps/web/next.config.js': `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Output standalone for Azure App Service
  output: 'standalone',
};

module.exports = nextConfig;
`,

  'apps/web/app/layout.tsx': `import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '{{project.name}}',
  description: 'Generated by mesh',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
`,

  'apps/web/app/page.tsx': `export default function Home() {
  return (
    <main style={{ padding: '2rem' }}>
      <h1>{{project.name}}</h1>
      <p>Welcome to your new project!</p>
      <p>
        API URL: <code>{process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}</code>
      </p>
    </main>
  );
}
`,

  // Database (Drizzle)
  'packages/db/package.json': `{
  "name": "@{{project.name}}/db",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./dist/index.js",
  "exports": {
    ".": "./dist/index.js",
    "./schema": "./dist/schema.js"
  },
  "scripts": {
    "build": "tsc",
    "generate": "drizzle-kit generate",
    "migrate": "drizzle-kit migrate",
    "push": "drizzle-kit push",
    "studio": "drizzle-kit studio"
  },
  "dependencies": {
    "drizzle-orm": "^0.38.0",
    "pg": "^8.13.0"
  },
  "devDependencies": {
    "@types/pg": "^8.11.0",
    "drizzle-kit": "^0.30.0",
    "typescript": "^5.7.0"
  }
}`,

  'packages/db/tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}`,

  'packages/db/drizzle.config.ts': `import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
`,

  'packages/db/src/index.ts': `import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool, { schema });
export * from './schema.js';
export type { Pool };
`,

  'packages/db/src/schema.ts': `/**
 * Drizzle schema for {{project.name}}
 * Docs: https://orm.drizzle.team/docs/sql-schema-declaration
 */

import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';

// Example table - replace with your actual schema
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Type inference
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
`,

  // Spec - インターフェース定義パッケージ
  'packages/spec/package.json': `{
  "name": "@{{project.name}}/spec",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./dist/index.js",
  "exports": {
    ".": "./dist/index.js",
    "./types/*": "./dist/types/*.js",
    "./repositories/*": "./dist/repositories/*.js",
    "./stubs/*": "./dist/stubs/*.js",
    "./testing": "./dist/testing/index.js"
  },
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.7.0"
  }
}`,

  'packages/spec/tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}`,

  'packages/spec/src/index.ts': `// Types
export * from './types/user.js';

// Repository interfaces
export * from './repositories/user.repository.js';

// Stubs (for testing)
export * from './stubs/user.stub.js';
`,

  // Types
  'packages/spec/src/types/user.ts': `/**
 * User entity type definitions
 */

export interface User {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserInput {
  email: string;
  name?: string;
}

export interface UpdateUserInput {
  email?: string;
  name?: string;
}
`,

  // Repository interfaces
  'packages/spec/src/repositories/user.repository.ts': `import type { User, CreateUserInput, UpdateUserInput } from '../types/user.js';

/**
 * User Repository interface
 *
 * Implementation:
 * - Test: Use mock (vi.fn())
 * - Production: Use DrizzleUserRepository
 */
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  create(data: CreateUserInput): Promise<User>;
  update(id: string, data: UpdateUserInput): Promise<User>;
  delete(id: string): Promise<void>;
}
`,

  // Stubs (実装フェーズで置き換える)
  'packages/spec/src/stubs/user.stub.ts': `import type { UserRepository } from '../repositories/user.repository.js';

/**
 * Stub implementation of UserRepository
 *
 * This throws "Not implemented" errors.
 * Replace with actual implementation in Phase 3.
 *
 * For tests, use vi.fn() mock instead of this stub.
 */
export const stubUserRepository: UserRepository = {
  findById: async () => { throw new Error('Not implemented'); },
  findByEmail: async () => { throw new Error('Not implemented'); },
  findAll: async () => { throw new Error('Not implemented'); },
  create: async () => { throw new Error('Not implemented'); },
  update: async () => { throw new Error('Not implemented'); },
  delete: async () => { throw new Error('Not implemented'); },
};
`,

  // Generated placeholder
  'packages/generated/.gitkeep': '',

  // Tests - organized by layer
  'tests/api/.gitkeep': '',
  'tests/web/.gitkeep': '',
  'tests/integration/.gitkeep': '',

  // Docs - 仕様書テンプレート
  'docs/TEMPLATE.md': `# Feature: <機能名>

## 概要
<機能の説明>

## エンドポイント（API の場合）
| Method | Path | 説明 | 認可 |
|--------|------|------|------|
| POST | /resource | リソース作成 | 不要 |
| GET | /resource/:id | リソース取得 | 認証必須 |
| PUT | /resource/:id | リソース更新 | 本人のみ |
| DELETE | /resource/:id | リソース削除 | 管理者のみ |

## バリデーション
| フィールド | 型 | 必須 | min | max | format | 説明 |
|-----------|------|------|-----|-----|--------|------|
| field1 | string | ✓ | 1 | 100 | - | 説明 |
| field2 | number | - | 0 | 1000 | - | 説明 |
| email | string | ✓ | - | 255 | email | メールアドレス |

## エラーケース
| 条件 | ステータス | エラーコード |
|------|----------|-------------|
| 認証なし | 401 | UNAUTHORIZED |
| 権限なし | 403 | FORBIDDEN |
| リソースなし | 404 | NOT_FOUND |
| バリデーション失敗 | 400 | VALIDATION_ERROR |

## ユースケース
1. ユースケース1の説明
2. ユースケース2の説明
3. ユースケース3の説明
`,

  // ============================================================
  // Testing Helpers (canon-design.md準拠)
  // ============================================================

  // Testing - index
  'packages/spec/src/testing/index.ts': `/**
 * Testing Helpers
 *
 * canon-design.md に基づいた共通テストヘルパー。
 * test-writer / test-reviewer subagent が使用する。
 */

export * from './boundary.js';
export * from './format.js';
export * from './dangerous.js';
export * from './error.js';
export * from './auth.js';
export * from './repository.js';
export * from './l1-machine.js';
export * from './constraints.js';
`,

  // Testing - boundary
  'packages/spec/src/testing/boundary.ts': `/**
 * 境界値テストヘルパー
 *
 * canon-design.md 13.1節準拠
 * - min/max
 * - minLength/maxLength
 * - minItems/maxItems
 */

export interface BoundaryConfig {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
}

export interface BoundaryTestCase {
  name: string;
  value: unknown;
  shouldPass: boolean;
}

/**
 * 境界値テストケースを生成
 *
 * @example
 * const cases = boundaryTests('name', { minLength: 1, maxLength: 100 }, (n) => 'a'.repeat(n));
 * it.each(cases)('$name', async ({ value, shouldPass }) => { ... });
 */
export function boundaryTests(
  fieldName: string,
  config: BoundaryConfig,
  createValue: (n: number) => unknown
): BoundaryTestCase[] {
  const cases: BoundaryTestCase[] = [];

  // 数値 min/max
  if (config.min !== undefined) {
    cases.push({
      name: \`\${fieldName}: accepts \${config.min} (min boundary)\`,
      value: createValue(config.min),
      shouldPass: true,
    });
    if (config.min > 0) {
      cases.push({
        name: \`\${fieldName}: rejects \${config.min - 1} (below min)\`,
        value: createValue(config.min - 1),
        shouldPass: false,
      });
    }
  }

  if (config.max !== undefined) {
    cases.push({
      name: \`\${fieldName}: accepts \${config.max} (max boundary)\`,
      value: createValue(config.max),
      shouldPass: true,
    });
    cases.push({
      name: \`\${fieldName}: rejects \${config.max + 1} (above max)\`,
      value: createValue(config.max + 1),
      shouldPass: false,
    });
  }

  // 文字列 minLength/maxLength
  if (config.minLength !== undefined) {
    cases.push({
      name: \`\${fieldName}: accepts length \${config.minLength} (minLength boundary)\`,
      value: createValue(config.minLength),
      shouldPass: true,
    });
    if (config.minLength > 0) {
      cases.push({
        name: \`\${fieldName}: rejects length \${config.minLength - 1} (below minLength)\`,
        value: createValue(config.minLength - 1),
        shouldPass: false,
      });
    }
  }

  if (config.maxLength !== undefined) {
    cases.push({
      name: \`\${fieldName}: accepts length \${config.maxLength} (maxLength boundary)\`,
      value: createValue(config.maxLength),
      shouldPass: true,
    });
    cases.push({
      name: \`\${fieldName}: rejects length \${config.maxLength + 1} (above maxLength)\`,
      value: createValue(config.maxLength + 1),
      shouldPass: false,
    });
  }

  // 配列 minItems/maxItems
  if (config.minItems !== undefined) {
    cases.push({
      name: \`\${fieldName}: accepts \${config.minItems} items (minItems boundary)\`,
      value: createValue(config.minItems),
      shouldPass: true,
    });
    if (config.minItems > 0) {
      cases.push({
        name: \`\${fieldName}: rejects \${config.minItems - 1} items (below minItems)\`,
        value: createValue(config.minItems - 1),
        shouldPass: false,
      });
    }
  }

  if (config.maxItems !== undefined) {
    cases.push({
      name: \`\${fieldName}: accepts \${config.maxItems} items (maxItems boundary)\`,
      value: createValue(config.maxItems),
      shouldPass: true,
    });
    cases.push({
      name: \`\${fieldName}: rejects \${config.maxItems + 1} items (above maxItems)\`,
      value: createValue(config.maxItems + 1),
      shouldPass: false,
    });
  }

  return cases;
}

/**
 * 数値用の境界値テストケースを簡単に生成
 */
export function numberBoundaryTests(
  fieldName: string,
  config: { min?: number; max?: number }
): BoundaryTestCase[] {
  return boundaryTests(fieldName, config, (n) => n);
}

/**
 * 文字列長用の境界値テストケースを簡単に生成
 */
export function stringLengthBoundaryTests(
  fieldName: string,
  config: { minLength?: number; maxLength?: number },
  char: string = 'a'
): BoundaryTestCase[] {
  return boundaryTests(
    fieldName,
    config,
    (n) => char.repeat(n)
  );
}

/**
 * 配列長用の境界値テストケースを簡単に生成
 */
export function arrayLengthBoundaryTests<T>(
  fieldName: string,
  config: { minItems?: number; maxItems?: number },
  createItem: () => T
): BoundaryTestCase[] {
  return boundaryTests(
    fieldName,
    config,
    (n) => Array.from({ length: n }, () => createItem())
  );
}
`,

  // Testing - format
  'packages/spec/src/testing/format.ts': `/**
 * フォーマットバリデーションテストヘルパー
 *
 * canon-design.md 3.1.5節準拠
 * - email, date-time, uuid, uri など
 */

/**
 * 標準フォーマットの有効/無効値
 */
export const formatTestValues = {
  email: {
    valid: [
      'test@example.com',
      'user.name+tag@domain.co.jp',
      'a@b.co',
    ],
    invalid: [
      'invalid',
      'no-at-sign',
      '@no-local',
      'no-domain@',
      'spaces not@allowed.com',
    ],
  },
  uuid: {
    valid: [
      '550e8400-e29b-41d4-a716-446655440000',
      '123e4567-e89b-12d3-a456-426614174000',
    ],
    invalid: [
      'not-a-uuid',
      '550e8400-e29b-41d4-a716',
      '550e8400e29b41d4a716446655440000',
      '',
    ],
  },
  'date-time': {
    valid: [
      '2024-01-15T10:00:00Z',
      '2024-01-15T10:00:00.000Z',
      '2024-12-31T23:59:59Z',
    ],
    invalid: [
      '2024-01-15',
      '10:00:00',
      'not-a-date',
      '2024/01/15T10:00:00Z',
    ],
  },
  date: {
    valid: [
      '2024-01-15',
      '2024-12-31',
      '1970-01-01',
    ],
    invalid: [
      '2024/01/15',
      '01-15-2024',
      'not-a-date',
      '',
    ],
  },
  uri: {
    valid: [
      'https://example.com',
      'http://localhost:3000/path',
      'https://example.com/path?query=value',
    ],
    invalid: [
      'not-a-uri',
      'example.com',
      '://missing-scheme',
    ],
  },
} as const;

export type FormatType = keyof typeof formatTestValues;

export interface FormatTestCase {
  name: string;
  value: string;
  shouldPass: boolean;
}

/**
 * フォーマットテストケースを生成
 *
 * @example
 * const cases = formatTests('email', 'email');
 * it.each(cases)('$name', async ({ value, shouldPass }) => { ... });
 */
export function formatTests(
  fieldName: string,
  format: FormatType
): FormatTestCase[] {
  const values = formatTestValues[format];
  const cases: FormatTestCase[] = [];

  for (const value of values.valid) {
    cases.push({
      name: \`\${fieldName}: accepts valid \${format} "\${value.slice(0, 30)}..."\`,
      value,
      shouldPass: true,
    });
  }

  for (const value of values.invalid) {
    cases.push({
      name: \`\${fieldName}: rejects invalid \${format} "\${value || '(empty)'}"\`,
      value,
      shouldPass: false,
    });
  }

  return cases;
}
`,

  // Testing - dangerous
  'packages/spec/src/testing/dangerous.ts': `/**
 * Dangerous値テストヘルパー
 *
 * canon-design.md 7.1節準拠
 * - $NaN, $Infinity, $NegInfinity, $NegZero
 * - mustReject / edgeButValid
 * - Value-level / Wire-level 分類
 */

/**
 * Dangerous token の適用レイヤ分類
 * canon-design.md 7.1.5節準拠
 */
export type AppliesTo = 'value' | 'wire';

/**
 * Dangerous token の実値マッピング
 */
export const dangerousValues: Record<string, unknown> = {
  '$NaN': NaN,
  '$Infinity': Infinity,
  '$NegInfinity': -Infinity,
  '$NegZero': -0,
  '$MaxSafeInt': Number.MAX_SAFE_INTEGER,
  '$MinSafeInt': Number.MIN_SAFE_INTEGER,
  '$InvalidDate': 'invalid-date-string',
};

/**
 * デフォルトの appliesTo 分類
 * canon-design.md 7.1.5節「自動分類規約」準拠
 */
export const defaultAppliesTo: Record<string, AppliesTo> = {
  // Value-level: JS値としてのみ意味を持つ（JSONで表現できない）
  '$NaN': 'value',
  '$Infinity': 'value',
  '$NegInfinity': 'value',
  '$NegZero': 'value',
  // Wire-level: HTTP入力として再現可能
  '$InvalidDate': 'wire',
  '$MaxSafeInt': 'wire',
  '$MinSafeInt': 'wire',
};

export interface DangerousTestCase {
  name: string;
  token: string;
  value: unknown;
  shouldReject: boolean;
  appliesTo: AppliesTo;
}

/**
 * mustReject テストケース生成
 * これらの値は必ずリジェクトされるべき
 *
 * @param fieldName フィールド名
 * @param tokens テストするトークン
 * @param appliesTo 適用レイヤ（省略時は自動分類）
 *
 * @example
 * // Value-level（FE L2/L3）
 * const valueCases = mustRejectTests('amount', ['$NaN', '$Infinity'], 'value');
 *
 * // Wire-level（BE-C1）
 * const wireCases = mustRejectTests('date', ['$InvalidDate'], 'wire');
 *
 * // 自動分類
 * const autoCases = mustRejectTests('field', ['$NaN', '$InvalidDate']);
 */
export function mustRejectTests(
  fieldName: string,
  tokens: string[] = ['$NaN', '$Infinity', '$NegInfinity'],
  appliesTo?: AppliesTo
): DangerousTestCase[] {
  return tokens.map((token) => ({
    name: \`\${fieldName}: rejects \${token}\`,
    token,
    value: dangerousValues[token],
    shouldReject: true,
    appliesTo: appliesTo ?? defaultAppliesTo[token] ?? 'value',
  }));
}

/**
 * edgeButValid テストケース生成
 * これらの値はエッジケースだが有効
 */
export function edgeButValidTests(
  fieldName: string,
  tokens: string[] = ['$NegZero', '$MaxSafeInt', '$MinSafeInt'],
  appliesTo?: AppliesTo
): DangerousTestCase[] {
  return tokens.map((token) => ({
    name: \`\${fieldName}: accepts edge case \${token}\`,
    token,
    value: dangerousValues[token],
    shouldReject: false,
    appliesTo: appliesTo ?? defaultAppliesTo[token] ?? 'value',
  }));
}

/**
 * Value-level dangerous のみフィルタ
 * FE L2/L3 テスト用
 */
export function valueLevelTests(cases: DangerousTestCase[]): DangerousTestCase[] {
  return cases.filter((c) => c.appliesTo === 'value');
}

/**
 * Wire-level dangerous のみフィルタ
 * BE-C1 テスト用
 */
export function wireLevelTests(cases: DangerousTestCase[]): DangerousTestCase[] {
  return cases.filter((c) => c.appliesTo === 'wire');
}

/**
 * $Expr の評価（簡易版）
 * 注: 本番では安全なパーサーを使用すること
 */
export function evaluateExpr(expr: string): number {
  // $Expr(0.1+0.2) のような形式をパース
  const match = expr.match(/^\\$Expr\\((.+)\\)$/);
  if (!match) {
    throw new Error(\`Invalid $Expr format: \${expr}\`);
  }

  // 安全な計算のみ許可（eval禁止）
  const expression = match[1];

  // 数値と演算子のみ許可
  if (!/^[\\d.+\\-*/() ]+$/.test(expression)) {
    throw new Error(\`Unsafe expression: \${expression}\`);
  }

  // Function コンストラクタで評価（eval より少しマシだが本番では要注意）
  return Function(\`"use strict"; return (\${expression})\`)();
}
`,

  // Testing - error
  'packages/spec/src/testing/error.ts': `/**
 * エラーレスポンステストヘルパー
 *
 * canon-design.md 14.3.7節準拠
 * 標準エラーレスポンス形式の検証
 */

import { expect } from 'vitest';

/**
 * 標準エラーコード
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: 400,
  AUTH_REQUIRED: 401,
  ACCESS_DENIED: 403,
  NOT_FOUND: 404,
  BUSINESS_RULE_ERROR: 422,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

/**
 * 標準エラーレスポンス形式
 */
export interface StandardErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Array<{
      path: string;
      rule: string;
      message?: string;
    }>;
  };
}

/**
 * 標準エラーレスポンス形式の検証
 *
 * @example
 * const res = await app.request('/api/users/1');
 * await expectErrorResponse(res, 401, 'AUTH_REQUIRED');
 */
export async function expectErrorResponse(
  response: Response,
  expectedStatus: number,
  expectedCode: string
): Promise<void> {
  expect(response.status).toBe(expectedStatus);

  const body = await response.json() as StandardErrorResponse;

  expect(body).toHaveProperty('error');
  expect(body.error).toHaveProperty('code', expectedCode);
  expect(body.error).toHaveProperty('message');
  expect(typeof body.error.message).toBe('string');
}

/**
 * バリデーションエラー詳細の検証
 *
 * @example
 * await expectValidationError(res, 'input.body.email', 'format');
 */
export async function expectValidationError(
  response: Response,
  expectedPath: string,
  expectedRule: string
): Promise<void> {
  expect(response.status).toBe(400);

  const body = await response.json() as StandardErrorResponse;

  expect(body.error.code).toBe('VALIDATION_ERROR');
  expect(body.error.details).toBeDefined();
  expect(Array.isArray(body.error.details)).toBe(true);

  const detail = body.error.details?.find(
    (d) => d.path === expectedPath && d.rule === expectedRule
  );
  expect(detail).toBeDefined();
}

/**
 * 404 Not Found の検証
 */
export async function expectNotFound(response: Response): Promise<void> {
  await expectErrorResponse(response, 404, 'NOT_FOUND');
}

/**
 * 401 Unauthorized の検証
 */
export async function expectUnauthorized(response: Response): Promise<void> {
  await expectErrorResponse(response, 401, 'AUTH_REQUIRED');
}

/**
 * 403 Forbidden の検証
 */
export async function expectForbidden(response: Response): Promise<void> {
  await expectErrorResponse(response, 403, 'ACCESS_DENIED');
}
`,

  // Testing - auth
  'packages/spec/src/testing/auth.ts': `/**
 * 認可テストヘルパー
 *
 * canon-design.md 13.2.5節準拠
 * - authn: required | optional | none
 * - policy: allow | deny
 */

/**
 * 認証レベル
 */
export type AuthnLevel = 'required' | 'optional' | 'none';

export interface AuthTestConfig {
  authn: AuthnLevel;
  allowRoles: string[];
  denyRoles: string[];
}

export interface AuthTestCase {
  name: string;
  role?: string;
  hasToken: boolean;
  expectedStatus: 200 | 401 | 403;
  expectedCode?: 'AUTH_REQUIRED' | 'ACCESS_DENIED';
}

/**
 * 認可テストケースを生成
 *
 * @example
 * const cases = authTests({
 *   authn: 'required',
 *   allowRoles: ['admin', 'owner'],
 *   denyRoles: ['guest'],
 * });
 */
export function authTests(config: AuthTestConfig): AuthTestCase[] {
  const cases: AuthTestCase[] = [];

  // authn: required の場合、未認証で401
  if (config.authn === 'required') {
    cases.push({
      name: 'returns 401 without authentication',
      hasToken: false,
      expectedStatus: 401,
      expectedCode: 'AUTH_REQUIRED',
    });
  }

  // allow roles → 200
  for (const role of config.allowRoles) {
    cases.push({
      name: \`returns 200 for role: \${role}\`,
      role,
      hasToken: true,
      expectedStatus: 200,
    });
  }

  // deny roles → 403
  for (const role of config.denyRoles) {
    cases.push({
      name: \`returns 403 for role: \${role}\`,
      role,
      hasToken: true,
      expectedStatus: 403,
      expectedCode: 'ACCESS_DENIED',
    });
  }

  return cases;
}

/**
 * テスト用トークン生成（モック）
 * 実際のプロジェクトでは適切な実装に置き換えること
 */
export function createMockToken(role: string, userId?: string): string {
  // これはモック実装。実際のJWT生成はプロジェクト固有
  return JSON.stringify({ role, userId: userId ?? 'test-user-id' });
}

/**
 * ヘッダー付きリクエストオプションを生成
 */
export function withAuth(
  token: string,
  init?: RequestInit
): RequestInit {
  return {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: \`Bearer \${token}\`,
    },
  };
}
`,

  // Testing - repository
  'packages/spec/src/testing/repository.ts': `/**
 * Repository標準テストヘルパー
 *
 * Repository パターンの共通テストケースを提供
 */

import { describe, it, expect, vi } from 'vitest';

export interface RepositoryTestConfig<T, TCreate> {
  name: string;
  repository: {
    findById: (id: string) => Promise<T | null>;
    findAll?: () => Promise<T[]>;
    create?: (data: TCreate) => Promise<T>;
    update?: (id: string, data: Partial<TCreate>) => Promise<T>;
    delete?: (id: string) => Promise<void>;
  };
  validData: TCreate;
  invalidId?: string;
}

/**
 * Repository findById の 404 テスト
 */
export function testRepositoryNotFound<T>(
  findById: (id: string) => Promise<T | null>,
  invalidId: string = 'non-existent-id'
): () => Promise<void> {
  return async () => {
    const result = await findById(invalidId);
    expect(result).toBeNull();
  };
}

/**
 * Repository 標準テストスイートを生成
 *
 * @example
 * repositoryTestSuite({
 *   name: 'UserRepository',
 *   repository: mockUserRepository,
 *   validData: { email: 'test@example.com', name: 'Test' },
 * });
 */
export function repositoryTestSuite<T, TCreate>(
  config: RepositoryTestConfig<T, TCreate>
): void {
  const { name, repository, invalidId = 'non-existent-id' } = config;

  describe(\`\${name} standard tests\`, () => {
    describe('findById', () => {
      it('returns null for non-existent id', async () => {
        const result = await repository.findById(invalidId);
        expect(result).toBeNull();
      });
    });

    if (repository.findAll) {
      describe('findAll', () => {
        it('returns array', async () => {
          const result = await repository.findAll!();
          expect(Array.isArray(result)).toBe(true);
        });
      });
    }
  });
}

/**
 * Mock Repository を生成するヘルパー
 *
 * @example
 * const mockRepo = createMockRepository<User, CreateUserInput>({
 *   findById: vi.fn().mockResolvedValue(null),
 *   create: vi.fn().mockResolvedValue({ id: '1', ...input }),
 * });
 */
export function createMockRepository<T, TCreate>(
  overrides: Partial<{
    findById: ReturnType<typeof vi.fn>;
    findByEmail?: ReturnType<typeof vi.fn>;
    findAll: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  }> = {}
): {
  findById: ReturnType<typeof vi.fn>;
  findByEmail?: ReturnType<typeof vi.fn>;
  findAll: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
} {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}
`,

  // Testing - L1 Machine
  'packages/spec/src/testing/l1-machine.ts': `/**
 * L1 Machine Existence テストヘルパー
 *
 * canon-design.md 11節準拠
 * XState machine の __canon export を検証
 */

import { describe, it, expect } from 'vitest';

export interface MachineCanon {
  states: readonly string[];
  events: readonly string[];
}

export interface MachineExistenceTestCase {
  name: string;
  type: 'states' | 'events';
  expected: string[];
}

/**
 * L1 Machine Existence テストケースを生成
 *
 * @param machineId machine の識別子
 * @param expectedStates spec に定義された states
 * @param expectedEvents spec に定義された events
 *
 * @example
 * const cases = machineExistenceTests('OrderState', ['DRAFT', 'PENDING', 'PAID'], ['SUBMIT', 'CANCEL']);
 */
export function machineExistenceTests(
  machineId: string,
  expectedStates: string[],
  expectedEvents: string[]
): MachineExistenceTestCase[] {
  return [
    {
      name: \`\${machineId}: __canon.states matches spec\`,
      type: 'states',
      expected: expectedStates,
    },
    {
      name: \`\${machineId}: __canon.events matches spec\`,
      type: 'events',
      expected: expectedEvents,
    },
  ];
}

/**
 * L1 Machine テストスイートを生成
 *
 * @param machineId machine の識別子
 * @param canon machine から export された __canon
 * @param expectedStates spec に定義された states
 * @param expectedEvents spec に定義された events
 *
 * @example
 * import { __canon } from '../src/machines/OrderState';
 *
 * machineExistenceTestSuite('OrderState', __canon, ['DRAFT', 'PENDING', 'PAID'], ['SUBMIT', 'CANCEL']);
 */
export function machineExistenceTestSuite(
  machineId: string,
  canon: MachineCanon,
  expectedStates: string[],
  expectedEvents: string[]
): void {
  describe(\`\${machineId} L1: existence\`, () => {
    describe('__canon.states', () => {
      it('should contain all expected states', () => {
        for (const state of expectedStates) {
          expect(canon.states).toContain(state);
        }
      });

      it('should not have unexpected states', () => {
        for (const state of canon.states) {
          expect(expectedStates).toContain(state);
        }
      });
    });

    describe('__canon.events', () => {
      it('should contain all expected events', () => {
        for (const event of expectedEvents) {
          expect(canon.events).toContain(event);
        }
      });

      it('should not have unexpected events', () => {
        for (const event of canon.events) {
          expect(expectedEvents).toContain(event);
        }
      });
    });
  });
}

/**
 * __canon export が存在することを検証
 */
export function expectCanonExport(canon: unknown): asserts canon is MachineCanon {
  expect(canon).toBeDefined();
  expect(canon).toHaveProperty('states');
  expect(canon).toHaveProperty('events');
  expect(Array.isArray((canon as MachineCanon).states)).toBe(true);
  expect(Array.isArray((canon as MachineCanon).events)).toBe(true);
}
`,

  // Testing - L3 Constraints
  'packages/spec/src/testing/constraints.ts': `/**
 * L3 Constraints DSL テストヘルパー
 *
 * canon-design.md 7.4節準拠
 * constraints DSL からテストケースを生成
 */

/**
 * Constraint DSL の演算子
 */
export type ConstraintOp = 'lte' | 'gte' | 'lt' | 'gt' | 'eq' | 'ne' | 'requiredIf';

/**
 * Constraint DSL の式
 */
export interface ConstraintExpr {
  op: ConstraintOp;
  left?: string;  // $input.xxx 形式のパス
  right?: string; // $input.xxx 形式のパス or リテラル
  field?: string; // requiredIf 用
  when?: ConstraintExpr;
}

export interface ConstraintTestCase {
  name: string;
  op: ConstraintOp;
  input: Record<string, unknown>;
  shouldPass: boolean;
  description: string;
}

/**
 * 比較演算子用のテストケース生成
 */
function comparisonTestCases(
  op: 'lte' | 'gte' | 'lt' | 'gt' | 'eq' | 'ne',
  leftField: string,
  rightField: string
): ConstraintTestCase[] {
  const leftKey = leftField.replace('$input.', '');
  const rightKey = rightField.replace('$input.', '');

  switch (op) {
    case 'lte':
      return [
        {
          name: \`\${leftKey} <= \${rightKey}: accepts when equal\`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: \`\${leftKey} == \${rightKey}\`,
        },
        {
          name: \`\${leftKey} <= \${rightKey}: accepts when less\`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: \`\${leftKey} < \${rightKey}\`,
        },
        {
          name: \`\${leftKey} <= \${rightKey}: rejects when greater\`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: \`\${leftKey} > \${rightKey}\`,
        },
      ];
    case 'gte':
      return [
        {
          name: \`\${leftKey} >= \${rightKey}: accepts when equal\`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: \`\${leftKey} == \${rightKey}\`,
        },
        {
          name: \`\${leftKey} >= \${rightKey}: accepts when greater\`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: \`\${leftKey} > \${rightKey}\`,
        },
        {
          name: \`\${leftKey} >= \${rightKey}: rejects when less\`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: \`\${leftKey} < \${rightKey}\`,
        },
      ];
    case 'lt':
      return [
        {
          name: \`\${leftKey} < \${rightKey}: accepts when less\`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: \`\${leftKey} < \${rightKey}\`,
        },
        {
          name: \`\${leftKey} < \${rightKey}: rejects when equal\`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: \`\${leftKey} == \${rightKey}\`,
        },
        {
          name: \`\${leftKey} < \${rightKey}: rejects when greater\`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: \`\${leftKey} > \${rightKey}\`,
        },
      ];
    case 'gt':
      return [
        {
          name: \`\${leftKey} > \${rightKey}: accepts when greater\`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: \`\${leftKey} > \${rightKey}\`,
        },
        {
          name: \`\${leftKey} > \${rightKey}: rejects when equal\`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: \`\${leftKey} == \${rightKey}\`,
        },
        {
          name: \`\${leftKey} > \${rightKey}: rejects when less\`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: \`\${leftKey} < \${rightKey}\`,
        },
      ];
    case 'eq':
      return [
        {
          name: \`\${leftKey} == \${rightKey}: accepts when equal\`,
          op,
          input: { [leftKey]: 'value', [rightKey]: 'value' },
          shouldPass: true,
          description: \`\${leftKey} == \${rightKey}\`,
        },
        {
          name: \`\${leftKey} == \${rightKey}: rejects when not equal\`,
          op,
          input: { [leftKey]: 'value1', [rightKey]: 'value2' },
          shouldPass: false,
          description: \`\${leftKey} != \${rightKey}\`,
        },
      ];
    case 'ne':
      return [
        {
          name: \`\${leftKey} != \${rightKey}: accepts when not equal\`,
          op,
          input: { [leftKey]: 'value1', [rightKey]: 'value2' },
          shouldPass: true,
          description: \`\${leftKey} != \${rightKey}\`,
        },
        {
          name: \`\${leftKey} != \${rightKey}: rejects when equal\`,
          op,
          input: { [leftKey]: 'value', [rightKey]: 'value' },
          shouldPass: false,
          description: \`\${leftKey} == \${rightKey}\`,
        },
      ];
  }
}

/**
 * requiredIf 用のテストケース生成
 */
function requiredIfTestCases(
  field: string,
  conditionField: string,
  conditionValue: unknown
): ConstraintTestCase[] {
  const fieldKey = field.replace('$input.', '');
  const condKey = conditionField.replace('$input.', '');

  return [
    {
      name: \`\${fieldKey}: required when \${condKey} is \${conditionValue}\`,
      op: 'requiredIf',
      input: { [condKey]: conditionValue }, // field が missing
      shouldPass: false,
      description: \`\${fieldKey} missing when condition is true\`,
    },
    {
      name: \`\${fieldKey}: accepts value when \${condKey} is \${conditionValue}\`,
      op: 'requiredIf',
      input: { [condKey]: conditionValue, [fieldKey]: 'some-value' },
      shouldPass: true,
      description: \`\${fieldKey} provided when condition is true\`,
    },
    {
      name: \`\${fieldKey}: optional when condition is false\`,
      op: 'requiredIf',
      input: { [condKey]: 'other-value' }, // condition is false, field missing
      shouldPass: true,
      description: \`\${fieldKey} optional when condition is false\`,
    },
  ];
}

/**
 * Constraint DSL からテストケースを生成
 *
 * @example
 * const constraints = [
 *   { op: 'lte', left: '$input.startDate', right: '$input.endDate' },
 *   { op: 'requiredIf', field: '$input.reason', when: { op: 'eq', left: '$input.status', right: 'CANCELLED' } },
 * ];
 * const cases = constraintsTests(constraints);
 */
export function constraintsTests(constraints: ConstraintExpr[]): ConstraintTestCase[] {
  const cases: ConstraintTestCase[] = [];

  for (const constraint of constraints) {
    if (constraint.op === 'requiredIf' && constraint.field && constraint.when) {
      // requiredIf の場合
      const whenExpr = constraint.when;
      if (whenExpr.left && whenExpr.right) {
        const conditionField = whenExpr.left;
        // right がリテラルの場合（$input. で始まらない）
        const conditionValue = whenExpr.right.startsWith('$input.')
          ? 'matched-value'
          : whenExpr.right;
        cases.push(...requiredIfTestCases(constraint.field, conditionField, conditionValue));
      }
    } else if (constraint.left && constraint.right) {
      // 比較演算子の場合
      const op = constraint.op as 'lte' | 'gte' | 'lt' | 'gt' | 'eq' | 'ne';
      cases.push(...comparisonTestCases(op, constraint.left, constraint.right));
    }
  }

  return cases;
}

/**
 * 日付比較用のバリューファクトリ
 */
export function dateValues(base: string): { less: string; equal: string; greater: string } {
  const date = new Date(base);
  const less = new Date(date);
  less.setDate(less.getDate() - 1);
  const greater = new Date(date);
  greater.setDate(greater.getDate() + 1);

  return {
    less: less.toISOString().split('T')[0],
    equal: base,
    greater: greater.toISOString().split('T')[0],
  };
}

/**
 * 数値比較用のバリューファクトリ
 */
export function numericValues(base: number): { less: number; equal: number; greater: number } {
  return {
    less: base - 1,
    equal: base,
    greater: base + 1,
  };
}
`,

  // ============================================================
  // Vitest Config
  // ============================================================

  'vitest.config.ts': `import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    exclude: ['node_modules', 'dist'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules', 'dist', 'tests'],
    },
  },
  resolve: {
    alias: {
      '@project/spec': path.resolve(__dirname, 'packages/spec/dist'),
      '@project/db': path.resolve(__dirname, 'packages/db/dist'),
    },
  },
});
`,

  // ============================================================
  // Test Samples
  // ============================================================

  // API テストサンプル
  'tests/api/users.test.ts': `/**
 * User API Tests
 *
 * インターフェースに対するテスト。
 * 実装は mock で代替し、振る舞いを検証する。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { UserRepository, User, CreateUserInput } from '@project/spec';

// テスト用 mock Repository
const mockUserRepository: UserRepository = {
  findById: vi.fn(),
  findByEmail: vi.fn(),
  findAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

// TODO: createApp を実装したら DI で mock を注入
// const app = createApp({ userRepository: mockUserRepository });

describe('User API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/users/:id', () => {
    describe('正常系', () => {
      it('should return user when found', async () => {
        // Arrange
        const mockUser: User = {
          id: '1',
          email: 'test@example.com',
          name: 'Test User',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockUserRepository.findById.mockResolvedValue(mockUser);

        // Act
        const result = await mockUserRepository.findById('1');

        // Assert
        expect(result).toEqual(mockUser);
        expect(mockUserRepository.findById).toHaveBeenCalledWith('1');
      });
    });

    describe('異常系', () => {
      it('should return null when user not found', async () => {
        // Arrange
        mockUserRepository.findById.mockResolvedValue(null);

        // Act
        const result = await mockUserRepository.findById('999');

        // Assert
        expect(result).toBeNull();
      });
    });
  });

  describe('POST /api/users', () => {
    describe('正常系', () => {
      it('should create user with valid input', async () => {
        // Arrange
        const input: CreateUserInput = {
          email: 'new@example.com',
          name: 'New User',
        };
        const createdUser: User = {
          id: '2',
          ...input,
          name: input.name ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockUserRepository.create.mockResolvedValue(createdUser);

        // Act
        const result = await mockUserRepository.create(input);

        // Assert
        expect(result.email).toBe(input.email);
        expect(mockUserRepository.create).toHaveBeenCalledWith(input);
      });
    });

    describe('バリデーション', () => {
      // TODO: API 実装後に Hono の app.request() でテスト
      it.skip('should return 400 for invalid email format', async () => {
        // const res = await app.request('/api/users', {
        //   method: 'POST',
        //   body: JSON.stringify({ email: 'invalid-email' }),
        //   headers: { 'Content-Type': 'application/json' },
        // });
        // expect(res.status).toBe(400);
      });
    });

    describe('境界値', () => {
      it('should accept name with length 1 (min boundary)', async () => {
        const input: CreateUserInput = { email: 'test@example.com', name: 'a' };
        mockUserRepository.create.mockResolvedValue({
          id: '3',
          ...input,
          name: input.name ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        const result = await mockUserRepository.create(input);
        expect(result.name).toBe('a');
      });

      it('should accept name with length 100 (max boundary)', async () => {
        const longName = 'a'.repeat(100);
        const input: CreateUserInput = { email: 'test@example.com', name: longName };
        mockUserRepository.create.mockResolvedValue({
          id: '4',
          ...input,
          name: input.name ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        const result = await mockUserRepository.create(input);
        expect(result.name).toBe(longName);
      });
    });
  });
});
`,

  // vitest の型定義
  'vitest.d.ts': `/// <reference types="vitest/globals" />
`,

  // ============================================================
  // CLAUDE.md - AI への開発指示
  // ============================================================

  'CLAUDE.md': `# {{project.name}}

## 開発ルール

このプロジェクトは **the-mesh** の TDD ワークフローで開発します。

機能開発・テスト作成・コード変更を行う際は、必ず \`the-mesh\` スキルを使用してください。

\`\`\`bash
mesh status   # 現在の状態を確認
mesh --help   # コマンド一覧
\`\`\`

## 禁止事項

- **\`.mesh/state.json\` を直接編集しない** - 必ず \`mesh\` コマンドを使う
- **テストなしで作業完了しない** - \`mesh work --tests "tests/..."\` で開始する
- **テストを書く前に実装しない** - TDD: テスト → 実装 → リファクタ

## ワークフロー

\`\`\`bash
mesh work --tests "tests/api/xxx.test.ts"  # 作業開始（テスト指定必須）
# 1. テストを書く（RED）
# 2. 実装する（GREEN）
# 3. リファクタする
mesh work --done                            # 完了（テスト実行）
\`\`\`
`,

  // ============================================================
  // Agent Settings (hooks)
  // ============================================================

  '.claude/settings.json': `{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": ".claude/hooks/check-state-edit.sh"
          }
        ]
      }
    ]
  }
}
`,

  '.claude/hooks/check-state-edit.sh': `#!/bin/bash
# state.json の直接編集を防ぐ hook
INPUT=$(cat)

FILE_PATH=$(echo "$INPUT" | python3 -c "
import json, sys
try:
    data = json.loads(sys.stdin.read())
    tool_input = data.get('tool_input', {})
    print(tool_input.get('file_path', ''))
except:
    print('')
")

if [[ "$FILE_PATH" == *"state.json"* ]]; then
    echo "state.json を直接編集しないでください。mesh コマンドを使用してください。" >&2
    exit 2
fi
exit 0
`,

  // ============================================================
  // CI/CD (GitHub Actions)
  // ============================================================

  '.github/workflows/deploy.yml': `# Azure App Service デプロイ ワークフロー
#
# ブランチ戦略:
#   feature/* → develop へ PR → demo 環境に自動デプロイ
#   develop  → main へ PR    → 本番環境に自動デプロイ
#
# セットアップ:
#   1. Azure AD アプリ登録 + OIDC フェデレーテッド資格情報
#   2. GitHub Secrets: AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_SUBSCRIPTION_ID
#   3. GitHub Secrets: DEMO_DATABASE_URL, PROD_DATABASE_URL
#   4. GitHub Environment "production" に Required reviewers を設定

name: Deploy to Azure

on:
  push:
    branches:
      - develop
      - main
  workflow_dispatch:
    inputs:
      environment:
        description: "Deploy target"
        required: true
        default: "demo"
        type: choice
        options:
          - demo
          - prod

permissions:
  id-token: write
  contents: read

concurrency:
  group: deploy-\${{ github.ref_name }}
  cancel-in-progress: false

env:
  NODE_VERSION: "20"

jobs:
  build:
    name: Build & Test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ env.NODE_VERSION }}
          cache: "npm"
      - run: npm ci
      - name: Read mesh config
        id: config
        run: |
          CONFIG=".mesh/config.json"
          if [ ! -f "$CONFIG" ]; then
            echo "::error::.mesh/config.json not found"
            exit 1
          fi
          echo "project_name=\$(jq -r '.project.name' \\"$CONFIG\\")" >> "$GITHUB_OUTPUT"
          echo "demo_api_name=\$(jq -r '.azure.api.name // empty' \\"$CONFIG\\")" >> "$GITHUB_OUTPUT"
          echo "demo_web_name=\$(jq -r '.azure.web.name // empty' \\"$CONFIG\\")" >> "$GITHUB_OUTPUT"
          echo "demo_rg=\$(jq -r '.azure.resourceGroup // empty' \\"$CONFIG\\")" >> "$GITHUB_OUTPUT"
          echo "api_path=\$(jq -r '.paths.apps.api // \\"apps/api\\"' \\"$CONFIG\\")" >> "$GITHUB_OUTPUT"
          echo "web_path=\$(jq -r '.paths.apps.web // \\"apps/web\\"' \\"$CONFIG\\")" >> "$GITHUB_OUTPUT"
      - run: npx turbo run build
      - run: npx turbo run test
      - name: Archive API
        run: |
          cd \${{ steps.config.outputs.api_path }}
          zip -r ../../api-build.zip . -x "node_modules/*" ".git/*" "*.test.*" "__tests__/*"
      - name: Archive Web
        run: |
          cd \${{ steps.config.outputs.web_path }}
          zip -r ../../web-build.zip . -x "node_modules/*" ".git/*" "*.test.*" "__tests__/*"
      - uses: actions/upload-artifact@v4
        with:
          name: deploy-artifacts
          path: |
            api-build.zip
            web-build.zip
          retention-days: 1
    outputs:
      demo_api_name: \${{ steps.config.outputs.demo_api_name }}
      demo_web_name: \${{ steps.config.outputs.demo_web_name }}
      demo_rg: \${{ steps.config.outputs.demo_rg }}

  deploy-demo:
    name: Deploy to Demo
    needs: build
    runs-on: ubuntu-latest
    if: >
      (github.event_name == 'push' && github.ref_name == 'develop') ||
      (github.event_name == 'workflow_dispatch' && github.event.inputs.environment == 'demo')
    environment:
      name: demo
      url: https://\${{ needs.build.outputs.demo_web_name }}.azurewebsites.net
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ env.NODE_VERSION }}
          cache: "npm"
      - run: npm ci
      - uses: actions/download-artifact@v4
        with:
          name: deploy-artifacts
      - uses: azure/login@v2
        with:
          client-id: \${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: \${{ secrets.AZURE_TENANT_ID }}
          subscription-id: \${{ secrets.AZURE_SUBSCRIPTION_ID }}
      - name: Run migrations
        env:
          DATABASE_URL: \${{ secrets.DEMO_DATABASE_URL }}
        run: npx drizzle-kit migrate
      - name: Deploy API
        run: |
          az webapp deployment source config-zip \\
            --resource-group "\${{ needs.build.outputs.demo_rg }}" \\
            --name "\${{ needs.build.outputs.demo_api_name }}" \\
            --src api-build.zip
      - name: Deploy Web
        run: |
          az webapp deployment source config-zip \\
            --resource-group "\${{ needs.build.outputs.demo_rg }}" \\
            --name "\${{ needs.build.outputs.demo_web_name }}" \\
            --src web-build.zip
      - name: Health check
        run: |
          for URL in \\
            "https://\${{ needs.build.outputs.demo_api_name }}.azurewebsites.net/health" \\
            "https://\${{ needs.build.outputs.demo_web_name }}.azurewebsites.net"; do
            for i in \$(seq 1 10); do
              STATUS=\$(curl -s -o /dev/null -w '%{http_code}' "\$URL" || true)
              [ "\$STATUS" = "200" ] && echo "\$URL healthy" && break
              echo "Attempt \$i: \$URL status=\$STATUS" && sleep 10
            done
          done

  deploy-prod:
    name: Deploy to Production
    needs: build
    runs-on: ubuntu-latest
    if: >
      (github.event_name == 'push' && github.ref_name == 'main') ||
      (github.event_name == 'workflow_dispatch' && github.event.inputs.environment == 'prod')
    environment:
      name: production
      url: https://\${{ vars.PROD_WEB_APP_NAME }}.azurewebsites.net
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: \${{ env.NODE_VERSION }}
          cache: "npm"
      - run: npm ci
      - uses: actions/download-artifact@v4
        with:
          name: deploy-artifacts
      - uses: azure/login@v2
        with:
          client-id: \${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: \${{ secrets.AZURE_TENANT_ID }}
          subscription-id: \${{ secrets.AZURE_SUBSCRIPTION_ID }}
      - name: Run migrations
        env:
          DATABASE_URL: \${{ secrets.PROD_DATABASE_URL }}
        run: npx drizzle-kit migrate
      - name: Deploy API
        run: |
          az webapp deployment source config-zip \\
            --resource-group "\${{ vars.PROD_RESOURCE_GROUP }}" \\
            --name "\${{ vars.PROD_API_APP_NAME }}" \\
            --src api-build.zip
      - name: Deploy Web
        run: |
          az webapp deployment source config-zip \\
            --resource-group "\${{ vars.PROD_RESOURCE_GROUP }}" \\
            --name "\${{ vars.PROD_WEB_APP_NAME }}" \\
            --src web-build.zip
      - name: Health check
        run: |
          for URL in \\
            "https://\${{ vars.PROD_API_APP_NAME }}.azurewebsites.net/health" \\
            "https://\${{ vars.PROD_WEB_APP_NAME }}.azurewebsites.net"; do
            for i in \$(seq 1 10); do
              STATUS=\$(curl -s -o /dev/null -w '%{http_code}' "\$URL" || true)
              [ "\$STATUS" = "200" ] && echo "\$URL healthy" && break
              echo "Attempt \$i: \$URL status=\$STATUS" && sleep 10
            done
          done
`,
};

// ============================================================
// Generator Functions
// ============================================================

/**
 * テンプレートコンテキストを作成
 */
export function createTemplateContext(config: MeshConfig): TemplateContext {
  const context: TemplateContext = {
    project: {
      name: config.project.name,
      schema: config.project.schema,
    },
  };

  if (config.azure) {
    context.azure = {
      apiUrl: config.azure.api.url,
      webUrl: config.azure.web.url,
      postgresHost: config.azure.postgres.host,
    };
  }

  return context;
}

/**
 * 単一のテンプレートをレンダリング
 *
 * {{project.name}} と {{project.schema}} を置換
 */
export function renderTemplate(templateName: string, context: TemplateContext): string {
  const template = TEMPLATES[templateName];
  if (template === undefined) {
    throw new Error(`Template not found: ${templateName}`);
  }

  // 空のテンプレート（.gitkeep など）はそのまま返す
  if (template === '') {
    return '';
  }

  // シンプルな文字列置換（Handlebars を使わない）
  return template
    .replace(/\{\{project\.name\}\}/g, context.project.name)
    .replace(/\{\{project\.schema\}\}/g, context.project.schema);
}

/**
 * プロジェクト全体を生成
 */
export function generateProject(targetDir: string, config: MeshConfig): void {
  const context = createTemplateContext(config);

  // ディレクトリを作成
  const dirs = [
    '.mesh',
    'apps/api/src',
    'apps/web/app',
    'packages/db/drizzle',
    'packages/db/src',
    'packages/spec/src/types',
    'packages/spec/src/repositories',
    'packages/spec/src/stubs',
    'packages/spec/src/testing',
    'packages/generated',
    'tests/api',
    'tests/web',
    'tests/integration',
    'docs',
    '.github/workflows',
  ];

  for (const dir of dirs) {
    const fullPath = path.join(targetDir, dir);
    fs.mkdirSync(fullPath, { recursive: true });
  }

  // テンプレートファイルを生成
  for (const [templatePath, _template] of Object.entries(TEMPLATES)) {
    const content = renderTemplate(templatePath, context);
    const fullPath = path.join(targetDir, templatePath);

    // 親ディレクトリを確認
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(fullPath, content, 'utf-8');

    // シェルスクリプトに実行権限を付与
    if (templatePath.endsWith('.sh')) {
      fs.chmodSync(fullPath, 0o755);
    }
  }

  console.log(`Generated project structure in: ${targetDir}`);
}

/**
 * 利用可能なテンプレート一覧を取得
 */
export function listTemplates(): string[] {
  return Object.keys(TEMPLATES);
}
