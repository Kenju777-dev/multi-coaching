/**
 * 売上目標管理API ルーター
 *
 * /sales-targets - 売上目標 CRUD
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createSalesTargetSchema,
  updateSalesTargetSchema,
  salesTargetSearchSchema,
  salesTargetSummarySchema,
} from '../validators/sales-targets.js';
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
 * 売上目標管理ルーターを作成
 */
export function createSalesTargetsRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // 売上目標 API
  // ===========================================

  /**
   * GET /sales-targets/summary - 年度別目標サマリー
   * 注意: このルートは /sales-targets/:id より前に定義する必要がある
   */
  router.get('/summary', permissionMiddleware(['sales-target:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = salesTargetSummarySchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { fiscalYear } = parseResult.data;

      // 年度別・セクター別の集計
      const where: any = {};
      if (fiscalYear) {
        where.fiscalYear = fiscalYear;
      }

      // グループ化して集計
      const summary = await prisma.salesTarget.groupBy({
        by: ['fiscalYear', 'sectorId'],
        where,
        _sum: {
          targetAmount: true,
          planAmount: true,
        },
        orderBy: [
          { fiscalYear: 'desc' },
          { sectorId: 'asc' },
        ],
      });

      // セクター情報を取得
      const sectorIds = [...new Set(summary.map((s) => s.sectorId))];
      const sectors = await prisma.sector.findMany({
        where: { id: { in: sectorIds } },
        select: { id: true, code: true, name: true },
      });
      const sectorMap = new Map(sectors.map((s) => [s.id, s]));

      // 年度ごとに集約
      const fiscalYearMap = new Map<number, {
        fiscalYear: number;
        totalTargetAmount: number;
        totalPlanAmount: number;
        sectors: Array<{
          sectorId: string;
          sectorCode: string;
          sectorName: string;
          targetAmount: number;
          planAmount: number;
        }>;
      }>();

      for (const item of summary) {
        const sector = sectorMap.get(item.sectorId);
        const targetAmount = Number(item._sum.targetAmount ?? 0);
        const planAmount = Number(item._sum.planAmount ?? 0);

        if (!fiscalYearMap.has(item.fiscalYear)) {
          fiscalYearMap.set(item.fiscalYear, {
            fiscalYear: item.fiscalYear,
            totalTargetAmount: 0,
            totalPlanAmount: 0,
            sectors: [],
          });
        }

        const yearData = fiscalYearMap.get(item.fiscalYear)!;
        yearData.totalTargetAmount += targetAmount;
        yearData.totalPlanAmount += planAmount;
        yearData.sectors.push({
          sectorId: item.sectorId,
          sectorCode: sector?.code ?? '',
          sectorName: sector?.name ?? '',
          targetAmount,
          planAmount,
        });
      }

      const result = Array.from(fiscalYearMap.values()).sort(
        (a, b) => b.fiscalYear - a.fiscalYear
      );

      return success(c, result);
    } catch (err) {
      console.error('Get sales targets summary error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /sales-targets - 売上目標一覧取得
   */
  router.get('/', permissionMiddleware(['sales-target:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = salesTargetSearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const { fiscalYear, sectorId, yearMonth, page, pageSize } = parseResult.data;

      // 検索条件構築
      const where: any = {};
      if (fiscalYear) {
        where.fiscalYear = fiscalYear;
      }
      if (sectorId) {
        where.sectorId = sectorId;
      }
      if (yearMonth) {
        where.yearMonth = yearMonth;
      }

      // 総件数取得
      const totalCount = await prisma.salesTarget.count({ where });

      // データ取得
      const salesTargets = await prisma.salesTarget.findMany({
        where,
        include: {
          sector: {
            select: { id: true, code: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
        },
        orderBy: [
          { fiscalYear: 'desc' },
          { yearMonth: 'asc' },
          { sector: { displayOrder: 'asc' } },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      return c.json({
        data: salesTargets,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get sales targets error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /sales-targets/:id - 売上目標詳細取得
   */
  router.get('/:id', permissionMiddleware(['sales-target:read']), async (c) => {
    try {
      const { id } = c.req.param();

      const salesTarget = await prisma.salesTarget.findUnique({
        where: { id },
        include: {
          sector: {
            select: { id: true, code: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      if (!salesTarget) {
        return notFound(c, '売上目標が見つかりません');
      }

      return success(c, salesTarget);
    } catch (err) {
      console.error('Get sales target error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /sales-targets - 売上目標作成
   */
  router.post('/', permissionMiddleware(['sales-target:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createSalesTargetSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // セクター存在チェック
      const sector = await prisma.sector.findUnique({
        where: { id: data.sectorId },
      });

      if (!sector) {
        return notFound(c, '指定されたセクターが見つかりません');
      }

      // 重複チェック（年度・セクター・年月の組み合わせ）
      const existing = await prisma.salesTarget.findFirst({
        where: {
          fiscalYear: data.fiscalYear,
          sectorId: data.sectorId,
          yearMonth: data.yearMonth,
        },
      });

      if (existing) {
        return error(c, 'DUPLICATE', 'この年度・セクター・年月の売上目標は既に存在します', 409);
      }

      // 作成
      const salesTarget = await prisma.salesTarget.create({
        data: {
          ...data,
          createdBy: user.sub,
          updatedBy: user.sub,
        },
        include: {
          sector: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      return created(c, salesTarget);
    } catch (err) {
      console.error('Create sales target error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /sales-targets/:id - 売上目標更新
   */
  router.put('/:id', permissionMiddleware(['sales-target:update']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateSalesTargetSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.salesTarget.findUnique({
        where: { id },
      });

      if (!existing) {
        return notFound(c, '売上目標が見つかりません');
      }

      const data = parseResult.data;
      const user = c.get('user');

      // セクターIDが変更される場合、存在チェック
      if (data.sectorId && data.sectorId !== existing.sectorId) {
        const sector = await prisma.sector.findUnique({
          where: { id: data.sectorId },
        });

        if (!sector) {
          return notFound(c, '指定されたセクターが見つかりません');
        }
      }

      // 重複チェック（キー項目が変更される場合）
      const newFiscalYear = data.fiscalYear ?? existing.fiscalYear;
      const newSectorId = data.sectorId ?? existing.sectorId;
      const newYearMonth = data.yearMonth ?? existing.yearMonth;

      if (
        newFiscalYear !== existing.fiscalYear ||
        newSectorId !== existing.sectorId ||
        newYearMonth !== existing.yearMonth
      ) {
        const duplicate = await prisma.salesTarget.findFirst({
          where: {
            fiscalYear: newFiscalYear,
            sectorId: newSectorId,
            yearMonth: newYearMonth,
            NOT: { id },
          },
        });

        if (duplicate) {
          return error(c, 'DUPLICATE', 'この年度・セクター・年月の売上目標は既に存在します', 409);
        }
      }

      // 更新
      const salesTarget = await prisma.salesTarget.update({
        where: { id },
        data: {
          ...data,
          updatedBy: user.sub,
        },
        include: {
          sector: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      return success(c, salesTarget);
    } catch (err) {
      console.error('Update sales target error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /sales-targets/:id - 売上目標削除
   */
  router.delete('/:id', permissionMiddleware(['sales-target:delete']), async (c) => {
    try {
      const { id } = c.req.param();

      // 存在チェック
      const existing = await prisma.salesTarget.findUnique({
        where: { id },
      });

      if (!existing) {
        return notFound(c, '売上目標が見つかりません');
      }

      // 物理削除
      await prisma.salesTarget.delete({
        where: { id },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete sales target error:', err);
      return serverError(c);
    }
  });

  return router;
}
