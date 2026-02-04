/**
 * Data Migration Main Script
 * 全移行を順次実行するメインスクリプト
 *
 * 実行順序（外部キー制約を考慮）:
 * 1. Account (取引先) - 基本エンティティ
 * 2. Project (案件) - Account に依存
 * 3. Opportunity (商談) - Account に依存
 */

import { PrismaClient } from '@prisma/client';
import { spawn } from 'child_process';
import * as path from 'path';
import { createLogger, parseArgs } from './utils';

const logger = createLogger('migration');

// Migration scripts in execution order
const MIGRATION_SCRIPTS = [
  {
    name: 'Accounts',
    script: 'migrate-accounts.ts',
    description: '取引先情報.csv -> Account, Organization, Contact',
  },
  {
    name: 'Projects',
    script: 'migrate-projects.ts',
    description: '案件管理_月次稼働.csv -> Project, ProjectLineItem, ProjectLineItemMonthly',
  },
  {
    name: 'Opportunities',
    script: 'migrate-opportunities.ts',
    description: '商談内容.xlsx -> Opportunity, OpportunityLineItem',
  },
];

// Run a single migration script
function runMigrationScript(
  scriptPath: string,
  args: string[]
): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn('npx', ['tsx', scriptPath, ...args], {
      cwd: path.resolve(__dirname, '../..'),
      stdio: ['inherit', 'pipe', 'pipe'],
      shell: true,
    });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (data) => {
      const text = data.toString();
      stdout += text;
      process.stdout.write(text);
    });

    child.stderr?.on('data', (data) => {
      const text = data.toString();
      stderr += text;
      process.stderr.write(text);
    });

    child.on('close', (exitCode) => {
      resolve({ exitCode: exitCode ?? 1, stdout, stderr });
    });

    child.on('error', (error) => {
      stderr += error.message;
      resolve({ exitCode: 1, stdout, stderr });
    });
  });
}

// Check database connection
async function checkDatabaseConnection(): Promise<boolean> {
  const prisma = new PrismaClient();

  try {
    await prisma.$connect();
    logger.info('Database connection successful');
    return true;
  } catch (error) {
    logger.error(`Database connection failed: ${error}`);
    return false;
  } finally {
    await prisma.$disconnect();
  }
}

// Get migration statistics
async function getMigrationStats(): Promise<void> {
  const prisma = new PrismaClient();

  try {
    const accountCount = await prisma.account.count();
    const memberCount = await prisma.member.count();
    const projectCount = await prisma.project.count();
    const projectLineItemCount = await prisma.projectLineItem.count();
    const projectLineItemMonthlyCount = await prisma.projectLineItemMonthly.count();
    const opportunityCount = await prisma.opportunity.count();
    const opportunityLineItemCount = await prisma.opportunityLineItem.count();

    logger.info('='.repeat(50));
    logger.info('Current Database Statistics:');
    logger.info(`  Accounts: ${accountCount}`);
    logger.info(`  Members: ${memberCount}`);
    logger.info(`  Projects: ${projectCount}`);
    logger.info(`  Project Line Items: ${projectLineItemCount}`);
    logger.info(`  Project Line Item Monthly: ${projectLineItemMonthlyCount}`);
    logger.info(`  Opportunities: ${opportunityCount}`);
    logger.info(`  Opportunity Line Items: ${opportunityLineItemCount}`);
    logger.info('='.repeat(50));
  } finally {
    await prisma.$disconnect();
  }
}

// Main execution
async function main() {
  const options = parseArgs();
  const args: string[] = [];

  if (options.dryRun) {
    args.push('--dry-run');
  }
  if (options.verbose) {
    args.push('--verbose');
  }

  logger.info('='.repeat(50));
  logger.info('SalesQuest Data Migration');
  logger.info('='.repeat(50));
  logger.info(`Options: dryRun=${options.dryRun}, verbose=${options.verbose}`);

  if (options.dryRun) {
    logger.info('*** DRY RUN MODE - No data will be written ***');
  }

  // Check database connection
  logger.info('Checking database connection...');
  const isConnected = await checkDatabaseConnection();

  if (!isConnected) {
    logger.error('Cannot proceed without database connection');
    process.exit(1);
  }

  // Show initial statistics
  logger.info('Getting initial database statistics...');
  await getMigrationStats();

  // Run migrations in order
  const results: { name: string; success: boolean; duration: number }[] = [];

  for (const migration of MIGRATION_SCRIPTS) {
    logger.info('');
    logger.info('='.repeat(50));
    logger.info(`Running: ${migration.name}`);
    logger.info(`Description: ${migration.description}`);
    logger.info('='.repeat(50));

    const scriptPath = path.resolve(__dirname, migration.script);
    const startTime = Date.now();

    const { exitCode } = await runMigrationScript(scriptPath, args);
    const duration = Date.now() - startTime;

    const success = exitCode === 0;
    results.push({ name: migration.name, success, duration });

    if (!success && !options.dryRun) {
      logger.error(`Migration ${migration.name} failed. Stopping execution.`);
      break;
    }
  }

  // Show final statistics
  if (!options.dryRun) {
    logger.info('');
    logger.info('Getting final database statistics...');
    await getMigrationStats();
  }

  // Summary
  logger.info('');
  logger.info('='.repeat(50));
  logger.info('Migration Summary');
  logger.info('='.repeat(50));

  for (const result of results) {
    const status = result.success ? 'SUCCESS' : 'FAILED';
    const duration = (result.duration / 1000).toFixed(2);
    logger.info(`  ${result.name}: ${status} (${duration}s)`);
  }

  const allSuccess = results.every((r) => r.success);
  const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

  logger.info('');
  logger.info(`Total Duration: ${(totalDuration / 1000).toFixed(2)}s`);
  logger.info(`Overall Status: ${allSuccess ? 'SUCCESS' : 'FAILED'}`);

  if (!allSuccess) {
    process.exit(1);
  }
}

main().catch((error) => {
  logger.error(`Migration failed: ${error}`);
  process.exit(1);
});
