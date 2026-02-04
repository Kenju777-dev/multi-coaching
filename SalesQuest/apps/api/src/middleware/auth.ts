/**
 * 認証ミドルウェア
 */

import type { Context, Next } from 'hono';
import { verifyAccessToken, type TokenPayload } from '../utils/jwt.js';
import { unauthorized, forbidden } from '../utils/response.js';

declare module 'hono' {
  interface ContextVariableMap {
    user: TokenPayload;
  }
}

/**
 * JWT認証ミドルウェア
 * Authorizationヘッダーからトークンを取得し、検証する
 */
export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return unauthorized(c, 'UNAUTHORIZED', '認証が必要です');
  }

  const token = authHeader.substring(7);

  try {
    const payload = verifyAccessToken(token);
    c.set('user', payload);
    await next();
  } catch (error) {
    return unauthorized(c, 'INVALID_TOKEN', 'トークンが無効または期限切れです');
  }
}

/**
 * 権限チェックミドルウェア
 * @param requiredPermissions 必要な権限（文字列または配列）
 */
export function permissionMiddleware(requiredPermissions: string | string[]) {
  const permissions = Array.isArray(requiredPermissions)
    ? requiredPermissions
    : [requiredPermissions];

  return async (c: Context, next: Next) => {
    const user = c.get('user');

    if (!user) {
      return unauthorized(c, 'UNAUTHORIZED', '認証が必要です');
    }

    const userPermissions = user.permissions || [];
    const hasPermission = permissions.every((p) =>
      userPermissions.includes(p)
    );

    if (!hasPermission) {
      return forbidden(c, '権限がありません');
    }

    await next();
  };
}
