/**
 * マスタ管理サブシステム（MST）テスト
 *
 * マスタデータの CRUD API テスト
 * - セクター (Sector)
 * - クラス (Class)
 * - 商談フェーズ (OpportunityPhase)
 * - Tier, DealType, ContractType, LostReason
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
function generateTestToken(permissions: string[] = ['master:read', 'master:create', 'master:update', 'master:delete']) {
  return jwt.sign(
    { sub: 'test-user-uuid', loginId: 'testuser', role: 'ADMIN', type: 'access', permissions },
    'test-secret',
    { expiresIn: '1h' }
  );
}

// モックデータ
const mockSectors = [
  {
    id: 'sector-uuid-1',
    code: 'SE',
    name: 'Strategy Edge',
    shortName: 'SE',
    displayOrder: 1,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'sector-uuid-2',
    code: 'DX',
    name: 'Digital Transformation',
    shortName: 'DX',
    displayOrder: 2,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const mockClasses = [
  {
    id: 'class-uuid-1',
    code: 'P',
    name: 'パートナー',
    level: 1,
    groupCode: 'SENIOR',
    standardRate: 1500000,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'class-uuid-2',
    code: 'M',
    name: 'マネージャー',
    level: 2,
    groupCode: 'MANAGER',
    standardRate: 1200000,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const mockOpportunityPhases = [
  {
    code: 10,
    name: 'リード創出',
    probability: 10,
    displayOrder: 1,
    isClosed: false,
    isWon: false,
    isLost: false,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    code: 80,
    name: '受注',
    probability: 100,
    displayOrder: 8,
    isClosed: true,
    isWon: true,
    isLost: false,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

const mockTiers = [
  {
    id: 'tier-uuid-1',
    name: 'Tier 1',
    sortOrder: 1,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

// Mock PrismaClient
const mockPrisma = {
  sector: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  class: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  opportunityPhase: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  tier: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  dealType: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  contractType: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  lostReason: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
};

import { createMastersRouter } from '../../apps/api/src/routes/masters.js';

describe('マスタ管理サブシステム（MST）', () => {
  let app: Hono;
  let authToken: string;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/masters', createMastersRouter(mockPrisma as any));
    authToken = generateTestToken();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('セクター API', () => {
    describe('GET /api/v1/masters/sectors', () => {
      it('セクター一覧を取得できる', async () => {
        // Arrange
        mockPrisma.sector.findMany.mockResolvedValue(mockSectors);

        // Act
        const res = await app.request('/api/v1/masters/sectors', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(2);
        expect(body.data[0].code).toBe('SE');
      });

      it('認証なしでは401エラー', async () => {
        // Act
        const res = await app.request('/api/v1/masters/sectors', {
          method: 'GET',
        });

        // Assert
        expect(res.status).toBe(401);
      });
    });

    describe('GET /api/v1/masters/sectors/:id', () => {
      it('セクター詳細を取得できる', async () => {
        // Arrange
        mockPrisma.sector.findUnique.mockResolvedValue(mockSectors[0]);

        // Act
        const res = await app.request('/api/v1/masters/sectors/sector-uuid-1', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.code).toBe('SE');
      });

      it('存在しないセクターは404エラー', async () => {
        // Arrange
        mockPrisma.sector.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/masters/sectors/nonexistent', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });

    describe('POST /api/v1/masters/sectors', () => {
      it('セクターを作成できる', async () => {
        // Arrange
        const newSector = {
          id: 'new-sector-uuid',
          code: 'NEW',
          name: 'New Sector',
          shortName: 'NS',
          displayOrder: 3,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockPrisma.sector.create.mockResolvedValue(newSector);

        // Act
        const res = await app.request('/api/v1/masters/sectors', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            code: 'NEW',
            name: 'New Sector',
            shortName: 'NS',
            displayOrder: 3,
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.code).toBe('NEW');
      });

      it('必須項目がない場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/masters/sectors', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            // code missing
            name: 'New Sector',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
      });
    });

    describe('PUT /api/v1/masters/sectors/:id', () => {
      it('セクターを更新できる', async () => {
        // Arrange
        const updatedSector = { ...mockSectors[0], name: 'Updated Name' };
        mockPrisma.sector.findUnique.mockResolvedValue(mockSectors[0]);
        mockPrisma.sector.update.mockResolvedValue(updatedSector);

        // Act
        const res = await app.request('/api/v1/masters/sectors/sector-uuid-1', {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: 'Updated Name',
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.name).toBe('Updated Name');
      });
    });

    describe('DELETE /api/v1/masters/sectors/:id', () => {
      it('セクターを削除できる', async () => {
        // Arrange
        mockPrisma.sector.findUnique.mockResolvedValue(mockSectors[0]);
        mockPrisma.sector.delete.mockResolvedValue(mockSectors[0]);

        // Act
        const res = await app.request('/api/v1/masters/sectors/sector-uuid-1', {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(204);
      });
    });
  });

  describe('クラス API', () => {
    describe('GET /api/v1/masters/classes', () => {
      it('クラス一覧を取得できる', async () => {
        // Arrange
        mockPrisma.class.findMany.mockResolvedValue(mockClasses);

        // Act
        const res = await app.request('/api/v1/masters/classes', {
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
    });

    describe('POST /api/v1/masters/classes', () => {
      it('クラスを作成できる', async () => {
        // Arrange
        const newClass = {
          id: 'new-class-uuid',
          code: 'S',
          name: 'シニア',
          level: 3,
          groupCode: 'SENIOR',
          standardRate: 1000000,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockPrisma.class.create.mockResolvedValue(newClass);

        // Act
        const res = await app.request('/api/v1/masters/classes', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            code: 'S',
            name: 'シニア',
            level: 3,
            groupCode: 'SENIOR',
            standardRate: 1000000,
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.code).toBe('S');
      });
    });
  });

  describe('商談フェーズ API', () => {
    describe('GET /api/v1/masters/opportunity-phases', () => {
      it('商談フェーズ一覧を取得できる', async () => {
        // Arrange
        mockPrisma.opportunityPhase.findMany.mockResolvedValue(mockOpportunityPhases);

        // Act
        const res = await app.request('/api/v1/masters/opportunity-phases', {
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
    });

    describe('POST /api/v1/masters/opportunity-phases', () => {
      it('商談フェーズを作成できる', async () => {
        // Arrange
        const newPhase = {
          code: 15,
          name: '新フェーズ',
          probability: 15,
          displayOrder: 2,
          isClosed: false,
          isWon: false,
          isLost: false,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockPrisma.opportunityPhase.create.mockResolvedValue(newPhase);

        // Act
        const res = await app.request('/api/v1/masters/opportunity-phases', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            code: 15,
            name: '新フェーズ',
            probability: 15,
            displayOrder: 2,
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.code).toBe(15);
      });
    });
  });

  describe('Tier API', () => {
    describe('GET /api/v1/masters/tiers', () => {
      it('Tier一覧を取得できる', async () => {
        // Arrange
        mockPrisma.tier.findMany.mockResolvedValue(mockTiers);

        // Act
        const res = await app.request('/api/v1/masters/tiers', {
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
    });
  });
});
