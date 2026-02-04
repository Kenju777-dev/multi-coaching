/**
 * 権限管理サブシステム（PERM）テスト
 *
 * - ユーザー管理 CRUD API
 * - ロール管理 CRUD API
 * - 権限管理 CRUD API
 * - RBAC認可ミドルウェア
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
  role: string = 'ADMIN',
  permissions: string[] = ['user:read', 'user:create', 'user:update', 'user:delete', 'role:read', 'role:create', 'role:update', 'role:delete']
) {
  return jwt.sign(
    { sub: 'admin-user-uuid', loginId: 'admin', role, type: 'access', permissions },
    'test-secret',
    { expiresIn: '1h' }
  );
}

// モックデータ
const mockUsers = [
  {
    id: 'user-uuid-1',
    loginId: 'user1',
    displayName: 'User One',
    email: 'user1@example.com',
    roleId: 'role-uuid-1',
    status: 'active',
    lastLoginAt: new Date(),
    failedLoginCount: 0,
    lockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    role: {
      id: 'role-uuid-1',
      code: 'USER',
      name: '一般ユーザー',
    },
  },
];

const mockRoles = [
  {
    id: 'role-uuid-1',
    code: 'ADMIN',
    name: '管理者',
    description: 'システム管理者',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    rolePermissions: [],
  },
  {
    id: 'role-uuid-2',
    code: 'USER',
    name: '一般ユーザー',
    description: '一般ユーザー',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    rolePermissions: [],
  },
];

const mockPermissions = [
  {
    id: 'perm-uuid-1',
    code: 'account:read',
    name: '取引先参照',
    screenId: 'accounts',
    action: 'read',
    description: '取引先情報を参照する権限',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'perm-uuid-2',
    code: 'account:create',
    name: '取引先作成',
    screenId: 'accounts',
    action: 'create',
    description: '取引先を作成する権限',
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

// Mock PrismaClient
const mockPrisma = {
  user: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  role: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  permission: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  rolePermission: {
    findMany: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
  },
};

import { createUsersRouter } from '../../apps/api/src/routes/users.js';
import { createRolesRouter } from '../../apps/api/src/routes/roles.js';
import { createPermissionsRouter } from '../../apps/api/src/routes/permissions.js';

describe('権限管理サブシステム（PERM）', () => {
  let app: Hono;
  let authToken: string;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/users', createUsersRouter(mockPrisma as any));
    app.route('/api/v1/roles', createRolesRouter(mockPrisma as any));
    app.route('/api/v1/permissions', createPermissionsRouter(mockPrisma as any));
    authToken = generateTestToken();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('ユーザー API', () => {
    describe('GET /api/v1/users', () => {
      it('ユーザー一覧を取得できる', async () => {
        // Arrange
        mockPrisma.user.findMany.mockResolvedValue(mockUsers);
        mockPrisma.user.count.mockResolvedValue(1);

        // Act
        const res = await app.request('/api/v1/users', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveLength(1);
        expect(body.data[0].loginId).toBe('user1');
      });

      it('認証なしでは401エラー', async () => {
        // Act
        const res = await app.request('/api/v1/users', {
          method: 'GET',
        });

        // Assert
        expect(res.status).toBe(401);
      });
    });

    describe('GET /api/v1/users/:id', () => {
      it('ユーザー詳細を取得できる', async () => {
        // Arrange
        mockPrisma.user.findUnique.mockResolvedValue(mockUsers[0]);

        // Act
        const res = await app.request('/api/v1/users/user-uuid-1', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.loginId).toBe('user1');
      });

      it('存在しないユーザーは404エラー', async () => {
        // Arrange
        mockPrisma.user.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/users/nonexistent', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(404);
      });
    });

    describe('POST /api/v1/users', () => {
      it('ユーザーを作成できる', async () => {
        // Arrange
        const newUser = {
          id: 'new-user-uuid',
          loginId: 'newuser',
          displayName: 'New User',
          email: 'newuser@example.com',
          roleId: 'role-uuid-1',
          status: 'active',
          passwordHash: 'hashed',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockPrisma.user.findUnique.mockResolvedValue(null); // No duplicate
        mockPrisma.role.findUnique.mockResolvedValue(mockRoles[0]);
        mockPrisma.user.create.mockResolvedValue(newUser);

        // Act
        const res = await app.request('/api/v1/users', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            loginId: 'newuser',
            displayName: 'New User',
            email: 'newuser@example.com',
            roleId: 'role-uuid-1',
            password: 'Password123',
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.loginId).toBe('newuser');
      });

      it('必須項目がない場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/users', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            // loginId missing
            displayName: 'New User',
            email: 'newuser@example.com',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
      });
    });

    describe('PATCH /api/v1/users/:id/status', () => {
      it('ユーザーステータスを変更できる', async () => {
        // Arrange
        const updatedUser = { ...mockUsers[0], status: 'inactive' };
        mockPrisma.user.findUnique.mockResolvedValue(mockUsers[0]);
        mockPrisma.user.update.mockResolvedValue(updatedUser);

        // Act
        const res = await app.request('/api/v1/users/user-uuid-1/status', {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: 'inactive',
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data.status).toBe('inactive');
      });
    });
  });

  describe('ロール API', () => {
    describe('GET /api/v1/roles', () => {
      it('ロール一覧を取得できる', async () => {
        // Arrange
        mockPrisma.role.findMany.mockResolvedValue(mockRoles);

        // Act
        const res = await app.request('/api/v1/roles', {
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

    describe('POST /api/v1/roles', () => {
      it('ロールを作成できる', async () => {
        // Arrange
        const newRole = {
          id: 'new-role-uuid',
          code: 'MANAGER',
          name: 'マネージャー',
          description: 'マネージャー権限',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockPrisma.role.findUnique.mockResolvedValue(null);
        mockPrisma.role.create.mockResolvedValue(newRole);

        // Act
        const res = await app.request('/api/v1/roles', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            code: 'MANAGER',
            name: 'マネージャー',
            description: 'マネージャー権限',
          }),
        });

        // Assert
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.data.code).toBe('MANAGER');
      });
    });
  });

  describe('権限 API', () => {
    describe('GET /api/v1/permissions/matrix', () => {
      it('権限マトリックスを取得できる', async () => {
        // Arrange
        mockPrisma.role.findMany.mockResolvedValue(mockRoles);
        mockPrisma.permission.findMany.mockResolvedValue(mockPermissions);
        mockPrisma.rolePermission.findMany.mockResolvedValue([
          {
            roleId: 'role-uuid-1',
            permissionId: 'perm-uuid-1',
            role: mockRoles[0],
            permission: mockPermissions[0],
          },
        ]);

        // Act
        const res = await app.request('/api/v1/permissions/matrix', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveProperty('screens');
        expect(body.data).toHaveProperty('roles');
        expect(body.data).toHaveProperty('matrix');
      });
    });
  });
});

describe('RBAC認可ミドルウェア', () => {
  let app: Hono;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/users', createUsersRouter(mockPrisma as any));
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('権限がない場合は403エラー', async () => {
    // Arrange - 権限なしトークン
    const noPermToken = jwt.sign(
      { sub: 'user-uuid', loginId: 'user', role: 'USER', type: 'access', permissions: [] },
      'test-secret',
      { expiresIn: '1h' }
    );

    // Act
    const res = await app.request('/api/v1/users', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${noPermToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        loginId: 'newuser',
        displayName: 'New User',
        email: 'new@example.com',
        roleId: 'role-uuid',
        password: 'Password123',
      }),
    });

    // Assert
    expect(res.status).toBe(403);
  });
});
