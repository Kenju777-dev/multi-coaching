/**
 * 権限管理API ルーター
 *
 * GET /permissions        - 権限一覧
 * GET /permissions/matrix - 権限マトリックス
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  success,
  serverError,
} from '../utils/response.js';
import { authMiddleware, permissionMiddleware } from '../middleware/auth.js';

/**
 * 権限管理ルーターを作成
 */
export function createPermissionsRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  /**
   * GET /permissions - 権限一覧取得
   */
  router.get('/', permissionMiddleware(['role:read']), async (c) => {
    try {
      const permissions = await prisma.permission.findMany({
        orderBy: [
          { screenId: 'asc' },
          { action: 'asc' },
        ],
      });

      return success(c, permissions);
    } catch (err) {
      console.error('Get permissions error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /permissions/matrix - 権限マトリックス取得
   * 画面×ロールの権限マトリックスを返す
   */
  router.get('/matrix', permissionMiddleware(['role:read']), async (c) => {
    try {
      // ロール一覧取得
      const roles = await prisma.role.findMany({
        where: { isActive: true },
        orderBy: { code: 'asc' },
      });

      // 権限一覧取得
      const permissions = await prisma.permission.findMany({
        orderBy: [
          { screenId: 'asc' },
          { action: 'asc' },
        ],
      });

      // ロール権限割当取得
      const rolePermissions = await prisma.rolePermission.findMany({
        include: {
          role: true,
          permission: true,
        },
      });

      // 画面IDでグルーピング
      const screenIds = [...new Set(permissions.map((p) => p.screenId))];

      // 画面ごとの権限をまとめる
      const screens = screenIds.map((screenId) => {
        const screenPermissions = permissions.filter((p) => p.screenId === screenId);
        const actions = [...new Set(screenPermissions.map((p) => p.action))];

        return {
          screenId,
          permissions: screenPermissions.map((p) => ({
            id: p.id,
            code: p.code,
            name: p.name,
            action: p.action,
          })),
          actions,
        };
      });

      // ロール×権限のマトリックスを構築
      const matrix: Record<string, Record<string, boolean>> = {};

      for (const role of roles) {
        matrix[role.id] = {};
        for (const permission of permissions) {
          const hasPermission = rolePermissions.some(
            (rp) => rp.roleId === role.id && rp.permissionId === permission.id
          );
          matrix[role.id][permission.id] = hasPermission;
        }
      }

      return success(c, {
        screens,
        roles: roles.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
        })),
        matrix,
      });
    } catch (err) {
      console.error('Get permission matrix error:', err);
      return serverError(c);
    }
  });

  return router;
}
