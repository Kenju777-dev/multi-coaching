/**
 * Project Migration Script
 * 案件管理_月次稼働.csv -> Project, ProjectLineItem, ProjectLineItemMonthly
 */

import { PrismaClient } from '@prisma/client';
import * as path from 'path';
import {
  parseCsv,
  parseJapaneseCurrency,
  parsePercentage,
  parseYearMonth,
  parseEmploymentStatus,
  mapClassCode,
  mapSectorCode,
  createLogger,
  createMigrationResult,
  printMigrationSummary,
  parseArgs,
  validateRequired,
  generateId,
  deduplicateByKey,
  getSourceDataPath,
  MigrationResult,
  MigrationOptions,
} from './utils';

const logger = createLogger('migrate-projects');

// Source data file path
function getSourceFile(): string {
  return path.join(getSourceDataPath(), '案件管理_月次稼働.csv');
}

// CSV column mapping
interface ProjectCsvRow {
  '月': string;
  'アサインNo': string;
  'アカウント (from アサインNo)': string;
  'プロジェクト名': string;
  'セクター': string;
  '社員名': string;
  '社員（入力用）': string;
  '上位者': string;
  'クラス': string;
  '在籍状況': string;
  'BP原価': string;
  '標準単価': string;
  '稼働率': string;
  '契約単価': string;
  '売上': string;
  '原価': string;
  '粗利': string;
  'チャージ率': string;
  '月次サマリーリンク': string;
}

// Intermediate project data structure
interface ProjectData {
  accountName: string;
  projectName: string;
  sectorName: string | null;
  lineItems: Map<string, LineItemData>;
}

// Intermediate line item data structure
interface LineItemData {
  assignNo: string;
  memberName: string;
  supervisorName: string | null;
  classCode: string | null;
  employmentStatus: string;
  bpCost: number | null;
  standardRate: number | null;
  contractRate: number | null;
  sectorName: string | null;
  monthlyData: Map<string, MonthlyData>;
}

// Monthly data structure
interface MonthlyData {
  workingMonth: string;
  utilizationRate: number | null;
  revenue: number | null;
  cost: number | null;
  grossProfit: number | null;
  chargeRate: number | null;
}

// Parse CSV and group by project
function groupRowsByProject(rows: Record<string, string>[]): Map<string, ProjectData> {
  const projects = new Map<string, ProjectData>();

  for (const row of rows) {
    const csvRow = row as unknown as ProjectCsvRow;
    const accountName = csvRow['アカウント (from アサインNo)']?.trim();
    const projectName = csvRow['プロジェクト名']?.trim();

    if (!accountName || !projectName) {
      continue;
    }

    const projectKey = `${accountName}|${projectName}`;

    if (!projects.has(projectKey)) {
      projects.set(projectKey, {
        accountName,
        projectName,
        sectorName: csvRow['セクター']?.trim() || null,
        lineItems: new Map(),
      });
    }

    const project = projects.get(projectKey)!;
    const assignNo = csvRow['アサインNo']?.trim();
    const memberName = csvRow['社員名']?.trim();

    if (!assignNo || !memberName) {
      continue;
    }

    // Use assignNo as line item key to handle the same member with different assign numbers
    const lineItemKey = assignNo;

    if (!project.lineItems.has(lineItemKey)) {
      project.lineItems.set(lineItemKey, {
        assignNo,
        memberName,
        supervisorName: csvRow['上位者']?.trim() || null,
        classCode: mapClassCode(csvRow['クラス']),
        employmentStatus: parseEmploymentStatus(csvRow['在籍状況']),
        bpCost: parseJapaneseCurrency(csvRow['BP原価']),
        standardRate: parseJapaneseCurrency(csvRow['標準単価']),
        contractRate: parseJapaneseCurrency(csvRow['契約単価']),
        sectorName: csvRow['セクター']?.trim() || null,
        monthlyData: new Map(),
      });
    }

    const lineItem = project.lineItems.get(lineItemKey)!;
    const workingMonth = parseYearMonth(csvRow['月']);

    if (workingMonth && !lineItem.monthlyData.has(workingMonth)) {
      lineItem.monthlyData.set(workingMonth, {
        workingMonth,
        utilizationRate: parsePercentage(csvRow['稼働率']),
        revenue: parseJapaneseCurrency(csvRow['売上']),
        cost: parseJapaneseCurrency(csvRow['原価']),
        grossProfit: parseJapaneseCurrency(csvRow['粗利']),
        chargeRate: parsePercentage(csvRow['チャージ率']),
      });
    }
  }

  return projects;
}

// Find account by name
async function findAccountByName(
  prisma: PrismaClient,
  accountName: string,
  accountCache: Map<string, string | null>
): Promise<string | null> {
  if (accountCache.has(accountName)) {
    return accountCache.get(accountName)!;
  }

  const account = await prisma.account.findFirst({
    where: { name: accountName },
  });

  const accountCode = account?.accountCode ?? null;
  accountCache.set(accountName, accountCode);
  return accountCode;
}

