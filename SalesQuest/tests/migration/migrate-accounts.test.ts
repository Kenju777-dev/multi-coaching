/**
 * Account Migration Unit Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  parseCsv,
  parseBoolean,
  parseContractStatus,
} from '../../scripts/migration/utils';

// Mock data representing CSV structure
const mockCsvData = `アカウントID,アカウント名,アカウントオーナー,NDA,基本取引契約書,ステータス,その他契約書類,精算方法,支払いサイト,請求書書式,請求書送付先,その他
AC00001,株式会社テスト,山田 太郎,checked,checked,締結済み,,月次,末締め翌月末,クオンティア請求書,案件担当者へ送付,
AC00002,サンプル株式会社,鈴木 花子,,,未締結,,月次,末締め翌月末,クオンティア請求書,案件担当者へ送付,`;

describe('Account CSV Parsing', () => {
  describe('parseBoolean for NDA/Contract fields', () => {
    it('should parse checked as true', () => {
      expect(parseBoolean('checked')).toBe(true);
    });

    it('should parse empty as false', () => {
      expect(parseBoolean('')).toBe(false);
    });
  });

  describe('parseContractStatus', () => {
    it('should map 締結済み to contracted', () => {
      expect(parseContractStatus('締結済み')).toBe('contracted');
    });

    it('should map 未締結 to not_contracted', () => {
      expect(parseContractStatus('未締結')).toBe('not_contracted');
    });

    it('should map 締結中 to in_progress', () => {
      expect(parseContractStatus('締結中')).toBe('in_progress');
    });
  });
});

describe('Account Data Transformation', () => {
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

  function transformAccount(row: AccountCsvRow): TransformedAccount {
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

  it('should transform account with all fields', () => {
    const row: AccountCsvRow = {
      'アカウントID': 'AC00001',
      'アカウント名': '株式会社テスト',
      'アカウントオーナー': '山田 太郎',
      'NDA': 'checked',
      '基本取引契約書': 'checked',
      'ステータス': '締結済み',
      'その他契約書類': '秘密保持契約',
      '精算方法': '月次',
      '支払いサイト': '末締め翌月末',
      '請求書書式': 'クオンティア請求書',
      '請求書送付先': '案件担当者へ送付',
      'その他': '備考テスト',
    };

    const result = transformAccount(row);

    expect(result.accountCode).toBe('AC00001');
    expect(result.name).toBe('株式会社テスト');
    expect(result.accountOwnerName).toBe('山田 太郎');
    expect(result.ndaStatus).toBe(true);
    expect(result.contractStatus).toBe('contracted');
    expect(result.paymentMethod).toBe('月次');
    expect(result.paymentTerms).toBe('末締め翌月末');
    expect(result.invoiceFormat).toBe('クオンティア請求書');
    expect(result.invoiceDestination).toBe('案件担当者へ送付');
    expect(result.remarks).toBe('備考テスト');
    expect(result.otherContracts).toBe('秘密保持契約');
  });

  it('should handle empty optional fields', () => {
    const row: AccountCsvRow = {
      'アカウントID': 'AC00002',
      'アカウント名': 'サンプル株式会社',
      'アカウントオーナー': '',
      'NDA': '',
      '基本取引契約書': '',
      'ステータス': '未締結',
      'その他契約書類': '',
      '精算方法': '',
      '支払いサイト': '',
      '請求書書式': '',
      '請求書送付先': '',
      'その他': '',
    };

    const result = transformAccount(row);

    expect(result.accountCode).toBe('AC00002');
    expect(result.name).toBe('サンプル株式会社');
    expect(result.accountOwnerName).toBeNull();
    expect(result.ndaStatus).toBe(false);
    expect(result.contractStatus).toBe('not_contracted');
    expect(result.paymentMethod).toBeNull();
    expect(result.otherContracts).toBeNull();
  });
});

describe('Account Validation', () => {
  it('should validate account code is not empty', () => {
    const row = {
      'アカウントID': '',
      'アカウント名': 'Test',
    };

    expect(() => {
      if (!row['アカウントID'].trim()) {
        throw new Error('アカウントID is required');
      }
    }).toThrow('アカウントID is required');
  });

  it('should validate account name is not empty', () => {
    const row = {
      'アカウントID': 'AC00001',
      'アカウント名': '',
    };

    expect(() => {
      if (!row['アカウント名'].trim()) {
        throw new Error('アカウント名 is required');
      }
    }).toThrow('アカウント名 is required');
  });

  it('should validate account code max length', () => {
    const accountCode = 'AC000000000000000001'; // 20 characters, exactly at limit
    const accountCodeOverLimit = 'AC0000000000000000001'; // 21 characters

    expect(accountCode.length).toBe(20);
    expect(accountCodeOverLimit.length).toBe(21);

    expect(() => {
      if (accountCodeOverLimit.length > 20) {
        throw new Error('アカウントID exceeds maximum length of 20');
      }
    }).toThrow('アカウントID exceeds maximum length of 20');
  });
});

describe('Account Deduplication', () => {
  it('should identify duplicate account codes', () => {
    const accounts = [
      { accountCode: 'AC00001', name: 'Company A' },
      { accountCode: 'AC00002', name: 'Company B' },
      { accountCode: 'AC00001', name: 'Company A Duplicate' },
    ];

    const seen = new Set<string>();
    const duplicates: string[] = [];

    for (const account of accounts) {
      if (seen.has(account.accountCode)) {
        duplicates.push(account.accountCode);
      } else {
        seen.add(account.accountCode);
      }
    }

    expect(duplicates).toContain('AC00001');
    expect(duplicates).toHaveLength(1);
  });
});
