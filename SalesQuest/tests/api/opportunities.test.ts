/**
 * 商談管理API テスト
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import { createOpportunitiesRouter } from '../../apps/api/src/routes/opportunities.js';

// Mock PrismaClient
const mockPrisma = {
  opportunity: {
    count: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  opportunityPhase: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
  },
  opportunityPhaseHistory: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
  opportunityLineItem: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  opportunityContact: {
    findMany: vi.fn(),
  },
  account: {
    findUnique: vi.fn(),
  },
  lostReason: {
    findUnique: vi.fn(),
  },
  $transaction: vi.fn((fn) => fn(mockPrisma)),
};

// Mock JWT verification
vi.mock('../../apps/api/src/utils/jwt.js', () => ({
  verifyAccessToken: vi.fn(() => ({
    sub: 'test-user-id',
    loginId: 'testuser',
    permissions: ['opportunity:read', 'opportunity:create', 'opportunity:update', 'opportunity:delete'],
  })),
}));

describe('Opportunities API', () => {
  let app: Hono;

  beforeEach(() => {
    vi.clearAllMocks();
    app = new Hono();
    app.route('/api/v1/opportunities', createOpportunitiesRouter(mockPrisma as any));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GET /api/v1/opportunities', () => {
    it('should return opportunities list with pagination', async () => {
      const mockOpportunities = [
        {
          opportunityNo: 'OPP-001',
          name: 'Test Opportunity 1',
          accountCode: 'ACC-001',
          phaseCode: 1,
          isDeleted: false,
          account: { accountCode: 'ACC-001', name: 'Test Account' },
          sector: { id: 'sector-1', code: 'S1', name: 'Sector 1' },
          opportunityOwner: { id: 'member-1', memberCode: 'M001', name: 'Owner 1' },
          phase: { code: 1, name: 'Phase 1', probability: 10 },
          createdByUser: { id: 'user-1', displayName: 'User 1' },
          updatedByUser: { id: 'user-1', displayName: 'User 1' },
        },
      ];

      mockPrisma.opportunity.count.mockResolvedValue(1);
      mockPrisma.opportunity.findMany.mockResolvedValue(mockOpportunities);

      const res = await app.request('/api/v1/opportunities', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data).toHaveLength(1);
      expect(json.meta.totalCount).toBe(1);
      expect(json.meta.page).toBe(1);
      expect(json.meta.pageSize).toBe(20);
    });

    it('should filter by name', async () => {
      mockPrisma.opportunity.count.mockResolvedValue(0);
      mockPrisma.opportunity.findMany.mockResolvedValue([]);

      const res = await app.request('/api/v1/opportunities?name=Test', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.opportunity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: { contains: 'Test' },
          }),
        })
      );
    });

    it('should filter by isClosed', async () => {
      mockPrisma.opportunity.count.mockResolvedValue(0);
      mockPrisma.opportunity.findMany.mockResolvedValue([]);

      const res = await app.request('/api/v1/opportunities?isClosed=true', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.opportunity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isClosed: true,
          }),
        })
      );
    });
  });

  describe('GET /api/v1/opportunities/:opportunityNo', () => {
    it('should return opportunity details', async () => {
      const mockOpportunity = {
        opportunityNo: 'OPP-001',
        name: 'Test Opportunity',
        accountCode: 'ACC-001',
        phaseCode: 1,
        isDeleted: false,
        account: { accountCode: 'ACC-001', name: 'Test Account' },
        sector: null,
        opportunityOwner: null,
        phase: { code: 1, name: 'Phase 1', probability: 10 },
        lineItems: [],
      };

      mockPrisma.opportunity.findUnique.mockResolvedValue(mockOpportunity);

      const res = await app.request('/api/v1/opportunities/OPP-001', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.opportunityNo).toBe('OPP-001');
    });

    it('should return 404 for non-existent opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue(null);

      const res = await app.request('/api/v1/opportunities/NON-EXISTENT', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(404);
    });

    it('should return 404 for deleted opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: true,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/opportunities', () => {
    it('should create a new opportunity', async () => {
      const newOpportunity = {
        opportunityNo: 'OPP-002',
        accountCode: 'ACC-001',
        name: 'New Opportunity',
        phaseCode: 1,
      };

      mockPrisma.opportunity.findUnique.mockResolvedValue(null);
      mockPrisma.account.findUnique.mockResolvedValue({
        accountCode: 'ACC-001',
        name: 'Test Account',
        isActive: true,
      });
      mockPrisma.opportunityPhase.findUnique.mockResolvedValue({
        code: 1,
        name: 'Phase 1',
        probability: 10,
        isActive: true,
      });
      mockPrisma.opportunity.create.mockResolvedValue({
        ...newOpportunity,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await app.request('/api/v1/opportunities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify(newOpportunity),
      });

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.data.opportunityNo).toBe('OPP-002');
    });

    it('should return 409 for duplicate opportunity number', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
      });

      const res = await app.request('/api/v1/opportunities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          opportunityNo: 'OPP-001',
          accountCode: 'ACC-001',
          name: 'Duplicate',
          phaseCode: 1,
        }),
      });

      expect(res.status).toBe(409);
    });

    it('should return 400 for invalid account', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue(null);
      mockPrisma.account.findUnique.mockResolvedValue(null);

      const res = await app.request('/api/v1/opportunities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          opportunityNo: 'OPP-002',
          accountCode: 'INVALID',
          name: 'Test',
          phaseCode: 1,
        }),
      });

      expect(res.status).toBe(400);
    });

    it('should return validation error for missing required fields', async () => {
      const res = await app.request('/api/v1/opportunities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          name: 'Test Opportunity',
        }),
      });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /api/v1/opportunities/:opportunityNo', () => {
    it('should update opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        name: 'Old Name',
        phaseCode: 1,
        isDeleted: false,
        isClosed: false,
      });
      mockPrisma.opportunity.update.mockResolvedValue({
        opportunityNo: 'OPP-001',
        name: 'New Name',
        phaseCode: 1,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          name: 'New Name',
        }),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.name).toBe('New Name');
    });

    it('should return 400 for closed opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
        isClosed: true,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          name: 'Updated Name',
        }),
      });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe('ALREADY_CLOSED');
    });
  });

  describe('DELETE /api/v1/opportunities/:opportunityNo', () => {
    it('should soft delete opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
      });
      mockPrisma.opportunity.update.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: true,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001', {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(204);
    });

    it('should return 404 for non-existent opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue(null);

      const res = await app.request('/api/v1/opportunities/NON-EXISTENT', {
        method: 'DELETE',
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(404);
    });
  });

  describe('PATCH /api/v1/opportunities/:opportunityNo/phase', () => {
    it('should change phase', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        phaseCode: 1,
        isDeleted: false,
        isClosed: false,
      });
      mockPrisma.opportunityPhase.findUnique.mockResolvedValue({
        code: 2,
        name: 'Phase 2',
        probability: 30,
        isActive: true,
      });
      mockPrisma.opportunity.update.mockResolvedValue({
        opportunityNo: 'OPP-001',
        phaseCode: 2,
        probability: 30,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001/phase', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          phaseCode: 2,
          reason: 'Progressing',
        }),
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.opportunityPhaseHistory.create).toHaveBeenCalled();
    });

    it('should return 400 for closed opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
        isClosed: true,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001/phase', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          phaseCode: 2,
        }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/opportunities/:opportunityNo/close-won', () => {
    it('should close won', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        phaseCode: 5,
        isDeleted: false,
        isClosed: false,
      });
      mockPrisma.opportunityPhase.findFirst.mockResolvedValue({
        code: 10,
        name: 'Won',
        isWon: true,
        isActive: true,
      });
      mockPrisma.opportunity.update.mockResolvedValue({
        opportunityNo: 'OPP-001',
        phaseCode: 10,
        probability: 100,
        actualAmount: 5000000,
        isClosed: true,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001/close-won', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          actualAmount: 5000000,
          startDate: '2024-04-01',
          endDate: '2025-03-31',
        }),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.isClosed).toBe(true);
    });

    it('should return 400 for already closed opportunity', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
        isClosed: true,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001/close-won', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          actualAmount: 5000000,
        }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/opportunities/:opportunityNo/close-lost', () => {
    it('should close lost', async () => {
      const lostReasonId = '11111111-1111-1111-1111-111111111111';
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        phaseCode: 3,
        isDeleted: false,
        isClosed: false,
      });
      mockPrisma.lostReason.findUnique.mockResolvedValue({
        id: lostReasonId,
        name: 'Price',
        isActive: true,
      });
      mockPrisma.opportunityPhase.findFirst.mockResolvedValue({
        code: 0,
        name: 'Lost',
        isLost: true,
        isActive: true,
      });
      mockPrisma.opportunity.update.mockResolvedValue({
        opportunityNo: 'OPP-001',
        phaseCode: 0,
        probability: 0,
        lostReasonId: lostReasonId,
        isClosed: true,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001/close-lost', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          lostReasonId: lostReasonId,
          lostReasonDetail: 'Price was too high',
        }),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.isClosed).toBe(true);
    });

    it('should return 400 for invalid lost reason', async () => {
      const invalidReasonId = '22222222-2222-2222-2222-222222222222';
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
        isClosed: false,
      });
      mockPrisma.lostReason.findUnique.mockResolvedValue(null);

      const res = await app.request('/api/v1/opportunities/OPP-001/close-lost', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          lostReasonId: invalidReasonId,
        }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/opportunities/:opportunityNo/line-items', () => {
    it('should return line items', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
      });
      mockPrisma.opportunityLineItem.findMany.mockResolvedValue([
        {
          opportunityNo: 'OPP-001',
          lineNumber: 1,
          quantity: 2,
          targetPrice: 100000,
        },
      ]);

      const res = await app.request('/api/v1/opportunities/OPP-001/line-items', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data).toHaveLength(1);
    });
  });

  describe('POST /api/v1/opportunities/:opportunityNo/line-items', () => {
    it('should create line item', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
        isClosed: false,
      });
      mockPrisma.opportunityLineItem.findUnique.mockResolvedValue(null);
      mockPrisma.opportunityLineItem.create.mockResolvedValue({
        opportunityNo: 'OPP-001',
        lineNumber: 1,
        quantity: 2,
        targetPrice: 100000,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001/line-items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          lineNumber: 1,
          quantity: 2,
          targetPrice: 100000,
        }),
      });

      expect(res.status).toBe(201);
    });

    it('should return 409 for duplicate line number', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
        isClosed: false,
      });
      mockPrisma.opportunityLineItem.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        lineNumber: 1,
      });

      const res = await app.request('/api/v1/opportunities/OPP-001/line-items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid-token',
        },
        body: JSON.stringify({
          lineNumber: 1,
          quantity: 2,
        }),
      });

      expect(res.status).toBe(409);
    });
  });

  describe('GET /api/v1/opportunities/:opportunityNo/contacts', () => {
    it('should return related contacts', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
      });
      mockPrisma.opportunityContact.findMany.mockResolvedValue([
        {
          opportunityNo: 'OPP-001',
          contactId: 'contact-1',
          contact: {
            id: 'contact-1',
            name: 'John Doe',
            email: 'john@example.com',
          },
        },
      ]);

      const res = await app.request('/api/v1/opportunities/OPP-001/contacts', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data).toHaveLength(1);
      expect(json.data[0].name).toBe('John Doe');
    });
  });

  describe('GET /api/v1/opportunities/:opportunityNo/phase-history', () => {
    it('should return phase history', async () => {
      mockPrisma.opportunity.findUnique.mockResolvedValue({
        opportunityNo: 'OPP-001',
        isDeleted: false,
      });
      mockPrisma.opportunityPhaseHistory.findMany.mockResolvedValue([
        {
          id: 'history-1',
          opportunityNo: 'OPP-001',
          fromPhaseCode: null,
          toPhaseCode: 1,
          reason: 'Created',
          changedAt: new Date(),
          fromPhase: null,
          toPhase: { code: 1, name: 'Phase 1' },
          changedByUser: { id: 'user-1', displayName: 'User 1' },
        },
        {
          id: 'history-2',
          opportunityNo: 'OPP-001',
          fromPhaseCode: 1,
          toPhaseCode: 2,
          reason: 'Progressing',
          changedAt: new Date(),
          fromPhase: { code: 1, name: 'Phase 1' },
          toPhase: { code: 2, name: 'Phase 2' },
          changedByUser: { id: 'user-1', displayName: 'User 1' },
        },
      ]);

      const res = await app.request('/api/v1/opportunities/OPP-001/phase-history', {
        headers: {
          Authorization: 'Bearer valid-token',
        },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data).toHaveLength(2);
    });
  });

  describe('Authentication', () => {
    it('should return 401 without token', async () => {
      const res = await app.request('/api/v1/opportunities');

      expect(res.status).toBe(401);
    });

    it('should return 401 with invalid token format', async () => {
      const res = await app.request('/api/v1/opportunities', {
        headers: {
          Authorization: 'InvalidToken',
        },
      });

      expect(res.status).toBe(401);
    });
  });
});
