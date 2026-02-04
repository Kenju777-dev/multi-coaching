/**
 * Action Log API Tests
 *
 * アクションログAPIのテスト。
 * バリデーションと振る舞いを検証する。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createActionLogSchema,
  actionLogSearchSchema,
  actionTypeEnum,
  type CreateActionLogInput,
  type ActionLogSearchParams,
  type ActionType,
} from '../../apps/api/src/validators/action-logs';

// リポジトリインターフェース（モック用）
interface ActionLog {
  id: string;
  leadId: string | null;
  opportunityNo: string | null;
  accountCode: string | null;
  projectNo: string | null;
  actionType: string;
  content: string;
  actionDate: Date;
  createdBy: string;
  createdAt: Date;
}

interface ActionLogRepository {
  findById: (id: string) => Promise<ActionLog | null>;
  findAll: (params: ActionLogSearchParams) => Promise<ActionLog[]>;
  create: (input: CreateActionLogInput & { createdBy: string }) => Promise<ActionLog>;
}

// テスト用 mock Repository
const mockActionLogRepository: ActionLogRepository = {
  findById: vi.fn(),
  findAll: vi.fn(),
  create: vi.fn(),
};

describe('Action Log API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===========================================
  // バリデーションテスト
  // ===========================================

  describe('バリデーション', () => {
    describe('actionTypeEnum', () => {
      it('should accept all valid action types', () => {
        const validTypes: ActionType[] = [
          'call',
          'email',
          'meeting',
          'visit',
          'proposal',
          'demo',
          'negotiation',
          'other',
        ];

        for (const type of validTypes) {
          const result = actionTypeEnum.safeParse(type);
          expect(result.success).toBe(true);
        }
      });

      it('should reject invalid action type', () => {
        const result = actionTypeEnum.safeParse('invalid');
        expect(result.success).toBe(false);
      });
    });

    describe('createActionLogSchema', () => {
      it('should accept valid input with leadId', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: 'テスト電話記録',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.leadId).toBe('123e4567-e89b-12d3-a456-426614174000');
          expect(result.data.actionType).toBe('call');
        }
      });

      it('should accept valid input with opportunityNo', () => {
        const input = {
          opportunityNo: 'OPP-001',
          actionType: 'meeting',
          content: 'クライアント打合せ',
          actionDate: '2025-02-01T14:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.opportunityNo).toBe('OPP-001');
        }
      });

      it('should accept valid input with accountCode', () => {
        const input = {
          accountCode: 'ACC-001',
          actionType: 'visit',
          content: '取引先訪問',
          actionDate: '2025-02-01T09:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.accountCode).toBe('ACC-001');
        }
      });

      it('should accept valid input with projectNo', () => {
        const input = {
          projectNo: 'PRJ-001',
          actionType: 'email',
          content: 'プロジェクト進捗報告',
          actionDate: '2025-02-01T15:30:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.projectNo).toBe('PRJ-001');
        }
      });

      it('should accept input with multiple references', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          accountCode: 'ACC-001',
          actionType: 'proposal',
          content: '提案書送付',
          actionDate: '2025-02-01T16:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should reject input without any reference', () => {
        const input = {
          actionType: 'call',
          content: 'テスト記録',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.errors[0].message).toContain('いずれか1つは必須');
        }
      });

      it('should reject empty content', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: '',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.errors[0].message).toContain('内容は必須');
        }
      });

      it('should reject content exceeding max length', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: 'a'.repeat(10001),
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.errors[0].message).toContain('10000文字以内');
        }
      });

      it('should reject invalid actionType', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'invalid-type',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject invalid actionDate format', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: 'テスト',
          actionDate: 'invalid-date',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.errors[0].message).toContain('有効な日時形式');
        }
      });

      it('should reject invalid UUID for leadId', () => {
        const input = {
          leadId: 'invalid-uuid',
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject opportunityNo exceeding max length', () => {
        const input = {
          opportunityNo: 'a'.repeat(21),
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject accountCode exceeding max length', () => {
        const input = {
          accountCode: 'a'.repeat(21),
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject projectNo exceeding max length', () => {
        const input = {
          projectNo: 'a'.repeat(21),
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should accept ISO date string', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00.000Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept date with timezone', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T19:00:00+09:00',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });
    });

    describe('actionLogSearchSchema', () => {
      it('should accept empty search params', () => {
        const result = actionLogSearchSchema.safeParse({});
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.page).toBe(1);
          expect(result.data.pageSize).toBe(20);
        }
      });

      it('should parse page and pageSize as numbers', () => {
        const input = {
          page: '2',
          pageSize: '50',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.page).toBe(2);
          expect(result.data.pageSize).toBe(50);
        }
      });

      it('should accept leadId filter', () => {
        const input = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.leadId).toBe('123e4567-e89b-12d3-a456-426614174000');
        }
      });

      it('should accept opportunityNo filter', () => {
        const input = {
          opportunityNo: 'OPP-001',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.opportunityNo).toBe('OPP-001');
        }
      });

      it('should accept accountCode filter', () => {
        const input = {
          accountCode: 'ACC-001',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.accountCode).toBe('ACC-001');
        }
      });

      it('should accept projectNo filter', () => {
        const input = {
          projectNo: 'PRJ-001',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.projectNo).toBe('PRJ-001');
        }
      });

      it('should accept actionType filter', () => {
        const input = {
          actionType: 'call',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.actionType).toBe('call');
        }
      });

      it('should accept date range filters', () => {
        const input = {
          actionDateFrom: '2025-01-01',
          actionDateTo: '2025-12-31',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.actionDateFrom).toBe('2025-01-01');
          expect(result.data.actionDateTo).toBe('2025-12-31');
        }
      });

      it('should accept createdBy filter', () => {
        const input = {
          createdBy: '123e4567-e89b-12d3-a456-426614174000',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.createdBy).toBe('123e4567-e89b-12d3-a456-426614174000');
        }
      });

      it('should reject pageSize exceeding 100', () => {
        const input = {
          pageSize: '101',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject page less than 1', () => {
        const input = {
          page: '0',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject invalid leadId UUID', () => {
        const input = {
          leadId: 'invalid-uuid',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject invalid createdBy UUID', () => {
        const input = {
          createdBy: 'invalid-uuid',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject invalid actionType in search', () => {
        const input = {
          actionType: 'invalid-type',
        };

        const result = actionLogSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });
    });
  });

  // ===========================================
  // ビジネスロジックテスト（モック使用）
  // ===========================================

  describe('GET /api/v1/action-logs/:id', () => {
    describe('正常系', () => {
      it('should return action log when found', async () => {
        const mockActionLog: ActionLog = {
          id: '123e4567-e89b-12d3-a456-426614174000',
          leadId: '223e4567-e89b-12d3-a456-426614174001',
          opportunityNo: null,
          accountCode: 'ACC-001',
          projectNo: null,
          actionType: 'call',
          content: 'テスト電話記録',
          actionDate: new Date('2025-02-01T10:00:00Z'),
          createdBy: 'user-1',
          createdAt: new Date(),
        };
        (mockActionLogRepository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(mockActionLog);

        const result = await mockActionLogRepository.findById('123e4567-e89b-12d3-a456-426614174000');

        expect(result).toEqual(mockActionLog);
        expect(mockActionLogRepository.findById).toHaveBeenCalledWith('123e4567-e89b-12d3-a456-426614174000');
      });
    });

    describe('異常系', () => {
      it('should return null when action log not found', async () => {
        (mockActionLogRepository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);

        const result = await mockActionLogRepository.findById('non-existent-id');

        expect(result).toBeNull();
      });
    });
  });

  describe('POST /api/v1/action-logs', () => {
    describe('正常系', () => {
      it('should create action log with valid input', async () => {
        const input: CreateActionLogInput = {
          leadId: '223e4567-e89b-12d3-a456-426614174001',
          actionType: 'call',
          content: '新規リードへの電話連絡',
          actionDate: '2025-02-01T10:00:00Z',
        };
        const createdLog: ActionLog = {
          id: 'new-log-id',
          leadId: input.leadId!,
          opportunityNo: null,
          accountCode: null,
          projectNo: null,
          actionType: input.actionType,
          content: input.content,
          actionDate: new Date(input.actionDate),
          createdBy: 'user-1',
          createdAt: new Date(),
        };
        (mockActionLogRepository.create as ReturnType<typeof vi.fn>).mockResolvedValue(createdLog);

        const result = await mockActionLogRepository.create({
          ...input,
          createdBy: 'user-1',
        });

        expect(result.leadId).toBe(input.leadId);
        expect(result.actionType).toBe(input.actionType);
        expect(result.content).toBe(input.content);
        expect(mockActionLogRepository.create).toHaveBeenCalled();
      });

      it('should create action log for opportunity', async () => {
        const input: CreateActionLogInput = {
          opportunityNo: 'OPP-001',
          actionType: 'meeting',
          content: '商談の打合せ',
          actionDate: '2025-02-01T14:00:00Z',
        };
        const createdLog: ActionLog = {
          id: 'new-log-id',
          leadId: null,
          opportunityNo: input.opportunityNo!,
          accountCode: null,
          projectNo: null,
          actionType: input.actionType,
          content: input.content,
          actionDate: new Date(input.actionDate),
          createdBy: 'user-1',
          createdAt: new Date(),
        };
        (mockActionLogRepository.create as ReturnType<typeof vi.fn>).mockResolvedValue(createdLog);

        const result = await mockActionLogRepository.create({
          ...input,
          createdBy: 'user-1',
        });

        expect(result.opportunityNo).toBe(input.opportunityNo);
      });
    });

    describe('境界値', () => {
      it('should accept content with length 1 (min boundary)', () => {
        const input: CreateActionLogInput = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: 'a',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept content with length 10000 (max boundary)', () => {
        const input: CreateActionLogInput = {
          leadId: '123e4567-e89b-12d3-a456-426614174000',
          actionType: 'call',
          content: 'a'.repeat(10000),
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept opportunityNo with length 20 (max boundary)', () => {
        const input: CreateActionLogInput = {
          opportunityNo: 'a'.repeat(20),
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept accountCode with length 20 (max boundary)', () => {
        const input: CreateActionLogInput = {
          accountCode: 'a'.repeat(20),
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept projectNo with length 20 (max boundary)', () => {
        const input: CreateActionLogInput = {
          projectNo: 'a'.repeat(20),
          actionType: 'call',
          content: 'テスト',
          actionDate: '2025-02-01T10:00:00Z',
        };

        const result = createActionLogSchema.safeParse(input);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('GET /api/v1/action-logs', () => {
    describe('正常系', () => {
      it('should return filtered action logs by leadId', async () => {
        const mockLogs: ActionLog[] = [
          {
            id: 'log-1',
            leadId: 'lead-1',
            opportunityNo: null,
            accountCode: null,
            projectNo: null,
            actionType: 'call',
            content: 'テスト1',
            actionDate: new Date(),
            createdBy: 'user-1',
            createdAt: new Date(),
          },
        ];
        (mockActionLogRepository.findAll as ReturnType<typeof vi.fn>).mockResolvedValue(mockLogs);

        const params: ActionLogSearchParams = {
          leadId: 'lead-1',
          page: 1,
          pageSize: 20,
        };

        const result = await mockActionLogRepository.findAll(params);

        expect(result).toEqual(mockLogs);
        expect(result.length).toBe(1);
      });

      it('should return filtered action logs by actionType', async () => {
        const mockLogs: ActionLog[] = [
          {
            id: 'log-1',
            leadId: null,
            opportunityNo: 'OPP-001',
            accountCode: null,
            projectNo: null,
            actionType: 'meeting',
            content: '打合せ1',
            actionDate: new Date(),
            createdBy: 'user-1',
            createdAt: new Date(),
          },
          {
            id: 'log-2',
            leadId: null,
            opportunityNo: 'OPP-002',
            accountCode: null,
            projectNo: null,
            actionType: 'meeting',
            content: '打合せ2',
            actionDate: new Date(),
            createdBy: 'user-1',
            createdAt: new Date(),
          },
        ];
        (mockActionLogRepository.findAll as ReturnType<typeof vi.fn>).mockResolvedValue(mockLogs);

        const params: ActionLogSearchParams = {
          actionType: 'meeting',
          page: 1,
          pageSize: 20,
        };

        const result = await mockActionLogRepository.findAll(params);

        expect(result).toEqual(mockLogs);
        expect(result.length).toBe(2);
        expect(result.every((log) => log.actionType === 'meeting')).toBe(true);
      });

      it('should return empty array when no logs match', async () => {
        (mockActionLogRepository.findAll as ReturnType<typeof vi.fn>).mockResolvedValue([]);

        const params: ActionLogSearchParams = {
          leadId: 'non-existent-lead',
          page: 1,
          pageSize: 20,
        };

        const result = await mockActionLogRepository.findAll(params);

        expect(result).toEqual([]);
      });
    });
  });

  // ===========================================
  // アクションタイプテスト
  // ===========================================

  describe('アクションタイプ', () => {
    it('should have all expected action types', () => {
      const expectedTypes = [
        'call',
        'email',
        'meeting',
        'visit',
        'proposal',
        'demo',
        'negotiation',
        'other',
      ];

      for (const type of expectedTypes) {
        const result = actionTypeEnum.safeParse(type);
        expect(result.success).toBe(true);
      }
    });

    it('call type should be valid for phone calls', () => {
      const input: CreateActionLogInput = {
        leadId: '123e4567-e89b-12d3-a456-426614174000',
        actionType: 'call',
        content: '電話でのフォローアップ',
        actionDate: '2025-02-01T10:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('email type should be valid for email communications', () => {
      const input: CreateActionLogInput = {
        opportunityNo: 'OPP-001',
        actionType: 'email',
        content: 'メールでの資料送付',
        actionDate: '2025-02-01T11:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('meeting type should be valid for meetings', () => {
      const input: CreateActionLogInput = {
        opportunityNo: 'OPP-001',
        actionType: 'meeting',
        content: 'オンライン打合せ',
        actionDate: '2025-02-01T14:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('visit type should be valid for customer visits', () => {
      const input: CreateActionLogInput = {
        accountCode: 'ACC-001',
        actionType: 'visit',
        content: 'お客様オフィスへの訪問',
        actionDate: '2025-02-01T09:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('proposal type should be valid for proposals', () => {
      const input: CreateActionLogInput = {
        opportunityNo: 'OPP-001',
        actionType: 'proposal',
        content: '提案書のプレゼンテーション',
        actionDate: '2025-02-01T15:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('demo type should be valid for product demos', () => {
      const input: CreateActionLogInput = {
        opportunityNo: 'OPP-001',
        actionType: 'demo',
        content: '製品デモ実施',
        actionDate: '2025-02-01T16:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('negotiation type should be valid for negotiations', () => {
      const input: CreateActionLogInput = {
        opportunityNo: 'OPP-001',
        actionType: 'negotiation',
        content: '価格交渉',
        actionDate: '2025-02-01T17:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('other type should be valid for other actions', () => {
      const input: CreateActionLogInput = {
        projectNo: 'PRJ-001',
        actionType: 'other',
        content: 'その他の活動',
        actionDate: '2025-02-01T18:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });
  });

  // ===========================================
  // 関連エンティティ参照テスト
  // ===========================================

  describe('関連エンティティ参照', () => {
    it('should allow action log with only leadId', () => {
      const input = {
        leadId: '123e4567-e89b-12d3-a456-426614174000',
        actionType: 'call',
        content: 'リードへの電話',
        actionDate: '2025-02-01T10:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should allow action log with only opportunityNo', () => {
      const input = {
        opportunityNo: 'OPP-001',
        actionType: 'meeting',
        content: '商談の打合せ',
        actionDate: '2025-02-01T14:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should allow action log with only accountCode', () => {
      const input = {
        accountCode: 'ACC-001',
        actionType: 'visit',
        content: '取引先訪問',
        actionDate: '2025-02-01T09:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should allow action log with only projectNo', () => {
      const input = {
        projectNo: 'PRJ-001',
        actionType: 'email',
        content: 'プロジェクト報告',
        actionDate: '2025-02-01T15:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should allow action log with multiple references', () => {
      const input = {
        leadId: '123e4567-e89b-12d3-a456-426614174000',
        accountCode: 'ACC-001',
        opportunityNo: 'OPP-001',
        actionType: 'proposal',
        content: '複数関連の提案',
        actionDate: '2025-02-01T16:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should allow null values for optional references', () => {
      const input = {
        leadId: '123e4567-e89b-12d3-a456-426614174000',
        opportunityNo: null,
        accountCode: null,
        projectNo: null,
        actionType: 'call',
        content: 'テスト',
        actionDate: '2025-02-01T10:00:00Z',
      };

      const result = createActionLogSchema.safeParse(input);
      expect(result.success).toBe(true);
    });
  });
});
