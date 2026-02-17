/**
 * secret コマンド
 *
 * App Service の環境変数 / Key Vault シークレットを管理する。
 * deploy とは独立したコマンドで、誤った上書きを防ぐ。
 *
 * Usage:
 *   nickq secret show --demo
 *   nickq secret show --production
 *   nickq secret diff --demo
 *   nickq secret set --demo
 *   nickq secret set --production --force
 */

import * as crypto from 'node:crypto';
import { Command } from 'commander';
import { loadDeployConfig, getEnvConfig, getApiUrl, resolveEnv } from './nickq.js';
import type { DeployConfig, DeployEnvConfig } from './nickq.js';
import {
  isAzureCliInstalled,
  getAzureLoginStatus,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
} from '../core/azure/index.js';
import { getSecret, setSecret } from '../core/azure/keyvault.js';
import { buildDatabaseUrl } from '../core/azure/postgres.js';
import {
  getAppServiceSettings,
  setAppServiceSettings,
  checkAppService,
} from '../core/azure/appservice.js';

// ============================================================
// Types
// ============================================================

interface SecretOptions {
  demo?: boolean;
  production?: boolean;
  force?: boolean;
}

// シークレット系キー（既存を優先して保持する対象）
const PRESERVE_KEYS = new Set(['JWT_SECRET', 'ADMIN_DEFAULT_PASSWORD']);

// ============================================================
// Helpers
// ============================================================

function generatePassword(length: number = 32): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += charset[bytes[i]! % charset.length];
  }
  return result;
}

function maskValue(key: string, value: string): string {
  const secretPatterns = ['PASSWORD', 'SECRET', 'DATABASE_URL', 'JWT'];
  if (secretPatterns.some((p) => key.toUpperCase().includes(p))) {
    if (value.length <= 8) return '***';
    return value.substring(0, 4) + '***' + value.substring(value.length - 4);
  }
  return value;
}

function ensureAzureLogin(): void {
  if (!isAzureCliInstalled()) {
    printAzureCliNotInstalledWarning();
    process.exit(1);
  }
  const loginStatus = getAzureLoginStatus();
  if (!loginStatus.loggedIn) {
    printAzureNotLoggedInWarning();
    process.exit(1);
  }
}

function loadConfigAndEnv(env: string): { config: DeployConfig; envConfig: DeployEnvConfig } {
  const cwd = process.cwd();
  const config = loadDeployConfig(cwd, env);
  if (!config) {
    console.error('deploy-settings.json not found.\n');
    process.exit(1);
  }

  let envConfig: DeployEnvConfig;
  try {
    envConfig = getEnvConfig(config, env);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }

  return { config, envConfig };
}

/**
 * 期待される App Service 環境変数を構築
 */
function buildDesiredSettings(
  config: DeployConfig,
  envConfig: DeployEnvConfig,
  env: string,
  target: 'api' | 'web',
): Record<string, string> | null {
  const vaultName = config.azure.keyVault;

  if (target === 'api') {
    // DB password (必須)
    const dbPwResult = getSecret(vaultName, envConfig.postgres.keyVaultSecret);
    if (!dbPwResult.success || !dbPwResult.value) {
      console.error(`  Failed to get DB password (secret: ${envConfig.postgres.keyVaultSecret})`);
      return null;
    }

    const databaseUrl = buildDatabaseUrl(
      envConfig.postgres.host,
      envConfig.postgres.database,
      envConfig.postgres.user,
      dbPwResult.value,
      envConfig.postgres.schema,
    );

    // FRONTEND_URL: CORS 許可オリジン（API の app.ts で使用）
    // 現在は Azure App Service の無料デフォルトドメイン（azurewebsites.net）を使用。
    // TODO: カスタムドメイン取得時は deploy-settings.json に customDomain フィールドを追加し、
    //       あればそちらを優先、なければ azurewebsites.net にフォールバックする。
    const frontendUrl = `https://${envConfig.web.name}.azurewebsites.net`;

    const settings: Record<string, string> = {
      DATABASE_URL: databaseUrl,
      NODE_ENV: 'production',
      FRONTEND_URL: frontendUrl,
    };

    // JWT Secret (自動生成可)
    const jwtSecretName = `${config.project.name}-${env}-jwt-secret`;
    const jwtResult = getSecret(vaultName, jwtSecretName);
    if (jwtResult.success && jwtResult.value) {
      settings['JWT_SECRET'] = jwtResult.value;
    } else {
      const generated = generatePassword(64);
      const storeResult = setSecret(vaultName, jwtSecretName, generated);
      if (storeResult.success) {
        settings['JWT_SECRET'] = generated;
        console.log(`  Auto-generated ${jwtSecretName} in Key Vault`);
      }
    }

    // Admin Password (自動生成可)
    const adminPwName = `${config.project.name}-${env}-admin-password`;
    const adminResult = getSecret(vaultName, adminPwName);
    if (adminResult.success && adminResult.value) {
      settings['ADMIN_DEFAULT_PASSWORD'] = adminResult.value;
    } else {
      const generated = generatePassword(24);
      const storeResult = setSecret(vaultName, adminPwName, generated);
      if (storeResult.success) {
        settings['ADMIN_DEFAULT_PASSWORD'] = generated;
        console.log(`  Auto-generated ${adminPwName} in Key Vault`);
      }
    }

    return settings;
  }

  // Web
  const apiUrl = getApiUrl(envConfig);
  return {
    NEXT_PUBLIC_API_URL: apiUrl,
    NODE_ENV: 'production',
  };
}

