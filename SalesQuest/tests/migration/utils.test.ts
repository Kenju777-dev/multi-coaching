/**
 * Migration Utilities Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseJapaneseCurrency,
  parsePercentage,
  parseYearMonth,
  parseBoolean,
  parseContractStatus,
  parseEmploymentStatus,
  mapClassCode,
  mapSectorCode,
  createMigrationResult,
  validateRequired,
  validateMaxLength,
  deduplicateByKey,
  resetProjectCounter,
  resetOpportunityCounter,
  generateProjectNo,
  generateOpportunityNo,
} from '../../scripts/migration/utils';

describe('parseJapaneseCurrency', () => {
  it('should parse Japanese currency format with backslash', () => {
    expect(parseJapaneseCurrency('\\1650000')).toBe(1650000);
    expect(parseJapaneseCurrency('\\1,650,000')).toBe(1650000);
  });

  it('should parse Japanese currency format with yen symbol', () => {
    expect(parseJapaneseCurrency('¥1650000')).toBe(1650000);
    expect(parseJapaneseCurrency('¥1,650,000')).toBe(1650000);
  });

  it('should handle negative values', () => {
    expect(parseJapaneseCurrency('-\\550000')).toBe(-550000);
    expect(parseJapaneseCurrency('-¥550,000')).toBe(-550000);
  });

  it('should return null for empty or invalid values', () => {
    expect(parseJapaneseCurrency('')).toBeNull();
    expect(parseJapaneseCurrency(null)).toBeNull();
    expect(parseJapaneseCurrency(undefined)).toBeNull();
    expect(parseJapaneseCurrency('abc')).toBeNull();
  });

  it('should handle plain numbers', () => {
    expect(parseJapaneseCurrency('1650000')).toBe(1650000);
    expect(parseJapaneseCurrency('1,650,000')).toBe(1650000);
  });
});

describe('parsePercentage', () => {
  it('should parse percentage with % symbol', () => {
    expect(parsePercentage('59%')).toBe(59);
    expect(parsePercentage('100%')).toBe(100);
    expect(parsePercentage('0%')).toBe(0);
  });

  it('should parse decimal percentages', () => {
    expect(parsePercentage('0.59')).toBe(59);
    expect(parsePercentage('0.5')).toBe(50);
  });

  it('should return null for empty values', () => {
    expect(parsePercentage('')).toBeNull();
    expect(parsePercentage(null)).toBeNull();
    expect(parsePercentage(undefined)).toBeNull();
  });

  it('should handle whole numbers without %', () => {
    expect(parsePercentage('59')).toBe(59);
    expect(parsePercentage('100')).toBe(100);
  });
});

describe('parseYearMonth', () => {
  it('should parse valid YYYY-MM format', () => {
    expect(parseYearMonth('2025-04')).toBe('2025-04');
    expect(parseYearMonth('2024-12')).toBe('2024-12');
  });

  it('should return null for invalid formats', () => {
    expect(parseYearMonth('2025/04')).toBeNull();
    expect(parseYearMonth('04-2025')).toBeNull();
    expect(parseYearMonth('2025-4')).toBeNull();
    expect(parseYearMonth('')).toBeNull();
    expect(parseYearMonth(null)).toBeNull();
  });
});

describe('parseBoolean', () => {
  it('should return true for checked values', () => {
    expect(parseBoolean('checked')).toBe(true);
    expect(parseBoolean('CHECKED')).toBe(true);
    expect(parseBoolean('true')).toBe(true);
    expect(parseBoolean('1')).toBe(true);
    expect(parseBoolean('yes')).toBe(true);
  });

  it('should return false for unchecked values', () => {
    expect(parseBoolean('')).toBe(false);
    expect(parseBoolean(null)).toBe(false);
    expect(parseBoolean(undefined)).toBe(false);
    expect(parseBoolean('false')).toBe(false);
    expect(parseBoolean('no')).toBe(false);
  });
});

describe('parseContractStatus', () => {
  it('should map Japanese statuses correctly', () => {
    expect(parseContractStatus('締結済み')).toBe('contracted');
    expect(parseContractStatus('未締結')).toBe('not_contracted');
    expect(parseContractStatus('締結中')).toBe('in_progress');
  });

  it('should return null for empty values', () => {
    expect(parseContractStatus('')).toBeNull();
    expect(parseContractStatus(null)).toBeNull();
  });

  it('should pass through unknown values', () => {
    expect(parseContractStatus('other')).toBe('other');
  });
});

describe('parseEmploymentStatus', () => {
  it('should map Japanese statuses correctly', () => {
    expect(parseEmploymentStatus('在籍')).toBe('active');
    expect(parseEmploymentStatus('退職')).toBe('resigned');
    expect(parseEmploymentStatus('休職')).toBe('on_leave');
  });

  it('should default to active for empty values', () => {
    expect(parseEmploymentStatus('')).toBe('active');
    expect(parseEmploymentStatus(null)).toBe('active');
  });
});

describe('mapClassCode', () => {
  it('should map class codes correctly', () => {
    expect(mapClassCode('P')).toBe('P');
    expect(mapClassCode('SM')).toBe('SM');
    expect(mapClassCode('M')).toBe('M');
    expect(mapClassCode('AM')).toBe('AM');
    expect(mapClassCode('SC')).toBe('SC');
    expect(mapClassCode('C')).toBe('C');
    expect(mapClassCode('A')).toBe('A');
  });

  it('should return null for empty values', () => {
    expect(mapClassCode('')).toBeNull();
    expect(mapClassCode(null)).toBeNull();
  });

  it('should pass through unknown codes', () => {
    expect(mapClassCode('X')).toBe('X');
  });
});

describe('mapSectorCode', () => {
  it('should map sector names to codes', () => {
    expect(mapSectorCode('Finance&Human Resource Stragegy(FHRS)')).toBe('FHRS');
    expect(mapSectorCode('Strategy Edge')).toBe('SE');
    expect(mapSectorCode('Tech Ignition')).toBe('TI');
    expect(mapSectorCode('IT Strategy&Delivery Excellence(ISDX)')).toBe('ISDX');
    expect(mapSectorCode('Customer Engagement&Experience Designs')).toBe('CEED');
  });

  it('should return null for empty values', () => {
    expect(mapSectorCode('')).toBeNull();
    expect(mapSectorCode(null)).toBeNull();
  });

  it('should pass through unknown sector names', () => {
    expect(mapSectorCode('Unknown Sector')).toBe('Unknown Sector');
  });
});

describe('createMigrationResult', () => {
  it('should create empty result', () => {
    const result = createMigrationResult();
    expect(result.success).toBe(0);
    expect(result.failed).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.errors).toEqual([]);
  });
});

describe('validateRequired', () => {
  it('should pass for non-empty values', () => {
    expect(() => validateRequired('value', 'field')).not.toThrow();
    expect(() => validateRequired(123, 'field')).not.toThrow();
    expect(() => validateRequired(0, 'field')).not.toThrow();
  });

  it('should throw for empty values', () => {
    expect(() => validateRequired('', 'field')).toThrow('field is required');
    expect(() => validateRequired(null, 'field')).toThrow('field is required');
    expect(() => validateRequired(undefined, 'field')).toThrow('field is required');
    expect(() => validateRequired('   ', 'field')).toThrow('field is required');
  });
});

describe('validateMaxLength', () => {
  it('should pass for values within limit', () => {
    expect(() => validateMaxLength('abc', 5, 'field')).not.toThrow();
    expect(() => validateMaxLength('abc', 3, 'field')).not.toThrow();
    expect(() => validateMaxLength(null, 5, 'field')).not.toThrow();
  });

  it('should throw for values exceeding limit', () => {
    expect(() => validateMaxLength('abcdef', 5, 'field')).toThrow('field exceeds maximum length of 5');
  });
});

describe('deduplicateByKey', () => {
  it('should remove duplicates based on key function', () => {
    const records = [
      { id: 1, name: 'A' },
      { id: 2, name: 'B' },
      { id: 1, name: 'A-dup' },
      { id: 3, name: 'C' },
    ];

    const result = deduplicateByKey(records, (r) => String(r.id));

    expect(result).toHaveLength(3);
    expect(result[0].name).toBe('A');
    expect(result[1].name).toBe('B');
    expect(result[2].name).toBe('C');
  });

  it('should handle empty array', () => {
    const result = deduplicateByKey([], (r) => String(r));
    expect(result).toEqual([]);
  });
});

describe('generateProjectNo', () => {
  beforeEach(() => {
    resetProjectCounter();
  });

  it('should generate sequential project numbers', () => {
    const no1 = generateProjectNo('Account1', 'Project1');
    const no2 = generateProjectNo('Account2', 'Project2');

    expect(no1).toBe('PJ00001');
    expect(no2).toBe('PJ00002');
  });
});

describe('generateOpportunityNo', () => {
  beforeEach(() => {
    resetOpportunityCounter();
  });

  it('should generate sequential opportunity numbers', () => {
    const no1 = generateOpportunityNo();
    const no2 = generateOpportunityNo();

    expect(no1).toBe('OP00001');
    expect(no2).toBe('OP00002');
  });
});
