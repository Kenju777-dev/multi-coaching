/**
 * 認証API テスト
 *
 * POST /api/v1/auth/login - ログイン
 * POST /api/v1/auth/logout - ログアウト
 * POST /api/v1/auth/refresh - トークンリフレッシュ
 * GET /api/v1/auth/me - 現在のユーザー情報取得
 */

// 環境変数をインポート前に設定
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';

import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import jwt from 'jsonwebtoken';

// モックデータ
// password123のbcryptハッシュ（cost factor: 12）
const PASSWORD_HASH = '$2b$12$gmwBDNkswUa799TxM6vRK.PCCpltNadJ0uKEbqekS3aBFLQzLtyte';

const mockUsers = {
  active: {
    id: 'user-uuid-123',
    loginId: 'testuser',
    passwordHash: PASSWORD_HASH, // password123
    displayName: 'Test User',
    email: 'test@example.com',
    status: 'active',
    failedLoginCount: 0,
    lockedUntil: null,
    role: {
      id: 'role-uuid',
      code: 'USER',
      name: '一般ユーザー',
      rolePermissions: [
        {
          permission: { code: 'account:read' }
        }
      ],
    },
    member: {
      id: 'member-uuid',
      memberCode: 'M00001',
      name: 'Test User',
      sector: {
        id: 'sector-uuid',
        code: 'SE',
        name: 'Strategy Edge',
      },
    },
  },
  locked: {
    id: 'user-uuid-456',
    loginId: 'lockeduser',
    passwordHash: PASSWORD_HASH,
    displayName: 'Locked User',
    email: 'locked@example.com',
    status: 'locked',
    failedLoginCount: 5,
    lockedUntil: new Date(Date.now() + 15 * 60 * 1000), // 15分後
    role: {
      id: 'role-uuid',
      code: 'USER',
      name: '一般ユーザー',
      rolePermissions: [],
    },
  },
  inactive: {
    id: 'user-uuid-789',
    loginId: 'inactiveuser',
    passwordHash: PASSWORD_HASH,
    displayName: 'Inactive User',
    email: 'inactive@example.com',
    status: 'inactive',
    failedLoginCount: 0,
    lockedUntil: null,
    role: {
      id: 'role-uuid',
      code: 'USER',
      name: '一般ユーザー',
      rolePermissions: [],
    },
  },
};

// Mock PrismaClient
const mockPrisma = {
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
};

// createAuthRouterをモックPrismaで直接テスト
import { createAuthRouter } from '../../apps/api/src/routes/auth.js';

