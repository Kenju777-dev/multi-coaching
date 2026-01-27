/**
 * the-mesh 設定ファイル型定義
 *
 * .mesh/config.json の構造を定義
 */

// ============================================================
// 技術スタック定義（固定）
// ============================================================

/**
 * The Canon 標準技術スタック
 * docs/canon-design.md で定義された技術選定に準拠
 */
export interface StackConfig {
  /** TypeScript (.ts/.tsx) */
  language: 'typescript';
  /** Next.js App Router */
  frontend: 'nextjs';
  /** React (Harness規約) */
  ui: 'react';
  /** Hono (14節で詳細規定) */
  api: 'hono';
  /** Zod (generated/schemas/) */
  validation: 'zod';
  /** OpenAPI 3.1 (SSOT-2Aの中核) */
  apiContract: 'openapi';
  /** Auth.js (12節、13.2.5節) */
  auth: 'authjs';
  /** XState (11節) */
  stateManagement: 'xstate';
  /** Vitest (12節) */
  testRunner: 'vitest';
  /** ESLint or Biome (10.3.5節) */
  linter: 'eslint' | 'biome';
  /** PostgreSQL (UUID, JSONB, Array native) */
  db: 'postgresql';
  /** Drizzle (TypeScript-native、SSOT-2B拡張で活用) */
  orm: 'drizzle';
  /** Azure App Service */
  hosting: 'azure';
}

// ============================================================
// Azure 設定
// ============================================================

export type AzureEnvironment = 'demo' | 'dev' | 'staging' | 'prod';

export interface AppServiceConfig {
  name: string;
  url: string;
}

export interface PostgresConfig {
  host: string;
  database: string;
  user: string;
  keyVaultSecret: string;
}

export interface AzureConfig {
  subscription: string;
  resourceGroup: string;
  environment: AzureEnvironment;
  web: AppServiceConfig;
  api: AppServiceConfig;
  postgres: PostgresConfig;
  keyVault: string;
}

// ============================================================
// パス設定
// ============================================================

export interface PathConfig {
  apps: {
    web: string;
    api: string;
  };
  packages: {
    db: string;
    generated: string;
    spec: string;
  };
}

// ============================================================
// プロジェクト設定
// ============================================================

export interface ProjectConfig {
  name: string;
  schema: string; // PostgreSQL schema for project isolation
}

// ============================================================
// セットアップ設定
// ============================================================

export interface SetupConfig {
  /** プロジェクト初期化後に実行するコマンド */
  postInit: string[];
  /** 開発環境セットアップコマンド */
  devSetup: string[];
  /** DB セットアップコマンド */
  dbSetup: string[];
  /** テスト実行コマンド */
  test: string;
  /** ビルドコマンド */
  build: string;
  /** 開発サーバー起動コマンド */
  dev: string;
}

// ============================================================
// メイン設定インターフェース
// ============================================================

export interface MeshConfig {
  project: ProjectConfig;
  stack: StackConfig;
  setup: SetupConfig;
  azure?: AzureConfig;
  paths: PathConfig;
}

// ============================================================
// デフォルト値
// ============================================================

export const DEFAULT_STACK: StackConfig = {
  language: 'typescript',
  frontend: 'nextjs',
  ui: 'react',
  api: 'hono',
  validation: 'zod',
  apiContract: 'openapi',
  auth: 'authjs',
  stateManagement: 'xstate',
  testRunner: 'vitest',
  linter: 'eslint',
  db: 'postgresql',
  orm: 'drizzle',
  hosting: 'azure',
};

export const DEFAULT_SETUP: SetupConfig = {
  postInit: [
    'npm install',
    'cp .env.example .env.local',
  ],
  devSetup: [
    'npm install',
  ],
  dbSetup: [
    'npm run db:generate',
    'npm run db:push',
  ],
  test: 'npm run test',
  build: 'npm run build',
  dev: 'npm run dev',
};

export const DEFAULT_PATHS: PathConfig = {
  apps: {
    web: 'apps/web',
    api: 'apps/api',
  },
  packages: {
    db: 'packages/db',
    generated: 'packages/generated',
    spec: 'packages/spec',
  },
};

export const AZURE_DEMO_CONFIG: AzureConfig = {
  subscription: 'wish-box',
  resourceGroup: 'wishbox-demo-rg',
  environment: 'demo',
  web: {
    name: 'wishbox-demo-web',
    url: 'https://wishbox-demo-web.azurewebsites.net',
  },
  api: {
    name: 'wishbox-demo-api',
    url: 'https://wishbox-demo-api.azurewebsites.net',
  },
  postgres: {
    host: 'wishbox-demo-pg.postgres.database.azure.com',
    database: 'wishbox',
    user: 'pgadmin',
    keyVaultSecret: 'wishbox-demo-postgres-password',
  },
  keyVault: 'wishbox-kv',
};

// ============================================================
// ユーティリティ型
// ============================================================

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};
