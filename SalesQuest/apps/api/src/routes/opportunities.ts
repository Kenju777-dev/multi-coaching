/**
 * 商談管理API ルーター
 *
 * /opportunities - 商談 CRUD
 * /opportunities/:opportunityNo/line-items - 商談明細
 * /opportunities/:opportunityNo/contacts - 関連連絡先
 * /opportunities/:opportunityNo/phase-history - フェーズ履歴
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createOpportunitySchema,
  updateOpportunitySchema,
  changePhaseSchema,
  closeWonSchema,
  closeLostSchema,
  createLineItemSchema,
  updateLineItemSchema,
  opportunitySearchSchema,
} from '../validators/opportunities.js';
import { z } from 'zod';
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
import { createActionLogSchema } from '../validators/action-logs.js';

/** 2つの日付間の月リスト(YYYY-MM)を返す */
function getMonthsBetween(startDate: Date, endDate: Date): string[] {
  const months: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setDate(1);
  end.setDate(1);
  const current = new Date(start);
  while (current <= end) {
    const key = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
    months.push(key);
    current.setMonth(current.getMonth() + 1);
  }
  return months;
}
import { getOpportunityActionLogs } from './action-logs.js';

/**
 * 商談管理ルーターを作成
 */
export function createOpportunitiesRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // 商談 API
  // ===========================================

  /**
   * GET /opportunities - 商談一覧取得
   */
  router.get('/', permissionMiddleware(['opportunity:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = opportunitySearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const {
        name,
        accountCode,
        opportunityOwnerId,
        sectorId,
        phaseCode,
        isClosed,
        expectedCloseDateFrom,
        expectedCloseDateTo,
        page,
        pageSize,
      } = parseResult.data;

      // 検索条件構築
      const where: any = {
        isDeleted: false,
      };

      if (name) {
        where.name = { contains: name };
      }
      if (accountCode) {
        where.accountCode = { contains: accountCode };
      }
      if (opportunityOwnerId) {
        where.opportunityOwnerId = opportunityOwnerId;
      }
      if (sectorId) {
        where.sectorId = sectorId;
      }
      if (phaseCode !== undefined) {
        where.phaseCode = phaseCode;
      }
      if (isClosed !== undefined) {
        where.isClosed = isClosed;
      }
      if (expectedCloseDateFrom || expectedCloseDateTo) {
        where.expectedCloseDate = {};
        if (expectedCloseDateFrom) {
          where.expectedCloseDate.gte = new Date(expectedCloseDateFrom);
        }
        if (expectedCloseDateTo) {
          where.expectedCloseDate.lte = new Date(expectedCloseDateTo);
        }
      }

      // 総件数取得
      const totalCount = await prisma.opportunity.count({ where });

      // データ取得
      const opportunities = await prisma.opportunity.findMany({
        where,
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          opportunityOwner: {
            select: { id: true, memberCode: true, name: true },
          },
          phase: true,
          tier: true,
          dealType: true,
          contractType: true,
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
        data: opportunities,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get opportunities error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /opportunities/:opportunityNo - 商談詳細取得
   */
  router.get('/:opportunityNo', permissionMiddleware(['opportunity:read']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();

      const opportunity = await prisma.opportunity.findUnique({
        where: { opportunityNo },
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          opportunityOwner: {
            select: { id: true, memberCode: true, name: true },
          },
          phase: true,
          tier: true,
          dealType: true,
          contractType: true,
          endUser: {
            select: { accountCode: true, name: true },
          },
          lostReason: true,
          lineItems: {
            include: {
              sector: true,
              class: true,
              member: {
                select: { id: true, memberCode: true, name: true },
              },
            },
            orderBy: { lineNumber: 'asc' },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
          pm: {
            select: { id: true, memberCode: true, name: true },
          },
          teamMembers: {
            include: {
              member: { select: { id: true, memberCode: true, name: true } },
            },
          },
          contacts: {
            include: {
              contact: { select: { id: true, name: true, title: true, email: true } },
            },
          },
        },
      });

      if (!opportunity || opportunity.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      return success(c, opportunity);
    } catch (err) {
      console.error('Get opportunity error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities - 商談作成
   */
  router.post('/', permissionMiddleware(['opportunity:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createOpportunitySchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // 商談番号重複チェック
      const existing = await prisma.opportunity.findUnique({
        where: { opportunityNo: data.opportunityNo },
      });

      if (existing) {
        return error(c, 'DUPLICATE', '商談番号が既に存在します', 409);
      }

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode: data.accountCode },
      });

      if (!account || !account.isActive) {
        return error(c, 'INVALID_ACCOUNT', '取引先が見つかりません', 400);
      }

      // フェーズ存在チェック
      const phase = await prisma.opportunityPhase.findUnique({
        where: { code: data.phaseCode },
      });

      if (!phase || !phase.isActive) {
        return error(c, 'INVALID_PHASE', 'フェーズが見つかりません', 400);
      }

      // 日付変換
      const expectedCloseDate = data.expectedCloseDate ? new Date(data.expectedCloseDate) : null;
      const startDate = data.startDate ? new Date(data.startDate) : null;
      const endDate = data.endDate ? new Date(data.endDate) : null;

      // 作成
      const opportunity = await prisma.$transaction(async (tx) => {
        const opp = await tx.opportunity.create({
          data: {
            opportunityNo: data.opportunityNo,
            accountCode: data.accountCode,
            name: data.name,
            sectorId: data.sectorId,
            opportunityOwnerId: data.opportunityOwnerId,
            phaseCode: data.phaseCode,
            probability: data.probability ?? phase.probability,
            expectedAmount: data.expectedAmount,
            expectedCloseDate,
            actualAmount: data.actualAmount,
            startDate,
            endDate,
            tierId: data.tierId,
            dealTypeId: data.dealTypeId,
            contractTypeId: data.contractTypeId,
            endUserAccountCode: data.endUserAccountCode,
            description: data.description,
            createdBy: user.sub,
            updatedBy: user.sub,
          },
        });

        // フェーズ履歴を作成
        await tx.opportunityPhaseHistory.create({
          data: {
            opportunityNo: opp.opportunityNo,
            fromPhaseCode: null,
            toPhaseCode: data.phaseCode,
            reason: '新規作成',
            changedBy: user.sub,
          },
        });

        return opp;
      });

      return created(c, opportunity);
    } catch (err) {
      console.error('Create opportunity error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /opportunities/:opportunityNo - 商談更新
   */
  router.put('/:opportunityNo', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateOpportunitySchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      if (existing.isClosed) {
        return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談は更新できません', 400);
      }

      const user = c.get('user');
      const data = parseResult.data;

      // 日付変換
      const updateData: any = { ...data, updatedBy: user.sub };
      if (data.expectedCloseDate !== undefined) {
        updateData.expectedCloseDate = data.expectedCloseDate ? new Date(data.expectedCloseDate) : null;
      }
      if (data.startDate !== undefined) {
        updateData.startDate = data.startDate ? new Date(data.startDate) : null;
      }
      if (data.endDate !== undefined) {
        updateData.endDate = data.endDate ? new Date(data.endDate) : null;
      }

      // フェーズ変更がある場合は履歴を残す
      if (data.phaseCode !== undefined && data.phaseCode !== existing.phaseCode) {
        const phase = await prisma.opportunityPhase.findUnique({
          where: { code: data.phaseCode },
        });

        if (!phase || !phase.isActive) {
          return error(c, 'INVALID_PHASE', 'フェーズが見つかりません', 400);
        }

        updateData.probability = data.probability ?? phase.probability;
      }

      // 更新
      const opportunity = await prisma.$transaction(async (tx) => {
        // フェーズ変更がある場合は履歴を作成
        if (data.phaseCode !== undefined && data.phaseCode !== existing.phaseCode) {
          await tx.opportunityPhaseHistory.create({
            data: {
              opportunityNo,
              fromPhaseCode: existing.phaseCode,
              toPhaseCode: data.phaseCode,
              reason: null,
              changedBy: user.sub,
            },
          });
        }

        return tx.opportunity.update({
          where: { opportunityNo },
          data: updateData,
        });
      });

      return success(c, opportunity);
    } catch (err) {
      console.error('Update opportunity error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /opportunities/:opportunityNo - 商談削除（論理削除）
   */
  router.delete('/:opportunityNo', permissionMiddleware(['opportunity:delete']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();

      // 存在チェック
      const existing = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      const user = c.get('user');

      // 論理削除
      await prisma.opportunity.update({
        where: { opportunityNo },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          updatedBy: user.sub,
        },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete opportunity error:', err);
      return serverError(c);
    }
  });

  /**
   * PATCH /opportunities/:opportunityNo/phase - フェーズ変更
   */
  router.patch('/:opportunityNo/phase', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const parseResult = changePhaseSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      if (existing.isClosed) {
        return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談のフェーズは変更できません', 400);
      }

      const { phaseCode, reason } = parseResult.data;

      // フェーズ存在チェック
      const phase = await prisma.opportunityPhase.findUnique({
        where: { code: phaseCode },
      });

      if (!phase || !phase.isActive) {
        return error(c, 'INVALID_PHASE', 'フェーズが見つかりません', 400);
      }

      const user = c.get('user');

      // 更新
      const opportunity = await prisma.$transaction(async (tx) => {
        // フェーズ履歴を作成
        await tx.opportunityPhaseHistory.create({
          data: {
            opportunityNo,
            fromPhaseCode: existing.phaseCode,
            toPhaseCode: phaseCode,
            reason,
            changedBy: user.sub,
          },
        });

        return tx.opportunity.update({
          where: { opportunityNo },
          data: {
            phaseCode,
            probability: phase.probability,
            updatedBy: user.sub,
          },
        });
      });

      return success(c, opportunity);
    } catch (err) {
      console.error('Change phase error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/close-won - 受注クローズ
   */
  router.post('/:opportunityNo/close-won', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const parseResult = closeWonSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      if (existing.isClosed) {
        return error(c, 'ALREADY_CLOSED', '既にクローズされています', 400);
      }

      const { actualAmount, startDate, endDate } = parseResult.data;

      // 受注フェーズを取得
      const wonPhase = await prisma.opportunityPhase.findFirst({
        where: { isWon: true, isActive: true },
      });

      if (!wonPhase) {
        return error(c, 'NO_WON_PHASE', '受注フェーズが設定されていません', 500);
      }

      const user = c.get('user');

      // 更新
      const opportunity = await prisma.$transaction(async (tx) => {
        // フェーズ履歴を作成
        await tx.opportunityPhaseHistory.create({
          data: {
            opportunityNo,
            fromPhaseCode: existing.phaseCode,
            toPhaseCode: wonPhase.code,
            reason: '受注',
            changedBy: user.sub,
          },
        });

        return tx.opportunity.update({
          where: { opportunityNo },
          data: {
            phaseCode: wonPhase.code,
            probability: 100,
            actualAmount,
            startDate: startDate ? new Date(startDate) : null,
            endDate: endDate ? new Date(endDate) : null,
            isClosed: true,
            closedAt: new Date(),
            updatedBy: user.sub,
          },
        });
      });

      return success(c, opportunity);
    } catch (err) {
      console.error('Close won error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/close-lost - 失注クローズ
   */
  router.post('/:opportunityNo/close-lost', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const parseResult = closeLostSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      if (existing.isClosed) {
        return error(c, 'ALREADY_CLOSED', '既にクローズされています', 400);
      }

      const { lostReasonId, lostReasonDetail } = parseResult.data;

      // 失注理由存在チェック
      const lostReason = await prisma.lostReason.findUnique({
        where: { id: lostReasonId },
      });

      if (!lostReason || !lostReason.isActive) {
        return error(c, 'INVALID_LOST_REASON', '失注理由が見つかりません', 400);
      }

      // 失注フェーズを取得
      const lostPhase = await prisma.opportunityPhase.findFirst({
        where: { isLost: true, isActive: true },
      });

      if (!lostPhase) {
        return error(c, 'NO_LOST_PHASE', '失注フェーズが設定されていません', 500);
      }

      const user = c.get('user');

      // 更新
      const opportunity = await prisma.$transaction(async (tx) => {
        // フェーズ履歴を作成
        await tx.opportunityPhaseHistory.create({
          data: {
            opportunityNo,
            fromPhaseCode: existing.phaseCode,
            toPhaseCode: lostPhase.code,
            reason: '失注',
            changedBy: user.sub,
          },
        });

        return tx.opportunity.update({
          where: { opportunityNo },
          data: {
            phaseCode: lostPhase.code,
            probability: 0,
            lostReasonId,
            lostReasonDetail,
            lostPhase: existing.phaseCode,
            isClosed: true,
            closedAt: new Date(),
            updatedBy: user.sub,
          },
        });
      });

      return success(c, opportunity);
    } catch (err) {
      console.error('Close lost error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // 商談明細 API
  // ===========================================

  /**
   * GET /opportunities/:opportunityNo/line-items - 商談明細一覧取得
   */
  router.get('/:opportunityNo/line-items', permissionMiddleware(['opportunity:read']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();

      // 商談存在チェック
      const opportunity = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!opportunity || opportunity.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      const lineItems = await prisma.opportunityLineItem.findMany({
        where: { opportunityNo },
        include: {
          sector: true,
          class: true,
          member: {
            select: { id: true, memberCode: true, name: true },
          },
        },
        orderBy: { lineNumber: 'asc' },
      });

      return success(c, lineItems);
    } catch (err) {
      console.error('Get line items error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/line-items - 商談明細追加
   */
  router.post('/:opportunityNo/line-items', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const parseResult = createLineItemSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 商談存在チェック
      const opportunity = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!opportunity || opportunity.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      if (opportunity.isClosed) {
        return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談には明細を追加できません', 400);
      }

      const data = parseResult.data;

      // 行番号重複チェック
      const existingLine = await prisma.opportunityLineItem.findUnique({
        where: {
          opportunityNo_lineNumber: {
            opportunityNo,
            lineNumber: data.lineNumber,
          },
        },
      });

      if (existingLine) {
        return error(c, 'DUPLICATE', '行番号が既に存在します', 409);
      }

      // 日付変換
      const startDate = data.startDate ? new Date(data.startDate) : null;
      const endDate = data.endDate ? new Date(data.endDate) : null;

      // 作成
      const lineItem = await prisma.opportunityLineItem.create({
        data: {
          opportunityNo,
          lineNumber: data.lineNumber,
          sectorId: data.sectorId,
          classId: data.classId,
          memberId: data.memberId,
          memberName: data.memberName,
          quantity: data.quantity,
          targetPrice: data.targetPrice,
          rr: data.rr,
          monthlyPrice: data.monthlyPrice,
          discount: data.discount,
          calcFlag: data.calcFlag,
          defaultUtilization: data.defaultUtilization,
          startDate,
          endDate,
          remarks: data.remarks,
        },
      });

      return created(c, lineItem);
    } catch (err) {
      console.error('Create line item error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /opportunities/:opportunityNo/line-items/:lineNumber - 商談明細更新
   */
  router.put('/:opportunityNo/line-items/:lineNumber', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const lineNumber = parseInt(c.req.param('lineNumber'), 10);
      const body = await c.req.json();
      const parseResult = updateLineItemSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');
      if (opportunity.isClosed) return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談は編集できません', 400);

      const existing = await prisma.opportunityLineItem.findUnique({
        where: { opportunityNo_lineNumber: { opportunityNo, lineNumber } },
      });
      if (!existing) return notFound(c, '明細が見つかりません');

      const data = parseResult.data;
      const updateData: Record<string, any> = { ...data };
      if (data.startDate !== undefined) updateData.startDate = data.startDate ? new Date(data.startDate) : null;
      if (data.endDate !== undefined) updateData.endDate = data.endDate ? new Date(data.endDate) : null;

      const updated = await prisma.opportunityLineItem.update({
        where: { opportunityNo_lineNumber: { opportunityNo, lineNumber } },
        data: updateData,
        include: { sector: true, class: true, member: { select: { id: true, memberCode: true, name: true } } },
      });

      return success(c, updated);
    } catch (err) {
      console.error('Update line item error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /opportunities/:opportunityNo/line-items/:lineNumber - 商談明細削除
   */
  router.delete('/:opportunityNo/line-items/:lineNumber', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const lineNumber = parseInt(c.req.param('lineNumber'), 10);

      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');
      if (opportunity.isClosed) return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談は編集できません', 400);

      const existing = await prisma.opportunityLineItem.findUnique({
        where: { opportunityNo_lineNumber: { opportunityNo, lineNumber } },
      });
      if (!existing) return notFound(c, '明細が見つかりません');

      // 関連する月次データを先に削除
      await prisma.opportunityLineItemMonthly.deleteMany({
        where: { opportunityNo, lineNumber },
      });
      await prisma.opportunityLineItem.delete({
        where: { opportunityNo_lineNumber: { opportunityNo, lineNumber } },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete line item error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/line-items/batch-delete - 商談明細一括削除
   */
  router.post('/:opportunityNo/line-items/batch-delete', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const schema = z.object({ lineNumbers: z.array(z.number().int().min(1)).min(1) });
      const parseResult = schema.safeParse(body);

      if (!parseResult.success) {
        return validationError(c, parseResult.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message })));
      }

      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');
      if (opportunity.isClosed) return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談は編集できません', 400);

      const { lineNumbers } = parseResult.data;

      await prisma.$transaction(async (tx) => {
        await tx.opportunityLineItemMonthly.deleteMany({
          where: { opportunityNo, lineNumber: { in: lineNumbers } },
        });
        await tx.opportunityLineItem.deleteMany({
          where: { opportunityNo, lineNumber: { in: lineNumbers } },
        });
      });

      return success(c, { deleted: lineNumbers.length });
    } catch (err) {
      console.error('Batch delete line items error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // 商談連絡先 API
  // ===========================================

  /**
   * GET /opportunities/:opportunityNo/contacts - 関連連絡先一覧取得
   */
  router.get('/:opportunityNo/contacts', permissionMiddleware(['opportunity:read']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();

      // 商談存在チェック
      const opportunity = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!opportunity || opportunity.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      const opportunityContacts = await prisma.opportunityContact.findMany({
        where: { opportunityNo },
        include: {
          contact: {
            include: {
              organization: true,
            },
          },
        },
      });

      const contacts = opportunityContacts.map((oc) => oc.contact);

      return success(c, contacts);
    } catch (err) {
      console.error('Get opportunity contacts error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/contacts - 商談担当者追加
   */
  router.post('/:opportunityNo/contacts', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const { contactId } = body;

      if (!contactId) {
        return validationError(c, [{ field: 'contactId', message: '連絡先IDは必須です' }]);
      }

      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');

      const contact = await prisma.contact.findUnique({ where: { id: contactId } });
      if (!contact || !contact.isActive) return notFound(c, '連絡先が見つかりません');

      const existing = await prisma.opportunityContact.findUnique({
        where: { opportunityNo_contactId: { opportunityNo, contactId } },
      });
      if (existing) {
        return error(c, 'ALREADY_EXISTS', 'この連絡先は既に追加されています', 400);
      }

      const result = await prisma.opportunityContact.create({
        data: { opportunityNo, contactId },
        include: {
          contact: { select: { id: true, name: true, title: true, email: true } },
        },
      });

      return created(c, result);
    } catch (err) {
      console.error('Add opportunity contact error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /opportunities/:opportunityNo/contacts/:contactId - 商談担当者削除
   */
  router.delete('/:opportunityNo/contacts/:contactId', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo, contactId } = c.req.param();

      const existing = await prisma.opportunityContact.findUnique({
        where: { opportunityNo_contactId: { opportunityNo, contactId } },
      });
      if (!existing) return notFound(c, '商談担当者が見つかりません');

      await prisma.opportunityContact.delete({
        where: { opportunityNo_contactId: { opportunityNo, contactId } },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete opportunity contact error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // 提案チームメンバー API
  // ===========================================

  /**
   * GET /opportunities/:opportunityNo/team-members - チームメンバー一覧
   */
  router.get('/:opportunityNo/team-members', permissionMiddleware(['opportunity:read']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();

      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');

      const teamMembers = await prisma.opportunityTeamMember.findMany({
        where: { opportunityNo },
        include: {
          member: { select: { id: true, memberCode: true, name: true } },
        },
      });

      return success(c, teamMembers);
    } catch (err) {
      console.error('Get team members error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/team-members - チームメンバー追加
   */
  router.post('/:opportunityNo/team-members', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const { memberId } = body;

      if (!memberId) {
        return validationError(c, [{ field: 'memberId', message: 'メンバーIDは必須です' }]);
      }

      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');

      const member = await prisma.member.findUnique({ where: { id: memberId } });
      if (!member || !member.isActive) return notFound(c, 'メンバーが見つかりません');

      const existing = await prisma.opportunityTeamMember.findUnique({
        where: { opportunityNo_memberId: { opportunityNo, memberId } },
      });
      if (existing) {
        return error(c, 'ALREADY_EXISTS', 'このメンバーは既にチームに追加されています', 400);
      }

      const result = await prisma.opportunityTeamMember.create({
        data: { opportunityNo, memberId },
        include: {
          member: { select: { id: true, memberCode: true, name: true } },
        },
      });

      return created(c, result);
    } catch (err) {
      console.error('Add team member error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /opportunities/:opportunityNo/team-members/:memberId - チームメンバー削除
   */
  router.delete('/:opportunityNo/team-members/:memberId', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo, memberId } = c.req.param();

      const existing = await prisma.opportunityTeamMember.findUnique({
        where: { opportunityNo_memberId: { opportunityNo, memberId } },
      });
      if (!existing) return notFound(c, 'チームメンバーが見つかりません');

      await prisma.opportunityTeamMember.delete({
        where: { opportunityNo_memberId: { opportunityNo, memberId } },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete team member error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // フェーズ履歴 API
  // ===========================================

  /**
   * GET /opportunities/:opportunityNo/phase-history - フェーズ履歴一覧取得
   */
  router.get('/:opportunityNo/phase-history', permissionMiddleware(['opportunity:read']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();

      // 商談存在チェック
      const opportunity = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });

      if (!opportunity || opportunity.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      const phaseHistories = await prisma.opportunityPhaseHistory.findMany({
        where: { opportunityNo },
        include: {
          fromPhase: true,
          toPhase: true,
          changedByUser: {
            select: { id: true, displayName: true },
          },
        },
        orderBy: { changedAt: 'desc' },
      });

      return success(c, phaseHistories);
    } catch (err) {
      console.error('Get phase history error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // 月別売上 API
  // ===========================================

  /**
   * GET /opportunities/:opportunityNo/monthly-revenues - 月別売上一覧
   */
  router.get('/:opportunityNo/monthly-revenues', permissionMiddleware(['opportunity:read']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');

      const revenues = await prisma.opportunityMonthlyRevenue.findMany({
        where: { opportunityNo },
        orderBy: { yearMonth: 'asc' },
      });
      return success(c, revenues);
    } catch (err) {
      console.error('Get monthly revenues error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /opportunities/:opportunityNo/monthly-revenues - 月別売上一括更新
   */
  router.put('/:opportunityNo/monthly-revenues', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const { batchUpsertMonthlyRevenuesSchema } = await import('../validators/opportunities.js');
      const parseResult = batchUpsertMonthlyRevenuesSchema.safeParse(body);

      if (!parseResult.success) {
        return validationError(c, parseResult.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message })));
      }

      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');
      if (opportunity.isClosed) return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談は編集できません', 400);

      const { revenues } = parseResult.data;

      await prisma.$transaction(async (tx) => {
        for (const rev of revenues) {
          await tx.opportunityMonthlyRevenue.upsert({
            where: { opportunityNo_yearMonth: { opportunityNo, yearMonth: rev.yearMonth } },
            create: { opportunityNo, yearMonth: rev.yearMonth, amount: rev.amount },
            update: { amount: rev.amount },
          });
        }
      });

      const updated = await prisma.opportunityMonthlyRevenue.findMany({
        where: { opportunityNo },
        orderBy: { yearMonth: 'asc' },
      });
      return success(c, updated);
    } catch (err) {
      console.error('Upsert monthly revenues error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/monthly-revenues/distribute - 均等分配
   */
  router.post('/:opportunityNo/monthly-revenues/distribute', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');
      if (opportunity.isClosed) return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談は編集できません', 400);

      const amount = Number(opportunity.actualAmount ?? opportunity.expectedAmount ?? 0);
      if (amount <= 0) return error(c, 'NO_AMOUNT', '受注金額が設定されていません', 400);
      if (!opportunity.startDate || !opportunity.endDate) return error(c, 'NO_DATES', '契約開始日・終了日が設定されていません', 400);

      const months = getMonthsBetween(opportunity.startDate, opportunity.endDate);
      if (months.length === 0) return error(c, 'INVALID_PERIOD', '契約期間が不正です', 400);

      const perMonth = Math.floor(amount / months.length);
      const remainder = amount - perMonth * months.length;

      await prisma.$transaction(async (tx) => {
        await tx.opportunityMonthlyRevenue.deleteMany({ where: { opportunityNo } });
        await tx.opportunityMonthlyRevenue.createMany({
          data: months.map((yearMonth, idx) => ({
            opportunityNo,
            yearMonth,
            amount: idx === months.length - 1 ? perMonth + remainder : perMonth,
          })),
        });
      });

      const result = await prisma.opportunityMonthlyRevenue.findMany({
        where: { opportunityNo },
        orderBy: { yearMonth: 'asc' },
      });
      return success(c, result);
    } catch (err) {
      console.error('Distribute revenues error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /opportunities/:opportunityNo/monthly-revenues/pull-from-line-items - 明細から反映
   */
  router.post('/:opportunityNo/monthly-revenues/pull-from-line-items', permissionMiddleware(['opportunity:update']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const opportunity = await prisma.opportunity.findUnique({ where: { opportunityNo } });
      if (!opportunity || opportunity.isDeleted) return notFound(c, '商談が見つかりません');
      if (opportunity.isClosed) return error(c, 'ALREADY_CLOSED', 'クローズ済みの商談は編集できません', 400);

      const lineItems = await prisma.opportunityLineItem.findMany({
        where: { opportunityNo },
        include: { monthlyItems: true },
      });

      if (lineItems.length === 0) return error(c, 'NO_LINE_ITEMS', '明細がありません', 400);

      const monthlyTotals: Record<string, number> = {};

      for (const item of lineItems) {
        if (!item.startDate || !item.endDate) continue;
        const months = getMonthsBetween(item.startDate, item.endDate);
        const monthlyPrice = Number(item.monthlyPrice ?? 0);
        const discount = Number(item.discount ?? 0);
        const quantity = item.quantity ?? 1;
        const defaultUtil = Number(item.defaultUtilization ?? 100);

        for (const monthKey of months) {
          const monthlyItem = item.monthlyItems.find((m) => m.workingMonth === monthKey);
          const utilRate = monthlyItem ? Number(monthlyItem.utilizationRate ?? defaultUtil) : defaultUtil;
          const amt = Math.round((monthlyPrice - discount) * (utilRate / 100) * quantity);
          monthlyTotals[monthKey] = (monthlyTotals[monthKey] ?? 0) + amt;
        }
      }

      if (Object.keys(monthlyTotals).length === 0) return error(c, 'NO_PERIOD', '明細に期間が設定されていません', 400);

      await prisma.$transaction(async (tx) => {
        await tx.opportunityMonthlyRevenue.deleteMany({ where: { opportunityNo } });
        await tx.opportunityMonthlyRevenue.createMany({
          data: Object.entries(monthlyTotals).map(([yearMonth, amount]) => ({
            opportunityNo,
            yearMonth,
            amount,
          })),
        });
      });

      const result = await prisma.opportunityMonthlyRevenue.findMany({
        where: { opportunityNo },
        orderBy: { yearMonth: 'asc' },
      });
      return success(c, result);
    } catch (err) {
      console.error('Pull from line items error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // アクションログ API
  // ===========================================

  /**
   * GET /opportunities/:opportunityNo/action-logs - 商談のアクションログ一覧取得
   */
  router.get('/:opportunityNo/action-logs', permissionMiddleware(['opportunity:read', 'action-log:read']), async (c) => {
    const { opportunityNo } = c.req.param();
    return getOpportunityActionLogs(c, prisma, opportunityNo);
  });

  /**
   * POST /opportunities/:opportunityNo/action-logs - 商談のアクションログ作成
   */
  router.post('/:opportunityNo/action-logs', permissionMiddleware(['opportunity:read', 'action-log:create']), async (c) => {
    try {
      const { opportunityNo } = c.req.param();
      const body = await c.req.json();
      const user = c.get('user');

      // opportunityNoをボディに注入
      const payload = { ...body, opportunityNo };
      const parseResult = createActionLogSchema.safeParse(payload);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e: any) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;

      // 商談存在チェック
      const opportunity = await prisma.opportunity.findUnique({
        where: { opportunityNo },
      });
      if (!opportunity || opportunity.isDeleted) {
        return notFound(c, '商談が見つかりません');
      }

      // 作成
      const actionLog = await prisma.actionLog.create({
        data: {
          opportunityNo: data.opportunityNo,
          accountCode: data.accountCode,
          leadId: data.leadId,
          projectNo: data.projectNo,
          actionType: data.actionType,
          content: data.content,
          nextAction: data.nextAction ?? null,
          actionDate: new Date(data.actionDate),
          createdBy: user.sub,
        },
        include: {
          createdByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      // 商談の最終アクション日時を更新
      const actionDateObj = new Date(data.actionDate);
      await prisma.opportunity.update({
        where: { opportunityNo },
        data: {
          lastActionDate: actionDateObj,
          lastActionTime: actionDateObj,
        },
      });

      return created(c, actionLog);
    } catch (err) {
      console.error('Create opportunity action log error:', err);
      return serverError(c);
    }
  });

  return router;
}