// ============================================================
// Handlers
// ============================================================

function handleShow(options: SecretOptions): void {
  const env = resolveEnv(options);
  const { envConfig } = loadConfigAndEnv(env);
  ensureAzureLogin();

  console.log('');
  console.log('=====================================================================');
  console.log(`  App Service Settings (${env})`);
  console.log('=====================================================================');

  for (const [label, appName] of [
    ['API', envConfig.api.name],
    ['Web', envConfig.web.name],
  ] as const) {
    console.log(`\n  ${label}: ${appName}`);

    const check = checkAppService(appName, envConfig.resourceGroup);
    if (!check.exists) {
      console.log('    (not found)');
      continue;
    }

    const settings = getAppServiceSettings(appName, envConfig.resourceGroup);
    if (!settings) {
      console.log('    (failed to read settings)');
      continue;
    }

    const keys = Object.keys(settings).sort();
    if (keys.length === 0) {
      console.log('    (no settings)');
    } else {
      for (const key of keys) {
        console.log(`    ${key} = ${maskValue(key, settings[key]!)}`);
      }
    }
  }

  console.log('\n=====================================================================\n');
}

function handleDiff(options: SecretOptions): void {
  const env = resolveEnv(options);
  const { config, envConfig } = loadConfigAndEnv(env);
  ensureAzureLogin();

  console.log('');
  console.log('=====================================================================');
  console.log(`  Secret Diff (${env})`);
  console.log('=====================================================================');

  for (const [label, appName, target] of [
    ['API', envConfig.api.name, 'api'],
    ['Web', envConfig.web.name, 'web'],
  ] as const) {
    console.log(`\n  ${label}: ${appName}`);

    const check = checkAppService(appName, envConfig.resourceGroup);
    const current = check.exists
      ? getAppServiceSettings(appName, envConfig.resourceGroup) ?? {}
      : {};

    const desired = buildDesiredSettings(config, envConfig, env, target);
    if (!desired) {
      console.log('    (failed to build desired settings)');
      continue;
    }

    let hasChanges = false;
    for (const [key, value] of Object.entries(desired)) {
      if (!(key in current)) {
        console.log(`    + ${key} = ${maskValue(key, value)} (new)`);
        hasChanges = true;
      } else if (current[key] !== value) {
        if (PRESERVE_KEYS.has(key)) {
          console.log(`    ~ ${key} (differs, will SKIP - use --force to overwrite)`);
        } else {
          console.log(`    ~ ${key} (will update)`);
        }
        hasChanges = true;
      }
    }

    if (!hasChanges) {
      console.log('    (no changes needed)');
    }
  }

  console.log('\n=====================================================================\n');
}

function handleSet(options: SecretOptions): void {
  const env = resolveEnv(options);
  const { config, envConfig } = loadConfigAndEnv(env);
  const force = options.force ?? false;
  ensureAzureLogin();

  console.log('');
  console.log('=====================================================================');
  console.log(`  Setting Secrets (${env})${force ? ' [FORCE]' : ''}`);
  console.log('=====================================================================');

  for (const [label, appName, target] of [
    ['API', envConfig.api.name, 'api'],
    ['Web', envConfig.web.name, 'web'],
  ] as const) {
    console.log(`\n  ${label}: ${appName}`);

    const check = checkAppService(appName, envConfig.resourceGroup);
    if (!check.exists) {
      console.log('    App Service not found. Create it first with:');
      console.log(`      nickq infra create-prod  OR  nickq deploy --${env}`);
      continue;
    }

    const current = getAppServiceSettings(appName, envConfig.resourceGroup) ?? {};
    const desired = buildDesiredSettings(config, envConfig, env, target);
    if (!desired) {
      console.log('    Failed to build desired settings. Check Key Vault access.');
      continue;
    }

    // 差分計算
    const toSet: Record<string, string> = {};
    for (const [key, value] of Object.entries(desired)) {
      if (!(key in current)) {
        toSet[key] = value;
        console.log(`    + ${key} (new)`);
      } else if (current[key] !== value) {
        if (PRESERVE_KEYS.has(key) && !force) {
          console.log(`    ~ ${key} (skipped, existing preserved)`);
        } else {
          toSet[key] = value;
          console.log(`    ~ ${key} (updated)`);
        }
      } else {
        console.log(`    = ${key} (unchanged)`);
      }
    }

    if (Object.keys(toSet).length === 0) {
      console.log('    No changes to apply.');
      continue;
    }

    const result = setAppServiceSettings(appName, toSet, envConfig.resourceGroup);
    if (result.success) {
      console.log(`    Applied ${Object.keys(toSet).length} setting(s).`);
    } else {
      console.error(`    Failed: ${result.error}`);
    }
  }

  console.log('\n=====================================================================\n');
}

// ============================================================
// Command Definition
// ============================================================

export function createSecretCommand(): Command {
  const command = new Command('secret')
    .description('Manage App Service secrets & environment variables');

  command
    .command('show')
    .description('Show current App Service environment variables')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action((options: SecretOptions) => {
      handleShow(options);
    });

  command
    .command('diff')
    .description('Show what would change without applying')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action((options: SecretOptions) => {
      handleDiff(options);
    });

  command
    .command('set')
    .description('Set secrets on App Service (preserves existing)')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .option('--force', 'Overwrite existing JWT_SECRET / ADMIN_DEFAULT_PASSWORD')
    .action((options: SecretOptions) => {
      handleSet(options);
    });

  return command;
}
