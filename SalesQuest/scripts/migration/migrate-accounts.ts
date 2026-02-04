/**
 * Account Migration Script
 * 取引先情報.csv -> Account, Organization, Contact
 */

import { PrismaClient } from '@prisma/client';
import * as path from 'path';
import {
  parseCsv,
  parseBoolean,
  parseContractStatus,
  createLogger,
  createMigrationResult,
  printMigrationSummary,
  parseArgs,
  validateRequired,
  validateMaxLength,
  generateId,
  getSourceDataPath,
  MigrationResult,
  MigrationOptions,
} from './utils';

const logger = createLogger('migrate-accounts');

// Source data file path
function getSourceFile(): string {
  return path.join(getSourceDataPath(), '取引先情報.csv');
}

// CSV column mapping
interface AccountCsvRow {
  'アカウントID': string;
  'アカウント名': string;
  'アカウントオーナー': string;
  'NDA': string;
  '基本取引契約書': string;
  'ステータス': string;
  'その他契約書類': string;
  '精算方法': string;
  '支払いサイト': string;
  '請求書書式': string;
  '請求書送付先': string;
  'その他': string;
}

// Transformed account data
interface TransformedAccount {
  accountCode: string;
  name: string;
  accountOwnerName: string | null;
  ndaStatus: boolean;
  contractStatus: string | null;
  paymentMethod: string | null;
  paymentTerms: string | null;
  invoiceFormat: string | null;
  invoiceDestination: string | null;
  remarks: string | null;
  otherContracts: string | null;
}

// Transform CSV row to account data
function transformAccount(row: AccountCsvRow): TransformedAccount {
  validateRequired(row['アカウントID'], 'アカウントID');
  validateRequired(row['アカウント名'], 'アカウント名');
  validateMaxLength(row['アカウントID'], 20, 'アカウントID');
  validateMaxLength(row['アカウント名'], 200, 'アカウント名');

  return {
    accountCode: row['アカウントID'].trim(),
    name: row['アカウント名'].trim(),
    accountOwnerName: row['アカウントオーナー']?.trim() || null,
    ndaStatus: parseBoolean(row['NDA']),
    contractStatus: parseContractStatus(row['ステータス']),
    paymentMethod: row['精算方法']?.trim() || null,
    paymentTerms: row['支払いサイト']?.trim() || null,
    invoiceFormat: row['請求書書式']?.trim() || null,
    invoiceDestination: row['請求書送付先']?.trim() || null,
    remarks: row['その他']?.trim() || null,
    otherContracts: row['その他契約書類']?.trim() || null,
  };
}

// Find or create Member for account owner
async function findOrCreateMember(
  prisma: PrismaClient,
  ownerName: string | null,
  memberCache: Map<string, string>,
  dryRun: boolean
): Promise<string | null> {
  if (!ownerName) {
    return null;
  }

  // Check cache first
  if (memberCache.has(ownerName)) {
    return memberCache.get(ownerName)!;
  }

  // Try to find existing member
  const existingMember = await prisma.member.findFirst({
    where: { name: ownerName },
  });

  if (existingMember) {
    memberCache.set(ownerName, existingMember.id);
    return existingMember.id;
  }

  // Create new member if not in dry run mode
  if (!dryRun) {
    const memberCode = `MEM${String(memberCache.size + 1).padStart(5, '0')}`;
    const newMember = await prisma.member.create({
      data: {
        id: generateId(),
        memberCode,
        name: ownerName,
        employmentType: 'employee',
        employmentStatus: 'active',
        isActive: true,
      },
    });
    memberCache.set(ownerName, newMember.id);
    return newMember.id;
  }

  // In dry run mode, generate a fake ID
  const fakeId = generateId();
  memberCache.set(ownerName, fakeId);
  return fakeId;
}

