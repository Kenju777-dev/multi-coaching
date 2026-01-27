/**
 * 設定ファイル管理
 *
 * .mesh/config.json の読み書き・バリデーション
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  type MeshConfig,
  type AzureConfig,
  type DeepPartial,
  DEFAULT_STACK,
  DEFAULT_SETUP,
  DEFAULT_PATHS,
  AZURE_DEMO_CONFIG,
} from '../types/config.js';

// ============================================================
// Constants
// ============================================================

const MESH_DIR = '.mesh';
const CONFIG_FILE = 'config.json';

// ============================================================
// Core Functions
// ============================================================

/**
 * 設定ファイルのパスを取得
 */
export function getConfigPath(cwd: string = process.cwd()): string {
  return path.join(cwd, MESH_DIR, CONFIG_FILE);
}

/**
 * 設定ファイルを読み込む
 */
export function loadConfig(cwd: string = process.cwd()): MeshConfig | null {
  const configPath = getConfigPath(cwd);

  if (!fs.existsSync(configPath)) {
    return null;
  }

  try {
    const content = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(content) as unknown;

    if (!validateConfig(config)) {
      console.error(`Invalid config file: ${configPath}`);
      return null;
    }

    return config;
  } catch (error) {
    console.error(`Failed to read config: ${configPath}`, error);
    return null;
  }
}

/**
 * 設定ファイルを保存
 */
export function saveConfig(config: MeshConfig, cwd: string = process.cwd()): void {
  const meshDir = path.join(cwd, MESH_DIR);
  const configPath = getConfigPath(cwd);

  // .mesh ディレクトリがなければ作成
  if (!fs.existsSync(meshDir)) {
    fs.mkdirSync(meshDir, { recursive: true });
  }

  const content = JSON.stringify(config, null, 2);
  fs.writeFileSync(configPath, content, 'utf-8');
}

/**
 * 設定が有効かどうか検証
 */
export function validateConfig(config: unknown): config is MeshConfig {
  if (!config || typeof config !== 'object') {
    return false;
  }

  const c = config as Record<string, unknown>;

  // project は必須
  if (!c['project'] || typeof c['project'] !== 'object') {
    return false;
  }

  const project = c['project'] as Record<string, unknown>;
  if (typeof project['name'] !== 'string' || typeof project['schema'] !== 'string') {
    return false;
  }

  // stack は必須
  if (!c['stack'] || typeof c['stack'] !== 'object') {
    return false;
  }

  // paths は必須
  if (!c['paths'] || typeof c['paths'] !== 'object') {
    return false;
  }

  // azure は任意
  if (c['azure'] !== undefined && typeof c['azure'] !== 'object') {
    return false;
  }

  return true;
}

// ============================================================
// Schema Name Normalization
// ============================================================

/**
 * スキーマ名を正規化（PostgreSQL の識別子ルールに準拠）
 * - ハイフンをアンダースコアに変換
 * - 小文字に変換
 * - 先頭が数字の場合は _ を付与
 */
export function normalizeSchemaName(name: string): string {
  let normalized = name
    .replace(/-/g, '_')  // ハイフン → アンダースコア
    .toLowerCase();       // 小文字化

  // 先頭が数字の場合は _ を付与
  if (/^[0-9]/.test(normalized)) {
    normalized = '_' + normalized;
  }

  return normalized;
}

// ============================================================
// Config Builders
// ============================================================

/**
 * デフォルト設定を生成
 */
export function getDefaultConfig(projectName: string): MeshConfig {
  // プロジェクト名からスキーマ名を生成
  const schema = normalizeSchemaName(projectName);

  return {
    project: {
      name: projectName,
      schema,
    },
    stack: { ...DEFAULT_STACK },
    setup: { ...DEFAULT_SETUP },
    paths: { ...DEFAULT_PATHS },
  };
}

/**
 * Azure demo 環境の設定を追加
 */
export function withAzureDemo(config: MeshConfig, schema?: string): MeshConfig {
  return {
    ...config,
    project: {
      ...config.project,
      schema: schema ? normalizeSchemaName(schema) : config.project.schema,
    },
    azure: { ...AZURE_DEMO_CONFIG },
  };
}

/**
 * Azure 環境の設定を追加（カスタム）
 */
export function withAzure(
  config: MeshConfig,
  azureConfig: DeepPartial<AzureConfig>,
): MeshConfig {
  const baseAzure = config.azure ?? AZURE_DEMO_CONFIG;

  return {
    ...config,
    azure: {
      ...baseAzure,
      ...azureConfig,
      web: { ...baseAzure.web, ...azureConfig.web },
      api: { ...baseAzure.api, ...azureConfig.api },
      postgres: { ...baseAzure.postgres, ...azureConfig.postgres },
    } as AzureConfig,
  };
}

// ============================================================
// Utility Functions
// ============================================================

/**
 * DATABASE_URL を生成
 */
export function buildDatabaseUrl(config: MeshConfig, password: string): string {
  if (!config.azure) {
    throw new Error('Azure config is required to build DATABASE_URL');
  }

  const { postgres } = config.azure;
  const { schema } = config.project;

  return `postgresql://${postgres.user}:${password}@${postgres.host}:5432/${postgres.database}?schema=${schema}&sslmode=require`;
}

/**
 * .env.local ファイルを生成/更新
 */
export function updateEnvLocal(
  cwd: string,
  updates: Record<string, string>,
): void {
  const envPath = path.join(cwd, '.env.local');
  let content = '';

  // 既存のファイルがあれば読み込む
  if (fs.existsSync(envPath)) {
    content = fs.readFileSync(envPath, 'utf-8');
  }

  // 各キーを更新または追加
  for (const [key, value] of Object.entries(updates)) {
    const regex = new RegExp(`^${key}=.*$`, 'm');

    if (regex.test(content)) {
      // 既存のキーを更新
      content = content.replace(regex, `${key}=${value}`);
    } else {
      // 新しいキーを追加
      content += `${key}=${value}\n`;
    }
  }

  fs.writeFileSync(envPath, content, 'utf-8');
}

/**
 * .env.example ファイルを生成
 */
export function createEnvExample(cwd: string, config: MeshConfig): void {
  const envPath = path.join(cwd, '.env.example');

  let content = `# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dbname?schema=${config.project.schema}
`;

  if (config.azure) {
    content += `
# Azure (demo environment)
# Get password: az keyvault secret show --vault-name ${config.azure.keyVault} --name ${config.azure.postgres.keyVaultSecret} --query value -o tsv
# DATABASE_URL=postgresql://${config.azure.postgres.user}:<password>@${config.azure.postgres.host}:5432/${config.azure.postgres.database}?schema=${config.project.schema}&sslmode=require

# API URL
NEXT_PUBLIC_API_URL=${config.azure.api.url}
`;
  }

  fs.writeFileSync(envPath, content, 'utf-8');
}

/**
 * 設定があるかチェック
 */
export function hasConfig(cwd: string = process.cwd()): boolean {
  return fs.existsSync(getConfigPath(cwd));
}

/**
 * .mesh ディレクトリが存在するかチェック
 */
export function hasMeshDir(cwd: string = process.cwd()): boolean {
  return fs.existsSync(path.join(cwd, MESH_DIR));
}
