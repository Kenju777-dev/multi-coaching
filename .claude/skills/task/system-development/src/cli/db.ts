/**
 * db コマンド
 *
 * データベース接続管理
 */

import { Command } from 'commander';
import {
  loadConfig,
  saveConfig,
  withAzureDemo,
  updateEnvLocal,
  getDefaultConfig,
  normalizeSchemaName,
} from '../core/config.js';
import {
  isAzureCliInstalled,
  getAzureLoginStatus,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
} from '../core/azure/index.js';
import { getSecret } from '../core/azure/keyvault.js';
import {
  testConnection,
  buildDatabaseUrlFromConfig,
  runDrizzleGenerate,
  runDrizzleMigrate,
  runDrizzlePush,
  runDrizzleStudio,
  executeSqlFile,
  executeSqlDirectory,
} from '../core/azure/postgres.js';

export function createDbCommand(): Command {
  const db = new Command('db').description('Database connection management');

  // ============================================================
  // db setup
  // ============================================================
  db.command('setup')
    .description('Setup database connection')
    .option('--azure <env>', 'Azure environment (demo, dev, staging, prod)', 'demo')
    .option('--schema <name>', 'PostgreSQL schema name')
    .option('--project <name>', 'Project name (for new config)')
    .action(async (options: { azure?: string; schema?: string; project?: string }) => {
      const cwd = process.cwd();

      // 設定を読み込むか新規作成
      let config = loadConfig(cwd);

      if (!config) {
        const projectName = options.project ?? 'my-project';
        console.log(`Creating new config for project: ${projectName}`);
        config = getDefaultConfig(projectName);
      }

      // スキーマ名を更新（正規化して保存）
      if (options.schema) {
        config.project.schema = normalizeSchemaName(options.schema);
      }

      // Azure 環境の設定
      if (options.azure === 'demo') {
        config = withAzureDemo(config, options.schema);
      }

      // Azure CLI チェック
      if (!isAzureCliInstalled()) {
        printAzureCliNotInstalledWarning();
        console.log('Saving config without Azure connection...\n');
        saveConfig(config, cwd);
        printManualSetupInstructions(config);
        return;
      }

      // ログインチェック
      const loginStatus = getAzureLoginStatus();
      if (!loginStatus.loggedIn) {
        printAzureNotLoggedInWarning();
        console.log('Saving config without Azure connection...\n');
        saveConfig(config, cwd);
        printManualSetupInstructions(config);
        return;
      }

      console.log(`Logged in as: ${loginStatus.user}`);
      console.log(`Subscription: ${loginStatus.subscription}\n`);

      // Key Vault からパスワード取得
      if (!config.azure) {
        console.error('Azure configuration is missing');
        return;
      }

      console.log('Fetching database password from Key Vault...');
      const secretResult = getSecret(
        config.azure.keyVault,
        config.azure.postgres.keyVaultSecret,
      );

      if (!secretResult.success || !secretResult.value) {
        console.log('\nSaving config without DATABASE_URL...');
        saveConfig(config, cwd);
        printManualSetupInstructions(config);
        return;
      }

      // DATABASE_URL を生成
      const databaseUrl = buildDatabaseUrlFromConfig(config, secretResult.value);

      // .env.local を更新
      console.log('Updating .env.local...');
      updateEnvLocal(cwd, {
        DATABASE_URL: databaseUrl,
      });

      // 設定を保存
      saveConfig(config, cwd);

      // 接続テスト
      console.log('\nTesting connection...');
      const testResult = await testConnection(databaseUrl);

      if (testResult.success) {
        console.log('✅ Connection successful!\n');
      } else {
        console.log(`⚠️  Connection test failed: ${testResult.message}`);
        console.log('   Check your firewall rules and credentials.\n');
      }

      printSetupComplete(config);
    });

  // ============================================================
  // db status
  // ============================================================
  db.command('status')
    .description('Check database connection status')
    .action(async () => {
      const cwd = process.cwd();
      const config = loadConfig(cwd);

      if (!config) {
        console.log('No config found. Run: mesh db setup\n');
        return;
      }

      console.log(`Project: ${config.project.name}`);
      console.log(`Schema: ${config.project.schema}`);

      if (config.azure) {
        console.log(`\nAzure Environment: ${config.azure.environment}`);
        console.log(`PostgreSQL Host: ${config.azure.postgres.host}`);
        console.log(`Database: ${config.azure.postgres.database}`);
      }

      // .env.local から DATABASE_URL を読み込んでテスト
      const fs = await import('node:fs');
      const path = await import('node:path');
      const envPath = path.join(cwd, '.env.local');

      if (!fs.existsSync(envPath)) {
        console.log('\n⚠️  .env.local not found. Run: mesh db setup\n');
        return;
      }

      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/^DATABASE_URL=(.+)$/m);

      if (!match?.[1]) {
        console.log('\n⚠️  DATABASE_URL not found in .env.local\n');
        return;
      }

      console.log('\nTesting connection...');
      const testResult = await testConnection(match[1]);

      if (testResult.success) {
        console.log('✅ Connection OK\n');
      } else {
        console.log(`❌ Connection failed: ${testResult.message}\n`);
      }
    });

  // ============================================================
  // db generate
  // ============================================================
  db.command('generate')
    .description('Generate migration SQL from schema changes')
    .action(async () => {
      const cwd = process.cwd();

      console.log('Running drizzle-kit generate...\n');
      const result = runDrizzleGenerate(cwd);

      if (result.success) {
        console.log('✅ Migration SQL generated\n');
        if (result.output) {
          console.log(result.output);
        }
      } else {
        console.log('❌ Generate failed\n');
        if (result.error) {
          console.log(result.error);
        }
      }
    });

  // ============================================================
  // db migrate
  // ============================================================
  db.command('migrate')
    .description('Run Drizzle migrations')
    .action(async () => {
      const cwd = process.cwd();

      console.log('Running drizzle-kit migrate...\n');
      const result = runDrizzleMigrate(cwd);

      if (result.success) {
        console.log('✅ Migrations applied successfully\n');
        if (result.output) {
          console.log(result.output);
        }
      } else {
        console.log('❌ Migration failed\n');
        if (result.error) {
          console.log(result.error);
        }
      }
    });

  // ============================================================
  // db push
  // ============================================================
  db.command('push')
    .description('Push schema changes (development only)')
    .action(async () => {
      const cwd = process.cwd();

      console.log('Running drizzle-kit push...\n');
      const result = runDrizzlePush(cwd);

      if (result.success) {
        console.log('✅ Schema pushed successfully\n');
        if (result.output) {
          console.log(result.output);
        }
      } else {
        console.log('❌ Push failed\n');
        if (result.error) {
          console.log(result.error);
        }
      }
    });

  // ============================================================
  // db studio
  // ============================================================
  db.command('studio')
    .description('Open Drizzle Studio')
    .action(async () => {
      const cwd = process.cwd();

      console.log('Starting Drizzle Studio...\n');
      runDrizzleStudio(cwd);
    });

  // ============================================================
  // db exec
  // ============================================================
  db.command('exec')
    .description('Execute SQL file or directory')
    .option('-f, --file <path>', 'SQL file to execute')
    .option('-d, --dir <path>', 'Directory containing SQL files (executed in alphabetical order)')
    .action(async (options: { file?: string; dir?: string }) => {
      const cwd = process.cwd();
      const path = await import('node:path');

      if (!options.file && !options.dir) {
        console.error('Error: Specify --file or --dir\n');
        console.log('Usage:');
        console.log('  mesh db exec --file <path>   Execute a single SQL file');
        console.log('  mesh db exec --dir <path>    Execute all SQL files in directory\n');
        process.exit(1);
      }

      // .env.local から DATABASE_URL を取得
      const fs = await import('node:fs');
      const envPath = path.join(cwd, '.env.local');

      if (!fs.existsSync(envPath)) {
        console.error('Error: .env.local not found. Run: mesh db setup\n');
        process.exit(1);
      }

      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/^DATABASE_URL=(.+)$/m);

      if (!match?.[1]) {
        console.error('Error: DATABASE_URL not found in .env.local\n');
        process.exit(1);
      }

      const databaseUrl = match[1];

      if (options.file) {
        // 単一ファイル実行
        const filePath = path.isAbsolute(options.file)
          ? options.file
          : path.join(cwd, options.file);

        console.log(`Executing SQL file: ${options.file}\n`);

        const result = await executeSqlFile(databaseUrl, filePath);

        if (result.success) {
          console.log(`✅ ${result.message}\n`);
        } else {
          console.error(`❌ ${result.error}\n`);
          process.exit(1);
        }
      }

      if (options.dir) {
        // ディレクトリ内のファイルを順次実行
        const dirPath = path.isAbsolute(options.dir)
          ? options.dir
          : path.join(cwd, options.dir);

        console.log(`Executing SQL files in: ${options.dir}\n`);

        const result = await executeSqlDirectory(databaseUrl, dirPath);

        console.log(`
───────────────────────────────────────────────────────────
  Execution Summary
───────────────────────────────────────────────────────────
  Total files:  ${result.total}
  Successful:   ${result.success}
  Failed:       ${result.failed.length}
`);

        if (result.failed.length > 0) {
          console.log('  Failed files:');
          for (const f of result.failed) {
            console.log(`    - ${f}`);
          }
          console.log('');
          process.exit(1);
        }
      }
    });

  return db;
}

// ============================================================
// Helper Functions
// ============================================================

function printManualSetupInstructions(config: import('../types/config.js').MeshConfig): void {
  if (!config.azure) return;

  console.log(`
Manual Setup Instructions:

1. Get the database password:
   az keyvault secret show \\
     --vault-name ${config.azure.keyVault} \\
     --name ${config.azure.postgres.keyVaultSecret} \\
     --query value -o tsv

2. Create .env.local with:
   DATABASE_URL=postgresql://${config.azure.postgres.user}:<password>@${config.azure.postgres.host}:5432/${config.azure.postgres.database}?schema=${config.project.schema}&sslmode=require

3. Push schema:
   mesh db push
`);
}

function printSetupComplete(config: import('../types/config.js').MeshConfig): void {
  console.log(`
═══════════════════════════════════════════════════════════
                    Setup Complete
═══════════════════════════════════════════════════════════

  Project: ${config.project.name}
  Schema:  ${config.project.schema}
  Config:  .mesh/config.json
  Env:     .env.local

  Next steps:
    1. mesh db status     # Verify connection
    2. mesh db push       # Push schema (dev)
    3. mesh db studio     # Browse data (Drizzle Studio)

═══════════════════════════════════════════════════════════
`);
}