// Migrate accounts
async function migrateAccounts(
  prisma: PrismaClient,
  options: MigrationOptions
): Promise<MigrationResult> {
  const result = createMigrationResult();
  const memberCache = new Map<string, string>();
  const sourceFile = getSourceFile();

  logger.info(`Reading source file: ${sourceFile}`);

  let rows: Record<string, string>[];
  try {
    rows = parseCsv(sourceFile);
    logger.info(`Found ${rows.length} records to migrate`);
  } catch (error) {
    logger.error(`Failed to read source file: ${error}`);
    throw error;
  }

  // Get system user for created_by/updated_by
  let systemUserId: string;
  const systemUser = await prisma.user.findFirst({
    where: { loginId: 'system' },
  });

  if (systemUser) {
    systemUserId = systemUser.id;
  } else if (!options.dryRun) {
    // Create system user if not exists
    const adminRole = await prisma.role.findFirst({
      where: { code: 'admin' },
    });

    if (!adminRole) {
      // Create admin role first
      await prisma.role.create({
        data: {
          id: generateId(),
          code: 'admin',
          name: 'Administrator',
          isActive: true,
        },
      });
    }

    const role = await prisma.role.findFirst({ where: { code: 'admin' } });
    const newSystemUser = await prisma.user.create({
      data: {
        id: generateId(),
        loginId: 'system',
        passwordHash: 'system-migration-account',
        displayName: 'System',
        email: 'system@example.com',
        roleId: role!.id,
        status: 'active',
      },
    });
    systemUserId = newSystemUser.id;
  } else {
    systemUserId = generateId();
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] as unknown as AccountCsvRow;
    const rowNum = i + 2; // 1-based, plus header

    try {
      const transformed = transformAccount(row);

      if (options.verbose) {
        logger.info(`Processing row ${rowNum}: ${transformed.accountCode} - ${transformed.name}`);
      }

      // Check for existing account
      const existingAccount = await prisma.account.findUnique({
        where: { accountCode: transformed.accountCode },
      });

      if (existingAccount) {
        logger.warn(`Account ${transformed.accountCode} already exists, skipping`);
        result.skipped++;
        continue;
      }

      // Find or create member for account owner
      const accountOwnerId = await findOrCreateMember(
        prisma,
        transformed.accountOwnerName,
        memberCache,
        options.dryRun
      );

      if (!options.dryRun) {
        // Create account
        await prisma.account.create({
          data: {
            accountCode: transformed.accountCode,
            name: transformed.name,
            accountOwnerId,
            ndaStatus: transformed.ndaStatus,
            contractStatus: transformed.contractStatus,
            paymentMethod: transformed.paymentMethod,
            paymentTerms: transformed.paymentTerms,
            invoiceFormat: transformed.invoiceFormat,
            invoiceDestination: transformed.invoiceDestination,
            remarks: transformed.remarks,
            isActive: true,
            createdBy: systemUserId,
            updatedBy: systemUserId,
          },
        });

        // Create contract for other contracts if present
        if (transformed.otherContracts) {
          await prisma.contract.create({
            data: {
              id: generateId(),
              accountCode: transformed.accountCode,
              contractName: transformed.otherContracts,
              contractType: 'other',
              status: 'active',
            },
          });
        }
      }

      result.success++;

      if (options.verbose) {
        logger.success(`Migrated account: ${transformed.accountCode}`);
      }
    } catch (error) {
      result.failed++;
      result.errors.push({
        row: rowNum,
        message: error instanceof Error ? error.message : String(error),
      });

      if (options.verbose) {
        logger.error(`Failed to migrate row ${rowNum}: ${error}`);
      }
    }
  }

  return result;
}

// Main execution
async function main() {
  const options = parseArgs();
  const prisma = new PrismaClient();

  logger.info('Starting Account Migration');
  logger.info(`Options: dryRun=${options.dryRun}, verbose=${options.verbose}`);

  if (options.dryRun) {
    logger.info('*** DRY RUN MODE - No data will be written ***');
  }

  try {
    const result = await migrateAccounts(prisma, options);
    printMigrationSummary(result, 'Account', logger);

    if (result.failed > 0) {
      process.exit(1);
    }
  } catch (error) {
    logger.error(`Migration failed: ${error}`);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
