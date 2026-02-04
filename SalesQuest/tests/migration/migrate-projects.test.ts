/**
 * Project Migration Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseJapaneseCurrency,
  parsePercentage,
  parseYearMonth,
  parseEmploymentStatus,
  mapClassCode,
  mapSectorCode,
} from '../../scripts/migration/utils';

// Type definitions matching the migration script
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
}

interface MonthlyData {
  workingMonth: string;
  utilizationRate: number | null;
  revenue: number | null;
  cost: number | null;
  grossProfit: number | null;
  chargeRate: number | null;
}

describe('Project CSV Parsing', () => {
  describe('parseJapaneseCurrency for financial fields', () => {
    it('should parse standard rate', () => {
      expect(parseJapaneseCurrency('\\1650000')).toBe(1650000);
      expect(parseJapaneseCurrency('\\2200000')).toBe(2200000);
      expect(parseJapaneseCurrency('\\3000000')).toBe(3000000);
    });

    it('should parse revenue', () => {
      expect(parseJapaneseCurrency('\\973500')).toBe(973500);
      expect(parseJapaneseCurrency('\\1650000')).toBe(1650000);
    });

    it('should parse cost', () => {
      expect(parseJapaneseCurrency('\\324500')).toBe(324500);
      expect(parseJapaneseCurrency('\\550000')).toBe(550000);
    });

    it('should parse gross profit including negative values', () => {
      expect(parseJapaneseCurrency('\\649000')).toBe(649000);
      expect(parseJapaneseCurrency('-\\550000')).toBe(-550000);
    });
  });

  describe('parsePercentage for rate fields', () => {
    it('should parse utilization rate', () => {
      expect(parsePercentage('59%')).toBe(59);
      expect(parsePercentage('100%')).toBe(100);
      expect(parsePercentage('50%')).toBe(50);
    });

    it('should parse charge rate', () => {
      expect(parsePercentage('59%')).toBe(59);
      expect(parsePercentage('0%')).toBe(0);
    });

    it('should handle infinity as string', () => {
      // Infinity in charge rate column
      expect(parsePercentage('Infinity')).toBeNull();
    });
  });

  describe('parseYearMonth for month field', () => {
    it('should parse valid months', () => {
      expect(parseYearMonth('2025-04')).toBe('2025-04');
      expect(parseYearMonth('2025-05')).toBe('2025-05');
      expect(parseYearMonth('2026-01')).toBe('2026-01');
    });
  });

  describe('parseEmploymentStatus', () => {
    it('should parse employment status', () => {
      expect(parseEmploymentStatus('在籍')).toBe('active');
      expect(parseEmploymentStatus('退職')).toBe('resigned');
    });
  });

  describe('mapClassCode', () => {
    it('should map class codes', () => {
      expect(mapClassCode('C')).toBe('C');
      expect(mapClassCode('SC')).toBe('SC');
      expect(mapClassCode('M')).toBe('M');
      expect(mapClassCode('SM')).toBe('SM');
      expect(mapClassCode('AM')).toBe('AM');
    });
  });

  describe('mapSectorCode', () => {
    it('should map sector names', () => {
      expect(mapSectorCode('Finance&Human Resource Stragegy(FHRS)')).toBe('FHRS');
      expect(mapSectorCode('Strategy Edge')).toBe('SE');
      expect(mapSectorCode('Tech Ignition')).toBe('TI');
      expect(mapSectorCode('IT Strategy&Delivery Excellence(ISDX)')).toBe('ISDX');
    });
  });
});

describe('Project Data Transformation', () => {
  function transformLineItem(row: ProjectCsvRow): LineItemData {
    return {
      assignNo: row['アサインNo']?.trim() || '',
      memberName: row['社員名']?.trim() || '',
      supervisorName: row['上位者']?.trim() || null,
      classCode: mapClassCode(row['クラス']),
      employmentStatus: parseEmploymentStatus(row['在籍状況']),
      bpCost: parseJapaneseCurrency(row['BP原価']),
      standardRate: parseJapaneseCurrency(row['標準単価']),
      contractRate: parseJapaneseCurrency(row['契約単価']),
      sectorName: row['セクター']?.trim() || null,
    };
  }

  function transformMonthlyData(row: ProjectCsvRow): MonthlyData | null {
    const workingMonth = parseYearMonth(row['月']);
    if (!workingMonth) {
      return null;
    }

    return {
      workingMonth,
      utilizationRate: parsePercentage(row['稼働率']),
      revenue: parseJapaneseCurrency(row['売上']),
      cost: parseJapaneseCurrency(row['原価']),
      grossProfit: parseJapaneseCurrency(row['粗利']),
      chargeRate: parsePercentage(row['チャージ率']),
    };
  }

  it('should transform line item data', () => {
    const row: ProjectCsvRow = {
      '月': '2025-04',
      'アサインNo': '41',
      'アカウント (from アサインNo)': 'アクロポリス・アドバイザーズ株式会社',
      'プロジェクト名': 'SBIレミットシステムリスク分析',
      'セクター': 'Finance&Human Resource Stragegy(FHRS)',
      '社員名': '工藤 陽貴',
      '社員（入力用）': '工藤 陽貴',
      '上位者': '百田 啓太郎',
      'クラス': 'C',
      '在籍状況': '在籍',
      'BP原価': '',
      '標準単価': '\\1650000',
      '稼働率': '59%',
      '契約単価': '\\1650000',
      '売上': '\\973500',
      '原価': '\\324500',
      '粗利': '\\649000',
      'チャージ率': '59%',
      '月次サマリーリンク': '工藤 陽貴',
    };

    const lineItem = transformLineItem(row);

    expect(lineItem.assignNo).toBe('41');
    expect(lineItem.memberName).toBe('工藤 陽貴');
    expect(lineItem.supervisorName).toBe('百田 啓太郎');
    expect(lineItem.classCode).toBe('C');
    expect(lineItem.employmentStatus).toBe('active');
    expect(lineItem.bpCost).toBeNull();
    expect(lineItem.standardRate).toBe(1650000);
    expect(lineItem.contractRate).toBe(1650000);
    expect(lineItem.sectorName).toBe('Finance&Human Resource Stragegy(FHRS)');
  });

  it('should transform monthly data', () => {
    const row: ProjectCsvRow = {
      '月': '2025-04',
      'アサインNo': '41',
      'アカウント (from アサインNo)': 'アクロポリス・アドバイザーズ株式会社',
      'プロジェクト名': 'SBIレミットシステムリスク分析',
      'セクター': 'Finance&Human Resource Stragegy(FHRS)',
      '社員名': '工藤 陽貴',
      '社員（入力用）': '工藤 陽貴',
      '上位者': '百田 啓太郎',
      'クラス': 'C',
      '在籍状況': '在籍',
      'BP原価': '',
      '標準単価': '\\1650000',
      '稼働率': '59%',
      '契約単価': '\\1650000',
      '売上': '\\973500',
      '原価': '\\324500',
      '粗利': '\\649000',
      'チャージ率': '59%',
      '月次サマリーリンク': '工藤 陽貴',
    };

    const monthlyData = transformMonthlyData(row);

    expect(monthlyData).not.toBeNull();
    expect(monthlyData!.workingMonth).toBe('2025-04');
    expect(monthlyData!.utilizationRate).toBe(59);
    expect(monthlyData!.revenue).toBe(973500);
    expect(monthlyData!.cost).toBe(324500);
    expect(monthlyData!.grossProfit).toBe(649000);
    expect(monthlyData!.chargeRate).toBe(59);
  });

  it('should handle row with 0% revenue', () => {
    const row: ProjectCsvRow = {
      '月': '2025-05',
      'アサインNo': '74',
      'アカウント (from アサインNo)': 'AI inside株式会社',
      'プロジェクト名': 'AIプロジェクトマネジメント支援',
      'セクター': 'Tech Ignition',
      '社員名': '古賀 一成',
      '社員（入力用）': '古賀 一成',
      '上位者': '坂井 僚介',
      'クラス': 'C',
      '在籍状況': '在籍',
      'BP原価': '',
      '標準単価': '\\1650000',
      '稼働率': '100%',
      '契約単価': '\\0',
      '売上': '\\0',
      '原価': '\\550000',
      '粗利': '-\\550000',
      'チャージ率': '0%',
      '月次サマリーリンク': '古賀 一成',
    };

    const monthlyData = transformMonthlyData(row);

    expect(monthlyData!.revenue).toBe(0);
    expect(monthlyData!.grossProfit).toBe(-550000);
    expect(monthlyData!.chargeRate).toBe(0);
  });
});

describe('Project Grouping', () => {
  interface ProjectData {
    accountName: string;
    projectName: string;
    lineItems: Map<string, LineItemData>;
  }

  function groupRowsByProject(rows: ProjectCsvRow[]): Map<string, ProjectData> {
    const projects = new Map<string, ProjectData>();

    for (const row of rows) {
      const accountName = row['アカウント (from アサインNo)']?.trim();
      const projectName = row['プロジェクト名']?.trim();

      if (!accountName || !projectName) {
        continue;
      }

      const projectKey = `${accountName}|${projectName}`;

      if (!projects.has(projectKey)) {
        projects.set(projectKey, {
          accountName,
          projectName,
          lineItems: new Map(),
        });
      }

      const assignNo = row['アサインNo']?.trim();
      if (assignNo && !projects.get(projectKey)!.lineItems.has(assignNo)) {
        projects.get(projectKey)!.lineItems.set(assignNo, {
          assignNo,
          memberName: row['社員名']?.trim() || '',
          supervisorName: row['上位者']?.trim() || null,
          classCode: mapClassCode(row['クラス']),
          employmentStatus: parseEmploymentStatus(row['在籍状況']),
          bpCost: parseJapaneseCurrency(row['BP原価']),
          standardRate: parseJapaneseCurrency(row['標準単価']),
          contractRate: parseJapaneseCurrency(row['契約単価']),
          sectorName: row['セクター']?.trim() || null,
        });
      }
    }

    return projects;
  }

  it('should group multiple months for same project', () => {
    const rows: ProjectCsvRow[] = [
      {
        '月': '2025-04',
        'アサインNo': '41',
        'アカウント (from アサインNo)': 'Test Company',
        'プロジェクト名': 'Test Project',
        'セクター': 'Tech Ignition',
        '社員名': 'Member A',
        '社員（入力用）': 'Member A',
        '上位者': 'Supervisor',
        'クラス': 'C',
        '在籍状況': '在籍',
        'BP原価': '',
        '標準単価': '\\1650000',
        '稼働率': '100%',
        '契約単価': '\\1650000',
        '売上': '\\1650000',
        '原価': '\\550000',
        '粗利': '\\1100000',
        'チャージ率': '100%',
        '月次サマリーリンク': 'Member A',
      },
      {
        '月': '2025-05',
        'アサインNo': '41',
        'アカウント (from アサインNo)': 'Test Company',
        'プロジェクト名': 'Test Project',
        'セクター': 'Tech Ignition',
        '社員名': 'Member A',
        '社員（入力用）': 'Member A',
        '上位者': 'Supervisor',
        'クラス': 'C',
        '在籍状況': '在籍',
        'BP原価': '',
        '標準単価': '\\1650000',
        '稼働率': '100%',
        '契約単価': '\\1650000',
        '売上': '\\1650000',
        '原価': '\\550000',
        '粗利': '\\1100000',
        'チャージ率': '100%',
        '月次サマリーリンク': 'Member A',
      },
    ];

    const projects = groupRowsByProject(rows);

    expect(projects.size).toBe(1);
    expect(projects.has('Test Company|Test Project')).toBe(true);

    const project = projects.get('Test Company|Test Project')!;
    expect(project.lineItems.size).toBe(1);
    expect(project.lineItems.has('41')).toBe(true);
  });

  it('should separate different projects', () => {
    const rows: ProjectCsvRow[] = [
      {
        '月': '2025-04',
        'アサインNo': '41',
        'アカウント (from アサインNo)': 'Company A',
        'プロジェクト名': 'Project 1',
        'セクター': '',
        '社員名': 'Member',
        '社員（入力用）': '',
        '上位者': '',
        'クラス': 'C',
        '在籍状況': '在籍',
        'BP原価': '',
        '標準単価': '\\1650000',
        '稼働率': '100%',
        '契約単価': '\\1650000',
        '売上': '\\1650000',
        '原価': '\\550000',
        '粗利': '\\1100000',
        'チャージ率': '100%',
        '月次サマリーリンク': '',
      },
      {
        '月': '2025-04',
        'アサインNo': '42',
        'アカウント (from アサインNo)': 'Company A',
        'プロジェクト名': 'Project 2',
        'セクター': '',
        '社員名': 'Member',
        '社員（入力用）': '',
        '上位者': '',
        'クラス': 'C',
        '在籍状況': '在籍',
        'BP原価': '',
        '標準単価': '\\1650000',
        '稼働率': '100%',
        '契約単価': '\\1650000',
        '売上': '\\1650000',
        '原価': '\\550000',
        '粗利': '\\1100000',
        'チャージ率': '100%',
        '月次サマリーリンク': '',
      },
    ];

    const projects = groupRowsByProject(rows);

    expect(projects.size).toBe(2);
    expect(projects.has('Company A|Project 1')).toBe(true);
    expect(projects.has('Company A|Project 2')).toBe(true);
  });
});