describe('認証API', () => {
  let app: Hono;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/auth', createAuthRouter(mockPrisma as any));
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/v1/auth/login', () => {
    describe('正常系', () => {
      it('有効な認証情報でログインに成功し、トークンを返す', async () => {
        // Arrange
        mockPrisma.user.findUnique.mockResolvedValue(mockUsers.active);
        mockPrisma.user.update.mockResolvedValue({ ...mockUsers.active, lastLoginAt: new Date() });

        // Act
        const res = await app.request('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loginId: 'testuser',
            password: 'password123',
          }),
        });

        // Assert
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.data).toHaveProperty('accessToken');
        expect(body.data).toHaveProperty('refreshToken');
        expect(body.data).toHaveProperty('expiresIn');
        expect(body.data).toHaveProperty('tokenType', 'Bearer');
        expect(body.data.user).toMatchObject({
          id: 'user-uuid-123',
          loginId: 'testuser',
          displayName: 'Test User',
        });
      });
    });

    describe('異常系', () => {
      it('存在しないユーザーでログインすると401エラー', async () => {
        // Arrange
        mockPrisma.user.findUnique.mockResolvedValue(null);

        // Act
        const res = await app.request('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loginId: 'nonexistent',
            password: 'password123',
          }),
        });

        // Assert
        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body.error.code).toBe('AUTH_FAILED');
      });

      it('パスワードが間違っている場合は401エラー', async () => {
        // Arrange
        mockPrisma.user.findUnique.mockResolvedValue(mockUsers.active);
        mockPrisma.user.update.mockResolvedValue({ ...mockUsers.active, failedLoginCount: 1 });

        // Act
        const res = await app.request('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loginId: 'testuser',
            password: 'wrongpassword',
          }),
        });

        // Assert
        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body.error.code).toBe('AUTH_FAILED');
      });

      it('ロックされたアカウントでログインすると401エラー', async () => {
        // Arrange
        mockPrisma.user.findUnique.mockResolvedValue(mockUsers.locked);

        // Act
        const res = await app.request('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loginId: 'lockeduser',
            password: 'password123',
          }),
        });

        // Assert
        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body.error.code).toBe('ACCOUNT_LOCKED');
      });

      it('無効なステータスのアカウントでログインすると401エラー', async () => {
        // Arrange
        mockPrisma.user.findUnique.mockResolvedValue(mockUsers.inactive);

        // Act
        const res = await app.request('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loginId: 'inactiveuser',
            password: 'password123',
          }),
        });

        // Assert
        expect(res.status).toBe(401);
        const body = await res.json();
        expect(body.error.code).toBe('ACCOUNT_INACTIVE');
      });
    });

    describe('バリデーション', () => {
      it('loginIdが空の場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loginId: '',
            password: 'password123',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('VALIDATION_ERROR');
      });

      it('passwordが空の場合は400エラー', async () => {
        // Act
        const res = await app.request('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loginId: 'testuser',
            password: '',
          }),
        });

        // Assert
        expect(res.status).toBe(400);
        const body = await res.json();
        expect(body.error.code).toBe('VALIDATION_ERROR');
      });
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('ログアウトに成功すると204を返す', async () => {
      // Arrange - 有効なトークンを生成
      const token = jwt.sign(
        { sub: 'user-uuid-123', loginId: 'testuser', role: 'USER', type: 'access' },
        'test-secret',
        { expiresIn: '1h' }
      );

      // Act
      const res = await app.request('/api/v1/auth/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      // Assert
      expect(res.status).toBe(204);
    });

    it('認証トークンがない場合は401エラー', async () => {
      // Act
      const res = await app.request('/api/v1/auth/logout', {
        method: 'POST',
      });

      // Assert
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('有効なリフレッシュトークンで新しいアクセストークンを取得', async () => {
      // Arrange
      const refreshToken = jwt.sign(
        { sub: 'user-uuid-123', type: 'refresh' },
        'test-refresh-secret',
        { expiresIn: '7d' }
      );

      mockPrisma.user.findUnique.mockResolvedValue(mockUsers.active);

      // Act
      const res = await app.request('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refreshToken,
        }),
      });

      // Assert
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveProperty('accessToken');
      expect(body.data).toHaveProperty('expiresIn');
    });

    it('無効なリフレッシュトークンでは401エラー', async () => {
      // Act
      const res = await app.request('/api/v1/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refreshToken: 'invalid-token',
        }),
      });

      // Assert
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('認証済みユーザーの情報を取得', async () => {
      // Arrange
      const token = jwt.sign(
        { sub: 'user-uuid-123', loginId: 'testuser', role: 'USER', type: 'access' },
        'test-secret',
        { expiresIn: '1h' }
      );

      mockPrisma.user.findUnique.mockResolvedValue(mockUsers.active);

      // Act
      const res = await app.request('/api/v1/auth/me', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      // Assert
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.attributes.loginId).toBe('testuser');
      expect(body.data.attributes.displayName).toBe('Test User');
    });

    it('認証トークンがない場合は401エラー', async () => {
      // Act
      const res = await app.request('/api/v1/auth/me', {
        method: 'GET',
      });

      // Assert
      expect(res.status).toBe(401);
    });
  });
});

describe('アカウントロック', () => {
  let app: Hono;

  beforeAll(() => {
    app = new Hono();
    app.route('/api/v1/auth', createAuthRouter(mockPrisma as any));
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ログイン失敗5回でアカウントロック', async () => {
    // Arrange
    const userWithFailedAttempts = {
      ...mockUsers.active,
      failedLoginCount: 4, // 4回失敗済み
    };

    mockPrisma.user.findUnique.mockResolvedValue(userWithFailedAttempts);
    mockPrisma.user.update.mockResolvedValue({
      ...userWithFailedAttempts,
      failedLoginCount: 5,
      status: 'locked',
      lockedUntil: new Date(Date.now() + 15 * 60 * 1000),
    });

    // Act
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'testuser',
        password: 'wrongpassword',
      }),
    });

    // Assert
    expect(res.status).toBe(401);
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-uuid-123' },
        data: expect.objectContaining({
          failedLoginCount: 5,
          status: 'locked',
        }),
      })
    );
  });

  it('ロック時間経過後はログイン可能', async () => {
    // Arrange
    const pastLockTime = new Date(Date.now() - 1000); // 1秒前（ロック解除済み）
    const userWithExpiredLock = {
      ...mockUsers.active,
      status: 'locked',
      failedLoginCount: 5,
      lockedUntil: pastLockTime,
    };

    mockPrisma.user.findUnique.mockResolvedValue(userWithExpiredLock);
    mockPrisma.user.update.mockResolvedValue({
      ...userWithExpiredLock,
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    });

    // Act
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'testuser',
        password: 'password123',
      }),
    });

    // Assert
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toHaveProperty('accessToken');
  });
});
