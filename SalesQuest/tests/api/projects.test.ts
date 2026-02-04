/**
 * プロジェクト管理サブシステム（PRJ）テスト
 *
 * 案件（Project）および関連エンティティの CRUD API テスト
 * - 案件 (Project)
 * - アサイン明細 (ProjectLineItem)
 * - 月次稼働 (ProjectLineItemMonthly)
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
  permissions: string[] = ['project:read', 'project:create', 'project:update', 'project:delete']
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

const mockAccount = {
  accountCode: 'ACC001',
  name: '株式会社テスト',
  isActive: true,
};

const mockSector = {
  id: '22222222-2222-2222-2222-222222222222',
  code: 'SEC001',
  name: 'ITソリューション',
};

const mockMember = {
  id: '11111111-1111-1111-1111-111111111111',
  memberCode: 'M00001',
  name: '山田太郎',
  isActive: true,
};

const mockClass = {
  id: '33333333-3333-3333-3333-333333333333',
  code: 'C01',
  name: 'シニアエンジニア',
};

const mockProjects = [
  {
    projectNo: 'PRJ001',
    accountCode: 'ACC001',
    sourceOpportunityNo: null,
    previousProjectNo: null,
    name: 'テストプロジェクト1',
    sectorId: '22222222-2222-2222-2222-222222222222',
    projectManagerId: '11111111-1111-1111-1111-111111111111',
    status: 'in_progress',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-12-31'),
    contractType: 'ses',
    contractAmount: 10000000,
    description: 'テスト案件です',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    createdBy: 'test-user-uuid',
    updatedBy: 'test-user-uuid',
    account: mockAccount,
    sector: mockSector,
    projectManager: mockMember,
    createdByUser: mockUser,
    updatedByUser: mockUser,
  },
  {
    projectNo: 'PRJ002',
    accountCode: 'ACC001',
    sourceOpportunityNo: null,
    previousProjectNo: null,
    name: 'テストプロジェクト2',
    sectorId: null,
    projectManagerId: null,
    status: 'completed',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2025-12-31'),
    contractType: null,
    contractAmount: null,
    description: null,
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-12-31'),
    createdBy: 'test-user-uuid',
    updatedBy: 'test-user-uuid',
    account: mockAccount,
    sector: null,
    projectManager: null,
    createdByUser: mockUser,
    updatedByUser: mockUser,
  },
];

const mockLineItems = [
  {
    projectNo: 'PRJ001',
    lineNumber: 1,
    memberId: '11111111-1111-1111-1111-111111111111',
    memberName: '山田太郎',
    sectorId: '22222222-2222-2222-2222-222222222222',
    classId: '33333333-3333-3333-3333-333333333333',
    supervisorId: null,
    standardRate: 800000,
    contractRate: 850000,
    defaultUtilization: 100,
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-12-31'),
    remarks: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    createdBy: 'test-user-uuid',
    updatedBy: 'test-user-uuid',
    member: mockMember,
    sector: mockSector,
    class: mockClass,
    supervisor: null,
    createdByUser: mockUser,
    updatedByUser: mockUser,
  },
];

const mockMonthlyItems = [
  {
    projectNo: 'PRJ001',
    lineNumber: 1,
    workingMonth: '2026-01',
    utilizationRate: 100,
    revenue: 850000,
    cost: 600000,
    grossProfit: 250000,
    chargeRate: 70.59,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    createdBy: 'test-user-uuid',
    updatedBy: 'test-user-uuid',
    createdByUser: mockUser,
    updatedByUser: mockUser,
  },
  {
    projectNo: 'PRJ001',
    lineNumber: 1,
    workingMonth: '2026-02',
    utilizationRate: 100,
    revenue: 850000,
    cost: 600000,
    grossProfit: 250000,
    chargeRate: 70.59,
    createdAt: new Date('2026-02-01'),
    updatedAt: new Date('2026-02-01'),
    createdBy: 'test-user-uuid',
    updatedBy: 'test-user-uuid',
    createdByUser: mockUser,
    updatedByUser: mockUser,
  },
];

// Mock PrismaClient
const mockPrisma = {
  project: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  projectLineItem: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  projectLineItemMonthly: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  account: {
    findUnique: vi.fn(),
  },
  member: {
    findUnique: vi.fn(),
  },
};

import { createProjectsRouter } from '../../apps/api/src/routes/projects.js';

describe('プロジェクト管理サブシステム（PRJ）', () => {
  let app: Hono;
  let authToken: string;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/projects', createProjectsRouter(mockPrisma as any));
    authToken = generateTestToken();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===========================================
  // 案件 API テスト
  // ===========================================
  describe('案件 API', () => {
    describe('GET /api/v1/projects', () => {
      it('案件一覧を取得できる', async () => {
        // Arrange
        mockPrisma.project.findMany.mockResolvedValue(mockProjects);
        mockPrisma.project.count.mockResolvedValue(2);

        // Act
        const res = await app.request('/api/v1/projects', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(2);
        expect(body.data[0].projectNo).toBe('PRJ001');
        expect(body.meta.totalCount).toBe(2);
      });

      it('検索条件で絞り込める', async () => {
        // Arrange
        mockPrisma.project.findMany.mockResolvedValue([mockProjects[0]]);
        mockPrisma.project.count.mockResolvedValue(1);

        // Act
        const res = await app.request('/api/v1/projects?name=テスト&status=in_progress', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(1);
        expect(body.data[0].status).toBe('in_progress');
      });

      it('ページネーションが機能する', async () => {
        // Arrange
        mockPrisma.project.findMany.mockResolvedValue([mockProjects[0]]);
        mockPrisma.project.count.mockResolvedValue(10);

        // Act
        const res = await app.request('/api/v1/projects?page=1&pageSize=5', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.meta.page).toBe(1);
        expect(body.meta.pageSize).toBe(5);
        expect(body.meta.totalPages).toBe(2);
      });

      it('認証なしでは401エラー', async () => {
        // Act
        const res = await app.request('/api/v1/projects', {
          method: 'GET',
        });

        // Assert
        expect(res.status).toBe(401);
      });
    });

    describe('GET /api/v1/projects/:projectNo', () => {
      it('案件詳細を取得できる', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue({
          ...mockProjects[0],
          lineItems: mockLineItems,
          sourceOpportunity: null,
          previousProject: null,
        });

        // Act
        const res = await app.request('/api/v1/projects/PRJ001', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.projectNo).toBe('PRJ001');
        expect(body.data.name).toBe('テストプロジェクト1');
        expect(body.data.lineItems).toHaveLength(1);
      });

      it('存在しない案件は404エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/NONEXISTENT', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('論理削除された案件は取得できない', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue({
          ...mockProjects[0],
          isDeleted: true,
        });

        // Act
        const res = await app.request('/api/v1/projects/PRJ001', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });

    describe('POST /api/v1/projects', () => {
      it('案件を作成できる', async () => {
        // Arrange
        const newProject = {
          projectNo: 'PRJ003',
          accountCode: 'ACC001',
          name: '新規プロジェクト',
          status: 'in_progress',
          isDeleted: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'test-user-uuid',
          updatedBy: 'test-user-uuid',
          account: mockAccount,
          sector: null,
          projectManager: null,
        };
        mockPrisma.project.findUnique.mockResolvedValue(null); // 重複チェック
        mockPrisma.account.findUnique.mockResolvedValue(mockAccount);
        mockPrisma.project.create.mockResolvedValue(newProject);

        // Act
        const res = await app.request('/api/v1/projects', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            projectNo: 'PRJ003',
            accountCode: 'ACC001',
            name: '新規プロジェクト',
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.projectNo).toBe('PRJ003');
      });

      it('案件番号が重複している場合は409エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);

        // Act
        const res = await app.request('/api/v1/projects', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            projectNo: 'PRJ001',
            accountCode: 'ACC001',
            name: '重複テスト',
          }),
        });

        // Assert
        expect(res.status).toBe(409);
      });

      it('必須項目がない場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/projects', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            // projectNo, accountCode, name missing
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('VALIDATION_ERROR');
      });

      it('存在しない取引先を指定した場合は400エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(null); // 重複チェック
        mockPrisma.account.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            projectNo: 'PRJ003',
            accountCode: 'NONEXISTENT',
            name: '新規プロジェクト',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('INVALID_ACCOUNT');
      });
    });

    describe('PUT /api/v1/projects/:projectNo', () => {
      it('案件を更新できる', async () => {
        // Arrange
        const updatedProject = { ...mockProjects[0], name: 'テストプロジェクト更新' };
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.project.update.mockResolvedValue(updatedProject);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: 'テストプロジェクト更新',
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.name).toBe('テストプロジェクト更新');
      });

      it('存在しない案件は404エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/NONEXISTENT', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: '更新テスト',
          }),
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('取引先を変更する際に存在しない取引先は400エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.account.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            accountCode: 'NONEXISTENT',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('INVALID_ACCOUNT');
      });
    });

    describe('DELETE /api/v1/projects/:projectNo', () => {
      it('案件を論理削除できる', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.project.update.mockResolvedValue({
          ...mockProjects[0],
          isDeleted: true,
          deletedAt: new Date(),
        });

        // Act
        const res = await app.request('/api/v1/projects/PRJ001', {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(204);
        expect(mockPrisma.project.update).toHaveBeenCalledWith({
          where: { projectNo: 'PRJ001' },
          data: expect.objectContaining({
            isDeleted: true,
            deletedAt: expect.any(Date),
          }),
        });
      });

      it('存在しない案件は404エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/NONEXISTENT', {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });
  });

  // ===========================================
  // アサイン明細 API テスト
  // ===========================================
  describe('アサイン明細 API', () => {
    describe('GET /api/v1/projects/:projectNo/line-items', () => {
      it('アサイン明細一覧を取得できる', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findMany.mockResolvedValue(mockLineItems);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(1);
        expect(body.data[0].lineNumber).toBe(1);
        expect(body.data[0].memberName).toBe('山田太郎');
      });

      it('存在しない案件のアサイン明細は404エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/NONEXISTENT/line-items', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });

    describe('POST /api/v1/projects/:projectNo/line-items', () => {
      it('アサイン明細を追加できる', async () => {
        // Arrange
        const newLineItem = {
          projectNo: 'PRJ001',
          lineNumber: 2,
          memberId: '11111111-1111-1111-1111-111111111111',
          memberName: '山田太郎',
          sectorId: null,
          classId: null,
          supervisorId: null,
          standardRate: 700000,
          contractRate: 750000,
          defaultUtilization: 100,
          startDate: new Date('2026-01-01'),
          endDate: new Date('2026-12-31'),
          remarks: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'test-user-uuid',
          updatedBy: 'test-user-uuid',
          member: mockMember,
          sector: null,
          class: null,
          supervisor: null,
        };
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findUnique.mockResolvedValue(null); // 重複チェック
        mockPrisma.member.findUnique.mockResolvedValue(mockMember);
        mockPrisma.projectLineItem.create.mockResolvedValue(newLineItem);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            lineNumber: 2,
            memberId: '11111111-1111-1111-1111-111111111111',
            standardRate: 700000,
            contractRate: 750000,
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.lineNumber).toBe(2);
      });

      it('明細番号が重複している場合は409エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findUnique.mockResolvedValue(mockLineItems[0]);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            lineNumber: 1,
            memberId: '11111111-1111-1111-1111-111111111111',
          }),
        });

        // Assert
        expect(res.status).toBe(409);
      });

      it('存在しないメンバーを指定した場合は400エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findUnique.mockResolvedValue(null);
        mockPrisma.member.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            lineNumber: 2,
            memberId: '00000000-0000-0000-0000-000000000000',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('INVALID_MEMBER');
      });
    });

    describe('PUT /api/v1/projects/:projectNo/line-items/:lineNumber', () => {
      it('アサイン明細を更新できる', async () => {
        // Arrange
        const updatedLineItem = { ...mockLineItems[0], contractRate: 900000 };
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findUnique.mockResolvedValue(mockLineItems[0]);
        mockPrisma.projectLineItem.update.mockResolvedValue(updatedLineItem);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items/1', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contractRate: 900000,
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.contractRate).toBe(900000);
      });

      it('存在しないアサイン明細は404エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items/999', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contractRate: 900000,
          }),
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('不正な明細番号は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items/invalid', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contractRate: 900000,
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('INVALID_LINE_NUMBER');
      });
    });
  });

  // ===========================================
  // 月次稼働 API テスト
  // ===========================================
  describe('月次稼働 API', () => {
    describe('GET /api/v1/projects/:projectNo/line-items/:lineNumber/monthly', () => {
      it('月次稼働一覧を取得できる', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findUnique.mockResolvedValue(mockLineItems[0]);
        mockPrisma.projectLineItemMonthly.findMany.mockResolvedValue(mockMonthlyItems);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items/1/monthly', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(2);
        expect(body.data[0].workingMonth).toBe('2026-01');
        expect(body.data[1].workingMonth).toBe('2026-02');
      });

      it('存在しない案件の月次稼働は404エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/NONEXISTENT/line-items/1/monthly', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('存在しないアサイン明細の月次稼働は404エラー', async () => {
        // Arrange
        mockPrisma.project.findUnique.mockResolvedValue(mockProjects[0]);
        mockPrisma.projectLineItem.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/projects/PRJ001/line-items/999/monthly', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });
  });

  // ===========================================
  // 認可テスト
  // ===========================================
  describe('認可', () => {
    it('project:read権限がない場合は403エラー', async () => {
      // Arrange
      const noReadToken = generateTestToken('test-user-uuid', ['project:create']);

      // Act
      const res = await app.request('/api/v1/projects', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${noReadToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(403);
    });

    it('project:create権限がない場合は403エラー', async () => {
      // Arrange
      const noCreateToken = generateTestToken('test-user-uuid', ['project:read']);

      // Act
      const res = await app.request('/api/v1/projects', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${noCreateToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectNo: 'PRJ003',
          accountCode: 'ACC001',
          name: 'テスト',
        }),
      });

      // Assert
      expect(res.status).toBe(403);
    });

    it('project:update権限がない場合は403エラー', async () => {
      // Arrange
      const noUpdateToken = generateTestToken('test-user-uuid', ['project:read']);

      // Act
      const res = await app.request('/api/v1/projects/PRJ001', {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${noUpdateToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: '更新テスト',
        }),
      });

      // Assert
      expect(res.status).toBe(403);
    });

    it('project:delete権限がない場合は403エラー', async () => {
      // Arrange
      const noDeleteToken = generateTestToken('test-user-uuid', ['project:read']);

      // Act
      const res = await app.request('/api/v1/projects/PRJ001', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${noDeleteToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(403);
    });
  });
});
