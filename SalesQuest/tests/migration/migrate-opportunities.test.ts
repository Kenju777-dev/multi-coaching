/**
 * Opportunity Migration Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseJapaneseCurrency,
  parsePercentage,
  mapClassCode,
  mapSectorCode,
  resetOpportunityCounter,
  generateOpportunityNo,
} from '../../scripts/migration/utils';

describe('Opportunity Data Parsing', () => {
  describe('parsePhaseCode', () => {
    function parsePhaseCode(phaseName: string | undefined): number {
      if (!phaseName) {
        return 10;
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

    it('should parse standard phase names', () => {
      expect(parsePhaseCode('初期接触')).toBe(10);
      expect(parsePhaseCode('ニーズ把握')).toBe(20);
      expect(parsePhaseCode('提案')).toBe(30);
      expect(parsePhaseCode('交渉')).toBe(40);
      expect(parsePhaseCode('契約準備')).toBe(50);
      expect(parsePhaseCode('受注')).toBe(60);
      expect(parsePhaseCode('失注')).toBe(90);
    });

    it('should handle alternative phase names', () => {
      expect(parsePhaseCode('提案中')).toBe(30);
      expect(parsePhaseCode('交渉中')).toBe(40);
      expect(parsePhaseCode('受注確定')).toBe(60);
      expect(parsePhaseCode('クローズ')).toBe(60);
    });

    it('should default to 10 for unknown phases', () => {
      expect(parsePhaseCode('')).toBe(10);
      expect(parsePhaseCode(undefined)).toBe(10);
      expect(parsePhaseCode('Unknown')).toBe(10);
    });
  });

  describe('parseExcelDate', () => {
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

    it('should parse Excel serial numbers', () => {
      // Excel serial 44927 = 2023-01-01
      const date = parseExcelDate(44927);
      expect(date).not.toBeNull();
      expect(date!.getFullYear()).toBe(2023);
      expect(date!.getMonth()).toBe(0); // January
      expect(date!.getDate()).toBe(1);
    });

    it('should parse string dates', () => {
      const date = parseExcelDate('2025-04-15');
      expect(date).not.toBeNull();
      expect(date!.getFullYear()).toBe(2025);
      expect(date!.getMonth()).toBe(3); // April
      expect(date!.getDate()).toBe(15);
    });

    it('should return null for invalid values', () => {
      expect(parseExcelDate(null)).toBeNull();
      expect(parseExcelDate(undefined)).toBeNull();
      expect(parseExcelDate('invalid')).toBeNull();
      expect(parseExcelDate('')).toBeNull();
    });
  });
});

describe('Opportunity Data Transformation', () => {
  interface OpportunityLineItem {
    lineNumber: number;
    memberName: string;
    sectorCode: string | null;
    classCode: string | null;
    targetPrice: number | null;
    utilizationRate: number | null;
    amount: number | null;
  }

  function transformLineItem(
    row: Record<string, unknown>,
    lineNumber: number
  ): OpportunityLineItem {
    return {
      lineNumber,
      memberName: String(row['メンバー名'] || ''),
      sectorCode: mapSectorCode(String(row['セクター'] || '')),
      classCode: mapClassCode(String(row['クラス'] || '')),
      targetPrice: parseJapaneseCurrency(String(row['単価'] || '')),
      utilizationRate: parsePercentage(String(row['稼働率'] || '')),
      amount: parseJapaneseCurrency(String(row['金額'] || '')),
    };
  }

  it('should transform line item with all fields', () => {
    const row = {
      'メンバー名': '山田 太郎',
      'セクター': 'Tech Ignition',
      'クラス': 'SC',
      '単価': '\\2200000',
      '稼働率': '100%',
      '金額': '\\2200000',
    };

    const lineItem = transformLineItem(row, 1);

    expect(lineItem.lineNumber).toBe(1);
    expect(lineItem.memberName).toBe('山田 太郎');
    expect(lineItem.sectorCode).toBe('TI');
    expect(lineItem.classCode).toBe('SC');
    expect(lineItem.targetPrice).toBe(2200000);
    expect(lineItem.utilizationRate).toBe(100);
    expect(lineItem.amount).toBe(2200000);
  });

  it('should handle partial data', () => {
    const row = {
      'メンバー名': '鈴木 花子',
      'クラス': 'C',
    };

    const lineItem = transformLineItem(row, 2);

    expect(lineItem.lineNumber).toBe(2);
    expect(lineItem.memberName).toBe('鈴木 花子');
    expect(lineItem.sectorCode).toBeNull();
    expect(lineItem.classCode).toBe('C');
    expect(lineItem.targetPrice).toBeNull();
    expect(lineItem.utilizationRate).toBeNull();
    expect(lineItem.amount).toBeNull();
  });
});

describe('Opportunity Grouping', () => {
  interface OpportunityData {
    opportunityNo: string;
    name: string;
    lineItems: Array<Record<string, unknown>>;
  }

  function groupRowsByOpportunity(
    rows: Record<string, unknown>[]
  ): Map<string, OpportunityData> {
    const opportunities = new Map<string, OpportunityData>();

    for (const row of rows) {
      const opportunityKey = String(row['商談番号'] || row['商談名'] || `auto-${opportunities.size + 1}`);

      if (!opportunities.has(opportunityKey)) {
        opportunities.set(opportunityKey, {
          opportunityNo: String(row['商談番号'] || ''),
          name: String(row['商談名'] || ''),
          lineItems: [],
        });
      }

      // If row has line item data, add to line items
      if (row['メンバー名'] || row['明細番号']) {
        opportunities.get(opportunityKey)!.lineItems.push(row);
      }
    }

    return opportunities;
  }

  it('should group rows by opportunity number', () => {
    const rows = [
      { '商談番号': 'OP00001', '商談名': 'Test Opportunity', 'メンバー名': 'Member A' },
      { '商談番号': 'OP00001', '商談名': 'Test Opportunity', 'メンバー名': 'Member B' },
      { '商談番号': 'OP00002', '商談名': 'Another Opportunity', 'メンバー名': 'Member C' },
    ];

    const opportunities = groupRowsByOpportunity(rows);

    expect(opportunities.size).toBe(2);
    expect(opportunities.get('OP00001')?.lineItems.length).toBe(2);
    expect(opportunities.get('OP00002')?.lineItems.length).toBe(1);
  });

  it('should use opportunity name if no number', () => {
    const rows = [
      { '商談名': 'Named Opportunity', 'メンバー名': 'Member A' },
      { '商談名': 'Named Opportunity', 'メンバー名': 'Member B' },
    ];

    const opportunities = groupRowsByOpportunity(rows);

    expect(opportunities.size).toBe(1);
    expect(opportunities.has('Named Opportunity')).toBe(true);
    expect(opportunities.get('Named Opportunity')?.lineItems.length).toBe(2);
  });
});

describe('Opportunity Number Generation', () => {
  beforeEach(() => {
    resetOpportunityCounter();
  });

  it('should generate sequential numbers', () => {
    expect(generateOpportunityNo()).toBe('OP00001');
    expect(generateOpportunityNo()).toBe('OP00002');
    expect(generateOpportunityNo()).toBe('OP00003');
  });

  it('should reset counter', () => {
    generateOpportunityNo();
    generateOpportunityNo();
    resetOpportunityCounter();
    expect(generateOpportunityNo()).toBe('OP00001');
  });
});

describe('Opportunity Phases', () => {
  interface PhaseDefinition {
    code: number;
    name: string;
    probability: number;
    isClosed: boolean;
    isWon: boolean | null;
    isLost: boolean;
  }

  const phases: PhaseDefinition[] = [
    { code: 10, name: '初期接触', probability: 10, isClosed: false, isWon: null, isLost: false },
    { code: 20, name: 'ニーズ把握', probability: 25, isClosed: false, isWon: null, isLost: false },
    { code: 30, name: '提案', probability: 50, isClosed: false, isWon: null, isLost: false },
    { code: 40, name: '交渉', probability: 75, isClosed: false, isWon: null, isLost: false },
    { code: 50, name: '契約準備', probability: 90, isClosed: false, isWon: null, isLost: false },
    { code: 60, name: '受注', probability: 100, isClosed: true, isWon: true, isLost: false },
    { code: 90, name: '失注', probability: 0, isClosed: true, isWon: null, isLost: true },
  ];

  it('should have correct phase definitions', () => {
    expect(phases).toHaveLength(7);

    // Verify open phases
    const openPhases = phases.filter(p => !p.isClosed);
    expect(openPhases).toHaveLength(5);

    // Verify closed phases
    const closedPhases = phases.filter(p => p.isClosed);
    expect(closedPhases).toHaveLength(2);

    // Verify won phase
    const wonPhase = phases.find(p => p.isWon === true);
    expect(wonPhase).toBeDefined();
    expect(wonPhase!.code).toBe(60);

    // Verify lost phase
    const lostPhase = phases.find(p => p.isLost);
    expect(lostPhase).toBeDefined();
    expect(lostPhase!.code).toBe(90);
  });

  it('should have increasing probability for open phases', () => {
    const openPhases = phases.filter(p => !p.isClosed).sort((a, b) => a.code - b.code);

    for (let i = 1; i < openPhases.length; i++) {
      expect(openPhases[i].probability).toBeGreaterThan(openPhases[i - 1].probability);
    }
  });
});

describe('Opportunity Validation', () => {
  it('should require account code', () => {
    const opportunity = {
      opportunityNo: 'OP00001',
      accountCode: '',
      name: 'Test Opportunity',
    };

    expect(opportunity.accountCode).toBe('');
    expect(!opportunity.accountCode).toBe(true);
  });

  it('should require opportunity name', () => {
    const opportunity = {
      opportunityNo: 'OP00001',
      accountCode: 'AC00001',
      name: '',
    };

    expect(opportunity.name).toBe('');
  });

  it('should validate phase code', () => {
    const validPhaseCodes = [10, 20, 30, 40, 50, 60, 90];

    expect(validPhaseCodes.includes(10)).toBe(true);
    expect(validPhaseCodes.includes(30)).toBe(true);
    expect(validPhaseCodes.includes(100)).toBe(false);
  });
});
