/**
 * infra コマンド
 *
 * deploy-settings.json の設定に基づき Azure インフラを管理する。
 *
 * Usage:
 *   nickq infra status --demo
 *   nickq infra status --production
 *   nickq infra create-prod
 *   nickq infra create-prod --dry-run
 *   nickq infra create-prod --skip-db
 */

import * as crypto from 'node:crypto';
import { Command } from 'commander';
import { loadDeployConfig, getEnvConfig, getAzureAccountInfo, resolveEnv } from './nickq.js';
import type { DeployEnvConfig } from './nickq.js';
import {
  isAzureCliInstalled,
  getAzureLoginStatus,
  runAzCommand,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
} from '../core/azure/index.js';
import {
  getAppServiceStatus,
} from '../core/azure/appservice.js';

// ============================================================
// Types
// ============================================================

interface StatusOptions {
  demo?: boolean;
  production?: boolean;
}

interface CreateProdOptions {
  skipDb?: boolean;
  dryRun?: boolean;
}

// ============================================================
// Helpers
// ============================================================

function generatePassword(length: number = 24): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += charset[bytes[i]! % charset.length];
  }
  return result;
}

// ============================================================
// Handlers
// ============================================================

function handleStatus(options: StatusOptions): void {
  const cwd = process.cwd();
  const env = resolveEnv(options);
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

  const accountInfo = getAzureAccountInfo();

  console.log('');
  console.log('=====================================================================');
  console.log('                    Infrastructure Status');
  console.log('=====================================================================');
  console.log('');
  console.log(`  Project:        ${config.project.name}`);
  console.log(`  Environment:    ${env}`);
  if (accountInfo) {
    console.log(`  Subscription:   ${accountInfo.name}`);
  }
  console.log(`  Location:       ${config.azure.location}`);
  console.log(`  Resource Group: ${envConfig.resourceGroup}`);
  console.log(`  Key Vault:      ${config.azure.keyVault}`);
  console.log('');

  if (isAzureCliInstalled()) {
    const loginStatus = getAzureLoginStatus();
    if (loginStatus.loggedIn) {
      console.log(`  Azure User:     ${loginStatus.user}`);
      console.log('');

      console.log('  App Services:');

      const apiStatus = getAppServiceStatus(envConfig.resourceGroup, envConfig.api.name);
      if (apiStatus) {
        console.log(`    API (${envConfig.api.name}): ${apiStatus.running ? 'Running' : 'Stopped'}`);
        console.log(`        URL: ${apiStatus.url}`);
      } else {
        console.log(`    API (${envConfig.api.name}): Not found`);
      }

      const webStatus = getAppServiceStatus(envConfig.resourceGroup, envConfig.web.name);
      if (webStatus) {
        console.log(`    Web (${envConfig.web.name}): ${webStatus.running ? 'Running' : 'Stopped'}`);
        console.log(`        URL: ${webStatus.url}`);
      } else {
        console.log(`    Web (${envConfig.web.name}): Not found`);
      }
    } else {
      console.log('  Azure: Not logged in (run: az login)');
    }
  } else {
    console.log('  Azure CLI: Not installed');
  }

  console.log('');
  console.log('  Database:');
  console.log(`    Host:     ${envConfig.postgres.host}`);
  console.log(`    Database: ${envConfig.postgres.database}`);
  console.log(`    User:     ${envConfig.postgres.user}`);
  console.log(`    Schema:   ${envConfig.postgres.schema}`);
  console.log(`    Secret:   ${envConfig.postgres.keyVaultSecret}`);
  console.log('');
  console.log('=====================================================================');
  console.log('');
}

