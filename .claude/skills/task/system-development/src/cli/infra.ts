/**
 * mesh infra - インフラ管理コマンド
 *
 * Usage:
 *   mesh infra status                          # 現在の環境表示
 *   mesh infra create-prod --customer <name>   # 本番環境作成
 */

import { Command } from 'commander';
import { runAzCommand, isAzureCliInstalled, getAzureLoginStatus } from '../core/azure/index.js';
import { loadConfig } from '../core/config.js';

// ============================================================
// Constants
// ============================================================

const SUBSCRIPTION = 'wish-box';
const KEY_VAULT = 'wishbox-kv';
const LOCATION = 'japaneast';
const APP_SERVICE_SKU = 'B1';
const POSTGRES_SKU = 'Standard_B1ms';
const POSTGRES_TIER = 'Burstable';
const POSTGRES_STORAGE = '32';
const POSTGRES_VERSION = '16';
const NODE_RUNTIME = 'NODE|20-lts';

// ============================================================
// Types
// ============================================================

interface CreateProdOptions {
  customer: string;
  skipDb?: boolean;
  dryRun?: boolean;
}

// ============================================================
// Command
// ============================================================

export function createInfraCommand(): Command {
  const command = new Command('infra')
    .description('Infrastructure management');

  // status サブコマンド
  command
    .command('status')
    .description('Show current environment status')
    .action(() => {
      handleStatus();
    });

  // create-prod サブコマンド
  command
    .command('create-prod')
    .description('Create production environment for a customer')
    .requiredOption('--customer <name>', 'Customer name (used for resource naming)')
    .option('--skip-db', 'Skip PostgreSQL creation')
    .option('--dry-run', 'Show commands without executing')
    .action((options: CreateProdOptions) => {
      handleCreateProd(options);
    });

  return command;
}

// ============================================================
// Handlers
// ============================================================

