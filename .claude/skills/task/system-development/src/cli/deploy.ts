/**
 * deploy コマンド
 *
 * deploy-settings.json の設定に基づき、指定環境へデプロイする。
 * シークレット・環境変数の設定は `nickq secret set` で別途行う。
 *
 * Usage:
 *   nickq deploy --demo --target all
 *   nickq deploy --production --target api --skip-build
 *   nickq deploy --demo --health-check-only
 */

import { Command } from 'commander';
import { loadDeployConfig, getEnvConfig, getApiUrl, resolveEnv } from './nickq.js';
import type { DeployEnvConfig } from './nickq.js';
import {
  isAzureCliInstalled,
  getAzureLoginStatus,
  runAzCommand,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
} from '../core/azure/index.js';
import {
  buildProject,
  deployToAppService,
  getAppServiceStatus,
  checkAppService,
  getAppServiceSettings,
  setAppServiceSettings,
} from '../core/azure/appservice.js';
import {
  buildDatabaseUrl,
  runDrizzleMigrate,
} from '../core/azure/postgres.js';
import { getSecret } from '../core/azure/keyvault.js';

// ============================================================
// Types
// ============================================================

type DeployTarget = 'web' | 'api' | 'all';

interface DeployOptions {
  demo?: boolean;
  production?: boolean;
  target: string;
  skipBuild?: boolean;
  migrate?: boolean;
  healthCheck?: boolean;
  healthCheckOnly?: boolean;
}

// ============================================================
// Helpers
// ============================================================

function ensureAppService(
  name: string,
  resourceGroup: string,
  plan: string,
  runtime: string,
): boolean {
  const check = checkAppService(name, resourceGroup);
  if (check.exists) {
    console.log(`  App Service ${name}: exists`);
    return true;
  }

  console.log(`  Creating App Service: ${name}...`);
  const result = runAzCommand([
    'webapp', 'create',
    '--name', name,
    '--resource-group', resourceGroup,
    '--plan', plan,
    '--runtime', runtime,
    '--output', 'json',
  ]);

  if (!result.success) {
    console.error(`  Failed to create ${name}: ${result.error}`);
    return false;
  }

  // HTTP/2 有効化
  runAzCommand([
    'webapp', 'config', 'set',
    '--name', name,
    '--resource-group', resourceGroup,
    '--http20-enabled', 'true',
  ]);

  console.log(`  Created: https://${name}.azurewebsites.net`);
  return true;
}

/**
 * App Service の環境変数が設定されているか確認し、未設定なら警告
 */
function checkEnvVars(appName: string, resourceGroup: string, requiredKeys: string[]): void {
  const settings = getAppServiceSettings(appName, resourceGroup);
  if (!settings) return;

  const missing = requiredKeys.filter((key) => !(key in settings));
  if (missing.length > 0) {
    console.log(`\n  WARNING: Missing environment variables on ${appName}:`);
    for (const key of missing) {
      console.log(`    - ${key}`);
    }
    console.log(`  Run: nickq secret set --demo  (or --production)\n`);
  }
}

async function runHealthCheck(
  url: string,
  maxRetries: number,
  retryIntervalMs: number,
): Promise<boolean> {
  for (let i = 1; i <= maxRetries; i++) {
    console.log(`  Health check attempt ${i}/${maxRetries}: ${url}`);

    try {
      const response = await fetch(url);
      if (response.ok) {
        console.log(`  Health check passed (status: ${response.status})`);
        return true;
      }
      console.log(`  Status: ${response.status} (retrying...)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  Failed: ${msg} (retrying...)`);
    }

    if (i < maxRetries) {
      await new Promise((resolve) => setTimeout(resolve, retryIntervalMs));
    }
  }

  console.error('  Health check failed after all retries');
  return false;
}

// ============================================================
// Deploy Flow
// ============================================================