function handleCreateProd(options: CreateProdOptions): void {
  const cwd = process.cwd();
  const config = loadDeployConfig(cwd, 'production');

  if (!config) {
    console.error('deploy-settings.json not found.\n');
    process.exit(1);
  }

  // production 環境設定を取得
  let envConfig: DeployEnvConfig;
  try {
    envConfig = getEnvConfig(config, 'production');
  } catch (err) {
    console.error((err as Error).message);
    console.error('The "production" environment must be defined in deploy-settings.json.\n');
    process.exit(1);
  }

  const { skipDb, dryRun } = options;

  if (!dryRun) {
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

  const resourceGroup = envConfig.resourceGroup;
  const appServicePlan = envConfig.appServicePlan ?? `${config.project.name}-prod-plan`;
  const apiApp = envConfig.api.name;
  const webApp = envConfig.web.name;
  const location = config.azure.location;
  const vaultName = config.azure.keyVault;

  const postgresServer = `${config.project.name}-prod-pg`;
  const postgresPassword = generatePassword(32);
  const secretName = envConfig.postgres.keyVaultSecret;

  const appServiceSku = config.infra.appServiceSku;
  const postgresSku = config.infra.postgresSku;
  const postgresTier = config.infra.postgresTier;
  const postgresStorage = String(config.infra.postgresStorage);
  const postgresVersion = config.infra.postgresVersion;
  const nodeRuntime = config.infra.nodeRuntime;

  const accountInfo = getAzureAccountInfo();

  console.log('');
  console.log('=====================================================================');
  console.log('            Creating Production Environment');
  console.log('=====================================================================');
  console.log('');
  console.log(`  Project:        ${config.project.name}`);
  if (accountInfo) {
    console.log(`  Subscription:   ${accountInfo.name}`);
  }
  console.log(`  Location:       ${location}`);
  console.log('');
  console.log('  Resources to create:');
  console.log(`    Resource Group:     ${resourceGroup}`);
  console.log(`    App Service Plan:   ${appServicePlan} (${appServiceSku})`);
  console.log(`    API App:            ${apiApp}`);
  console.log(`    Web App:            ${webApp}`);
  if (!skipDb) {
    console.log(`    PostgreSQL:         ${postgresServer} (${postgresSku})`);
    console.log(`    Key Vault Secret:   ${secretName}`);
  }
  console.log('');

  if (dryRun) {
    console.log('---------------------------------------------------------------------');
    console.log('  DRY RUN - Commands that would be executed:');
    console.log('---------------------------------------------------------------------');
    console.log('');
    printCreateProdCommands(
      resourceGroup, appServicePlan, apiApp, webApp,
      postgresServer, secretName, location,
      appServiceSku, nodeRuntime,
      postgresTier, postgresSku, postgresStorage, postgresVersion,
      vaultName, skipDb,
    );
    console.log('');
    console.log('=====================================================================');
    return;
  }

  console.log('---------------------------------------------------------------------');
  console.log('  Creating resources...');
  console.log('---------------------------------------------------------------------');
  console.log('');

  const totalSteps = skipDb ? 4 : 6;

  // 1. Resource Group
  console.log(`  [1/${totalSteps}] Creating Resource Group...`);
  const rgResult = runAzCommand([
    'group', 'create',
    '--name', resourceGroup,
    '--location', location,
  ]);
  if (!rgResult.success) {
    console.error(`  Failed: ${rgResult.error}`);
    process.exit(1);
  }
  console.log('  Resource Group created.');

  // 2. App Service Plan
  console.log(`  [2/${totalSteps}] Creating App Service Plan...`);
  const planResult = runAzCommand([
    'appservice', 'plan', 'create',
    '--name', appServicePlan,
    '--resource-group', resourceGroup,
    '--sku', appServiceSku,
    '--is-linux',
    '--location', location,
  ]);
  if (!planResult.success) {
    console.error(`  Failed: ${planResult.error}`);
    process.exit(1);
  }
  console.log('  App Service Plan created.');

  // 3. API App Service
  console.log(`  [3/${totalSteps}] Creating API App Service...`);
  const apiResult = runAzCommand([
    'webapp', 'create',
    '--name', apiApp,
    '--resource-group', resourceGroup,
    '--plan', appServicePlan,
    '--runtime', nodeRuntime,
  ]);
  if (!apiResult.success) {
    console.error(`  Failed: ${apiResult.error}`);
    process.exit(1);
  }
  runAzCommand([
    'webapp', 'config', 'set',
    '--name', apiApp,
    '--resource-group', resourceGroup,
    '--http20-enabled', 'true',
  ]);
  console.log('  API App Service created.');

  // 4. Web App Service
  console.log(`  [4/${totalSteps}] Creating Web App Service...`);
  const webResult = runAzCommand([
    'webapp', 'create',
    '--name', webApp,
    '--resource-group', resourceGroup,
    '--plan', appServicePlan,
    '--runtime', nodeRuntime,
  ]);
  if (!webResult.success) {
    console.error(`  Failed: ${webResult.error}`);
    process.exit(1);
  }
  runAzCommand([
    'webapp', 'config', 'set',
    '--name', webApp,
    '--resource-group', resourceGroup,
    '--http20-enabled', 'true',
  ]);
  console.log('  Web App Service created.');

  // 5. PostgreSQL
  if (!skipDb) {
    console.log(`  [5/${totalSteps}] Creating PostgreSQL Flexible Server...`);

    // 既存チェック
    const pgCheck = runAzCommand([
      'postgres', 'flexible-server', 'show',
      '--name', postgresServer,
      '--resource-group', resourceGroup,
      '--query', 'name',
      '-o', 'tsv',
    ]);

    if (pgCheck.success && pgCheck.output.trim()) {
      console.log(`  PostgreSQL already exists (${postgresServer}). Skipping.`);
    } else {
      const pgResult = runAzCommand([
        'postgres', 'flexible-server', 'create',
        '--name', postgresServer,
        '--resource-group', resourceGroup,
        '--location', location,
        '--tier', postgresTier,
        '--sku-name', postgresSku,
        '--storage-size', postgresStorage,
        '--version', postgresVersion,
        '--admin-user', envConfig.postgres.user,
        '--admin-password', postgresPassword,
        '--yes',
      ]);
      if (!pgResult.success) {
        console.error(`  Failed: ${pgResult.error}`);
        process.exit(1);
      }
      console.log('  PostgreSQL created.');
    }

    // 6. Key Vault にパスワード保存
    console.log(`  [6/${totalSteps}] Storing password in Key Vault...`);

    // 既存シークレットチェック
    const kvCheck = runAzCommand([
      'keyvault', 'secret', 'show',
      '--vault-name', vaultName,
      '--name', secretName,
      '--query', 'name',
      '-o', 'tsv',
    ]);

    if (kvCheck.success && kvCheck.output.trim()) {
      console.log(`  Key Vault secret already exists (${secretName}). Skipping.`);
    } else {
      const kvResult = runAzCommand([
        'keyvault', 'secret', 'set',
        '--vault-name', vaultName,
        '--name', secretName,
        '--value', postgresPassword,
      ]);
      if (!kvResult.success) {
        console.error(`  Failed: ${kvResult.error}`);
        console.log(`  WARNING: Password was: ${postgresPassword}`);
        console.log('  Save this password manually!');
      } else {
        console.log('  Password stored in Key Vault.');
      }
    }
  } else {
    console.log(`  [5/${totalSteps}] Skipping PostgreSQL (--skip-db)`);
    console.log(`  [6/${totalSteps}] Skipping Key Vault secret`);
  }

  console.log('');
  console.log('=====================================================================');
  console.log('            Production Environment Created!');
  console.log('=====================================================================');
  console.log('');
  console.log('  Resources:');
  console.log(`    API: https://${apiApp}.azurewebsites.net`);
  console.log(`    Web: https://${webApp}.azurewebsites.net`);
  if (!skipDb) {
    console.log(`    DB:  ${postgresServer}.postgres.database.azure.com`);
  }
  console.log('');
  console.log('  Next steps:');
  console.log('    1. nickq secret set --production');
  console.log('    2. nickq deploy --production');
  console.log('    3. Verify health check endpoints');
  console.log('');
  console.log('=====================================================================');
  console.log('');
}

// ============================================================
// Print Commands (for dry run)
// ============================================================

function printCreateProdCommands(
  resourceGroup: string,
  appServicePlan: string,
  apiApp: string,
  webApp: string,
  postgresServer: string,
  secretName: string,
  location: string,
  appServiceSku: string,
  nodeRuntime: string,
  postgresTier: string,
  postgresSku: string,
  postgresStorage: string,
  postgresVersion: string,
  vaultName: string,
  skipDb?: boolean,
): void {
  console.log('  # 1. Resource Group');
  console.log(`  az group create --name ${resourceGroup} --location ${location}`);
  console.log('');
  console.log('  # 2. App Service Plan');
  console.log('  az appservice plan create \\');
  console.log(`    --name ${appServicePlan} \\`);
  console.log(`    --resource-group ${resourceGroup} \\`);
  console.log(`    --sku ${appServiceSku} --is-linux --location ${location}`);
  console.log('');
  console.log('  # 3. API App Service');
  console.log('  az webapp create \\');
  console.log(`    --name ${apiApp} \\`);
  console.log(`    --resource-group ${resourceGroup} \\`);
  console.log(`    --plan ${appServicePlan} \\`);
  console.log(`    --runtime "${nodeRuntime}"`);
  console.log('');
  console.log('  # 4. Web App Service');
  console.log('  az webapp create \\');
  console.log(`    --name ${webApp} \\`);
  console.log(`    --resource-group ${resourceGroup} \\`);
  console.log(`    --plan ${appServicePlan} \\`);
  console.log(`    --runtime "${nodeRuntime}"`);

  if (!skipDb) {
    console.log('');
    console.log('  # 5. PostgreSQL Flexible Server');
    console.log('  az postgres flexible-server create \\');
    console.log(`    --name ${postgresServer} \\`);
    console.log(`    --resource-group ${resourceGroup} \\`);
    console.log(`    --location ${location} \\`);
    console.log(`    --tier ${postgresTier} --sku-name ${postgresSku} \\`);
    console.log(`    --storage-size ${postgresStorage} --version ${postgresVersion} \\`);
    console.log('    --admin-user pgadmin --admin-password <password>');
    console.log('');
    console.log('  # 6. Store password in Key Vault');
    console.log('  az keyvault secret set \\');
    console.log(`    --vault-name ${vaultName} \\`);
    console.log(`    --name ${secretName} \\`);
    console.log('    --value <password>');
  }
}

// ============================================================
// Command Definition
// ============================================================

export function createInfraCommand(): Command {
  const command = new Command('infra')
    .description('Infrastructure management');

  command
    .command('status')
    .description('Show infrastructure status for an environment')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action((options: StatusOptions) => {
      handleStatus(options);
    });

  command
    .command('create-prod')
    .description('Create production Azure resources')
    .option('--skip-db', 'Skip PostgreSQL creation')
    .option('--dry-run', 'Show commands without executing')
    .action((options: CreateProdOptions) => {
      handleCreateProd(options);
    });

  return command;
}
