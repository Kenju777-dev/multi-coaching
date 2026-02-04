/**
 * メンバー管理サブシステム（ASN）テスト
 *
 * メンバー（Member）の CRUD API およびアサイン状況取得テスト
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
  permissions: string[] = ['member:read', 'member:create', 'member:update', 'member:delete']
) {
  return jwt.sign(
    { sub: userId, loginId: 'testuser', role: 'ADMIN', type: 'access', permissions },
    'test-secret',
    { expiresIn: '1h' }
  );
}

// モックデータ
const mockSector = {
  id: '11111111-1111-1111-1111-111111111111',
  code: 'SEC001',
  name: 'ソリューション事業部',
  shortName: 'SL',
  displayOrder: 1,
  isActive: true,
};

const mockClass = {
  id: '22222222-2222-2222-2222-222222222222',
  code: 'CLS01',
  name: 'シニアエンジニア',
  level: 3,
  groupCode: 'ENG',
  standardRate: 800000,
  isActive: true,
};

const mockUser = {
  id: '33333333-3333-3333-3333-333333333333',
  displayName: 'Test User',
  email: 'testuser@example.com',
};

const mockMembers = [
  {
    id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    memberCode: 'M00001',
    name: '山田太郎',
    email: 'yamada@example.com',
    sectorId: '11111111-1111-1111-1111-111111111111',
    classId: '22222222-2222-2222-2222-222222222222',
    employmentType: 'employee',
    employmentStatus: 'active',
    standardRate: 800000,
    bpCost: null,
    joinDate: new Date('2020-04-01'),
    leaveDate: null,
    userId: '33333333-3333-3333-3333-333333333333',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    sector: mockSector,
    class: mockClass,
    user: mockUser,
  },
  {
    id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    memberCode: 'M00002',
    name: '鈴木花子',
    email: 'suzuki@example.com',
    sectorId: '11111111-1111-1111-1111-111111111111',
    classId: null,
    employmentType: 'bp',
    employmentStatus: 'active',
    standardRate: null,
    bpCost: 600000,
    joinDate: new Date('2025-01-01'),
    leaveDate: null,
    userId: null,
    isActive: true,
    createdAt: new Date('2026-01-02'),
    updatedAt: new Date('2026-01-02'),
    sector: mockSector,
    class: null,
    user: null,
  },
];

const mockProjectLineItems = [
  {
    projectNo: 'PRJ001',
    lineNumber: 1,
    memberId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    memberName: '山田太郎',
    sectorId: '11111111-1111-1111-1111-111111111111',
    classId: '22222222-2222-2222-2222-222222222222',
    standardRate: 800000,
    contractRate: 850000,
    defaultUtilization: 100,
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-03-31'),
    remarks: null,
    project: {
      projectNo: 'PRJ001',
      name: 'サンプルプロジェクト',
      status: 'in_progress',
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-03-31'),
      account: {
        accountCode: 'ACC001',
        name: '株式会社テスト',
      },
    },
    sector: mockSector,
    class: mockClass,
    monthlyItems: [
      {
        projectNo: 'PRJ001',
        lineNumber: 1,
        workingMonth: '2026-01',
        utilizationRate: 100,
        revenue: 850000,
      },
    ],
  },
];

const mockOpportunityLineItems = [
  {
    opportunityNo: 'OPP001',
    lineNumber: 1,
    memberId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    memberName: '山田太郎',
    sectorId: '11111111-1111-1111-1111-111111111111',
    classId: '22222222-2222-2222-2222-222222222222',
    quantity: 1,
    targetPrice: 850000,
    rr: 1.0,
    monthlyPrice: 850000,
    discount: 0,
    calcFlag: true,
    defaultUtilization: 100,
    startDate: new Date('2026-04-01'),
    endDate: new Date('2026-06-30'),
    remarks: null,
    opportunity: {
      opportunityNo: 'OPP001',
      name: 'サンプル商談',
      phaseCode: 30,
      expectedCloseDate: new Date('2026-03-15'),
      isClosed: false,
      account: {
        accountCode: 'ACC001',
        name: '株式会社テスト',
      },
    },
    sector: mockSector,
    class: mockClass,
    monthlyItems: [],
  },
];

// Mock PrismaClient
const mockPrisma = {
  member: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  projectLineItem: {
    findMany: vi.fn(),
  },
  opportunityLineItem: {
    findMany: vi.fn(),
  },
};

import { createMembersRouter } from '../../apps/api/src/routes/members.js';

describe('メンバー管理サブシステム（ASN）', () => {
  let app: Hono;
  let authToken: string;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/members', createMembersRouter(mockPrisma as any));
    authToken = generateTestToken();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===========================================
  // メンバー API テスト
  // ===========================================
  describe('メンバー API', () => {
    describe('GET /api/v1/members', () => {
      it('メンバー一覧を取得できる', async () => {
        // Arrange
        mockPrisma.member.findMany.mockResolvedValue(mockMembers);
        mockPrisma.member.count.mockResolvedValue(2);

        // Act
        const res = await app.request('/api/v1/members', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(2);
        expect(body.data[0].memberCode).toBe('M00001');
        expect(body.meta.totalCount).toBe(2);
      });

      it('名前で検索できる', async () => {
        // Arrange
        mockPrisma.member.findMany.mockResolvedValue([mockMembers[0]]);
        mockPrisma.member.count.mockResolvedValue(1);

        // Act
        const res = await app.request('/api/v1/members?name=山田', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(1);
        expect(body.data[0].name).toBe('山田太郎');
      });

      it('雇用形態で検索できる', async () => {
        // Arrange
        mockPrisma.member.findMany.mockResolvedValue([mockMembers[1]]);
        mockPrisma.member.count.mockResolvedValue(1);

        // Act
        const res = await app.request('/api/v1/members?employmentType=bp', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(1);
        expect(body.data[0].employmentType).toBe('bp');
      });

      it('セクターで検索できる', async () => {
        // Arrange
        mockPrisma.member.findMany.mockResolvedValue(mockMembers);
        mockPrisma.member.count.mockResolvedValue(2);

        // Act
        const res = await app.request('/api/v1/members?sectorId=11111111-1111-1111-1111-111111111111', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(2);
      });

      it('ページネーションが機能する', async () => {
        // Arrange
        mockPrisma.member.findMany.mockResolvedValue([mockMembers[0]]);
        mockPrisma.member.count.mockResolvedValue(10);

        // Act
        const res = await app.request('/api/v1/members?page=1&pageSize=5', {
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
        const res = await app.request('/api/v1/members', {
          method: 'GET',
        });

        // Assert
        expect(res.status).toBe(401);
      });
    });

    describe('GET /api/v1/members/:id', () => {
      it('メンバー詳細を取得できる', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.memberCode).toBe('M00001');
        expect(body.data.name).toBe('山田太郎');
        expect(body.data.sector.name).toBe('ソリューション事業部');
      });

      it('存在しないメンバーは404エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/members/00000000-0000-0000-0000-000000000000', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('論理削除されたメンバーは取得できない', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue({
          ...mockMembers[0],
          isActive: false,
        });

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });

    describe('POST /api/v1/members', () => {
      it('メンバーを作成できる', async () => {
        // Arrange
        const newMember = {
          id: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
          memberCode: 'M00003',
          name: '佐藤次郎',
          email: 'sato@example.com',
          sectorId: '11111111-1111-1111-1111-111111111111',
          classId: '22222222-2222-2222-2222-222222222222',
          employmentType: 'employee',
          employmentStatus: 'active',
          standardRate: 700000,
          bpCost: null,
          joinDate: new Date('2026-01-15'),
          leaveDate: null,
          userId: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          sector: mockSector,
          class: mockClass,
          user: null,
        };
        mockPrisma.member.findUnique.mockResolvedValue(null); // コード重複チェック
        mockPrisma.member.create.mockResolvedValue(newMember);

        // Act
        const res = await app.request('/api/v1/members', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memberCode: 'M00003',
            name: '佐藤次郎',
            email: 'sato@example.com',
            sectorId: '11111111-1111-1111-1111-111111111111',
            classId: '22222222-2222-2222-2222-222222222222',
            employmentType: 'employee',
            standardRate: 700000,
            joinDate: '2026-01-15',
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.memberCode).toBe('M00003');
        expect(body.data.name).toBe('佐藤次郎');
      });

      it('メンバーコードが重複している場合は409エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);

        // Act
        const res = await app.request('/api/v1/members', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memberCode: 'M00001',
            name: '重複テスト',
            employmentType: 'employee',
          }),
        });

        // Assert
        expect(res.status).toBe(409);
      });

      it('必須項目がない場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/members', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            // memberCode, name, employmentType missing
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('VALIDATION_ERROR');
      });

      it('メンバーコードが20文字を超える場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/members', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memberCode: 'M'.repeat(21),
            name: 'テスト',
            employmentType: 'employee',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
      });

      it('不正なメールアドレスの場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/members', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memberCode: 'M00003',
            name: 'テスト',
            employmentType: 'employee',
            email: 'invalid-email',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.details[0].field).toBe('email');
      });

      it('ユーザーIDが他のメンバーに紐付けられている場合は409エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique
          .mockResolvedValueOnce(null) // memberCode重複チェック
          .mockResolvedValueOnce(mockMembers[0]); // userId重複チェック

        // Act
        const res = await app.request('/api/v1/members', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            memberCode: 'M00003',
            name: 'テスト',
            employmentType: 'employee',
            userId: '33333333-3333-3333-3333-333333333333',
          }),
        });

        // Assert
        expect(res.status).toBe(409);
        const body = await res.json();
        expect(body.error.message).toContain('ユーザー');
      });
    });

    describe('PUT /api/v1/members/:id', () => {
      it('メンバーを更新できる', async () => {
        // Arrange
        const updatedMember = { ...mockMembers[0], name: '山田太郎（更新）' };
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.member.update.mockResolvedValue(updatedMember);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: '山田太郎（更新）',
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.name).toBe('山田太郎（更新）');
      });

      it('存在しないメンバーは404エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/members/00000000-0000-0000-0000-000000000000', {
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

      it('単価を更新できる', async () => {
        // Arrange
        const updatedMember = { ...mockMembers[0], standardRate: 900000 };
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.member.update.mockResolvedValue(updatedMember);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            standardRate: 900000,
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.standardRate).toBe(900000);
      });

      it('雇用ステータスを更新できる', async () => {
        // Arrange
        const updatedMember = { ...mockMembers[0], employmentStatus: 'leave_of_absence' };
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.member.update.mockResolvedValue(updatedMember);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            employmentStatus: 'leave_of_absence',
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.employmentStatus).toBe('leave_of_absence');
      });
    });

    describe('DELETE /api/v1/members/:id', () => {
      it('メンバーを論理削除できる', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.member.update.mockResolvedValue({
          ...mockMembers[0],
          isActive: false,
        });

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(204);
        expect(mockPrisma.member.update).toHaveBeenCalledWith({
          where: { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' },
          data: expect.objectContaining({
            isActive: false,
          }),
        });
      });

      it('存在しないメンバーは404エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/members/00000000-0000-0000-0000-000000000000', {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('既に削除されているメンバーは404エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue({
          ...mockMembers[0],
          isActive: false,
        });

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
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
  // アサイン状況 API テスト
  // ===========================================
  describe('アサイン状況 API', () => {
    describe('GET /api/v1/members/:id/assignments', () => {
      it('アサイン状況を取得できる', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.projectLineItem.findMany.mockResolvedValue(mockProjectLineItems);
        mockPrisma.opportunityLineItem.findMany.mockResolvedValue(mockOpportunityLineItems);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/assignments', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.memberId).toBe('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
        expect(body.data.memberCode).toBe('M00001');
        expect(body.data.memberName).toBe('山田太郎');
        expect(body.data.projects).toHaveLength(1);
        expect(body.data.opportunities).toHaveLength(1);
        expect(body.data.summary.totalProjects).toBe(1);
        expect(body.data.summary.totalOpportunities).toBe(1);
      });

      it('案件アサインの詳細を取得できる', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.projectLineItem.findMany.mockResolvedValue(mockProjectLineItems);
        mockPrisma.opportunityLineItem.findMany.mockResolvedValue([]);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/assignments', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.projects[0].project.projectNo).toBe('PRJ001');
        expect(body.data.projects[0].project.name).toBe('サンプルプロジェクト');
        expect(body.data.projects[0].project.account.name).toBe('株式会社テスト');
        expect(body.data.projects[0].monthlyItems).toHaveLength(1);
      });

      it('商談アサインの詳細を取得できる', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.projectLineItem.findMany.mockResolvedValue([]);
        mockPrisma.opportunityLineItem.findMany.mockResolvedValue(mockOpportunityLineItems);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/assignments', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.opportunities[0].opportunity.opportunityNo).toBe('OPP001');
        expect(body.data.opportunities[0].opportunity.name).toBe('サンプル商談');
        expect(body.data.opportunities[0].opportunity.account.name).toBe('株式会社テスト');
      });

      it('アサインがない場合は空配列を返す', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[1]);
        mockPrisma.projectLineItem.findMany.mockResolvedValue([]);
        mockPrisma.opportunityLineItem.findMany.mockResolvedValue([]);

        // Act
        const res = await app.request('/api/v1/members/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/assignments', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.projects).toHaveLength(0);
        expect(body.data.opportunities).toHaveLength(0);
        expect(body.data.summary.totalProjects).toBe(0);
        expect(body.data.summary.totalOpportunities).toBe(0);
      });

      it('存在しないメンバーは404エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/members/00000000-0000-0000-0000-000000000000/assignments', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('論理削除されたメンバーは404エラー', async () => {
        // Arrange
        mockPrisma.member.findUnique.mockResolvedValue({
          ...mockMembers[0],
          isActive: false,
        });

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/assignments', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('サマリー情報が正しく計算される', async () => {
        // Arrange
        const multipleProjects = [
          { ...mockProjectLineItems[0], project: { ...mockProjectLineItems[0].project, status: 'in_progress' } },
          { ...mockProjectLineItems[0], projectNo: 'PRJ002', project: { ...mockProjectLineItems[0].project, projectNo: 'PRJ002', status: 'completed' } },
        ];
        const multipleOpportunities = [
          { ...mockOpportunityLineItems[0], opportunity: { ...mockOpportunityLineItems[0].opportunity, isClosed: false } },
          { ...mockOpportunityLineItems[0], opportunityNo: 'OPP002', opportunity: { ...mockOpportunityLineItems[0].opportunity, opportunityNo: 'OPP002', isClosed: true } },
        ];

        mockPrisma.member.findUnique.mockResolvedValue(mockMembers[0]);
        mockPrisma.projectLineItem.findMany.mockResolvedValue(multipleProjects);
        mockPrisma.opportunityLineItem.findMany.mockResolvedValue(multipleOpportunities);

        // Act
        const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/assignments', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.summary.totalProjects).toBe(2);
        expect(body.data.summary.activeProjects).toBe(1);
        expect(body.data.summary.totalOpportunities).toBe(2);
        expect(body.data.summary.openOpportunities).toBe(1);
      });
    });
  });

  // ===========================================
  // 認可テスト
  // ===========================================
  describe('認可', () => {
    it('member:read権限がない場合は403エラー', async () => {
      // Arrange
      const noReadToken = generateTestToken('test-user-uuid', ['member:create']);

      // Act
      const res = await app.request('/api/v1/members', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${noReadToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(403);
    });

    it('member:create権限がない場合は403エラー', async () => {
      // Arrange
      const noCreateToken = generateTestToken('test-user-uuid', ['member:read']);

      // Act
      const res = await app.request('/api/v1/members', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${noCreateToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          memberCode: 'M00003',
          name: 'テスト',
          employmentType: 'employee',
        }),
      });

      // Assert
      expect(res.status).toBe(403);
    });

    it('member:update権限がない場合は403エラー', async () => {
      // Arrange
      const noUpdateToken = generateTestToken('test-user-uuid', ['member:read']);

      // Act
      const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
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

    it('member:delete権限がない場合は403エラー', async () => {
      // Arrange
      const noDeleteToken = generateTestToken('test-user-uuid', ['member:read']);

      // Act
      const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${noDeleteToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(403);
    });

    it('アサイン状況取得にmember:read権限が必要', async () => {
      // Arrange
      const noReadToken = generateTestToken('test-user-uuid', ['member:create']);

      // Act
      const res = await app.request('/api/v1/members/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/assignments', {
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
