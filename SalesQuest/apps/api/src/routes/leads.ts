/**
 * リード管理API ルーター
 *
 * /leads - リード CRUD
 * /leads/:id/convert - 商談への転換
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createLeadSchema,
  updateLeadSchema,
  leadSearchSchema,
  convertLeadSchema,
} from '../validators/leads.js';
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
import { getLeadActionLogs } from './action-logs.js';

/**
 * リード管理ルーターを作成
 */
export function createLeadsRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // リード API
  // ===========================================

  /**
   * GET /leads - リード一覧取得
   */
  router.get('/', permissionMiddleware(['lead:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = leadSearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { title, leadCode, accountCode, leadOwnerId, status, isDeleted, page, pageSize } =
        parseResult.data;

      // 検索条件構築
      const where: any = {};
      if (title) {
        where.title = { contains: title };
      }
      if (leadCode) {
        where.leadCode = { contains: leadCode };
      }
      if (accountCode) {
        where.accountCode = accountCode;
      }
      if (leadOwnerId) {
        where.leadOwnerId = leadOwnerId;
      }
      if (status) {
        where.status = status;
      }
      if (isDeleted !== undefined) {
        where.isDeleted = isDeleted;
      } else {
        // デフォルトは削除されていないリードのみ
        where.isDeleted = false;
      }

      // 総件数取得
      const totalCount = await prisma.lead.count({ where });

      // データ取得
      const leads = await prisma.lead.findMany({
        where,
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          leadOwner: {
            select: { id: true, memberCode: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      return c.json({
        data: leads,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get leads error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /leads/:id - リード詳細取得
   */
  router.get('/:id', permissionMiddleware(['lead:read']), async (c) => {
    try {
      const { id } = c.req.param();

      const lead = await prisma.lead.findUnique({
        where: { id },
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          leadOwner: {
            select: { id: true, memberCode: true, name: true },
          },
          convertedOpportunity: {
            select: { opportunityNo: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
          actionLogs: {
            orderBy: { actionDate: 'desc' },
            take: 10,
          },
        },
      });

      if (!lead || lead.isDeleted) {
        return notFound(c, 'リードが見つかりません');
      }

      return success(c, lead);
    } catch (err) {
      console.error('Get lead error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /leads - リード作成
   */
  router.post('/', permissionMiddleware(['lead:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createLeadSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // リードコード重複チェック
      const existingLead = await prisma.lead.findUnique({
        where: { leadCode: data.leadCode },
      });

      if (existingLead) {
        return error(c, 'DUPLICATE', 'リードコードが既に存在します', 409);
      }

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode: data.accountCode },
      });

      if (!account || !account.isActive) {
        return error(c, 'INVALID_ACCOUNT', '取引先が見つかりません', 400);
      }

      // リードオーナー存在チェック（指定がある場合）
      if (data.leadOwnerId) {
        const member = await prisma.member.findUnique({
          where: { id: data.leadOwnerId },
        });
        if (!member || !member.isActive) {
          return error(c, 'INVALID_OWNER', 'リードオーナーが見つかりません', 400);
        }
      }

      // 作成
      const lead = await prisma.lead.create({
        data: {
          leadCode: data.leadCode,
          accountCode: data.accountCode,
          title: data.title,
          leadSource: data.leadSource,
          leadOwnerId: data.leadOwnerId,
          status: data.status,
          expectedAmount: data.expectedAmount,
          expectedStartDate: data.expectedStartDate ? new Date(data.expectedStartDate) : null,
          description: data.description,
          isDeleted: false,
          createdBy: user.sub,
          updatedBy: user.sub,
        },
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          leadOwner: {
            select: { id: true, memberCode: true, name: true },
          },
        },
      });

      return created(c, lead);
    } catch (err) {
      console.error('Create lead error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /leads/:id - リード更新
   */
  router.put('/:id', permissionMiddleware(['lead:update']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateLeadSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.lead.findUnique({
        where: { id },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, 'リードが見つかりません');
      }

      // 転換済みチェック
      if (existing.status === 'converted') {
        return error(c, 'ALREADY_CONVERTED', '転換済みのリードは更新できません', 400);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // リードオーナー存在チェック（変更がある場合）
      if (data.leadOwnerId) {
        const member = await prisma.member.findUnique({
          where: { id: data.leadOwnerId },
        });
        if (!member || !member.isActive) {
          return error(c, 'INVALID_OWNER', 'リードオーナーが見つかりません', 400);
        }
      }

      // 更新データ構築
      const updateData: any = {
        ...data,
        updatedBy: user.sub,
      };

      // 日付フィールドの変換
      if (data.expectedStartDate !== undefined) {
        updateData.expectedStartDate = data.expectedStartDate
          ? new Date(data.expectedStartDate)
          : null;
      }

      // 更新
      const lead = await prisma.lead.update({
        where: { id },
        data: updateData,
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          leadOwner: {
            select: { id: true, memberCode: true, name: true },
          },
        },
      });

      return success(c, lead);
    } catch (err) {
      console.error('Update lead error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /leads/:id - リード削除（論理削除）
   */
  router.delete('/:id', permissionMiddleware(['lead:delete']), async (c) => {
    try {
      const { id } = c.req.param();

      // 存在チェック
      const existing = await prisma.lead.findUnique({
        where: { id },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, 'リードが見つかりません');
      }

      // 転換済みチェック
      if (existing.status === 'converted') {
        return error(c, 'ALREADY_CONVERTED', '転換済みのリードは削除できません', 400);
      }

      const user = c.get('user');

      // 論理削除
      await prisma.lead.update({
        where: { id },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          updatedBy: user.sub,
        },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete lead error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /leads/:id/convert - 商談への転換
   */
  router.post('/:id/convert', permissionMiddleware(['lead:update', 'opportunity:create']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = convertLeadSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // リード存在チェック
      const lead = await prisma.lead.findUnique({
        where: { id },
        include: {
          account: true,
        },
      });

      if (!lead || lead.isDeleted) {
        return notFound(c, 'リードが見つかりません');
      }

      // 転換済みチェック
      if (lead.status === 'converted') {
        return error(c, 'ALREADY_CONVERTED', 'このリードは既に転換済みです', 400);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // 商談番号重複チェック
      const existingOpp = await prisma.opportunity.findUnique({
        where: { opportunityNo: data.opportunityNo },
      });

      if (existingOpp) {
        return error(c, 'DUPLICATE', '商談番号が既に存在します', 409);
      }

      // フェーズ存在チェック
      const phase = await prisma.opportunityPhase.findUnique({
        where: { code: data.phaseCode },
      });

      if (!phase || !phase.isActive) {
        return error(c, 'INVALID_PHASE', '指定されたフェーズが無効です', 400);
      }

      // トランザクションで商談作成とリード更新を実行
      const result = await prisma.$transaction(async (tx) => {
        // 商談作成
        const opportunity = await tx.opportunity.create({
          data: {
            opportunityNo: data.opportunityNo,
            accountCode: lead.accountCode,
            name: data.opportunityName,
            opportunityOwnerId: lead.leadOwnerId,
            phaseCode: data.phaseCode,
            probability: phase.probability,
            expectedAmount: data.expectedAmount ?? lead.expectedAmount,
            expectedCloseDate: data.expectedCloseDate ? new Date(data.expectedCloseDate) : null,
            description: lead.description,
            createdBy: user.sub,
            updatedBy: user.sub,
          },
        });

        // リード更新（転換済みステータスに変更）
        const updatedLead = await tx.lead.update({
          where: { id },
          data: {
            status: 'converted',
            convertedOpportunityNo: data.opportunityNo,
            updatedBy: user.sub,
          },
          include: {
            account: {
              select: { accountCode: true, name: true },
            },
            leadOwner: {
              select: { id: true, memberCode: true, name: true },
            },
          },
        });

        return {
          lead: updatedLead,
          opportunity,
        };
      });

      return success(c, {
        lead: result.lead,
        opportunity: {
          opportunityNo: result.opportunity.opportunityNo,
          name: result.opportunity.name,
        },
      });
    } catch (err) {
      console.error('Convert lead error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // アクションログ API
  // ===========================================

  /**
   * GET /leads/:id/action-logs - リードのアクションログ一覧取得
   */
  router.get('/:id/action-logs', permissionMiddleware(['lead:read', 'action-log:read']), async (c) => {
    const { id } = c.req.param();
    return getLeadActionLogs(c, prisma, id);
  });

  return router;
}
