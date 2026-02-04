/**
 * Opportunity Migration Script
 * 商談内容.xlsx -> Opportunity, OpportunityLineItem
 */

import { PrismaClient } from '@prisma/client';
import * as path from 'path';
import * as XLSX from 'xlsx';
import {
  parseJapaneseCurrency,
  parsePercentage,
  mapClassCode,
  mapSectorCode,
  createLogger,
  createMigrationResult,
  printMigrationSummary,
  parseArgs,
  generateId,
  generateOpportunityNo,
  resetOpportunityCounter,
  getSourceDataPath,
  MigrationResult,
  MigrationOptions,
} from './utils';

const logger = createLogger('migrate-opportunities');

// Source data file path
function getSourceFile(): string {
  return path.join(getSourceDataPath(), '商談内容.xlsx');
}

// Expected columns in Excel (based on typical opportunity data)
interface OpportunityExcelRow {
  '商談番号'?: string;
  '商談名'?: string;
  'アカウント名'?: string;
  'アカウントID'?: string;
  'セクター'?: string;
  'フェーズ'?: string;
  '確度'?: string;
  '予想売上'?: string;
  '予想クローズ日'?: string;
  '開始日'?: string;
  '終了日'?: string;
  '商談オーナー'?: string;
  '契約形態'?: string;
  'Tier'?: string;
  'エンドユーザー'?: string;
  '説明'?: string;
  // Line item related columns
  '明細番号'?: string;
  'メンバー名'?: string;
  'クラス'?: string;
  '単価'?: string;
  '稼働率'?: string;
  '金額'?: string;
}

// Read Excel file
function readExcelFile(filePath: string): Record<string, unknown>[] {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    return XLSX.utils.sheet_to_json(worksheet);
  } catch (error) {
    throw new Error(`Failed to read Excel file: ${error}`);
  }
}

// Parse phase code from Japanese name
function parsePhaseCode(phaseName: string | undefined): number {
  if (!phaseName) {
    return 10; // Default to initial phase
  }

  const phaseMap: Record<string, number> = {
    '初期接触': 10,
    'ニーズ把握': 20,
    '提案': 30,
    '提案中': 30,
    '交渉': 40,
    '交渉中': 40,
    '契約準備': 50,
    '受注': 60,
    '受注確定': 60,
    '失注': 90,
    'クローズ': 60,
  };

  return phaseMap[phaseName.trim()] ?? 10;
}

