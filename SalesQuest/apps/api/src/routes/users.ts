/**
 * ユーザー管理API ルーター
 *
 * GET    /users         - ユーザー一覧
 * GET    /users/:id     - ユーザー詳細
 * POST   /users         - ユーザー作成
 * PUT    /users/:id     - ユーザー更新
 * PATCH  /users/:id/status - ステータス変更
 * DELETE /users/:id     - ユーザー削除
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  userSearchSchema,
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
import { hashPassword } from '../utils/password.js';

/**
 * ユーザー管理ルーターを作成
 */
export function createUsersRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  /**
   * GET /users - ユーザー一覧取得
   */
  router.get('/', permissionMiddleware(['user:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = userSearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { loginId, displayName, email, roleId, status, page, pageSize } = parseResult.data;

      // 検索条件構築
      const where: any = {};
      if (loginId) {
        where.loginId = { contains: loginId };
      }
      if (displayName) {
        where.displayName = { contains: displayName };
      }
      if (email) {
        where.email = { contains: email };
      }
      if (roleId) {
        where.roleId = roleId;
      }
      if (status) {
        where.status = status;
      }

      // 総件数取得
      const totalCount = await prisma.user.count({ where });

      // データ取得
      const users = await prisma.user.findMany({
        where,
        include: {
          role: {
            select: { id: true, code: true, name: true },
          },
        },
        orderBy: { loginId: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      // パスワードハッシュを除外
      const sanitizedUsers = users.map(({ passwordHash, ...user }) => user);

      return c.json({
        data: sanitizedUsers,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get users error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /users/:id - ユーザー詳細取得
   */
  router.get('/:id', permissionMiddleware(['user:read']), async (c) => {
    try {
      const { id } = c.req.param();

      const user = await prisma.user.findUnique({
        where: { id },
        include: {
          role: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      if (!user) {
        return notFound(c, 'ユーザーが見つかりません');
      }

      // パスワードハッシュを除外
      const { passwordHash, ...sanitizedUser } = user;

      return success(c, sanitizedUser);
    } catch (err) {
      console.error('Get user error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /users - ユーザー作成
   */
  router.post('/', permissionMiddleware(['user:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createUserSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { loginId, password, displayName, email, roleId } = parseResult.data;

      // ログインID重複チェック
      const existingUser = await prisma.user.findUnique({
        where: { loginId },
      });

      if (existingUser) {
        return error(c, 'DUPLICATE', 'ログインIDが既に存在します', 409);
      }

      // ロール存在チェック
      const role = await prisma.role.findUnique({
        where: { id: roleId },
      });

      if (!role) {
        return error(c, 'NOT_FOUND', '指定されたロールが存在しません', 400);
      }

      // パスワードハッシュ化
      const passwordHash = await hashPassword(password);

      // ユーザー作成
      const user = await prisma.user.create({
        data: {
          loginId,
          passwordHash,
          displayName,
          email,
          roleId,
          status: 'active',
        },
        include: {
          role: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      // パスワードハッシュを除外
      const { passwordHash: _, ...sanitizedUser } = user;

      return created(c, sanitizedUser);
    } catch (err) {
      console.error('Create user error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /users/:id - ユーザー更新
   */
  router.put('/:id', permissionMiddleware(['user:update']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateUserSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.user.findUnique({
        where: { id },
      });

      if (!existing) {
        return notFound(c, 'ユーザーが見つかりません');
      }

      const data = parseResult.data;

      // ロールIDが指定されている場合は存在チェック
      if (data.roleId) {
        const role = await prisma.role.findUnique({
          where: { id: data.roleId },
        });

        if (!role) {
          return error(c, 'NOT_FOUND', '指定されたロールが存在しません', 400);
        }
      }

      // 更新
      const user = await prisma.user.update({
        where: { id },
        data,
        include: {
          role: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      // パスワードハッシュを除外
      const { passwordHash, ...sanitizedUser } = user;

      return success(c, sanitizedUser);
    } catch (err) {
      console.error('Update user error:', err);
      return serverError(c);
    }
  });

  /**
   * PATCH /users/:id/status - ステータス変更
   */
  router.patch('/:id/status', permissionMiddleware(['user:update']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateUserStatusSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.user.findUnique({
        where: { id },
      });

      if (!existing) {
        return notFound(c, 'ユーザーが見つかりません');
      }

      const { status } = parseResult.data;

      // ステータスに応じたフィールド更新
      const updateData: any = { status };
      if (status === 'active') {
        updateData.failedLoginCount = 0;
        updateData.lockedUntil = null;
      }

      // 更新
      const user = await prisma.user.update({
        where: { id },
        data: updateData,
        include: {
          role: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      // パスワードハッシュを除外
      const { passwordHash, ...sanitizedUser } = user;

      return success(c, sanitizedUser);
    } catch (err) {
      console.error('Update user status error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /users/:id - ユーザー削除
   */
  router.delete('/:id', permissionMiddleware(['user:delete']), async (c) => {
    try {
      const { id } = c.req.param();

      // 存在チェック
      const existing = await prisma.user.findUnique({
        where: { id },
      });

      if (!existing) {
        return notFound(c, 'ユーザーが見つかりません');
      }

      // 削除（論理削除ではなく、実際に削除）
      await prisma.user.delete({
        where: { id },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete user error:', err);
      return serverError(c);
    }
  });

  return router;
}