// Find or create member
async function findOrCreateMember(
  prisma: PrismaClient,
  memberName: string,
  classCode: string | null,
  employmentStatus: string,
  standardRate: number | null,
  bpCost: number | null,
  sectorId: string | null,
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
    // Find class by code
    let classId: string | null = null;
    if (classCode) {
      const classRecord = await prisma.class.findFirst({
        where: { code: classCode },
      });
      classId = classRecord?.id ?? null;
    }

    const memberCode = `MEM${String(memberCache.size + 1).padStart(5, '0')}`;
    const newMember = await prisma.member.create({
      data: {
        id: generateId(),
        memberCode,
        name: memberName,
        employmentType: bpCost ? 'bp' : 'employee',
        employmentStatus,
        standardRate: standardRate ? BigInt(standardRate) : null,
        bpCost: bpCost ? BigInt(bpCost) : null,
        sectorId,
        classId,
        isActive: employmentStatus === 'active',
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
  sectorName: string | null,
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

  // Try to find by code first
  if (sectorCode) {
    const sectorByCode = await prisma.sector.findFirst({
      where: { code: sectorCode },
    });

    if (sectorByCode) {
      sectorCache.set(sectorName, sectorByCode.id);
      return sectorByCode.id;
    }
  }

  // Try to find by name
  const sectorByName = await prisma.sector.findFirst({
    where: { name: sectorName },
  });

  if (sectorByName) {
    sectorCache.set(sectorName, sectorByName.id);
    return sectorByName.id;
  }

  // Create sector if not found
  if (!dryRun && sectorCode) {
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

  sectorCache.set(sectorName, null);
  return null;
}

// Find class by code
async function findClassByCode(
  prisma: PrismaClient,
  classCode: string | null,
  classCache: Map<string, string | null>,
  dryRun: boolean
): Promise<string | null> {
  if (!classCode) {
    return null;
  }

  if (classCache.has(classCode)) {
    return classCache.get(classCode)!;
  }

  const classRecord = await prisma.class.findFirst({
    where: { code: classCode },
  });

  if (classRecord) {
    classCache.set(classCode, classRecord.id);
    return classRecord.id;
  }

  // Create class if not found
  if (!dryRun) {
    const classLevel: Record<string, number> = {
      'P': 1, 'SM': 2, 'M': 3, 'AM': 4, 'SC': 5, 'C': 6, 'A': 7,
    };
    const className: Record<string, string> = {
      'P': 'Partner',
      'SM': 'Senior Manager',
      'M': 'Manager',
      'AM': 'Assistant Manager',
      'SC': 'Senior Consultant',
      'C': 'Consultant',
      'A': 'Associate',
    };

    const newClass = await prisma.class.create({
      data: {
        id: generateId(),
        code: classCode,
        name: className[classCode] ?? classCode,
        level: classLevel[classCode] ?? 99,
        isActive: true,
      },
    });
    classCache.set(classCode, newClass.id);
    return newClass.id;
  }

  classCache.set(classCode, null);
  return null;
}

// Migrate projects
async function migrateProjects(
  prisma: PrismaClient,
  options: MigrationOptions
): Promise<MigrationResult> {
  const result = createMigrationResult();
  const accountCache = new Map<string, string | null>();
  const memberCache = new Map<string, string>();
  const sectorCache = new Map<string, string | null>();
  const classCache = new Map<string, string | null>();
  const sourceFile = getSourceFile();

  logger.info(`Reading source file: ${sourceFile}`);

  let rows: Record<string, string>[];
  try {
    rows = parseCsv(sourceFile);
    logger.info(`Found ${rows.length} raw records`);
  } catch (error) {
    logger.error(`Failed to read source file: ${error}`);
    throw error;
  }

  // Group rows by project
  const projects = groupRowsByProject(rows);
  logger.info(`Grouped into ${projects.size} unique projects`);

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

  let projectCounter = 1;

  for (const [projectKey, projectData] of projects) {
    try {
      if (options.verbose) {
        logger.info(`Processing project: ${projectData.projectName}`);
      }

      // Find account
      const accountCode = await findAccountByName(prisma, projectData.accountName, accountCache);

      if (!accountCode) {
        logger.warn(`Account not found for: ${projectData.accountName}, skipping project`);
        result.skipped++;
        continue;
      }

      // Find or create sector
      const sectorId = await findSectorByName(prisma, projectData.sectorName, sectorCache, options.dryRun);

      // Generate project number
      const projectNo = `PJ${String(projectCounter++).padStart(5, '0')}`;

      // Check for existing project
      const existingProject = await prisma.project.findFirst({
        where: {
          accountCode,
          name: projectData.projectName,
        },
      });

      if (existingProject) {
        logger.warn(`Project already exists: ${projectData.projectName}, skipping`);
        result.skipped++;
        continue;
      }

      // Calculate project start/end dates from line items
      let minStartDate: Date | null = null;
      let maxEndDate: Date | null = null;

      for (const lineItem of projectData.lineItems.values()) {
        for (const monthly of lineItem.monthlyData.values()) {
          const date = new Date(monthly.workingMonth + '-01');
          if (!minStartDate || date < minStartDate) {
            minStartDate = date;
          }
          // End date is last day of the month
          const endDate = new Date(date.getFullYear(), date.getMonth() + 1, 0);
          if (!maxEndDate || endDate > maxEndDate) {
            maxEndDate = endDate;
          }
        }
      }

      if (!options.dryRun) {
        // Create project
        await prisma.project.create({
          data: {
            projectNo,
            accountCode,
            name: projectData.projectName,
            sectorId,
            status: 'in_progress',
            startDate: minStartDate,
            endDate: maxEndDate,
            isDeleted: false,
            createdBy: systemUserId,
            updatedBy: systemUserId,
          },
        });

        // Create line items
        let lineNumber = 1;
        for (const [, lineItem] of projectData.lineItems) {
          // Find or create member
          const sectorIdForMember = await findSectorByName(prisma, lineItem.sectorName, sectorCache, options.dryRun);
          const memberId = await findOrCreateMember(
            prisma,
            lineItem.memberName,
            lineItem.classCode,
            lineItem.employmentStatus,
            lineItem.standardRate,
            lineItem.bpCost,
            sectorIdForMember,
            memberCache,
            options.dryRun
          );

          // Find supervisor
          let supervisorId: string | null = null;
          if (lineItem.supervisorName && lineItem.supervisorName !== lineItem.memberName) {
            supervisorId = await findOrCreateMember(
              prisma,
              lineItem.supervisorName,
              null,
              'active',
              null,
              null,
              null,
              memberCache,
              options.dryRun
            );
          }

          // Find class
          const classId = await findClassByCode(prisma, lineItem.classCode, classCache, options.dryRun);

          // Find line item sector
          const lineItemSectorId = await findSectorByName(prisma, lineItem.sectorName, sectorCache, options.dryRun);

          // Calculate default utilization from monthly data
          const utilizationValues = Array.from(lineItem.monthlyData.values())
            .map(m => m.utilizationRate)
            .filter((v): v is number => v !== null);
          const defaultUtilization = utilizationValues.length > 0
            ? utilizationValues.reduce((a, b) => a + b, 0) / utilizationValues.length
            : null;

          // Create project line item
          await prisma.projectLineItem.create({
            data: {
              projectNo,
              lineNumber,
              memberId,
              memberName: lineItem.memberName,
              sectorId: lineItemSectorId,
              classId,
              supervisorId,
              standardRate: lineItem.standardRate ? BigInt(lineItem.standardRate) : null,
              contractRate: lineItem.contractRate ? BigInt(lineItem.contractRate) : null,
              defaultUtilization: defaultUtilization ? defaultUtilization : null,
              createdBy: systemUserId,
              updatedBy: systemUserId,
            },
          });

          // Create monthly items
          for (const monthly of lineItem.monthlyData.values()) {
            await prisma.projectLineItemMonthly.create({
              data: {
                projectNo,
                lineNumber,
                workingMonth: monthly.workingMonth,
                utilizationRate: monthly.utilizationRate,
                revenue: monthly.revenue ? BigInt(monthly.revenue) : null,
                cost: monthly.cost ? BigInt(monthly.cost) : null,
                grossProfit: monthly.grossProfit ? BigInt(monthly.grossProfit) : null,
                chargeRate: monthly.chargeRate,
                createdBy: systemUserId,
                updatedBy: systemUserId,
              },
            });
          }

          lineNumber++;
        }
      }

      result.success++;

      if (options.verbose) {
        logger.success(`Migrated project: ${projectNo} - ${projectData.projectName}`);
      }
    } catch (error) {
      result.failed++;
      result.errors.push({
        row: 0,
        field: projectKey,
        message: error instanceof Error ? error.message : String(error),
      });

      if (options.verbose) {
        logger.error(`Failed to migrate project ${projectKey}: ${error}`);
      }
    }
  }

  return result;
}

// Main execution
async function main() {
  const options = parseArgs();
  const prisma = new PrismaClient();

  logger.info('Starting Project Migration');
  logger.info(`Options: dryRun=${options.dryRun}, verbose=${options.verbose}`);

  if (options.dryRun) {
    logger.info('*** DRY RUN MODE - No data will be written ***');
  }

  try {
    const result = await migrateProjects(prisma, options);
    printMigrationSummary(result, 'Project', logger);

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
