/**
 * init コマンド
 *
 * プロジェクトの初期化
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { Command } from 'commander';
import {
  getDefaultConfig,
  withAzureDemo,
  saveConfig,
  createEnvExample,
  updateEnvLocal,
  normalizeSchemaName,
} from '../core/config.js';
import { initState } from '../core/state.js';
import {
  isAzureCliInstalled,
  getAzureLoginStatus,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
} from '../core/azure/index.js';
import { getSecret } from '../core/azure/keyvault.js';
import { buildDatabaseUrlFromConfig, ensureDemoSchema } from '../core/azure/postgres.js';
import { ensureDemoAppServices, getDemoAppServiceNames } from '../core/azure/appservice.js';
import { generateProject } from '../templates/index.js';

export function createInitCommand(): Command {
  return new Command('init')
    .description('Initialize a new project with Azure stack')
    .argument('[name]', 'Project name (defaults to current directory name)')
    .option('--azure <env>', 'Connect to Azure environment (demo, dev, staging, prod)')
    .option('--schema <name>', 'PostgreSQL schema name (defaults to project name)')
    .option('--force', 'Overwrite existing files')
    .action(async (name: string | undefined, options: {
      azure?: string;
      schema?: string;
      force?: boolean;
    }) => {
      const cwd = process.cwd();

      // プロジェクト名を決定
      const projectName = name ?? path.basename(cwd);
      const targetDir = name ? path.join(cwd, name) : cwd;

      // ディレクトリチェック
      if (name && fs.existsSync(targetDir)) {
        if (!options.force) {
          console.error(`Directory already exists: ${targetDir}`);
          console.error('Use --force to overwrite');
          process.exit(1);
        }
      }

      // 既存の .mesh ディレクトリがあるかチェック
      if (fs.existsSync(path.join(targetDir, '.mesh')) && !options.force) {
        console.error('Project already initialized (.mesh directory exists)');
        console.error('Use --force to reinitialize');
        process.exit(1);
      }

      console.log(`
═══════════════════════════════════════════════════════════
                  Initializing Project
═══════════════════════════════════════════════════════════

  Name:   ${projectName}
  Target: ${targetDir}

───────────────────────────────────────────────────────────
  Tech Stack
───────────────────────────────────────────────────────────
  Language:     TypeScript 5.7
  Frontend:     Next.js 14 (App Router)
  API:          Hono 4.6 (Node.js)
  Validation:   Zod 3.23
  Database:     PostgreSQL + Drizzle ORM
  Testing:      Vitest
  Build:        Turbo (monorepo)
`);

      // ディレクトリ作成
      if (name) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      // 設定を作成
      let config = getDefaultConfig(projectName);

      // スキーマ名を設定（正規化して保存）
      if (options.schema) {
        config.project.schema = normalizeSchemaName(options.schema);
      }

      // Azure 環境の設定
      let databaseUrl: string | null = null;

      if (options.azure === 'demo') {
        config = withAzureDemo(config, options.schema);

        // プロジェクト固有の App Service 名を設定
        const appServiceNames = getDemoAppServiceNames(projectName);
        config.azure!.api.name = appServiceNames.api;
        config.azure!.api.url = `https://${appServiceNames.api}.azurewebsites.net`;
        config.azure!.web.name = appServiceNames.web;
        config.azure!.web.url = `https://${appServiceNames.web}.azurewebsites.net`;

        console.log('  Azure:  demo environment');
        console.log('');

        // Azure CLI チェック
        if (!isAzureCliInstalled()) {
          printAzureCliNotInstalledWarning();
          console.log('Continuing without Azure connection...\n');
        } else {
          const loginStatus = getAzureLoginStatus();

          if (!loginStatus.loggedIn) {
            printAzureNotLoggedInWarning();
            console.log('Continuing without Azure connection...\n');
          } else {
            console.log(`  User:   ${loginStatus.user}`);
            console.log('');

            // App Service の存在確認・作成
            console.log('Checking App Services...');
            const appServiceResult = ensureDemoAppServices(projectName);

            if (appServiceResult.api.exists && appServiceResult.web.exists) {
              if (appServiceResult.created) {
                console.log('✅ App Services created\n');
              } else {
                console.log(`  API: ${appServiceResult.api.url}`);
                console.log(`  Web: ${appServiceResult.web.url}`);
                console.log('✅ App Services ready\n');
              }

              // 実際の URL で config を更新
              if (appServiceResult.api.url) {
                config.azure!.api.url = appServiceResult.api.url;
              }
              if (appServiceResult.web.url) {
                config.azure!.web.url = appServiceResult.web.url;
              }
            } else {
              console.log('⚠️  Could not verify App Services (will set up later)\n');
            }

            // Key Vault からパスワード取得
            console.log('Fetching database password from Key Vault...');
            const secretResult = getSecret(
              config.azure!.keyVault,
              config.azure!.postgres.keyVaultSecret,
            );

            if (secretResult.success && secretResult.value) {
              databaseUrl = buildDatabaseUrlFromConfig(config, secretResult.value);
              console.log('✅ Database password retrieved\n');

              // スキーマの確認・作成
              console.log('Checking PostgreSQL schema...');
              await ensureDemoSchema(databaseUrl, config.project.schema);
              console.log('');
            } else {
              console.log('⚠️  Could not retrieve password (will set up later)\n');
            }
          }
        }
      }

      // プロジェクト構造を生成
      console.log('Generating project structure...');
      generateProject(targetDir, config);

      // 設定ファイルを保存
      saveConfig(config, targetDir);

      // state.json を初期化
      initState(targetDir);

      // .env.example を生成
      createEnvExample(targetDir, config);

      // .env.local を生成（DATABASE_URL があれば）
      if (databaseUrl) {
        updateEnvLocal(targetDir, {
          DATABASE_URL: databaseUrl,
        });

        if (config.azure) {
          updateEnvLocal(targetDir, {
            NEXT_PUBLIC_API_URL: config.azure.api.url,
          });
        }
      }

      // 完了メッセージ
      printInitComplete(projectName, targetDir, config, databaseUrl);
    });
}

function printInitComplete(
  projectName: string,
  targetDir: string,
  config: import('../types/config.js').MeshConfig,
  databaseUrl: string | null,
): void {
  const relativePath = path.relative(process.cwd(), targetDir);
  const cdCommand = relativePath ? `cd ${relativePath}` : '';

  console.log(`
═══════════════════════════════════════════════════════════
                    Project Created!
═══════════════════════════════════════════════════════════

  Project:  ${projectName}
  Schema:   ${config.project.schema}
  Config:   .mesh/config.json
`);

  if (config.azure) {
    console.log(`  Azure Environment: ${config.azure.environment}`);
    console.log(`  API URL: ${config.azure.api.url}`);
    console.log(`  Web URL: ${config.azure.web.url}`);
  }

  console.log(`
───────────────────────────────────────────────────────────
                      Next Steps
───────────────────────────────────────────────────────────
`);

  if (cdCommand) {
    console.log(`  1. ${cdCommand}`);
    console.log('  2. pnpm install');
  } else {
    console.log('  1. pnpm install');
  }

  if (!databaseUrl) {
    console.log('  3. mesh db setup --azure demo');
  }

  console.log(`
  Then:
    pnpm dev             # Start development servers
    mesh db push         # Sync database schema
    mesh status          # Check project status

═══════════════════════════════════════════════════════════
`);
}
