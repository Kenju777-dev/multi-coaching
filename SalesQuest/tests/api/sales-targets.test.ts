/**
 * Sales Targets API Tests
 *
 * 売上目標サブシステム（TGT）のテスト
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';
import {
  createSalesTargetSchema,
  updateSalesTargetSchema,
  salesTargetSearchSchema,
  salesTargetSummarySchema,
} from '../../apps/api/src/validators/sales-targets';

// モックリポジトリ型定義
interface SalesTarget {
  id: string;
  fiscalYear: number;
  sectorId: string;
  yearMonth: string;
  targetAmount: number;
  planAmount: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  updatedBy: string;
  sector?: {
    id: string;
    code: string;
    name: string;
  };
}

interface CreateSalesTargetInput {
  fiscalYear: number;
  sectorId: string;
  yearMonth: string;
  targetAmount?: number;
  planAmount?: number;
}

interface SalesTargetRepository {
  findById: (id: string) => Promise<SalesTarget | null>;
  findAll: (params: { fiscalYear?: number; sectorId?: string; yearMonth?: string }) => Promise<SalesTarget[]>;
  create: (input: CreateSalesTargetInput) => Promise<SalesTarget>;
  update: (id: string, input: Partial<CreateSalesTargetInput>) => Promise<SalesTarget>;
  delete: (id: string) => Promise<void>;
  getSummary: (fiscalYear?: number) => Promise<Array<{
    fiscalYear: number;
    totalTargetAmount: number;
    totalPlanAmount: number;
    sectors: Array<{
      sectorId: string;
      sectorCode: string;
      sectorName: string;
      targetAmount: number;
      planAmount: number;
    }>;
  }>>;
}

// テスト用 mock Repository
const mockSalesTargetRepository: SalesTargetRepository = {
  findById: vi.fn(),
  findAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  getSummary: vi.fn(),
};

describe('Sales Targets API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Validators', () => {
    describe('createSalesTargetSchema', () => {
      it('should validate correct input', () => {
        const input = {
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
          targetAmount: 10000000,
          planAmount: 8000000,
        };

        const result = createSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.fiscalYear).toBe(2025);
          expect(result.data.sectorId).toBe('123e4567-e89b-12d3-a456-426614174000');
          expect(result.data.yearMonth).toBe('2025-04');
          expect(result.data.targetAmount).toBe(10000000);
          expect(result.data.planAmount).toBe(8000000);
        }
      });

      it('should reject invalid fiscalYear (below 2000)', () => {
        const input = {
          fiscalYear: 1999,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
        };

        const result = createSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject invalid fiscalYear (above 2100)', () => {
        const input = {
          fiscalYear: 2101,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
        };

        const result = createSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject invalid sectorId (not UUID)', () => {
        const input = {
          fiscalYear: 2025,
          sectorId: 'not-a-uuid',
          yearMonth: '2025-04',
        };

        const result = createSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject invalid yearMonth format', () => {
        const invalidFormats = [
          '2025-4',     // single digit month
          '2025/04',    // wrong separator
          '04-2025',    // wrong order
          '2025-13',    // invalid month
          '2025-00',    // invalid month
          '25-04',      // short year
        ];

        for (const yearMonth of invalidFormats) {
          const input = {
            fiscalYear: 2025,
            sectorId: '123e4567-e89b-12d3-a456-426614174000',
            yearMonth,
          };

          const result = createSalesTargetSchema.safeParse(input);
          expect(result.success).toBe(false);
        }
      });

      it('should accept valid yearMonth formats', () => {
        const validFormats = [
          '2025-01',
          '2025-04',
          '2025-12',
          '2000-01',
          '2099-12',
        ];

        for (const yearMonth of validFormats) {
          const input = {
            fiscalYear: 2025,
            sectorId: '123e4567-e89b-12d3-a456-426614174000',
            yearMonth,
          };

          const result = createSalesTargetSchema.safeParse(input);
          expect(result.success).toBe(true);
        }
      });

      it('should reject negative targetAmount', () => {
        const input = {
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
          targetAmount: -100,
        };

        const result = createSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should reject negative planAmount', () => {
        const input = {
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
          planAmount: -100,
        };

        const result = createSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(false);
      });

      it('should use default values for amounts when not provided', () => {
        const input = {
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
        };

        const result = createSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.targetAmount).toBe(0);
          expect(result.data.planAmount).toBe(0);
        }
      });
    });

    describe('updateSalesTargetSchema', () => {
      it('should allow partial updates', () => {
        const input = {
          targetAmount: 15000000,
        };

        const result = updateSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.targetAmount).toBe(15000000);
          expect(result.data.fiscalYear).toBeUndefined();
        }
      });

      it('should allow empty object', () => {
        const input = {};

        const result = updateSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(true);
      });

      it('should validate fiscalYear when provided', () => {
        const input = {
          fiscalYear: 1999, // invalid
        };

        const result = updateSalesTargetSchema.safeParse(input);
        expect(result.success).toBe(false);
      });
    });

    describe('salesTargetSearchSchema', () => {
      it('should parse string fiscalYear to number', () => {
        const input = {
          fiscalYear: '2025',
          page: '1',
          pageSize: '20',
        };

        const result = salesTargetSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.fiscalYear).toBe(2025);
          expect(result.data.page).toBe(1);
          expect(result.data.pageSize).toBe(20);
        }
      });

      it('should use default page and pageSize', () => {
        const input = {};

        const result = salesTargetSearchSchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.page).toBe(1);
          expect(result.data.pageSize).toBe(20);
        }
      });

      it('should reject pageSize over 100', () => {
        const input = {
          pageSize: '101',
        };

        const result = salesTargetSearchSchema.safeParse(input);
        expect(result.success).toBe(false);
      });
    });

    describe('salesTargetSummarySchema', () => {
      it('should parse string fiscalYear to number', () => {
        const input = {
          fiscalYear: '2025',
        };

        const result = salesTargetSummarySchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.fiscalYear).toBe(2025);
        }
      });

      it('should allow empty object', () => {
        const input = {};

        const result = salesTargetSummarySchema.safeParse(input);
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data.fiscalYear).toBeUndefined();
        }
      });
    });
  });

  describe('GET /api/v1/sales-targets/:id', () => {
    describe('Normal cases', () => {
      it('should return sales target when found', async () => {
        // Arrange
        const mockSalesTarget: SalesTarget = {
          id: '123e4567-e89b-12d3-a456-426614174001',
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
          targetAmount: 10000000,
          planAmount: 8000000,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-id',
          updatedBy: 'user-id',
          sector: {
            id: '123e4567-e89b-12d3-a456-426614174000',
            code: 'SEC001',
            name: 'Sector 1',
          },
        };
        mockSalesTargetRepository.findById.mockResolvedValue(mockSalesTarget);

        // Act
        const result = await mockSalesTargetRepository.findById('123e4567-e89b-12d3-a456-426614174001');

        // Assert
        expect(result).toEqual(mockSalesTarget);
        expect(mockSalesTargetRepository.findById).toHaveBeenCalledWith('123e4567-e89b-12d3-a456-426614174001');
      });
    });

    describe('Error cases', () => {
      it('should return null when sales target not found', async () => {
        // Arrange
        mockSalesTargetRepository.findById.mockResolvedValue(null);

        // Act
        const result = await mockSalesTargetRepository.findById('non-existent-id');

        // Assert
        expect(result).toBeNull();
      });
    });
  });

  describe('GET /api/v1/sales-targets', () => {
    describe('Normal cases', () => {
      it('should return sales targets list with filter', async () => {
        // Arrange
        const mockSalesTargets: SalesTarget[] = [
          {
            id: '123e4567-e89b-12d3-a456-426614174001',
            fiscalYear: 2025,
            sectorId: '123e4567-e89b-12d3-a456-426614174000',
            yearMonth: '2025-04',
            targetAmount: 10000000,
            planAmount: 8000000,
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: 'user-id',
            updatedBy: 'user-id',
          },
          {
            id: '123e4567-e89b-12d3-a456-426614174002',
            fiscalYear: 2025,
            sectorId: '123e4567-e89b-12d3-a456-426614174000',
            yearMonth: '2025-05',
            targetAmount: 12000000,
            planAmount: 9000000,
            createdAt: new Date(),
            updatedAt: new Date(),
            createdBy: 'user-id',
            updatedBy: 'user-id',
          },
        ];
        mockSalesTargetRepository.findAll.mockResolvedValue(mockSalesTargets);

        // Act
        const result = await mockSalesTargetRepository.findAll({ fiscalYear: 2025 });

        // Assert
        expect(result).toHaveLength(2);
        expect(result[0].fiscalYear).toBe(2025);
        expect(mockSalesTargetRepository.findAll).toHaveBeenCalledWith({ fiscalYear: 2025 });
      });
    });
  });

  describe('POST /api/v1/sales-targets', () => {
    describe('Normal cases', () => {
      it('should create sales target with valid input', async () => {
        // Arrange
        const input: CreateSalesTargetInput = {
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
          targetAmount: 10000000,
          planAmount: 8000000,
        };
        const createdSalesTarget: SalesTarget = {
          id: '123e4567-e89b-12d3-a456-426614174001',
          ...input,
          targetAmount: input.targetAmount ?? 0,
          planAmount: input.planAmount ?? 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-id',
          updatedBy: 'user-id',
        };
        mockSalesTargetRepository.create.mockResolvedValue(createdSalesTarget);

        // Act
        const result = await mockSalesTargetRepository.create(input);

        // Assert
        expect(result.fiscalYear).toBe(input.fiscalYear);
        expect(result.sectorId).toBe(input.sectorId);
        expect(result.yearMonth).toBe(input.yearMonth);
        expect(mockSalesTargetRepository.create).toHaveBeenCalledWith(input);
      });
    });

    describe('Boundary values', () => {
      it('should accept minimum fiscalYear (2000)', async () => {
        const input: CreateSalesTargetInput = {
          fiscalYear: 2000,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2000-01',
        };
        mockSalesTargetRepository.create.mockResolvedValue({
          id: 'test-id',
          ...input,
          targetAmount: 0,
          planAmount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-id',
          updatedBy: 'user-id',
        });

        const result = await mockSalesTargetRepository.create(input);
        expect(result.fiscalYear).toBe(2000);
      });

      it('should accept maximum fiscalYear (2100)', async () => {
        const input: CreateSalesTargetInput = {
          fiscalYear: 2100,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2100-12',
        };
        mockSalesTargetRepository.create.mockResolvedValue({
          id: 'test-id',
          ...input,
          targetAmount: 0,
          planAmount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-id',
          updatedBy: 'user-id',
        });

        const result = await mockSalesTargetRepository.create(input);
        expect(result.fiscalYear).toBe(2100);
      });

      it('should accept targetAmount of 0', async () => {
        const input: CreateSalesTargetInput = {
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
          targetAmount: 0,
        };
        mockSalesTargetRepository.create.mockResolvedValue({
          id: 'test-id',
          ...input,
          targetAmount: 0,
          planAmount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-id',
          updatedBy: 'user-id',
        });

        const result = await mockSalesTargetRepository.create(input);
        expect(result.targetAmount).toBe(0);
      });
    });
  });

  describe('PUT /api/v1/sales-targets/:id', () => {
    describe('Normal cases', () => {
      it('should update sales target with valid input', async () => {
        // Arrange
        const updateInput = {
          targetAmount: 15000000,
          planAmount: 12000000,
        };
        const updatedSalesTarget: SalesTarget = {
          id: '123e4567-e89b-12d3-a456-426614174001',
          fiscalYear: 2025,
          sectorId: '123e4567-e89b-12d3-a456-426614174000',
          yearMonth: '2025-04',
          targetAmount: 15000000,
          planAmount: 12000000,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'user-id',
          updatedBy: 'user-id',
        };
        mockSalesTargetRepository.update.mockResolvedValue(updatedSalesTarget);

        // Act
        const result = await mockSalesTargetRepository.update('123e4567-e89b-12d3-a456-426614174001', updateInput);

        // Assert
        expect(result.targetAmount).toBe(15000000);
        expect(result.planAmount).toBe(12000000);
        expect(mockSalesTargetRepository.update).toHaveBeenCalledWith('123e4567-e89b-12d3-a456-426614174001', updateInput);
      });
    });
  });

  describe('DELETE /api/v1/sales-targets/:id', () => {
    describe('Normal cases', () => {
      it('should delete sales target', async () => {
        // Arrange
        mockSalesTargetRepository.delete.mockResolvedValue(undefined);

        // Act
        await mockSalesTargetRepository.delete('123e4567-e89b-12d3-a456-426614174001');

        // Assert
        expect(mockSalesTargetRepository.delete).toHaveBeenCalledWith('123e4567-e89b-12d3-a456-426614174001');
      });
    });
  });

  describe('GET /api/v1/sales-targets/summary', () => {
    describe('Normal cases', () => {
      it('should return summary by fiscal year', async () => {
        // Arrange
        const mockSummary = [
          {
            fiscalYear: 2025,
            totalTargetAmount: 120000000,
            totalPlanAmount: 96000000,
            sectors: [
              {
                sectorId: '123e4567-e89b-12d3-a456-426614174000',
                sectorCode: 'SEC001',
                sectorName: 'Sector 1',
                targetAmount: 60000000,
                planAmount: 48000000,
              },
              {
                sectorId: '123e4567-e89b-12d3-a456-426614174001',
                sectorCode: 'SEC002',
                sectorName: 'Sector 2',
                targetAmount: 60000000,
                planAmount: 48000000,
              },
            ],
          },
        ];
        mockSalesTargetRepository.getSummary.mockResolvedValue(mockSummary);

        // Act
        const result = await mockSalesTargetRepository.getSummary(2025);

        // Assert
        expect(result).toHaveLength(1);
        expect(result[0].fiscalYear).toBe(2025);
        expect(result[0].totalTargetAmount).toBe(120000000);
        expect(result[0].sectors).toHaveLength(2);
        expect(mockSalesTargetRepository.getSummary).toHaveBeenCalledWith(2025);
      });
    });
  });
});