async function handleDeploy(options: DeployOptions): Promise<void> {
  const cwd = process.cwd();
  const env = resolveEnv(options);

  // 1. Config 読み込み
  const config = loadDeployConfig(cwd, env);
  if (!config) {
    console.error('deploy-settings.json not found.');
    console.error('Expected at: .claude/config/deploy-settings.json\n');
    process.exit(1);
  }

  let envConfig: DeployEnvConfig;
  try {
    envConfig = getEnvConfig(config, env);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }

  const target = options.target as DeployTarget;
  if (!['web', 'api', 'all'].includes(target)) {
    console.error(`Invalid target: ${target}. Use: web, api, or all`);
    process.exit(1);
  }

  // 2. Azure CLI チェック
  if (!isAzureCliInstalled()) {
    printAzureCliNotInstalledWarning();
    process.exit(1);
  }

  const loginStatus = getAzureLoginStatus();
  if (!loginStatus.loggedIn) {
    printAzureNotLoggedInWarning();
    process.exit(1);
  }

  console.log(`
=====================================================================
                    nickq deploy
=====================================================================

  Project:      ${config.project.name}
  Environment:  ${env}
  Target:       ${target}
  User:         ${loginStatus.user}
`);

  // 3. Health check only
  if (options.healthCheckOnly) {
    console.log('---------------------------------------------------------------------');
    console.log('  Running health check only...');
    console.log('---------------------------------------------------------------------\n');

    const apiUrl = getApiUrl(envConfig);
    const hcUrl = `${apiUrl}${config.deploy.healthCheck.path}`;
    const passed = await runHealthCheck(
      hcUrl,
      config.deploy.healthCheck.maxRetries,
      config.deploy.healthCheck.retryIntervalMs,
    );

    if (passed) {
      console.log('\nHealth check PASSED');
    } else {
      console.log('\nHealth check FAILED');
      process.exit(1);
    }
    return;
  }

  // 4. Build
  if (!options.skipBuild) {
    console.log('---------------------------------------------------------------------');
    console.log('  Building project...');
    console.log('---------------------------------------------------------------------\n');

    const apiUrl = getApiUrl(envConfig);
    process.env['NEXT_PUBLIC_API_URL'] = apiUrl;

    const buildResult = buildProject(cwd);

    if (!buildResult.success) {
      console.error('\nBuild failed. Fix errors and retry.\n');
      process.exit(1);
    }

    console.log('\nBuild successful.\n');
  } else {
    console.log('  (Skipping build)\n');
  }

  // 5. Database Migration + Seed
  if (options.migrate !== false && (target === 'api' || target === 'all')) {
    console.log('---------------------------------------------------------------------');
    console.log('  Running database migrations...');
    console.log('---------------------------------------------------------------------\n');

    const import_path_early = await import('node:path');
    const apiPath = import_path_early.join(cwd, 'apps', 'api');

    // DB password を Key Vault から取得
    const dbPwResult = getSecret(config.azure.keyVault, envConfig.postgres.keyVaultSecret);
    if (dbPwResult.success && dbPwResult.value) {
      const databaseUrl = buildDatabaseUrl(
        envConfig.postgres.host,
        envConfig.postgres.database,
        envConfig.postgres.user,
        dbPwResult.value,
        envConfig.postgres.schema,
      );
      process.env['DATABASE_URL'] = databaseUrl;

      const { spawnSync } = await import('node:child_process');

      // Demo 環境：全テーブル削除
      if (env === 'demo') {
        console.log('  [Demo] Dropping all tables...');
        const dropResult = spawnSync('npx', ['drizzle-kit', 'drop'], {
          cwd: apiPath,
          encoding: 'utf-8',
          shell: true,
          env: { ...process.env, DATABASE_URL: databaseUrl },
          input: 'yes\n', // 確認プロンプトに自動応答
        });

        if (dropResult.status !== 0) {
          console.log('  Drop tables failed (continuing anyway)');
          if (dropResult.stderr) {
            console.log(`  ${dropResult.stderr.slice(0, 300)}`);
          }
        } else {
          console.log('  All tables dropped.\n');
        }
      }

      // Migration (apps/api/ から実行)
      const migrateResult = runDrizzleMigrate(apiPath);

      if (!migrateResult.success) {
        console.error('  Migration failed. Aborting deployment.');
        if (migrateResult.error) {
          console.error(`  ${migrateResult.error}`);
        }
        process.exit(1);
      }
      console.log('  Migrations applied.\n');

      // Seed 実行判定
      let shouldRunSeed = false;
      if (env === 'demo') {
        // Demo: 常に実行
        shouldRunSeed = true;
        console.log('  [Demo] Running seed (always)...');
      } else {
        // Production: users テーブルが空の場合のみ実行
        console.log('  [Production] Checking if seed is needed...');
        const checkScript = `
          const sql = (await import('postgres')).default(
            process.env.DATABASE_URL, { ssl: { rejectUnauthorized: false } }
          );
          try {
            const [{count}] = await sql\`SELECT COUNT(*) as count FROM users\`;
            console.log(count);
          } finally {
            await sql.end();
          }
        `;
        const checkResult = spawnSync(
          'node',
          ['--input-type=module', '-e', checkScript],
          {
            cwd: apiPath,
            encoding: 'utf-8',
            env: { ...process.env, DATABASE_URL: databaseUrl },
          }
        );

        if (checkResult.status === 0) {
          const userCount = parseInt(checkResult.stdout.trim(), 10);
          shouldRunSeed = userCount === 0;
          if (shouldRunSeed) {
            console.log('  Users table is empty. Running seed...');
          } else {
            console.log(`  Users table has ${userCount} records. Skipping seed.\n`);
          }
        } else {
          const errMsg = checkResult.stderr?.trim() || '';
          if (errMsg.includes('does not exist')) {
            // テーブル未作成 = 初回デプロイ → seed 必要
            shouldRunSeed = true;
            console.log('  Users table does not exist yet. Running seed...');
          } else {
            console.error(`  Seed check error: ${errMsg}`);
            console.log('  Could not check users table. Skipping seed for safety.\n');
          }
        }
      }

      // Seed 実行
      if (shouldRunSeed) {
        const seedResult = spawnSync('npx', ['tsx', 'src/db/seed.ts'], {
          cwd: apiPath,
          encoding: 'utf-8',
          shell: true,
          env: { ...process.env, DATABASE_URL: databaseUrl },
        });

        if (seedResult.status !== 0) {
          console.log('  Seed failed (continuing with deployment)');
          if (seedResult.stderr) {
            console.log(`  ${seedResult.stderr.slice(0, 500)}`);
          }
        } else {
          console.log('  Seed completed.\n');
        }
      }
    } else {
      console.error('  Could not get DB password from Key Vault. Aborting deployment.');
      process.exit(1);
    }
  }

  // 6. Ensure App Service exists
  console.log('---------------------------------------------------------------------');
  console.log('  Ensuring App Services exist...');
  console.log('---------------------------------------------------------------------\n');

  const plan = envConfig.appServicePlan ?? `${config.project.name}-${env}-plan`;
  const runtime = config.infra.nodeRuntime;

  if (target === 'api' || target === 'all') {
    if (!ensureAppService(envConfig.api.name, envConfig.resourceGroup, plan, runtime)) {
      console.error('\nFailed to ensure API App Service.\n');
      process.exit(1);
    }
  }

  if (target === 'web' || target === 'all') {
    if (!ensureAppService(envConfig.web.name, envConfig.resourceGroup, plan, runtime)) {
      console.error('\nFailed to ensure Web App Service.\n');
      process.exit(1);
    }
  }

  console.log('');

  // 7. Check environment variables (warn if not set)
  console.log('---------------------------------------------------------------------');
  console.log('  Checking environment variables...');
  console.log('---------------------------------------------------------------------\n');

  if (target === 'api' || target === 'all') {
    checkEnvVars(envConfig.api.name, envConfig.resourceGroup, ['DATABASE_URL', 'NODE_ENV']);
  }

  if (target === 'web' || target === 'all') {
    checkEnvVars(envConfig.web.name, envConfig.resourceGroup, ['NEXT_PUBLIC_API_URL', 'NODE_ENV']);
  }

  // 7.5. Configure startup commands (BEFORE deploy — Azure uses this during startup)
  console.log('---------------------------------------------------------------------');
  console.log('  Configuring startup commands...');
  console.log('---------------------------------------------------------------------\n');

  if (target === 'api' || target === 'all') {
    const startupResult = runAzCommand([
      'webapp', 'config', 'set',
      '--name', envConfig.api.name,
      '--resource-group', envConfig.resourceGroup,
      '--startup-file', 'node dist/index.js',
    ]);
    console.log(`  API startup: node dist/index.js ${startupResult.success ? '' : '(failed)'}`);
  }

  if (target === 'web' || target === 'all') {
    const startupResult = runAzCommand([
      'webapp', 'config', 'set',
      '--name', envConfig.web.name,
      '--resource-group', envConfig.resourceGroup,
      '--startup-file', 'node apps/web/server.js',
    ]);
    console.log(`  Web startup: node apps/web/server.js ${startupResult.success ? '' : '(failed)'}`);

    // Next.js standalone: Azure が HOSTNAME をコンテナ名に設定するため、
    // 明示的に 0.0.0.0 を指定して全インターフェースでリッスンさせる
    const hostnameResult = setAppServiceSettings(
      envConfig.web.name,
      { HOSTNAME: '0.0.0.0' },
      envConfig.resourceGroup,
    );
    console.log(`  Web HOSTNAME=0.0.0.0 ${hostnameResult.success ? '' : '(failed)'}`);
  }

  console.log('');

  // 8. Zip Deploy
  console.log('---------------------------------------------------------------------');
  console.log('  Deploying to Azure App Service (zip deploy)...');
  console.log('---------------------------------------------------------------------\n');

  let allSuccess = true;
  const import_path = await import('node:path');

  if (target === 'api' || target === 'all') {
    const apiPath = import_path.join(cwd, 'apps', 'api');
    console.log(`  Deploying API: ${envConfig.api.name}`);

    const result = deployToAppService(
      envConfig.resourceGroup,
      envConfig.api.name,
      apiPath,
      'api',
    );

    if (result.success) {
      console.log(`  API deployed: ${result.url}`);
    } else {
      console.error(`  API deployment failed: ${result.error}`);
      allSuccess = false;
    }
  }

  if (target === 'web' || target === 'all') {
    const webPath = import_path.join(cwd, 'apps', 'web');
    console.log(`  Deploying Web: ${envConfig.web.name}`);

    const result = deployToAppService(
      envConfig.resourceGroup,
      envConfig.web.name,
      webPath,
      'web',
    );

    if (result.success) {
      console.log(`  Web deployed: ${result.url}`);
    } else {
      console.error(`  Web deployment failed: ${result.error}`);

      // Docker ログを取得（起動クラッシュの原因特定用）
      console.log('\n  Fetching Docker container logs...');
      const { spawnSync: spawnSyncLog } = await import('node:child_process');
      // ログ出力を有効化
      runAzCommand([
        'webapp', 'log', 'config',
        '--name', envConfig.web.name,
        '--resource-group', envConfig.resourceGroup,
        '--docker-container-logging', 'filesystem',
      ]);
      // ログダウンロード
      const logFile = `/tmp/${envConfig.web.name}-logs.zip`;
      const logDir = `/tmp/${envConfig.web.name}-logs`;
      spawnSyncLog('rm', ['-rf', logFile, logDir], { encoding: 'utf-8' });
      const dlResult = runAzCommand([
        'webapp', 'log', 'download',
        '--name', envConfig.web.name,
        '--resource-group', envConfig.resourceGroup,
        '--log-file', logFile,
      ]);
      if (dlResult.success) {
        spawnSyncLog('unzip', ['-o', '-q', logFile, '-d', logDir], { encoding: 'utf-8' });
        const catResult = spawnSyncLog('bash', ['-c', `cat "${logDir}"/LogFiles/*docker*.log 2>/dev/null | tail -80`], { encoding: 'utf-8' });
        if (catResult.stdout?.trim()) {
          console.log(`  --- Docker logs (last 80 lines) ---`);
          console.log(catResult.stdout);
          console.log(`  --- End Docker logs ---`);
        } else {
          console.log('  No Docker logs found.');
        }
      } else {
        console.log(`  Could not download logs: ${dlResult.error?.slice(0, 200)}`);
      }

      allSuccess = false;
    }
  }

  console.log('');


  // 9. Health Check
  if (options.healthCheck !== false) {
    console.log('---------------------------------------------------------------------');
    console.log('  Running health check...');
    console.log('---------------------------------------------------------------------\n');

    // API Health Check
    if (target === 'api' || target === 'all') {
      const apiUrl = getApiUrl(envConfig);
      const hcUrl = `${apiUrl}${config.deploy.healthCheck.path}`;
      console.log('  [API]');
      const apiPassed = await runHealthCheck(
        hcUrl,
        config.deploy.healthCheck.maxRetries,
        config.deploy.healthCheck.retryIntervalMs,
      );
      if (!apiPassed) {
        allSuccess = false;
      }
      console.log('');
    }

    // Web Health Check（async deploy のため独自チェック）
    if (target === 'web' || target === 'all') {
      const webUrl = `https://${envConfig.web.name}.azurewebsites.net/`;
      console.log('  [Web]');
      // Web は async deploy なので起動まで余裕を持って待つ（最大120秒）
      const webPassed = await runHealthCheck(webUrl, 8, 15000);
      if (!webPassed) {
        allSuccess = false;
      }
      console.log('');
    }
  }

  // 10. Summary
  console.log(`
=====================================================================
          Deployment ${allSuccess ? 'Complete' : 'Failed'}
=====================================================================
`);

  if (target === 'all' || target === 'api') {
    const apiStatus = getAppServiceStatus(envConfig.resourceGroup, envConfig.api.name);
    console.log(`  API: https://${envConfig.api.name}.azurewebsites.net`);
    console.log(`       Status: ${apiStatus?.running ? 'Running' : 'Stopped'}`);
  }

  if (target === 'all' || target === 'web') {
    const webStatus = getAppServiceStatus(envConfig.resourceGroup, envConfig.web.name);
    console.log(`  Web: https://${envConfig.web.name}.azurewebsites.net`);
    console.log(`       Status: ${webStatus?.running ? 'Running' : 'Stopped'}`);
  }

  console.log('');

  if (!allSuccess) {
    process.exit(1);
  }
}

// ============================================================
// Command Definition
// ============================================================

export function createDeployCommand(): Command {
  return new Command('deploy')
    .description('Deploy to Azure App Service')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .option('-t, --target <target>', 'Deploy target: web, api, or all', 'all')
    .option('--skip-build', 'Skip the build step')
    .option('--no-migrate', 'Skip database migration')
    .option('--no-health-check', 'Skip health check after deploy')
    .option('--health-check-only', 'Only run health check (no deploy)')
    .action(async (options: DeployOptions) => {
      await handleDeploy(options);
    });
}
