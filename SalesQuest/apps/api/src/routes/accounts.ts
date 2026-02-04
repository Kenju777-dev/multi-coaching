/**
 * 取引先管理API ルーター
 *
 * /accounts - 取引先 CRUD
 * /accounts/:accountCode/organizations - 組織
 * /accounts/:accountCode/contacts - 連絡先
 * /accounts/:accountCode/contracts - 契約
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createAccountSchema,
  updateAccountSchema,
  createOrganizationSchema,
  createContactSchema,
  accountSearchSchema,
} from '../validators/accounts.js';
import {
  success,
  created,
  noContent,
  notFound,
  validationError,
  serverError,
  error,
  forbidden,
} from '../utils/response.js';
import { authMiddleware, permissionMiddleware } from '../middleware/auth.js';
import { getAccountActionLogs } from './action-logs.js';

/**
 * 取引先管理ルーターを作成
 */
export function createAccountsRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // 取引先 API
  // ===========================================

  /**
   * GET /accounts - 取引先一覧取得
   */
  router.get('/', permissionMiddleware(['account:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = accountSearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { name, accountCode, accountOwnerId, isActive, page, pageSize } = parseResult.data;

      // 検索条件構築
      const where: any = {};
      if (name) {
        where.name = { contains: name };
      }
      if (accountCode) {
        where.accountCode = { contains: accountCode };
      }
      if (accountOwnerId) {
        where.accountOwnerId = accountOwnerId;
      }
      if (isActive !== undefined) {
        where.isActive = isActive;
      } else {
        // デフォルトは有効な取引先のみ
        where.isActive = true;
      }

      // 総件数取得
      const totalCount = await prisma.account.count({ where });

      // データ取得
      const accounts = await prisma.account.findMany({
        where,
        include: {
          accountOwner: true,
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
        },
        orderBy: { accountCode: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      return c.json({
        data: accounts,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get accounts error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /accounts/:accountCode - 取引先詳細取得
   */
  router.get('/:accountCode', permissionMiddleware(['account:read']), async (c) => {
    try {
      const { accountCode } = c.req.param();

      const account = await prisma.account.findUnique({
        where: { accountCode },
        include: {
          accountOwner: true,
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      if (!account || !account.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      return success(c, account);
    } catch (err) {
      console.error('Get account error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /accounts - 取引先作成
   */
  router.post('/', permissionMiddleware(['account:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createAccountSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // 取引先コード重複チェック
      const existing = await prisma.account.findUnique({
        where: { accountCode: data.accountCode },
      });

      if (existing) {
        return error(c, 'DUPLICATE', '取引先コードが既に存在します', 409);
      }

      // 作成
      const account = await prisma.account.create({
        data: {
          ...data,
          isActive: true,
          createdBy: user.sub,
          updatedBy: user.sub,
        },
      });

      return created(c, account);
    } catch (err) {
      console.error('Create account error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /accounts/:accountCode - 取引先更新
   */
  router.put('/:accountCode', permissionMiddleware(['account:update']), async (c) => {
    try {
      const { accountCode } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateAccountSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.account.findUnique({
        where: { accountCode },
      });

      if (!existing || !existing.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      const user = c.get('user');

      // 更新
      const account = await prisma.account.update({
        where: { accountCode },
        data: {
          ...parseResult.data,
          updatedBy: user.sub,
        },
      });

      return success(c, account);
    } catch (err) {
      console.error('Update account error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /accounts/:accountCode - 取引先削除（論理削除）
   */
  router.delete('/:accountCode', permissionMiddleware(['account:delete']), async (c) => {
    try {
      const { accountCode } = c.req.param();

      // 存在チェック
      const existing = await prisma.account.findUnique({
        where: { accountCode },
      });

      if (!existing || !existing.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      const user = c.get('user');

      // 論理削除
      await prisma.account.update({
        where: { accountCode },
        data: {
          isActive: false,
          updatedBy: user.sub,
        },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete account error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // 組織 API
  // ===========================================

  /**
   * GET /accounts/:accountCode/organizations - 組織一覧取得
   */
  router.get('/:accountCode/organizations', permissionMiddleware(['account:read']), async (c) => {
    try {
      const { accountCode } = c.req.param();

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode },
      });

      if (!account || !account.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      const organizations = await prisma.organization.findMany({
        where: {
          accountCode,
          isActive: true,
        },
        orderBy: { sortOrder: 'asc' },
      });

      return success(c, organizations);
    } catch (err) {
      console.error('Get organizations error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /accounts/:accountCode/organizations - 組織追加
   */
  router.post('/:accountCode/organizations', permissionMiddleware(['account:create']), async (c) => {
    try {
      const { accountCode } = c.req.param();
      const body = await c.req.json();
      const parseResult = createOrganizationSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode },
      });

      if (!account || !account.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      const data = parseResult.data;

      // 階層コード重複チェック
      const existingOrg = await prisma.organization.findUnique({
        where: {
          accountCode_hierarchyCode: {
            accountCode,
            hierarchyCode: data.hierarchyCode,
          },
        },
      });

      if (existingOrg) {
        return error(c, 'DUPLICATE', '階層コードが既に存在します', 409);
      }

      // 作成
      const organization = await prisma.organization.create({
        data: {
          accountCode,
          ...data,
        },
      });

      return created(c, organization);
    } catch (err) {
      console.error('Create organization error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // 連絡先 API
  // ===========================================

  /**
   * GET /accounts/:accountCode/contacts - 連絡先一覧取得
   */
  router.get('/:accountCode/contacts', permissionMiddleware(['account:read']), async (c) => {
    try {
      const { accountCode } = c.req.param();

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode },
      });

      if (!account || !account.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      const contacts = await prisma.contact.findMany({
        where: {
          accountCode,
          isActive: true,
        },
        include: {
          organization: true,
        },
        orderBy: { name: 'asc' },
      });

      return success(c, contacts);
    } catch (err) {
      console.error('Get contacts error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /accounts/:accountCode/contacts - 連絡先追加
   */
  router.post('/:accountCode/contacts', permissionMiddleware(['account:create']), async (c) => {
    try {
      const { accountCode } = c.req.param();
      const body = await c.req.json();
      const parseResult = createContactSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode },
      });

      if (!account || !account.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      const data = parseResult.data;

      // 作成
      const contact = await prisma.contact.create({
        data: {
          accountCode,
          ...data,
        },
      });

      return created(c, contact);
    } catch (err) {
      console.error('Create contact error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // 契約 API
  // ===========================================

  /**
   * GET /accounts/:accountCode/contracts - 契約一覧取得
   */
  router.get('/:accountCode/contracts', permissionMiddleware(['account:read']), async (c) => {
    try {
      const { accountCode } = c.req.param();

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode },
      });

      if (!account || !account.isActive) {
        return notFound(c, '取引先が見つかりません');
      }

      const contracts = await prisma.contract.findMany({
        where: { accountCode },
        orderBy: { startDate: 'desc' },
      });

      return success(c, contracts);
    } catch (err) {
      console.error('Get contracts error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // アクションログ API
  // ===========================================

  /**
   * GET /accounts/:accountCode/action-logs - 取引先のアクションログ一覧取得
   */
  router.get('/:accountCode/action-logs', permissionMiddleware(['account:read', 'action-log:read']), async (c) => {
    const { accountCode } = c.req.param();
    return getAccountActionLogs(c, prisma, accountCode);
  });

  return router;
}
