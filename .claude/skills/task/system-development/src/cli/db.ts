/**
 * db コマンド
 *
 * deploy-settings.json の設定に基づき、PostgreSQL データベースを管理する。
 *
 * Usage:
 *   nickq db status --demo
 *   nickq db exec --demo --file seed.sql
 *   nickq db migrate --production
 *   nickq db push --demo
 *   nickq db studio --demo
 *   nickq db setup --demo
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { Command } from 'commander';
import { loadDeployConfig, getEnvConfig, resolveEnv } from './nickq.js';
import type { DeployEnvConfig } from './nickq.js';
import {
  isAzureCliInstalled,
  getAzureLoginStatus,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
} from '../core/azure/index.js';
import { getSecret } from '../core/azure/keyvault.js';
import {
  testConnection,
  buildDatabaseUrl,
  checkSchema,
  createSchema,
  runDrizzleMigrate,
  runDrizzlePush,
  runDrizzleStudio,
  executeSqlFile,
  executeSqlDirectory,
} from '../core/azure/postgres.js';

// ============================================================
// Types
// ============================================================

interface EnvOptions {
  demo?: boolean;
  production?: boolean;
}

// ============================================================
// Helpers
// ============================================================

function resolveDatabaseUrl(
  vaultName: string,
  envConfig: DeployEnvConfig,
): string | null {
  if (!isAzureCliInstalled()) {
    printAzureCliNotInstalledWarning();
    return null;
  }

  const loginStatus = getAzureLoginStatus();
  if (!loginStatus.loggedIn) {
    printAzureNotLoggedInWarning();
    return null;
  }

  const secretResult = getSecret(vaultName, envConfig.postgres.keyVaultSecret);
  if (!secretResult.success || !secretResult.value) {
    console.error(`Failed to get DB password from Key Vault (secret: ${envConfig.postgres.keyVaultSecret})`);
    return null;
  }

  return buildDatabaseUrl(
    envConfig.postgres.host,
    envConfig.postgres.database,
    envConfig.postgres.user,
    secretResult.value,
    envConfig.postgres.schema,
  );
}

// ============================================================
// Command Definition
// ============================================================

export function createDbCommand(): Command {
  const db = new Command('db').description('Database management');

  // ============================================================
  // db status
  // ============================================================
  db.command('status')
    .description('Check database connection and schema status')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action(async (options: EnvOptions) => {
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

      console.log('');
      console.log(`  Project:    ${config.project.name}`);
      console.log(`  Env:        ${env}`);
      console.log(`  Host:       ${envConfig.postgres.host}`);
      console.log(`  Database:   ${envConfig.postgres.database}`);
      console.log(`  User:       ${envConfig.postgres.user}`);
      console.log(`  Schema:     ${envConfig.postgres.schema}`);
      console.log('');

      const databaseUrl = resolveDatabaseUrl(config.azure.keyVault, envConfig);

      if (!databaseUrl) {
        console.log('  Cannot resolve DATABASE_URL.\n');
        return;
      }

      console.log('  Testing connection...');
      const testResult = await testConnection(databaseUrl);

      if (testResult.success) {
        console.log('  Connection: OK');
      } else {
        console.log(`  Connection: FAILED (${testResult.message})`);
        console.log('');
        return;
      }

      const schemaInfo = await checkSchema(databaseUrl, envConfig.postgres.schema);

      if (schemaInfo.exists) {
        console.log(`  Schema:     exists (${schemaInfo.tables.length} tables)`);
        if (schemaInfo.tables.length > 0) {
          console.log('  Tables:');
          for (const table of schemaInfo.tables) {
            console.log(`    - ${table}`);
          }
        }
      } else {
        console.log('  Schema:     not found (no tables)');
      }

      console.log('');
    });

  // ============================================================
  // db exec
  // ============================================================
  db.command('exec')
    .description('Execute SQL file or directory')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .option('-f, --file <path>', 'SQL file to execute')
    .option('-d, --dir <path>', 'Directory containing SQL files (alphabetical order)')
    .action(async (options: EnvOptions & { file?: string; dir?: string }) => {
      const cwd = process.cwd();
      const env = resolveEnv(options);
      const config = loadDeployConfig(cwd, env);

      if (!config) {
        console.error('deploy-settings.json not found.\n');
        process.exit(1);
      }

      if (!options.file && !options.dir) {
        console.error('Error: Specify --file or --dir\n');
        console.log('Usage:');
        console.log('  nickq db exec --demo --file <path>');
        console.log('  nickq db exec --demo --dir <path>\n');
        process.exit(1);
      }

      let envConfig: DeployEnvConfig;
      try {
        envConfig = getEnvConfig(config, env);
      } catch (err) {
        console.error((err as Error).message);
        process.exit(1);
      }

      const databaseUrl = resolveDatabaseUrl(config.azure.keyVault, envConfig);

      if (!databaseUrl) {
        console.error('Cannot resolve DATABASE_URL.\n');
        process.exit(1);
      }

      if (options.file) {
        const filePath = path.isAbsolute(options.file)
          ? options.file
          : path.join(cwd, options.file);

        console.log(`Executing SQL file: ${options.file}\n`);

        const result = await executeSqlFile(databaseUrl, filePath);

        if (result.success) {
          console.log(`  ${result.message}\n`);
        } else {
          console.error(`  ${result.error}\n`);
          process.exit(1);
        }
      }

      if (options.dir) {
        const dirPath = path.isAbsolute(options.dir)
          ? options.dir
          : path.join(cwd, options.dir);

        console.log(`Executing SQL files in: ${options.dir}\n`);

        const result = await executeSqlDirectory(databaseUrl, dirPath);

        console.log(`
---------------------------------------------------------------------
  Execution Summary
---------------------------------------------------------------------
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

  // ============================================================
  // db migrate
  // ============================================================
  db.command('migrate')
    .description('Run Drizzle migrations')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action(async (options: EnvOptions) => {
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

      const databaseUrl = resolveDatabaseUrl(config.azure.keyVault, envConfig);

      if (!databaseUrl) {
        console.error('Cannot resolve DATABASE_URL.\n');
        process.exit(1);
      }

      process.env['DATABASE_URL'] = databaseUrl;

      console.log('Running drizzle-kit migrate...\n');
      const result = runDrizzleMigrate(cwd);

      if (result.success) {
        console.log('  Migrations applied successfully.\n');
        if (result.output) {
          console.log(result.output);
        }
      } else {
        console.error('  Migration failed.\n');
        if (result.error) {
          console.error(result.error);
        }
        process.exit(1);
      }
    });

  // ============================================================
  // db push
  // ============================================================
  db.command('push')
    .description('Push schema changes (development only)')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action(async (options: EnvOptions) => {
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

      const databaseUrl = resolveDatabaseUrl(config.azure.keyVault, envConfig);

      if (!databaseUrl) {
        console.error('Cannot resolve DATABASE_URL.\n');
        process.exit(1);
      }

      process.env['DATABASE_URL'] = databaseUrl;

      console.log('Running drizzle-kit push...\n');
      const result = runDrizzlePush(cwd);

      if (result.success) {
        console.log('  Schema pushed successfully.\n');
        if (result.output) {
          console.log(result.output);
        }
      } else {
        console.error('  Push failed.\n');
        if (result.error) {
          console.error(result.error);
        }
        process.exit(1);
      }
    });

  // ============================================================
  // db studio
  // ============================================================
  db.command('studio')
    .description('Open Drizzle Studio (DB GUI)')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action(async (options: EnvOptions) => {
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

      const databaseUrl = resolveDatabaseUrl(config.azure.keyVault, envConfig);

      if (!databaseUrl) {
        console.error('Cannot resolve DATABASE_URL.\n');
        process.exit(1);
      }

      process.env['DATABASE_URL'] = databaseUrl;

      console.log('Starting Drizzle Studio...\n');
      runDrizzleStudio(cwd);
    });

  // ============================================================
  // db setup
  // ============================================================
  db.command('setup')
    .description('Setup database: create schema, write .env.local')
    .option('--demo', 'Target demo environment')
    .option('--production', 'Target production environment')
    .action(async (options: EnvOptions) => {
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

      console.log('');
      console.log('=====================================================================');
      console.log('                    Database Setup');
      console.log('=====================================================================');
      console.log('');
      console.log(`  Project:    ${config.project.name}`);
      console.log(`  Env:        ${env}`);
      console.log(`  Host:       ${envConfig.postgres.host}`);
      console.log(`  Database:   ${envConfig.postgres.database}`);
      console.log(`  Schema:     ${envConfig.postgres.schema}`);
      console.log('');

      const databaseUrl = resolveDatabaseUrl(config.azure.keyVault, envConfig);

      if (!databaseUrl) {
        console.error('Cannot resolve DATABASE_URL.');
        printManualSetupInstructions(config.azure.keyVault, envConfig);
        process.exit(1);
      }

      console.log('  Testing connection...');
      const testResult = await testConnection(databaseUrl);

      if (!testResult.success) {
        console.error(`  Connection failed: ${testResult.message}`);
        console.log('  Check firewall rules and credentials.\n');
        process.exit(1);
      }
      console.log('  Connection: OK');

      console.log(`  Ensuring schema "${envConfig.postgres.schema}" exists...`);
      const schemaResult = await createSchema(databaseUrl, envConfig.postgres.schema);

      if (schemaResult.success) {
        if (schemaResult.created) {
          console.log(`  Schema "${envConfig.postgres.schema}" created.`);
        } else {
          console.log(`  Schema "${envConfig.postgres.schema}" already exists.`);
        }
      } else {
        console.error(`  Failed to create schema: ${schemaResult.error}`);
      }

      console.log('  Writing .env.local...');
      const envLocalPath = path.join(cwd, '.env.local');
      let envContent = '';

      if (fs.existsSync(envLocalPath)) {
        envContent = fs.readFileSync(envLocalPath, 'utf-8');
      }

      if (envContent.includes('DATABASE_URL=')) {
        envContent = envContent.replace(/^DATABASE_URL=.*$/m, `DATABASE_URL=${databaseUrl}`);
      } else {
        envContent += `${envContent && !envContent.endsWith('\n') ? '\n' : ''}DATABASE_URL=${databaseUrl}\n`;
      }

      const apiUrl = `https://${envConfig.api.name}.azurewebsites.net`;
      if (envContent.includes('NEXT_PUBLIC_API_URL=')) {
        envContent = envContent.replace(/^NEXT_PUBLIC_API_URL=.*$/m, `NEXT_PUBLIC_API_URL=${apiUrl}`);
      } else {
        envContent += `NEXT_PUBLIC_API_URL=${apiUrl}\n`;
      }

      fs.writeFileSync(envLocalPath, envContent, 'utf-8');
      console.log('  .env.local updated.');

      console.log(`
=====================================================================
                    Setup Complete
=====================================================================

  DATABASE_URL written to .env.local

  Next steps:
    nickq db status --${env}
    nickq db push --${env}
    nickq db migrate --${env}

=====================================================================
`);
    });

  return db;
}

// ============================================================
// Helper Functions
// ============================================================

function printManualSetupInstructions(
  vaultName: string,
  envConfig: DeployEnvConfig,
): void {
  console.log(`
Manual Setup Instructions:

1. Get the database password:
   az keyvault secret show \\
     --vault-name ${vaultName} \\
     --name ${envConfig.postgres.keyVaultSecret} \\
     --query value -o tsv

2. Create .env.local with:
   DATABASE_URL=postgresql://${envConfig.postgres.user}:<password>@${envConfig.postgres.host}:5432/${envConfig.postgres.database}?schema=${envConfig.postgres.schema}&sslmode=require

3. Push schema:
   nickq db push --demo
`);
}