// Parse date from Excel serial number or string
function parseExcelDate(value: unknown): Date | null {
  if (!value) {
    return null;
  }

  // Excel serial number
  if (typeof value === 'number') {
    const date = new Date((value - 25569) * 86400 * 1000);
    return isNaN(date.getTime()) ? null : date;
  }

  // String date
  if (typeof value === 'string') {
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  return null;
}

// Find account by name or code
async function findAccount(
  prisma: PrismaClient,
  accountName: string | undefined,
  accountCode: string | undefined,
  accountCache: Map<string, string | null>
): Promise<string | null> {
  const cacheKey = accountCode || accountName || '';

  if (accountCache.has(cacheKey)) {
    return accountCache.get(cacheKey)!;
  }

  // Try by code first
  if (accountCode) {
    const account = await prisma.account.findUnique({
      where: { accountCode },
    });
    if (account) {
      accountCache.set(cacheKey, account.accountCode);
      return account.accountCode;
    }
  }

  // Try by name
  if (accountName) {
    const account = await prisma.account.findFirst({
      where: { name: accountName },
    });
    if (account) {
      accountCache.set(cacheKey, account.accountCode);
      return account.accountCode;
    }
  }

  accountCache.set(cacheKey, null);
  return null;
}

// Find or create member
async function findOrCreateMember(
  prisma: PrismaClient,
  memberName: string,
  memberCache: Map<string, string>,
  dryRun: boolean
): Promise<string> {
  if (memberCache.has(memberName)) {
    return memberCache.get(memberName)!;
  }

  const existingMember = await prisma.member.findFirst({
    where: { name: memberName },
  });

  if (existingMember) {
    memberCache.set(memberName, existingMember.id);
    return existingMember.id;
  }

  if (!dryRun) {
    const memberCode = `MEM${String(memberCache.size + 1).padStart(5, '0')}`;
    const newMember = await prisma.member.create({
      data: {
        id: generateId(),
        memberCode,
        name: memberName,
        employmentType: 'employee',
        employmentStatus: 'active',
        isActive: true,
      },
    });
    memberCache.set(memberName, newMember.id);
    return newMember.id;
  }

  const fakeId = generateId();
  memberCache.set(memberName, fakeId);
  return fakeId;
}

// Find sector by name
async function findSectorByName(
  prisma: PrismaClient,
  sectorName: string | undefined,
  sectorCache: Map<string, string | null>,
  dryRun: boolean
): Promise<string | null> {
  if (!sectorName) {
    return null;
  }

  if (sectorCache.has(sectorName)) {
    return sectorCache.get(sectorName)!;
  }

  const sectorCode = mapSectorCode(sectorName);

  if (sectorCode) {
    const sector = await prisma.sector.findFirst({
      where: { OR: [{ code: sectorCode }, { name: sectorName }] },
    });

    if (sector) {
      sectorCache.set(sectorName, sector.id);
      return sector.id;
    }

    if (!dryRun) {
      const newSector = await prisma.sector.create({
        data: {
          id: generateId(),
          code: sectorCode,
          name: sectorName,
          isActive: true,
        },
      });
      sectorCache.set(sectorName, newSector.id);
      return newSector.id;
    }
  }

  sectorCache.set(sectorName, null);
  return null;
}

// Find class by code
async function findClassByCode(
  prisma: PrismaClient,
  classCode: string | undefined,
  classCache: Map<string, string | null>
): Promise<string | null> {
  if (!classCode) {
    return null;
  }

  const mappedCode = mapClassCode(classCode);
  if (!mappedCode) {
    return null;
  }

  if (classCache.has(mappedCode)) {
    return classCache.get(mappedCode)!;
  }

  const classRecord = await prisma.class.findFirst({
    where: { code: mappedCode },
  });

  const classId = classRecord?.id ?? null;
  classCache.set(mappedCode, classId);
  return classId;
}

// Ensure opportunity phases exist
async function ensureOpportunityPhases(prisma: PrismaClient, dryRun: boolean): Promise<void> {
  const phases = [
    { code: 10, name: '初期接触', probability: 10, displayOrder: 1 },
    { code: 20, name: 'ニーズ把握', probability: 25, displayOrder: 2 },
    { code: 30, name: '提案', probability: 50, displayOrder: 3 },
    { code: 40, name: '交渉', probability: 75, displayOrder: 4 },
    { code: 50, name: '契約準備', probability: 90, displayOrder: 5 },
    { code: 60, name: '受注', probability: 100, displayOrder: 6, isClosed: true, isWon: true },
    { code: 90, name: '失注', probability: 0, displayOrder: 7, isClosed: true, isLost: true },
  ];

  if (dryRun) {
    return;
  }

  for (const phase of phases) {
    const existing = await prisma.opportunityPhase.findUnique({
      where: { code: phase.code },
    });

    if (!existing) {
      await prisma.opportunityPhase.create({
        data: {
          code: phase.code,
          name: phase.name,
          probability: phase.probability,
          displayOrder: phase.displayOrder,
          isClosed: phase.isClosed ?? false,
          isWon: phase.isWon ?? null,
          isLost: phase.isLost ?? false,
          isActive: true,
        },
      });
    }
  }
}

// Group Excel rows by opportunity
function groupRowsByOpportunity(
  rows: Record<string, unknown>[]
): Map<string, { header: OpportunityExcelRow; lineItems: OpportunityExcelRow[] }> {
  const opportunities = new Map<string, { header: OpportunityExcelRow; lineItems: OpportunityExcelRow[] }>();

  for (const row of rows) {
    const excelRow = row as OpportunityExcelRow;
    const opportunityKey = excelRow['商談番号'] || excelRow['商談名'] || `auto-${opportunities.size + 1}`;

    if (!opportunities.has(opportunityKey)) {
      opportunities.set(opportunityKey, {
        header: excelRow,
        lineItems: [],
      });
    }

    // If row has line item data, add to line items
    if (excelRow['メンバー名'] || excelRow['明細番号']) {
      opportunities.get(opportunityKey)!.lineItems.push(excelRow);
    }
  }

  return opportunities;
}

// Migrate opportunities
async function migrateOpportunities(
  prisma: PrismaClient,
  options: MigrationOptions
): Promise<MigrationResult> {
  const result = createMigrationResult();
  const accountCache = new Map<string, string | null>();
  const memberCache = new Map<string, string>();
  const sectorCache = new Map<string, string | null>();
  const classCache = new Map<string, string | null>();
  const sourceFile = getSourceFile();

  resetOpportunityCounter();

  logger.info(`Reading source file: ${sourceFile}`);

  let rows: Record<string, unknown>[];
  try {
    rows = readExcelFile(sourceFile);
    logger.info(`Found ${rows.length} raw records`);
  } catch (error) {
    logger.error(`Failed to read source file: ${error}`);
    throw error;
  }

  // Ensure opportunity phases exist
  await ensureOpportunityPhases(prisma, options.dryRun);

  // Get system user
  let systemUserId: string;
  const systemUser = await prisma.user.findFirst({
    where: { loginId: 'system' },
  });

  if (systemUser) {
    systemUserId = systemUser.id;
  } else {
    systemUserId = generateId();
    if (!options.dryRun) {
      logger.warn('System user not found - run migrate-accounts first');
    }
  }

  // Group rows by opportunity
  const opportunities = groupRowsByOpportunity(rows);
  logger.info(`Grouped into ${opportunities.size} opportunities`);

  for (const [oppKey, oppData] of opportunities) {
    try {
      const header = oppData.header;

      if (options.verbose) {
        logger.info(`Processing opportunity: ${header['商談名'] || oppKey}`);
      }

      // Find account
      const accountCode = await findAccount(
        prisma,
        header['アカウント名'],
        header['アカウントID'],
        accountCache
      );

      if (!accountCode) {
        logger.warn(`Account not found for opportunity: ${header['商談名']}, skipping`);
        result.skipped++;
        continue;
      }

      // Find sector
      const sectorId = await findSectorByName(prisma, header['セクター'], sectorCache, options.dryRun);

      // Find opportunity owner
      let opportunityOwnerId: string | null = null;
      if (header['商談オーナー']) {
        opportunityOwnerId = await findOrCreateMember(
          prisma,
          header['商談オーナー'],
          memberCache,
          options.dryRun
        );
      }

      // Parse values
      const opportunityNo = header['商談番号'] || generateOpportunityNo();
      const phaseCode = parsePhaseCode(header['フェーズ']);
      const probability = parsePercentage(header['確度']);
      const expectedAmount = parseJapaneseCurrency(header['予想売上']);
      const expectedCloseDate = parseExcelDate(header['予想クローズ日']);
      const startDate = parseExcelDate(header['開始日']);
      const endDate = parseExcelDate(header['終了日']);

      // Check for existing opportunity
      const existingOpportunity = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (existingOpportunity) {
        logger.warn(`Opportunity ${opportunityNo} already exists, skipping`);
        result.skipped++;
        continue;
      }

      // Find end user account if specified
      let endUserAccountCode: string | null = null;
      if (header['エンドユーザー']) {
        endUserAccountCode = await findAccount(
          prisma,
          header['エンドユーザー'],
          undefined,
          accountCache
        );
      }

      if (!options.dryRun) {
        // Create opportunity
        await prisma.opportunity.create({
          data: {
            opportunityNo,
            accountCode,
            name: header['商談名'] || `商談 ${opportunityNo}`,
            sectorId,
            opportunityOwnerId,
            phaseCode,
            probability,
            expectedAmount: expectedAmount ? BigInt(expectedAmount) : null,
            expectedCloseDate,
            startDate,
            endDate,
            endUserAccountCode,
            description: header['説明'] ?? null,
            isClosed: phaseCode >= 60,
            isDeleted: false,
            createdBy: systemUserId,
            updatedBy: systemUserId,
          },
        });

        // Create line items
        let lineNumber = 1;
        for (const lineItem of oppData.lineItems) {
          if (!lineItem['メンバー名']) {
            continue;
          }

          const memberId = await findOrCreateMember(
            prisma,
            lineItem['メンバー名'],
            memberCache,
            options.dryRun
          );

          const classId = await findClassByCode(prisma, lineItem['クラス'], classCache);
          const lineSectorId = await findSectorByName(prisma, lineItem['セクター'], sectorCache, options.dryRun);

          const targetPrice = parseJapaneseCurrency(lineItem['単価']);
          const utilizationRate = parsePercentage(lineItem['稼働率']);
          const amount = parseJapaneseCurrency(lineItem['金額']);

          await prisma.opportunityLineItem.create({
            data: {
              opportunityNo,
              lineNumber,
              sectorId: lineSectorId,
              classId,
              memberId,
              memberName: lineItem['メンバー名'],
              quantity: 1,
              targetPrice: targetPrice ? BigInt(targetPrice) : null,
              monthlyPrice: amount ? BigInt(amount) : null,
              defaultUtilization: utilizationRate,
            },
          });

          lineNumber++;
        }
      }

      result.success++;

      if (options.verbose) {
        logger.success(`Migrated opportunity: ${opportunityNo}`);
      }
    } catch (error) {
      result.failed++;
      result.errors.push({
        row: 0,
        field: oppKey,
        message: error instanceof Error ? error.message : String(error),
      });

      if (options.verbose) {
        logger.error(`Failed to migrate opportunity ${oppKey}: ${error}`);
      }
    }
  }

  return result;
}

// Main execution
async function main() {
  const options = parseArgs();
  const prisma = new PrismaClient();

  logger.info('Starting Opportunity Migration');
  logger.info(`Options: dryRun=${options.dryRun}, verbose=${options.verbose}`);

  if (options.dryRun) {
    logger.info('*** DRY RUN MODE - No data will be written ***');
  }

  try {
    const result = await migrateOpportunities(prisma, options);
    printMigrationSummary(result, 'Opportunity', logger);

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
