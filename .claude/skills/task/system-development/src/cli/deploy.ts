/**
 * deploy コマンド
 *
 * Azure App Service へのデプロイ
 */

import { Command } from 'commander';
import { loadConfig } from '../core/config.js';
import {
  isAzureCliInstalled,
  getAzureLoginStatus,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
} from '../core/azure/index.js';
import {
  buildProject,
  deploy,
  getAppServiceStatus,
  type DeployTarget,
} from '../core/azure/appservice.js';
import { runDrizzleMigrate } from '../core/azure/postgres.js';

export function createDeployCommand(): Command {
  return new Command('deploy')
    .description('Deploy to Azure App Service')
    .option('-t, --target <target>', 'Deploy target: web, api, or all', 'all')
    .option('--dry-run', 'Show what would be deployed without deploying')
    .option('--skip-build', 'Skip the build step')
    .option('--no-migrate', 'Skip database migration')
    .action(async (options: {
      target: string;
      dryRun?: boolean;
      skipBuild?: boolean;
      migrate?: boolean;
    }) => {
      const cwd = process.cwd();

      // 設定読み込み
      const config = loadConfig(cwd);

      if (!config) {
        console.error('No config found. Run: mesh init\n');
        process.exit(1);
      }

      if (!config.azure) {
        console.error('Azure configuration is required for deployment.');
        console.error('Run: mesh init --azure demo\n');
        process.exit(1);
      }

      // Azure CLI チェック
      if (!isAzureCliInstalled()) {
        printAzureCliNotInstalledWarning();
        console.error('Azure CLI is required for deployment.\n');
        process.exit(1);
      }

      // ログインチェック
      const loginStatus = getAzureLoginStatus();
      if (!loginStatus.loggedIn) {
        printAzureNotLoggedInWarning();
        process.exit(1);
      }

      // ターゲットの検証
      const target = options.target as DeployTarget;
      if (!['web', 'api', 'all'].includes(target)) {
        console.error(`Invalid target: ${target}`);
        console.error('Use: web, api, or all\n');
        process.exit(1);
      }

      console.log(`
═══════════════════════════════════════════════════════════
                    Deploying to Azure
═══════════════════════════════════════════════════════════

  Project:      ${config.project.name}
  Environment:  ${config.azure.environment}
  Target:       ${target}
  User:         ${loginStatus.user}
`);

      // Dry run モード
      if (options.dryRun) {
        console.log('  Mode: DRY RUN (no changes will be made)\n');
        printDeployPlan(config, target);
        return;
      }

      // ビルド
      if (!options.skipBuild) {
        console.log('───────────────────────────────────────────────────────────');
        console.log('  Building project...');
        console.log('───────────────────────────────────────────────────────────\n');

        const buildResult = buildProject(cwd);

        if (!buildResult.success) {
          console.error('\n❌ Build failed. Fix errors and retry.\n');
          process.exit(1);
        }

        console.log('\n✅ Build successful\n');
      } else {
        console.log('  (Skipping build)\n');
      }

      // マイグレーション
      if (options.migrate !== false && (target === 'api' || target === 'all')) {
        console.log('───────────────────────────────────────────────────────────');
        console.log('  Running Drizzle migrations...');
        console.log('───────────────────────────────────────────────────────────\n');

        const migrateResult = runDrizzleMigrate(cwd);

        if (!migrateResult.success) {
          console.log('⚠️  Migration failed (continuing with deployment)\n');
        } else {
          console.log('✅ Migrations applied\n');
        }
      }

      // デプロイ
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Deploying to Azure App Service...');
      console.log('───────────────────────────────────────────────────────────');

      const results = deploy(config, target, cwd);

      // 結果表示
      const allSuccess = results.every((r) => r.success);

      console.log(`
═══════════════════════════════════════════════════════════
                    Deployment ${allSuccess ? 'Complete' : 'Failed'}
═══════════════════════════════════════════════════════════
`);

      if (allSuccess) {
        if (target === 'all' || target === 'api') {
          const apiStatus = getAppServiceStatus(
            config.azure.resourceGroup,
            config.azure.api.name,
          );
          console.log(`  API: ${config.azure.api.url}`);
          console.log(`       Status: ${apiStatus?.running ? '🟢 Running' : '🔴 Stopped'}`);
        }

        if (target === 'all' || target === 'web') {
          const webStatus = getAppServiceStatus(
            config.azure.resourceGroup,
            config.azure.web.name,
          );
          console.log(`  Web: ${config.azure.web.url}`);
          console.log(`       Status: ${webStatus?.running ? '🟢 Running' : '🔴 Stopped'}`);
        }

        console.log('');
      } else {
        for (const result of results) {
          if (!result.success) {
            console.error(`  Error: ${result.error}`);
          }
        }
        console.log('');
        process.exit(1);
      }
    });
}

function printDeployPlan(
  config: import('../types/config.js').MeshConfig,
  target: DeployTarget,
): void {
  if (!config.azure) return;

  console.log('───────────────────────────────────────────────────────────');
  console.log('  Deployment Plan');
  console.log('───────────────────────────────────────────────────────────\n');

  console.log(`  Resource Group: ${config.azure.resourceGroup}`);
  console.log('');

  if (target === 'all' || target === 'api') {
    console.log(`  API (${config.azure.api.name}):`);
    console.log(`    Source: ${config.paths.apps.api}/`);
    console.log(`    URL:    ${config.azure.api.url}`);
    console.log('');
  }

  if (target === 'all' || target === 'web') {
    console.log(`  Web (${config.azure.web.name}):`);
    console.log(`    Source: ${config.paths.apps.web}/`);
    console.log(`    URL:    ${config.azure.web.url}`);
    console.log('');
  }

  console.log('───────────────────────────────────────────────────────────');
  console.log('  To deploy, run without --dry-run');
  console.log('───────────────────────────────────────────────────────────\n');
}
