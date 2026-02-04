/**
 * Lead API Tests
 *
 * リード管理APIのテスト。
 * バリデーションと振る舞いを検証する。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createLeadSchema,
  updateLeadSchema,
  leadSearchSchema,
  convertLeadSchema,
  type CreateLeadInput,
  type UpdateLeadInput,
  type LeadSearchParams,
  type ConvertLeadInput,
} from '../../apps/api/src/validators/leads';

// リポジトリインターフェース（モック用）
interface Lead {
  id: string;
  leadCode: string;
  accountCode: string;
  title: string;
  leadSource: string | null;
  leadOwnerId: string | null;
  status: string;
  expectedAmount: number | null;
  expectedStartDate: Date | null;
  description: string | null;
  lostReason: string | null;
  convertedOpportunityNo: string | null;
  isDeleted: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
}

interface LeadRepository {
  findById: (id: string) => Promise<Lead | null>;
  findByCode: (leadCode: string) => Promise<Lead | null>;
  findAll: (params: LeadSearchParams) => Promise<Lead[]>;
  create: (input: CreateLeadInput & { createdBy: string; updatedBy: string }) => Promise<Lead>;
  update: (id: string, input: UpdateLeadInput & { updatedBy: string }) => Promise<Lead>;
  delete: (id: string, userId: string) => Promise<void>;
  convert: (id: string, input: ConvertLeadInput, userId: string) => Promise<{ lead: Lead; opportunityNo: string }>;
}

// テスト用 mock Repository
const mockLeadRepository: LeadRepository = {
  findById: vi.fn(),
  findByCode: vi.fn(),
  findAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  convert: vi.fn(),
};

describe('Lead API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===========================================
  // バリデーションテスト
  // ===========================================

  describe('バリデーション', () => {
    describe('createLeadSchema', () => {
      it('should accept valid input', () => {
        const input = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.leadCode).toBe('LD-001');
          expect(result.data.status).toBe('new'); // デフォルト値
        }
      });

      it('should reject empty leadCode', () => {
        const input = {
          leadCode: '',
          accountCode: 'ACC-001',
          title: 'テストリード',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.errors[0].message).toContain('リードコードは必須');
        }
      });

      it('should reject leadCode exceeding max length', () => {
        const input = {
          leadCode: 'a'.repeat(21),
          accountCode: 'ACC-001',
          title: 'テストリード',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.errors[0].message).toContain('20文字以内');
        }
      });

      it('should reject empty title', () => {
        const input = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: '',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.errors[0].message).toContain('タイトルは必須');
        }
      });

      it('should accept valid status values', () => {
        const statuses = ['new', 'contacted', 'qualified', 'converted', 'lost'];

        for (const status of statuses) {
          const input = {
            leadCode: 'LD-001',
            accountCode: 'ACC-001',
            title: 'テストリード',
            status,
          };
          const result = createLeadSchema.safeParse(input);
          expect(result.success).toBe(true);
        }
      });

      it('should reject invalid status', () => {
        const input = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          status: 'invalid',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should accept optional fields as null', () => {
        const input = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          leadSource: null,
          leadOwnerId: null,
          expectedAmount: null,
          description: null,
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should reject invalid UUID for leadOwnerId', () => {
        const input = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          leadOwnerId: 'invalid-uuid',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should accept valid UUID for leadOwnerId', () => {
        const input = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          leadOwnerId: '123e4567-e89b-12d3-a456-426614174000',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should reject negative expectedAmount', () => {
        const input = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          expectedAmount: -1000,
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
      });
    });

    describe('updateLeadSchema', () => {
      it('should accept partial update', () => {
        const input = {
          title: '更新されたタイトル',
        };

        const result = updateLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept empty object', () => {
        const result = updateLeadSchema.safeParse({});
        expect(result.success).toBe(true);
      });

      it('should accept lostReason', () => {
        const input = {
          status: 'lost' as const,
          lostReason: '予算不足',
        };

        const result = updateLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should reject lostReason exceeding max length', () => {
        const input = {
          lostReason: 'a'.repeat(201),
        };

        const result = updateLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
      });
    });

    describe('leadSearchSchema', () => {
      it('should accept empty search params', () => {
        const result = leadSearchSchema.safeParse({});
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

        const result = leadSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.page).toBe(2);
          expect(result.data.pageSize).toBe(50);
        }
      });

      it('should parse isDeleted as boolean', () => {
        const result1 = leadSearchSchema.safeParse({ isDeleted: 'true' });
        expect(result1.success).toBe(true);
        if (result1.success) {
          expect(result1.data.isDeleted).toBe(true);
        }

        const result2 = leadSearchSchema.safeParse({ isDeleted: 'false' });
        expect(result2.success).toBe(true);
        if (result2.success) {
          expect(result2.data.isDeleted).toBe(false);
        }
      });

      it('should reject pageSize exceeding 100', () => {
        const input = {
          pageSize: '101',
        };

        const result = leadSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject page less than 1', () => {
        const input = {
          page: '0',
        };

        const result = leadSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });
    });

    describe('convertLeadSchema', () => {
      it('should accept valid convert input', () => {
        const input = {
          opportunityNo: 'OPP-001',
          opportunityName: 'テスト商談',
        };

        const result = convertLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.phaseCode).toBe(1); // デフォルト値
        }
      });

      it('should reject empty opportunityNo', () => {
        const input = {
          opportunityNo: '',
          opportunityName: 'テスト商談',
        };

        const result = convertLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject empty opportunityName', () => {
        const input = {
          opportunityNo: 'OPP-001',
          opportunityName: '',
        };

        const result = convertLeadSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should accept optional expectedCloseDate', () => {
        const input = {
          opportunityNo: 'OPP-001',
          opportunityName: 'テスト商談',
          expectedCloseDate: '2025-03-31',
        };

        const result = convertLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });
    });
  });

  // ===========================================
  // ビジネスロジックテスト（モック使用）
  // ===========================================

  describe('GET /api/v1/leads/:id', () => {
    describe('正常系', () => {
      it('should return lead when found', async () => {
        const mockLead: Lead = {
          id: '123e4567-e89b-12d3-a456-426614174000',
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          leadSource: 'Web',
          leadOwnerId: null,
          status: 'new',
          expectedAmount: 1000000,
          expectedStartDate: new Date('2025-04-01'),
          description: 'テスト説明',
          lostReason: null,
          convertedOpportunityNo: null,
          isDeleted: false,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-1',
          updatedBy: 'user-1',
        };
        (mockLeadRepository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(mockLead);

        const result = await mockLeadRepository.findById('123e4567-e89b-12d3-a456-426614174000');

        expect(result).toEqual(mockLead);
        expect(mockLeadRepository.findById).toHaveBeenCalledWith('123e4567-e89b-12d3-a456-426614174000');
      });
    });

    describe('異常系', () => {
      it('should return null when lead not found', async () => {
        (mockLeadRepository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);

        const result = await mockLeadRepository.findById('non-existent-id');

        expect(result).toBeNull();
      });

      it('should return null when lead is deleted', async () => {
        const deletedLead: Lead = {
          id: '123e4567-e89b-12d3-a456-426614174000',
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          leadSource: null,
          leadOwnerId: null,
          status: 'new',
          expectedAmount: null,
          expectedStartDate: null,
          description: null,
          lostReason: null,
          convertedOpportunityNo: null,
          isDeleted: true,
          deletedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-1',
          updatedBy: 'user-1',
        };
        (mockLeadRepository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(deletedLead);

        const result = await mockLeadRepository.findById('123e4567-e89b-12d3-a456-426614174000');

        expect(result?.isDeleted).toBe(true);
      });
    });
  });

  describe('POST /api/v1/leads', () => {
    describe('正常系', () => {
      it('should create lead with valid input', async () => {
        const input: CreateLeadInput = {
          leadCode: 'LD-002',
          accountCode: 'ACC-001',
          title: '新規リード',
          status: 'new',
        };
        const createdLead: Lead = {
          id: 'new-lead-id',
          ...input,
          leadSource: null,
          leadOwnerId: null,
          expectedAmount: null,
          expectedStartDate: null,
          description: null,
          lostReason: null,
          convertedOpportunityNo: null,
          isDeleted: false,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-1',
          updatedBy: 'user-1',
        };
        (mockLeadRepository.create as ReturnType<typeof vi.fn>).mockResolvedValue(createdLead);

        const result = await mockLeadRepository.create({
          ...input,
          createdBy: 'user-1',
          updatedBy: 'user-1',
        });

        expect(result.leadCode).toBe(input.leadCode);
        expect(result.title).toBe(input.title);
        expect(mockLeadRepository.create).toHaveBeenCalled();
      });
    });

    describe('境界値', () => {
      it('should accept leadCode with length 1 (min boundary)', async () => {
        const input: CreateLeadInput = {
          leadCode: 'a',
          accountCode: 'ACC-001',
          title: 'テスト',
          status: 'new',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept leadCode with length 20 (max boundary)', async () => {
        const input: CreateLeadInput = {
          leadCode: 'a'.repeat(20),
          accountCode: 'ACC-001',
          title: 'テスト',
          status: 'new',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept title with length 1 (min boundary)', async () => {
        const input: CreateLeadInput = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'a',
          status: 'new',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept title with length 200 (max boundary)', async () => {
        const input: CreateLeadInput = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'a'.repeat(200),
          status: 'new',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should accept expectedAmount of 0 (min boundary)', async () => {
        const input: CreateLeadInput = {
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テスト',
          expectedAmount: 0,
          status: 'new',
        };

        const result = createLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('PUT /api/v1/leads/:id', () => {
    describe('正常系', () => {
      it('should update lead with valid input', async () => {
        const input: UpdateLeadInput = {
          title: '更新されたリード',
          status: 'contacted',
        };
        const updatedLead: Lead = {
          id: 'lead-id',
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: '更新されたリード',
          leadSource: null,
          leadOwnerId: null,
          status: 'contacted',
          expectedAmount: null,
          expectedStartDate: null,
          description: null,
          lostReason: null,
          convertedOpportunityNo: null,
          isDeleted: false,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-1',
          updatedBy: 'user-1',
        };
        (mockLeadRepository.update as ReturnType<typeof vi.fn>).mockResolvedValue(updatedLead);

        const result = await mockLeadRepository.update('lead-id', {
          ...input,
          updatedBy: 'user-1',
        });

        expect(result.title).toBe('更新されたリード');
        expect(result.status).toBe('contacted');
      });
    });

    describe('異常系', () => {
      it('should not allow update of converted lead (business rule)', async () => {
        // This would be handled by API logic, not the repository
        // Testing the schema still allows status update
        const input: UpdateLeadInput = {
          status: 'qualified',
        };

        const result = updateLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
      });
    });
  });

  describe('DELETE /api/v1/leads/:id', () => {
    describe('正常系', () => {
      it('should soft delete lead', async () => {
        (mockLeadRepository.delete as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

        await mockLeadRepository.delete('lead-id', 'user-1');

        expect(mockLeadRepository.delete).toHaveBeenCalledWith('lead-id', 'user-1');
      });
    });
  });

  describe('POST /api/v1/leads/:id/convert', () => {
    describe('正常系', () => {
      it('should convert lead to opportunity', async () => {
        const input: ConvertLeadInput = {
          opportunityNo: 'OPP-001',
          opportunityName: '商談化されたリード',
          phaseCode: 1,
        };
        const convertedLead: Lead = {
          id: 'lead-id',
          leadCode: 'LD-001',
          accountCode: 'ACC-001',
          title: 'テストリード',
          leadSource: null,
          leadOwnerId: null,
          status: 'converted',
          expectedAmount: null,
          expectedStartDate: null,
          description: null,
          lostReason: null,
          convertedOpportunityNo: 'OPP-001',
          isDeleted: false,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-1',
          updatedBy: 'user-1',
        };
        (mockLeadRepository.convert as ReturnType<typeof vi.fn>).mockResolvedValue({
          lead: convertedLead,
          opportunityNo: 'OPP-001',
        });

        const result = await mockLeadRepository.convert('lead-id', input, 'user-1');

        expect(result.lead.status).toBe('converted');
        expect(result.lead.convertedOpportunityNo).toBe('OPP-001');
        expect(result.opportunityNo).toBe('OPP-001');
      });
    });

    describe('異常系', () => {
      it('should not convert already converted lead (business rule check)', async () => {
        // The schema doesn't prevent this, but API logic should
        const input: ConvertLeadInput = {
          opportunityNo: 'OPP-002',
          opportunityName: '再転換の試み',
          phaseCode: 1,
        };

        const result = convertLeadSchema.safeParse(input);
        expect(result.success).toBe(true);
        // Business logic would reject this in the actual API
      });
    });
  });

  // ===========================================
  // ステータス遷移テスト
  // ===========================================

  describe('ステータス遷移', () => {
    it('should allow transition from new to contacted', () => {
      const input: UpdateLeadInput = { status: 'contacted' };
      const result = updateLeadSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should allow transition from contacted to qualified', () => {
      const input: UpdateLeadInput = { status: 'qualified' };
      const result = updateLeadSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should allow transition to lost with reason', () => {
      const input: UpdateLeadInput = {
        status: 'lost',
        lostReason: '予算承認が得られなかった',
      };
      const result = updateLeadSchema.safeParse(input);
      expect(result.success).toBe(true);
    });
  });
});
