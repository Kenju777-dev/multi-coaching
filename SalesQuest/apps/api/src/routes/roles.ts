/**
 * ロール管理API ルーター
 *
 * GET    /roles              - ロール一覧
 * GET    /roles/:id          - ロール詳細
 * POST   /roles              - ロール作成
 * PUT    /roles/:id          - ロール更新
 * DELETE /roles/:id          - ロール削除
 * PUT    /roles/:id/permissions - 権限割当
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createRoleSchema,
  updateRoleSchema,
  updateRolePermissionsSchema,
} from '../validators/permissions.js';
import {
  success,
  created,
  noContent,
  notFound,
  validationError,
  serverError,
  error,
} from '../utils/response.js';
import { authMiddleware, permissionMiddleware } from '../middleware/auth.js';

/**
 * ロール管理ルーターを作成
 */
export function createRolesRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  /**
   * GET /roles - ロール一覧取得
   */
  router.get('/', permissionMiddleware(['role:read']), async (c) => {
    try {
      const roles = await prisma.role.findMany({
        include: {
          rolePermissions: {
            include: {
              permission: true,
            },
          },
        },
        orderBy: { code: 'asc' },
      });

      return success(c, roles);
    } catch (err) {
      console.error('Get roles error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /roles/:id - ロール詳細取得
   */
  router.get('/:id', permissionMiddleware(['role:read']), async (c) => {
    try {
      const { id } = c.req.param();

      const role = await prisma.role.findUnique({
        where: { id },
        include: {
          rolePermissions: {
            include: {
              permission: true,
            },
          },
        },
      });

      if (!role) {
        return notFound(c, 'ロールが見つかりません');
      }

      return success(c, role);
    } catch (err) {
      console.error('Get role error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /roles - ロール作成
   */
  router.post('/', permissionMiddleware(['role:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createRoleSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { code, name, description } = parseResult.data;

      // コード重複チェック
      const existingRole = await prisma.role.findUnique({
        where: { code },
      });

      if (existingRole) {
        return error(c, 'DUPLICATE', 'ロールコードが既に存在します', 409);
      }

      // ロール作成
      const role = await prisma.role.create({
        data: {
          code,
          name,
          description,
          isActive: true,
        },
      });

      return created(c, role);
    } catch (err) {
      console.error('Create role error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /roles/:id - ロール更新
   */
  router.put('/:id', permissionMiddleware(['role:update']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateRoleSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.role.findUnique({
        where: { id },
      });

      if (!existing) {
        return notFound(c, 'ロールが見つかりません');
      }

      // 更新
      const role = await prisma.role.update({
        where: { id },
        data: parseResult.data,
        include: {
          rolePermissions: {
            include: {
              permission: true,
            },
          },
        },
      });

      return success(c, role);
    } catch (err) {
      console.error('Update role error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /roles/:id - ロール削除
   */
  router.delete('/:id', permissionMiddleware(['role:delete']), async (c) => {
    try {
      const { id } = c.req.param();

      // 存在チェック
      const existing = await prisma.role.findUnique({
        where: { id },
        include: {
          users: true,
        },
      });

      if (!existing) {
        return notFound(c, 'ロールが見つかりません');
      }

      // 使用中のロールは削除不可
      if (existing.users.length > 0) {
        return error(c, 'IN_USE', 'このロールは使用中のため削除できません', 409);
      }

      // 関連するRolePermissionも削除
      await prisma.rolePermission.deleteMany({
        where: { roleId: id },
      });

      // ロール削除
      await prisma.role.delete({
        where: { id },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete role error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /roles/:id/permissions - 権限割当
   */
  router.put('/:id/permissions', permissionMiddleware(['role:update']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateRolePermissionsSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // ロール存在チェック
      const existing = await prisma.role.findUnique({
        where: { id },
      });

      if (!existing) {
        return notFound(c, 'ロールが見つかりません');
      }

      const { permissionIds } = parseResult.data;

      // 指定された権限が全て存在するか確認
      const existingPermissions = await prisma.permission.findMany({
        where: { id: { in: permissionIds } },
      });

      if (existingPermissions.length !== permissionIds.length) {
        return error(c, 'NOT_FOUND', '指定された権限の一部が存在しません', 400);
      }

      // 既存の権限割当を削除
      await prisma.rolePermission.deleteMany({
        where: { roleId: id },
      });

      // 新しい権限割当を作成
      if (permissionIds.length > 0) {
        await prisma.rolePermission.createMany({
          data: permissionIds.map((permissionId: string) => ({
            roleId: id,
            permissionId,
          })),
        });
      }

      // 更新後のロールを取得
      const role = await prisma.role.findUnique({
        where: { id },
        include: {
          rolePermissions: {
            include: {
              permission: true,
            },
          },
        },
      });

      return success(c, role);
    } catch (err) {
      console.error('Update role permissions error:', err);
      return serverError(c);
    }
  });

  return router;
}
