/**
 * ダッシュボードサブシステム（DASH）テスト
 *
 * ダッシュボードAPI テスト
 * - GET /api/v1/dashboard/summary - サマリー取得
 * - GET /api/v1/dashboard/pipeline - パイプライン詳細
 * - GET /api/v1/dashboard/activities - 最近のアクティビティ
 */

// 環境変数をインポート前に設定
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';

import { describe, it, expect, beforeAll, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import jwt from 'jsonwebtoken';

// テストヘルパー: 認証トークン生成
function generateTestToken(
  userId: string = 'test-user-uuid',
  permissions: string[] = ['dashboard:read']
) {
  return jwt.sign(
    { sub: userId, loginId: 'testuser', role: 'ADMIN', type: 'access', permissions },
    'test-secret',
    { expiresIn: '1h' }
  );
}

// モックデータ
const mockUser = {
  id: 'test-user-uuid',
  loginId: 'testuser',
  displayName: 'Test User',
};

const mockSalesTargets = [
  {
    id: 'target-uuid-1',
    fiscalYear: 2026,
    sectorId: 'sector-uuid-1',
    yearMonth: '2026-02',
    targetAmount: { toNumber: () => 50000000 },
    planAmount: { toNumber: () => 45000000 },
  },
];

const mockOpportunityPhases = [
  { code: 1, name: 'リード', probability: 10, displayOrder: 1, isClosed: false, isWon: null, isLost: false },
  { code: 2, name: '提案', probability: 30, displayOrder: 2, isClosed: false, isWon: null, isLost: false },
  { code: 3, name: '見積提出', probability: 50, displayOrder: 3, isClosed: false, isWon: null, isLost: false },
  { code: 4, name: '最終交渉', probability: 80, displayOrder: 4, isClosed: false, isWon: null, isLost: false },
  { code: 5, name: '受注', probability: 100, displayOrder: 5, isClosed: true, isWon: true, isLost: false },
  { code: 6, name: '失注', probability: 0, displayOrder: 6, isClosed: true, isWon: null, isLost: true },
];

const mockOpportunities = [
  {
    opportunityNo: 'OPP001',
    accountCode: 'ACC001',
    name: '商談A',
    phaseCode: 2,
    expectedAmount: { toNumber: () => 10000000 },
    expectedCloseDate: new Date('2026-03-31'),
    isClosed: false,
    isDeleted: false,
    account: { name: '株式会社テスト' },
    phase: mockOpportunityPhases[1],
  },
  {
    opportunityNo: 'OPP002',
    accountCode: 'ACC001',
    name: '商談B',
    phaseCode: 3,
    expectedAmount: { toNumber: () => 20000000 },
    expectedCloseDate: new Date('2026-02-28'),
    isClosed: false,
    isDeleted: false,
    account: { name: '株式会社テスト' },
    phase: mockOpportunityPhases[2],
  },
  {
    opportunityNo: 'OPP003',
    accountCode: 'ACC002',
    name: '商談C',
    phaseCode: 5,
    expectedAmount: { toNumber: () => 15000000 },
    actualAmount: { toNumber: () => 15000000 },
    expectedCloseDate: new Date('2026-01-31'),
    isClosed: true,
    isDeleted: false,
    account: { name: '株式会社サンプル' },
    phase: mockOpportunityPhases[4],
  },
];

const mockMonthlyRevenues = [
  { opportunityNo: 'OPP003', yearMonth: '2026-02', amount: { toNumber: () => 15000000 } },
];

const mockActionLogs = [
  {
    id: 'action-uuid-1',
    opportunityNo: 'OPP001',
    accountCode: 'ACC001',
    actionType: 'visit',
    content: '顧客訪問実施',
    actionDate: new Date('2026-02-03T10:00:00'),
    createdBy: 'test-user-uuid',
    opportunity: { name: '商談A' },
    account: { name: '株式会社テスト' },
    createdByUser: mockUser,
  },
  {
    id: 'action-uuid-2',
    opportunityNo: 'OPP002',
    accountCode: 'ACC001',
    actionType: 'call',
    content: '電話フォロー',
    actionDate: new Date('2026-02-02T14:30:00'),
    createdBy: 'test-user-uuid',
    opportunity: { name: '商談B' },
    account: { name: '株式会社テスト' },
    createdByUser: mockUser,
  },
];

// Mock PrismaClient
const mockPrisma = {
  salesTarget: {
    findMany: vi.fn(),
    aggregate: vi.fn(),
  },
  opportunity: {
    findMany: vi.fn(),
    count: vi.fn(),
    groupBy: vi.fn(),
  },
  opportunityPhase: {
    findMany: vi.fn(),
  },
  opportunityMonthlyRevenue: {
    findMany: vi.fn(),
    aggregate: vi.fn(),
  },
  actionLog: {
    findMany: vi.fn(),
  },
};

import { createDashboardRouter } from '../../apps/api/src/routes/dashboard.js';

describe('ダッシュボードサブシステム（DASH）', () => {
  let app: Hono;
  let authToken: string;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/dashboard', createDashboardRouter(mockPrisma as any));
    authToken = generateTestToken();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===========================================
  // サマリー API テスト
  // ===========================================
  describe('GET /api/v1/dashboard/summary', () => {
    it('ダッシュボードサマリーを取得できる', async () => {
      // Arrange
      mockPrisma.salesTarget.findMany.mockResolvedValue(mockSalesTargets);
      mockPrisma.opportunityMonthlyRevenue.aggregate.mockResolvedValue({
        _sum: { amount: { toNumber: () => 15000000 } },
      });
      mockPrisma.opportunityPhase.findMany.mockResolvedValue(mockOpportunityPhases);
      mockPrisma.opportunity.groupBy.mockResolvedValue([
        { phaseCode: 2, _count: { opportunityNo: 2 }, _sum: { expectedAmount: { toNumber: () => 30000000 } } },
        { phaseCode: 3, _count: { opportunityNo: 1 }, _sum: { expectedAmount: { toNumber: () => 20000000 } } },
      ]);
      mockPrisma.opportunity.count.mockResolvedValue(5);
      mockPrisma.actionLog.findMany.mockResolvedValue(mockActionLogs);

      // Act
      const res = await app.request('/api/v1/dashboard/summary', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveProperty('salesTarget');
      expect(body.data).toHaveProperty('salesActual');
      expect(body.data).toHaveProperty('pipeline');
      expect(body.data).toHaveProperty('recentActivities');
      expect(body.data.salesTarget).toHaveProperty('targetAmount');
      expect(body.data.pipeline).toBeInstanceOf(Array);
    });

    it('認証なしでは401エラー', async () => {
      // Act
      const res = await app.request('/api/v1/dashboard/summary', {
        method: 'GET',
      });

      // Assert
      expect(res.status).toBe(401);
    });

    it('年月パラメータで期間を指定できる', async () => {
      // Arrange
      mockPrisma.salesTarget.findMany.mockResolvedValue(mockSalesTargets);
      mockPrisma.opportunityMonthlyRevenue.aggregate.mockResolvedValue({
        _sum: { amount: null },
      });
      mockPrisma.opportunityPhase.findMany.mockResolvedValue(mockOpportunityPhases);
      mockPrisma.opportunity.groupBy.mockResolvedValue([]);
      mockPrisma.opportunity.count.mockResolvedValue(0);
      mockPrisma.actionLog.findMany.mockResolvedValue([]);

      // Act
      const res = await app.request('/api/v1/dashboard/summary?yearMonth=2026-01', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      expect(mockPrisma.salesTarget.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            yearMonth: '2026-01',
          }),
        })
      );
    });
  });

  // ===========================================
  // パイプライン API テスト
  // ===========================================
  describe('GET /api/v1/dashboard/pipeline', () => {
    it('パイプライン詳細を取得できる', async () => {
      // Arrange
      mockPrisma.opportunityPhase.findMany.mockResolvedValue(mockOpportunityPhases);
      mockPrisma.opportunity.findMany.mockResolvedValue(mockOpportunities.filter((o) => !o.isClosed));

      // Act
      const res = await app.request('/api/v1/dashboard/pipeline', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeInstanceOf(Array);
      expect(body.data.length).toBeGreaterThan(0);
      expect(body.data[0]).toHaveProperty('phaseCode');
      expect(body.data[0]).toHaveProperty('phaseName');
      expect(body.data[0]).toHaveProperty('count');
      expect(body.data[0]).toHaveProperty('totalAmount');
      expect(body.data[0]).toHaveProperty('opportunities');
    });

    it('認証なしでは401エラー', async () => {
      // Act
      const res = await app.request('/api/v1/dashboard/pipeline', {
        method: 'GET',
      });

      // Assert
      expect(res.status).toBe(401);
    });

    it('セクターでフィルタできる', async () => {
      // Arrange
      mockPrisma.opportunityPhase.findMany.mockResolvedValue(mockOpportunityPhases);
      mockPrisma.opportunity.findMany.mockResolvedValue([]);

      // Act
      const res = await app.request('/api/v1/dashboard/pipeline?sectorId=sector-uuid-1', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      expect(mockPrisma.opportunity.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            sectorId: 'sector-uuid-1',
          }),
        })
      );
    });
  });

  // ===========================================
  // アクティビティ API テスト
  // ===========================================
  describe('GET /api/v1/dashboard/activities', () => {
    it('最近のアクティビティを取得できる', async () => {
      // Arrange
      mockPrisma.actionLog.findMany.mockResolvedValue(mockActionLogs);

      // Act
      const res = await app.request('/api/v1/dashboard/activities', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeInstanceOf(Array);
      expect(body.data.length).toBe(2);
      expect(body.data[0]).toHaveProperty('id');
      expect(body.data[0]).toHaveProperty('actionType');
      expect(body.data[0]).toHaveProperty('content');
      expect(body.data[0]).toHaveProperty('actionDate');
    });

    it('認証なしでは401エラー', async () => {
      // Act
      const res = await app.request('/api/v1/dashboard/activities', {
        method: 'GET',
      });

      // Assert
      expect(res.status).toBe(401);
    });

    it('件数制限ができる', async () => {
      // Arrange
      mockPrisma.actionLog.findMany.mockResolvedValue([mockActionLogs[0]]);

      // Act
      const res = await app.request('/api/v1/dashboard/activities?limit=1', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      expect(mockPrisma.actionLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 1,
        })
      );
    });

    it('アクションタイプでフィルタできる', async () => {
      // Arrange
      mockPrisma.actionLog.findMany.mockResolvedValue([mockActionLogs[0]]);

      // Act
      const res = await app.request('/api/v1/dashboard/activities?actionType=visit', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      expect(mockPrisma.actionLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            actionType: 'visit',
          }),
        })
      );
    });
  });

  // ===========================================
  // 認可テスト
  // ===========================================
  describe('認可', () => {
    it('dashboard:read権限がない場合は403エラー', async () => {
      // Arrange
      const noReadToken = generateTestToken('test-user-uuid', ['account:read']);

      // Act
      const res = await app.request('/api/v1/dashboard/summary', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${noReadToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(403);
    });
  });
});
