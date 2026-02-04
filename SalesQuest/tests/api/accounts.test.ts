/**
 * 取引先管理サブシステム（ACC）テスト
 *
 * 取引先（Account）および関連エンティティの CRUD API テスト
 * - 取引先 (Account)
 * - 組織 (Organization)
 * - 連絡先 (Contact)
 * - 契約 (Contract)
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
  permissions: string[] = ['account:read', 'account:create', 'account:update', 'account:delete']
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

const mockMember = {
  id: 'member-uuid-1',
  memberCode: 'M00001',
  name: 'Sales Manager',
};

const mockAccounts = [
  {
    accountCode: 'ACC001',
    name: '株式会社テスト',
    accountOwnerId: 'member-uuid-1',
    ndaStatus: true,
    contractStatus: 'active',
    paymentMethod: '銀行振込',
    paymentTerms: '月末締め翌月末払い',
    invoiceFormat: 'standard',
    invoiceDestination: '東京都千代田区1-1-1',
    remarks: 'テスト備考',
    isActive: true,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    createdBy: 'test-user-uuid',
    updatedBy: 'test-user-uuid',
    accountOwner: mockMember,
    createdByUser: mockUser,
    updatedByUser: mockUser,
  },
  {
    accountCode: 'ACC002',
    name: '株式会社サンプル',
    accountOwnerId: null,
    ndaStatus: false,
    contractStatus: null,
    paymentMethod: null,
    paymentTerms: null,
    invoiceFormat: null,
    invoiceDestination: null,
    remarks: null,
    isActive: true,
    createdAt: new Date('2026-01-02'),
    updatedAt: new Date('2026-01-02'),
    createdBy: 'test-user-uuid',
    updatedBy: 'test-user-uuid',
    accountOwner: null,
    createdByUser: mockUser,
    updatedByUser: mockUser,
  },
];

const mockOrganizations = [
  {
    accountCode: 'ACC001',
    hierarchyCode: 'ORG001',
    name: '営業本部',
    parentHierarchyCode: null,
    sortOrder: 1,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    accountCode: 'ACC001',
    hierarchyCode: 'ORG002',
    name: '営業1部',
    parentHierarchyCode: 'ORG001',
    sortOrder: 2,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const mockContacts = [
  {
    id: 'contact-uuid-1',
    accountCode: 'ACC001',
    hierarchyCode: 'ORG001',
    name: '山田太郎',
    title: '部長',
    phone: '03-1234-5678',
    mobile: '090-1234-5678',
    email: 'yamada@example.com',
    businessCardImage: null,
    notes: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const mockContracts = [
  {
    id: 'contract-uuid-1',
    accountCode: 'ACC001',
    contractName: '基本契約',
    contractType: 'framework',
    startDate: new Date('2025-01-01'),
    endDate: new Date('2026-12-31'),
    amount: 10000000,
    status: 'active',
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

// Mock PrismaClient
const mockPrisma = {
  account: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    count: vi.fn(),
  },
  organization: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  contact: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  contract: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
};

import { createAccountsRouter } from '../../apps/api/src/routes/accounts.js';

describe('取引先管理サブシステム（ACC）', () => {
  let app: Hono;
  let authToken: string;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/accounts', createAccountsRouter(mockPrisma as any));
    authToken = generateTestToken();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===========================================
  // 取引先 API テスト
  // ===========================================
  describe('取引先 API', () => {
    describe('GET /api/v1/accounts', () => {
      it('取引先一覧を取得できる', async () => {
        // Arrange
        mockPrisma.account.findMany.mockResolvedValue(mockAccounts);
        mockPrisma.account.count.mockResolvedValue(2);

        // Act
        const res = await app.request('/api/v1/accounts', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(2);
        expect(body.data[0].accountCode).toBe('ACC001');
        expect(body.meta.totalCount).toBe(2);
      });

      it('検索条件で絞り込める', async () => {
        // Arrange
        mockPrisma.account.findMany.mockResolvedValue([mockAccounts[0]]);
        mockPrisma.account.count.mockResolvedValue(1);

        // Act
        const res = await app.request('/api/v1/accounts?name=テスト', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(1);
      });

      it('ページネーションが機能する', async () => {
        // Arrange
        mockPrisma.account.findMany.mockResolvedValue([mockAccounts[0]]);
        mockPrisma.account.count.mockResolvedValue(10);

        // Act
        const res = await app.request('/api/v1/accounts?page=1&pageSize=5', {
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
        const res = await app.request('/api/v1/accounts', {
          method: 'GET',
        });

        // Assert
        expect(res.status).toBe(401);
      });
    });

    describe('GET /api/v1/accounts/:accountCode', () => {
      it('取引先詳細を取得できる', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.accountCode).toBe('ACC001');
        expect(body.data.name).toBe('株式会社テスト');
      });

      it('存在しない取引先は404エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/accounts/NONEXISTENT', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });

      it('論理削除された取引先は取得できない', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue({
          ...mockAccounts[0],
          isActive: false,
        });

        // Act
        const res = await app.request('/api/v1/accounts/ACC001', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });

    describe('POST /api/v1/accounts', () => {
      it('取引先を作成できる', async () => {
        // Arrange
        const newAccount = {
          accountCode: 'ACC003',
          name: '株式会社新規',
          ndaStatus: false,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: 'test-user-uuid',
          updatedBy: 'test-user-uuid',
        };
        mockPrisma.account.findUnique.mockResolvedValue(null); // コード重複チェック
        mockPrisma.account.create.mockResolvedValue(newAccount);

        // Act
        const res = await app.request('/api/v1/accounts', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            accountCode: 'ACC003',
            name: '株式会社新規',
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.accountCode).toBe('ACC003');
      });

      it('取引先コードが重複している場合は409エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);

        // Act
        const res = await app.request('/api/v1/accounts', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            accountCode: 'ACC001',
            name: '重複テスト',
          }),
        });

        // Assert
        expect(res.status).toBe(409);
      });

      it('必須項目がない場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/accounts', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            // accountCode and name missing
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('VALIDATION_ERROR');
      });

      it('取引先コードが20文字を超える場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/accounts', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            accountCode: 'A'.repeat(21),
            name: 'テスト',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
      });
    });

    describe('PUT /api/v1/accounts/:accountCode', () => {
      it('取引先を更新できる', async () => {
        // Arrange
        const updatedAccount = { ...mockAccounts[0], name: '株式会社テスト更新' };
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.account.update.mockResolvedValue(updatedAccount);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: '株式会社テスト更新',
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.name).toBe('株式会社テスト更新');
      });

      it('存在しない取引先は404エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/accounts/NONEXISTENT', {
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
    });

    describe('DELETE /api/v1/accounts/:accountCode', () => {
      it('取引先を論理削除できる', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.account.update.mockResolvedValue({
          ...mockAccounts[0],
          isActive: false,
        });

        // Act
        const res = await app.request('/api/v1/accounts/ACC001', {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(204);
        expect(mockPrisma.account.update).toHaveBeenCalledWith({
          where: { accountCode: 'ACC001' },
          data: expect.objectContaining({
            isActive: false,
          }),
        });
      });

      it('存在しない取引先は404エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/accounts/NONEXISTENT', {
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
  // 組織 API テスト
  // ===========================================
  describe('組織 API', () => {
    describe('GET /api/v1/accounts/:accountCode/organizations', () => {
      it('組織一覧を取得できる', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.organization.findMany.mockResolvedValue(mockOrganizations);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001/organizations', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(2);
        expect(body.data[0].hierarchyCode).toBe('ORG001');
      });

      it('存在しない取引先の組織は404エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/accounts/NONEXISTENT/organizations', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });

    describe('POST /api/v1/accounts/:accountCode/organizations', () => {
      it('組織を追加できる', async () => {
        // Arrange
        const newOrg = {
          accountCode: 'ACC001',
          hierarchyCode: 'ORG003',
          name: '営業2部',
          parentHierarchyCode: 'ORG001',
          sortOrder: 3,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.organization.findUnique.mockResolvedValue(null); // 重複チェック
        mockPrisma.organization.create.mockResolvedValue(newOrg);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001/organizations', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            hierarchyCode: 'ORG003',
            name: '営業2部',
            parentHierarchyCode: 'ORG001',
            sortOrder: 3,
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.hierarchyCode).toBe('ORG003');
      });

      it('階層コードが重複している場合は409エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.organization.findUnique.mockResolvedValue(mockOrganizations[0]);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001/organizations', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            hierarchyCode: 'ORG001',
            name: '重複テスト',
          }),
        });

        // Assert
        expect(res.status).toBe(409);
      });
    });
  });

  // ===========================================
  // 連絡先 API テスト
  // ===========================================
  describe('連絡先 API', () => {
    describe('GET /api/v1/accounts/:accountCode/contacts', () => {
      it('連絡先一覧を取得できる', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.contact.findMany.mockResolvedValue(mockContacts);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001/contacts', {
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
    });

    describe('POST /api/v1/accounts/:accountCode/contacts', () => {
      it('連絡先を追加できる', async () => {
        // Arrange
        const newContact = {
          id: 'contact-uuid-2',
          accountCode: 'ACC001',
          hierarchyCode: 'ORG001',
          name: '鈴木花子',
          title: '課長',
          phone: '03-9876-5432',
          mobile: null,
          email: 'suzuki@example.com',
          businessCardImage: null,
          notes: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.contact.create.mockResolvedValue(newContact);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001/contacts', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: '鈴木花子',
            title: '課長',
            phone: '03-9876-5432',
            email: 'suzuki@example.com',
            hierarchyCode: 'ORG001',
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.name).toBe('鈴木花子');
      });

      it('名前がない場合は400エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001/contacts', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            // name missing
            title: '課長',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
      });
    });
  });

  // ===========================================
  // 契約 API テスト
  // ===========================================
  describe('契約 API', () => {
    describe('GET /api/v1/accounts/:accountCode/contracts', () => {
      it('契約一覧を取得できる', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(mockAccounts[0]);
        mockPrisma.contract.findMany.mockResolvedValue(mockContracts);

        // Act
        const res = await app.request('/api/v1/accounts/ACC001/contracts', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(1);
        expect(body.data[0].contractName).toBe('基本契約');
      });

      it('存在しない取引先の契約は404エラー', async () => {
        // Arrange
        mockPrisma.account.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/accounts/NONEXISTENT/contracts', {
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
    it('account:read権限がない場合は403エラー', async () => {
      // Arrange
      const noReadToken = generateTestToken('test-user-uuid', ['account:create']);

      // Act
      const res = await app.request('/api/v1/accounts', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${noReadToken}`,
        },
      });

      // Assert
      expect(res.status).toBe(403);
    });

    it('account:create権限がない場合は403エラー', async () => {
      // Arrange
      const noCreateToken = generateTestToken('test-user-uuid', ['account:read']);

      // Act
      const res = await app.request('/api/v1/accounts', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${noCreateToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          accountCode: 'ACC003',
          name: 'テスト',
        }),
      });

      // Assert
      expect(res.status).toBe(403);
    });
  });
});
