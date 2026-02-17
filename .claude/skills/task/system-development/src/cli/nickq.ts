#!/usr/bin/env node
/**
 * nickq CLI - デプロイ・インフラ・DB管理ツール
 *
 * deploy-settings.json ベースの設定で動作する。
 * テンプレート変数 {placeholder} は環境変数から自動展開（CI対応）。
 *
 * Usage:
 *   nickq deploy --demo --target all
 *   nickq deploy --production --target api
 *   nickq secret show --demo
 *   nickq secret set --production
 *   nickq infra status --demo
 *   nickq infra create-prod
 *   nickq db status --demo
 *   nickq db migrate --production
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';
import { Command } from 'commander';
import { createDeployCommand } from './deploy.js';
import { createInfraCommand } from './infra.js';
import { createDbCommand } from './db.js';
import { createSecretCommand } from './secret.js';

// ============================================================
// Config Types
// ============================================================

export interface DeployConfig {
  project: {
    name: string;
    schema: string;
  };
  azure: {
    location: string;
    keyVault: string;
  };
  environments: Record<string, DeployEnvConfig>;
  deploy: {
    healthCheck: {
      path: string;
      maxRetries: number;
      retryIntervalMs: number;
    };
  };
  infra: {
    appServiceSku: string;
    postgresSku: string;
    postgresTier: string;
    postgresStorage: number;
    postgresVersion: string;
    nodeRuntime: string;
  };
  // OIDC / GitHub / RBAC は auto-deploy.mjs が直接参照する
  oidc?: unknown;
  github?: unknown;
  rbac?: unknown;
}

// ============================================================
// Azure Account Info (from az account show)
// ============================================================

export interface AzureAccountInfo {
  name: string;
  id: string;
  tenantId: string;
}

/**
 * az account show からサブスクリプション/テナント情報を取得
 */
export function getAzureAccountInfo(): AzureAccountInfo | null {
  try {
    const output = execSync('az account show --output json', {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const data = JSON.parse(output);
    return { name: data.name, id: data.id, tenantId: data.tenantId };
  } catch {
    return null;
  }
}

export interface DeployEnvConfig {
  resourceGroup: string;
  appServicePlan?: string;
  api: { name: string };
  web: { name: string };
  postgres: {
    host: string;
    database: string;
    user: string;
    schema: string;
    keyVaultSecret: string;
  };
}

// ============================================================
// Environment Resolution
// ============================================================

/**
 * --demo / --production フラグから環境名を解決する
 */
export function resolveEnv(options: { demo?: boolean; production?: boolean }): string {
  if (options.demo && options.production) {
    console.error('Cannot specify both --demo and --production');
    process.exit(1);
  }
  if (options.demo) return 'demo';
  if (options.production) return 'production';
  console.error('Specify --demo or --production');
  process.exit(1);
}

// ============================================================
// Template Resolution
// ============================================================

/**
 * テンプレート変数を環境変数から展開する。
 * CI（GitHub Actions）で CUSTOMER_NAME 等が設定されている前提。
 * ローカル実行時はテンプレートがそのまま残りエラーになる。
 */
function resolveTemplateVars(raw: string): string {
  // テンプレート変数が含まれていなければスルー
  if (!raw.includes('{')) return raw;

  const customerName = process.env['CUSTOMER_NAME'];
  if (!customerName) {
    throw new Error(
      'CUSTOMER_NAME environment variable is required for template resolution.\n' +
      'Set it in GitHub Environment Variables or export it locally.',
    );
  }

  const schema = customerName.replace(/-/g, '_');
  const resourceGroup = process.env['AZURE_RESOURCE_GROUP'] || '';
  const rgPrefix = resourceGroup.replace(/-rg$/, '').replace(/-demo$/, '');

  const vars: Record<string, string> = {
    project: customerName,
    customer: customerName,
    schema,
    keyVault: process.env['AZURE_KEYVAULT_NAME'] || '',
    demoResourceGroup: resourceGroup,
    demoAppServicePlan: resourceGroup ? `${resourceGroup.replace(/-rg$/, '')}-plan` : '',
    demoPostgresHost: rgPrefix ? `${rgPrefix}-pg.postgres.database.azure.com` : '',
    demoDatabase: rgPrefix || '',
    demoPostgresSecret: rgPrefix ? `${rgPrefix}-postgres-password` : '',
    owner: process.env['GITHUB_REPOSITORY_OWNER'] || '',
    repo: process.env['GITHUB_REPOSITORY'] ? process.env['GITHUB_REPOSITORY'].split('/')[1] || '' : '',
  };

  let result = raw;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
  }

  // 未展開のプレースホルダが残っていたらエラー
  const remaining = result.match(/\{[a-zA-Z]+\}/g);
  if (remaining) {
    throw new Error(
      `Unresolved template variables: ${remaining.join(', ')}\n` +
      'Check environment variables or deploy-settings.json.',
    );
  }

  return result;
}

// ============================================================
// Config Loading
// ============================================================

/**
 * deploy-settings.json を読み込む。
 * テンプレート変数 {placeholder} があれば環境変数から自動展開する。
 */
export function loadDeployConfig(cwd: string, _env?: string): DeployConfig | null {
  const configPath = path.join(cwd, '.claude', 'config', 'deploy-settings.json');

  if (!fs.existsSync(configPath)) {
    return null;
  }

  try {
    let raw = fs.readFileSync(configPath, 'utf-8');

    // テンプレート変数を含む場合は展開
    if (raw.includes('{project}') || raw.includes('{customer}')) {
      raw = resolveTemplateVars(raw);
    }

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    // _template フィールドは内部用なので除外
    delete parsed['_template'];
    const config = parsed as unknown as DeployConfig;
    return config;
  } catch (err) {
    if (err instanceof Error && err.message.includes('environment variable')) {
      throw err; // テンプレート展開エラーは上位に伝播
    }
    return null;
  }
}

/**
 * 指定環境の設定を取得
 */
export function getEnvConfig(config: DeployConfig, env: string): DeployEnvConfig {
  const envConfig = config.environments[env];

  if (!envConfig) {
    const available = Object.keys(config.environments).join(', ');
    throw new Error(
      `Environment "${env}" not found in deploy-settings.json. Available: ${available}`,
    );
  }

  return envConfig;
}

/**
 * API の URL を取得
 */
export function getApiUrl(envConfig: DeployEnvConfig): string {
  return `https://${envConfig.api.name}.azurewebsites.net`;
}

// ============================================================
// CLI Program
// ============================================================

const program = new Command();

program
  .name('nickq')
  .description('Deploy / infra / DB / secret management CLI')
  .version('1.0.0');

program.addCommand(createDeployCommand());
program.addCommand(createSecretCommand());
program.addCommand(createInfraCommand());
program.addCommand(createDbCommand());

program.parse();