function handleStatus(): void {
  const config = loadConfig();

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                  Infrastructure Status                     ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  if (!config?.azure) {
    console.log('  No Azure environment configured.');
    console.log('');
    console.log('  Setup options:');
    console.log('    Demo: mesh init <project> --azure demo');
    console.log('    Prod: mesh infra create-prod --customer <name>');
  } else {
    console.log(`  Environment: ${config.azure.environment}`);
    console.log(`  Subscription: ${config.azure.subscription}`);
    console.log(`  Resource Group: ${config.azure.resourceGroup}`);
    console.log('');
    console.log('  Resources:');
    console.log(`    API: ${config.azure.api.url}`);
    console.log(`    Web: ${config.azure.web.url}`);
    console.log(`    DB: ${config.azure.postgres.host}`);
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

function handleCreateProd(options: CreateProdOptions): void {
  const { customer, skipDb, dryRun } = options;

  // 名前のバリデーション
  if (!/^[a-z0-9-]+$/.test(customer)) {
    console.error('❌ Customer name must be lowercase alphanumeric with hyphens only');
    process.exit(1);
  }

  // Azure CLI チェック
  if (!dryRun) {
    if (!isAzureCliInstalled()) {
      console.error('❌ Azure CLI not installed. Install with: brew install azure-cli');
      process.exit(1);
    }

    const loginStatus = getAzureLoginStatus();
    if (!loginStatus.loggedIn) {
      console.error('❌ Not logged in to Azure. Run: az login');
      process.exit(1);
    }
  }

  // リソース名を生成
  const resourceGroup = `${customer}-prod-rg`;
  const appServicePlan = `${customer}-prod-plan`;
  const apiApp = `${customer}-prod-api`;
  const webApp = `${customer}-prod-web`;
  const postgresServer = `${customer}-prod-pg`;
  const postgresPassword = generatePassword();
  const secretName = `${customer}-prod-pg-password`;

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('           Creating Production Environment                  ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Customer: ${customer}`);
  console.log(`  Subscription: ${SUBSCRIPTION}`);
  console.log(`  Location: ${LOCATION}`);
  console.log('');
  console.log('  Resources to create:');
  console.log(`    Resource Group: ${resourceGroup}`);
  console.log(`    App Service Plan: ${appServicePlan} (${APP_SERVICE_SKU})`);
  console.log(`    API App: ${apiApp}`);
  console.log(`    Web App: ${webApp}`);
  if (!skipDb) {
    console.log(`    PostgreSQL: ${postgresServer} (${POSTGRES_SKU})`);
    console.log(`    Key Vault Secret: ${secretName}`);
  }
  console.log('');

  if (dryRun) {
    console.log('───────────────────────────────────────────────────────────');
    console.log('  DRY RUN - Commands that would be executed:');
    console.log('───────────────────────────────────────────────────────────');
    console.log('');
    printCommands(customer, resourceGroup, appServicePlan, apiApp, webApp, postgresServer, postgresPassword, secretName, skipDb);
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    return;
  }

  console.log('───────────────────────────────────────────────────────────');
  console.log('  Creating resources...');
  console.log('───────────────────────────────────────────────────────────');
  console.log('');

  // 1. Resource Group 作成
  console.log('  [1/6] Creating Resource Group...');
  const rgResult = runAzCommand([
    'group', 'create',
    '--name', resourceGroup,
    '--location', LOCATION,
  ]);
  if (!rgResult.success) {
    console.error(`  ❌ Failed: ${rgResult.error}`);
    process.exit(1);
  }
  console.log('  ✅ Resource Group created');

  // 2. App Service Plan 作成
  console.log('  [2/6] Creating App Service Plan...');
  const planResult = runAzCommand([
    'appservice', 'plan', 'create',
    '--name', appServicePlan,
    '--resource-group', resourceGroup,
    '--sku', APP_SERVICE_SKU,
    '--is-linux',
    '--location', LOCATION,
  ]);
  if (!planResult.success) {
    console.error(`  ❌ Failed: ${planResult.error}`);
    process.exit(1);
  }
  console.log('  ✅ App Service Plan created');

  // 3. API App Service 作成
  console.log('  [3/6] Creating API App Service...');
  const apiResult = runAzCommand([
    'webapp', 'create',
    '--name', apiApp,
    '--resource-group', resourceGroup,
    '--plan', appServicePlan,
    '--runtime', NODE_RUNTIME,
  ]);
  if (!apiResult.success) {
    console.error(`  ❌ Failed: ${apiResult.error}`);
    process.exit(1);
  }
  // HTTP/2 有効化
  runAzCommand(['webapp', 'config', 'set', '--name', apiApp, '--resource-group', resourceGroup, '--http20-enabled', 'true']);
  console.log('  ✅ API App Service created');

  // 4. Web App Service 作成
  console.log('  [4/6] Creating Web App Service...');
  const webResult = runAzCommand([
    'webapp', 'create',
    '--name', webApp,
    '--resource-group', resourceGroup,
    '--plan', appServicePlan,
    '--runtime', NODE_RUNTIME,
  ]);
  if (!webResult.success) {
    console.error(`  ❌ Failed: ${webResult.error}`);
    process.exit(1);
  }
  // HTTP/2 有効化
  runAzCommand(['webapp', 'config', 'set', '--name', webApp, '--resource-group', resourceGroup, '--http20-enabled', 'true']);
  console.log('  ✅ Web App Service created');

  // 5. PostgreSQL 作成（オプション）
  if (!skipDb) {
    console.log('  [5/6] Creating PostgreSQL Flexible Server...');
    const pgResult = runAzCommand([
      'postgres', 'flexible-server', 'create',
      '--name', postgresServer,
      '--resource-group', resourceGroup,
      '--location', LOCATION,
      '--tier', POSTGRES_TIER,
      '--sku-name', POSTGRES_SKU,
      '--storage-size', POSTGRES_STORAGE,
      '--version', POSTGRES_VERSION,
      '--admin-user', 'pgadmin',
      '--admin-password', postgresPassword,
      '--yes', // Skip confirmation
    ]);
    if (!pgResult.success) {
      console.error(`  ❌ Failed: ${pgResult.error}`);
      process.exit(1);
    }
    console.log('  ✅ PostgreSQL created');

    // 6. Key Vault にパスワード保存
    console.log('  [6/6] Storing password in Key Vault...');
    const kvResult = runAzCommand([
      'keyvault', 'secret', 'set',
      '--vault-name', KEY_VAULT,
      '--name', secretName,
      '--value', postgresPassword,
    ]);
    if (!kvResult.success) {
      console.error(`  ❌ Failed: ${kvResult.error}`);
      console.log(`  ⚠️  Password: ${postgresPassword}`);
      console.log('  Save this password manually!');
    } else {
      console.log('  ✅ Password stored in Key Vault');
    }
  } else {
    console.log('  [5/6] Skipping PostgreSQL (--skip-db)');
    console.log('  [6/6] Skipping Key Vault secret');
  }

  // 完了メッセージ
  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('           Production Environment Created!                  ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('  Resources:');
  console.log(`    API: https://${apiApp}.azurewebsites.net`);
  console.log(`    Web: https://${webApp}.azurewebsites.net`);
  if (!skipDb) {
    console.log(`    DB: ${postgresServer}.postgres.database.azure.com`);
  }
  console.log('');
  console.log('  Next steps:');
  console.log(`    1. Initialize project: mesh init <project> --azure prod --schema ${customer}`);
  console.log('    2. Configure environment variables');
  console.log('    3. Deploy: mesh deploy');
  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

// ============================================================
// Helpers
// ============================================================

function generatePassword(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < 24; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

function printCommands(
  _customer: string,
  resourceGroup: string,
  appServicePlan: string,
  apiApp: string,
  webApp: string,
  postgresServer: string,
  _password: string,
  secretName: string,
  skipDb?: boolean,
): void {
  console.log(`  # 1. Resource Group`);
  console.log(`  az group create --name ${resourceGroup} --location ${LOCATION}`);
  console.log('');
  console.log(`  # 2. App Service Plan`);
  console.log(`  az appservice plan create \\`);
  console.log(`    --name ${appServicePlan} \\`);
  console.log(`    --resource-group ${resourceGroup} \\`);
  console.log(`    --sku ${APP_SERVICE_SKU} --is-linux --location ${LOCATION}`);
  console.log('');
  console.log(`  # 3. API App Service`);
  console.log(`  az webapp create \\`);
  console.log(`    --name ${apiApp} \\`);
  console.log(`    --resource-group ${resourceGroup} \\`);
  console.log(`    --plan ${appServicePlan} \\`);
  console.log(`    --runtime "${NODE_RUNTIME}"`);
  console.log('');
  console.log(`  # 4. Web App Service`);
  console.log(`  az webapp create \\`);
  console.log(`    --name ${webApp} \\`);
  console.log(`    --resource-group ${resourceGroup} \\`);
  console.log(`    --plan ${appServicePlan} \\`);
  console.log(`    --runtime "${NODE_RUNTIME}"`);

  if (!skipDb) {
    console.log('');
    console.log(`  # 5. PostgreSQL Flexible Server`);
    console.log(`  az postgres flexible-server create \\`);
    console.log(`    --name ${postgresServer} \\`);
    console.log(`    --resource-group ${resourceGroup} \\`);
    console.log(`    --location ${LOCATION} \\`);
    console.log(`    --tier ${POSTGRES_TIER} --sku-name ${POSTGRES_SKU} \\`);
    console.log(`    --storage-size ${POSTGRES_STORAGE} --version ${POSTGRES_VERSION} \\`);
    console.log(`    --admin-user pgadmin --admin-password <password>`);
    console.log('');
    console.log(`  # 6. Store password in Key Vault`);
    console.log(`  az keyvault secret set \\`);
    console.log(`    --vault-name ${KEY_VAULT} \\`);
    console.log(`    --name ${secretName} \\`);
    console.log(`    --value <password>`);
  }
}
