/**
 * 認証API ルーター
 *
 * POST /login - ログイン
 * POST /logout - ログアウト
 * POST /refresh - トークンリフレッシュ
 * GET /me - 現在のユーザー情報取得
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  getExpiresInSeconds,
} from '../utils/jwt.js';
import { loginSchema, refreshTokenSchema } from '../validators/auth.js';
import {
  success,
  noContent,
  unauthorized,
  validationError,
  serverError,
} from '../utils/response.js';
import { authMiddleware } from '../middleware/auth.js';

// アカウントロック設定
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 15;

/**
 * 認証ルーターを作成
 */
export function createAuthRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  /**
   * POST /login - ログイン
   */
  router.post('/login', async (c) => {
    try {
      // バリデーション
      const body = await c.req.json();
      const parseResult = loginSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { loginId, password } = parseResult.data;

      // ユーザー検索
      const user = await prisma.user.findUnique({
        where: { loginId },
        include: {
          role: {
            include: {
              rolePermissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      });

      if (!user) {
        return unauthorized(c, 'AUTH_FAILED', 'ログインIDまたはパスワードが正しくありません');
      }

      // アカウント状態チェック
      if (user.status === 'inactive') {
        return unauthorized(c, 'ACCOUNT_INACTIVE', 'アカウントが無効化されています');
      }

      // ロックチェック
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        return unauthorized(c, 'ACCOUNT_LOCKED', 'アカウントがロックされています。しばらく経ってから再試行してください。');
      }

      // ロック時間が過ぎていればロック解除フラグ
      const shouldUnlock = user.lockedUntil && user.lockedUntil <= new Date();

      // パスワード検証
      const isValidPassword = await bcrypt.compare(password, user.passwordHash);

      if (!isValidPassword) {
        // 失敗カウント更新
        const newFailedCount = shouldUnlock ? 1 : user.failedLoginCount + 1;
        const shouldLock = newFailedCount >= MAX_FAILED_ATTEMPTS;

        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginCount: newFailedCount,
            status: shouldLock ? 'locked' : user.status === 'locked' && shouldUnlock ? 'active' : user.status,
            lockedUntil: shouldLock
              ? new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000)
              : shouldUnlock ? null : user.lockedUntil,
          },
        });

        return unauthorized(c, 'AUTH_FAILED', 'ログインIDまたはパスワードが正しくありません');
      }

      // ログイン成功: カウンタリセット、最終ログイン更新
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: 0,
          lockedUntil: null,
          status: user.status === 'locked' ? 'active' : user.status,
          lastLoginAt: new Date(),
        },
      });

      // 権限リスト取得
      const permissions = user.role.rolePermissions.map(
        (rp) => rp.permission.code
      );

      // トークン生成
      const accessToken = generateAccessToken({
        sub: user.id,
        loginId: user.loginId,
        role: user.role.code,
        permissions,
      });

      const refreshToken = generateRefreshToken(user.id);

      return success(c, {
        accessToken,
        refreshToken,
        expiresIn: getExpiresInSeconds(),
        tokenType: 'Bearer',
        user: {
          id: user.id,
          loginId: user.loginId,
          displayName: user.displayName,
          email: user.email,
          role: {
            id: user.role.id,
            code: user.role.code,
            name: user.role.name,
          },
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /logout - ログアウト
   */
  router.post('/logout', authMiddleware, async (c) => {
    // JWTはステートレスなため、サーバー側での無効化は不要
    // クライアント側でトークンを破棄することでログアウトを実現
    // 必要に応じてブラックリスト方式を実装可能
    return noContent(c);
  });

  /**
   * POST /refresh - トークンリフレッシュ
   */
  router.post('/refresh', async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = refreshTokenSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { refreshToken } = parseResult.data;

      // リフレッシュトークン検証
      let payload;
      try {
        payload = verifyRefreshToken(refreshToken);
      } catch (error) {
        return unauthorized(c, 'INVALID_TOKEN', 'リフレッシュトークンが無効です');
      }

      // ユーザー情報取得
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
          role: {
            include: {
              rolePermissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      });

      if (!user || user.status !== 'active') {
        return unauthorized(c, 'INVALID_TOKEN', 'ユーザーが無効です');
      }

      // 権限リスト取得
      const permissions = user.role.rolePermissions.map(
        (rp) => rp.permission.code
      );

      // 新しいアクセストークン生成
      const accessToken = generateAccessToken({
        sub: user.id,
        loginId: user.loginId,
        role: user.role.code,
        permissions,
      });

      return success(c, {
        accessToken,
        expiresIn: getExpiresInSeconds(),
      });
    } catch (error) {
      console.error('Refresh token error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /me - 現在のユーザー情報取得
   */
  router.get('/me', authMiddleware, async (c) => {
    try {
      const userPayload = c.get('user');

      const user = await prisma.user.findUnique({
        where: { id: userPayload.sub },
        include: {
          role: true,
          member: {
            include: {
              sector: true,
            },
          },
        },
      });

      if (!user) {
        return unauthorized(c, 'USER_NOT_FOUND', 'ユーザーが見つかりません');
      }

      return success(c, {
        id: user.id,
        type: 'user',
        attributes: {
          loginId: user.loginId,
          displayName: user.displayName,
          email: user.email,
          role: {
            id: user.role.id,
            code: user.role.code,
            name: user.role.name,
          },
          member: user.member
            ? {
                id: user.member.id,
                memberCode: user.member.memberCode,
                name: user.member.name,
                sector: user.member.sector
                  ? {
                      id: user.member.sector.id,
                      code: user.member.sector.code,
                      name: user.member.sector.name,
                    }
                  : null,
              }
            : null,
          lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
        },
      });
    } catch (error) {
      console.error('Get current user error:', error);
      return serverError(c);
    }
  });

  return router;
}
