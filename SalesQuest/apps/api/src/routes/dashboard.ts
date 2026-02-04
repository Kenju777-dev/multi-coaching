/**
 * ダッシュボードAPI ルーター
 *
 * /dashboard/summary - ダッシュボードサマリー
 * /dashboard/pipeline - パイプライン詳細
 * /dashboard/activities - 最近のアクティビティ
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  success,
  serverError,
} from '../utils/response.js';
import { authMiddleware, permissionMiddleware } from '../middleware/auth.js';

/**
 * 今月の年月を取得（YYYY-MM形式）
 */
function getCurrentYearMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Decimal型の値を数値に変換するヘルパー
 */
function toNumber(value: any): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  if (typeof value.toNumber === 'function') return value.toNumber();
  return Number(value) || 0;
}

/**
 * ダッシュボードルーターを作成
 */
export function createDashboardRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // サマリー API
  // ===========================================

  /**
   * GET /dashboard/summary - ダッシュボードサマリー取得
   *
   * レスポンス:
   * - salesTarget: 売上目標
   * - salesActual: 売上実績
   * - pipeline: フェーズ別パイプライン
   * - recentActivities: 直近のアクション
   * - kpis: KPI指標
   */
  router.get('/summary', permissionMiddleware(['dashboard:read']), async (c) => {
    try {
      const yearMonth = c.req.query('yearMonth') ?? getCurrentYearMonth();
      const sectorId = c.req.query('sectorId');

      // 1. 売上目標の取得
      const targetWhere: any = { yearMonth };
      if (sectorId) targetWhere.sectorId = sectorId;

      const salesTargets = await prisma.salesTarget.findMany({
        where: targetWhere,
        include: {
          sector: true,
        },
      });

      const totalTargetAmount = salesTargets.reduce(
        (sum, t) => sum + toNumber(t.targetAmount),
        0
      );
      const totalPlanAmount = salesTargets.reduce(
        (sum, t) => sum + toNumber(t.planAmount),
        0
      );

      // 2. 売上実績の取得（受注済み商談の月別売上）
      const revenueWhere: any = { yearMonth };

      const revenueAggregate = await prisma.opportunityMonthlyRevenue.aggregate({
        where: revenueWhere,
        _sum: {
          amount: true,
        },
      });

      const totalActualAmount = toNumber(revenueAggregate._sum?.amount);

      // 3. パイプライン集計
      const phases = await prisma.opportunityPhase.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
      });

      const pipelineWhere: any = {
        isClosed: false,
        isDeleted: false,
      };
      if (sectorId) pipelineWhere.sectorId = sectorId;

      const pipelineGroups = await prisma.opportunity.groupBy({
        by: ['phaseCode'],
        where: pipelineWhere,
        _count: {
          opportunityNo: true,
        },
        _sum: {
          expectedAmount: true,
        },
      });

      const pipeline = phases
        .filter((p) => !p.isClosed)
        .map((phase) => {
          const group = pipelineGroups.find((g) => g.phaseCode === phase.code);
          return {
            phaseCode: phase.code,
            phaseName: phase.name,
            probability: phase.probability,
            count: group?._count?.opportunityNo ?? 0,
            totalAmount: toNumber(group?._sum?.expectedAmount),
          };
        });

      // 4. KPI計算
      const totalOpportunities = await prisma.opportunity.count({
        where: {
          isDeleted: false,
          ...( sectorId ? { sectorId } : {} ),
        },
      });

      const wonOpportunities = await prisma.opportunity.count({
        where: {
          isDeleted: false,
          isClosed: true,
          phase: { isWon: true },
          ...( sectorId ? { sectorId } : {} ),
        },
      });

      const lostOpportunities = await prisma.opportunity.count({
        where: {
          isDeleted: false,
          isClosed: true,
          phase: { isLost: true },
          ...( sectorId ? { sectorId } : {} ),
        },
      });

      const closedOpportunities = wonOpportunities + lostOpportunities;
      const winRate = closedOpportunities > 0
        ? Math.round((wonOpportunities / closedOpportunities) * 100)
        : 0;

      const achievementRate = totalTargetAmount > 0
        ? Math.round((totalActualAmount / totalTargetAmount) * 100)
        : 0;

      // 5. 直近のアクション取得
      const recentActivities = await prisma.actionLog.findMany({
        take: 5,
        orderBy: { actionDate: 'desc' },
        include: {
          opportunity: {
            select: { name: true },
          },
          account: {
            select: { name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      return success(c, {
        yearMonth,
        salesTarget: {
          targetAmount: totalTargetAmount,
          planAmount: totalPlanAmount,
          bySection: salesTargets.map((t) => ({
            sectorId: t.sectorId,
            sectorName: t.sector?.name,
            targetAmount: toNumber(t.targetAmount),
            planAmount: toNumber(t.planAmount),
          })),
        },
        salesActual: {
          actualAmount: totalActualAmount,
          achievementRate,
        },
        pipeline,
        kpis: {
          totalOpportunities,
          wonOpportunities,
          lostOpportunities,
          winRate,
          pipelineTotal: pipeline.reduce((sum, p) => sum + p.totalAmount, 0),
          pipelineCount: pipeline.reduce((sum, p) => sum + p.count, 0),
        },
        recentActivities: recentActivities.map((a) => ({
          id: a.id,
          actionType: a.actionType,
          content: a.content,
          actionDate: a.actionDate,
          opportunityName: a.opportunity?.name,
          accountName: a.account?.name,
          createdBy: a.createdByUser?.displayName,
        })),
      });
    } catch (err) {
      console.error('Get dashboard summary error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // パイプライン月別 API
  // ===========================================

  /**
   * GET /dashboard/pipeline-monthly - 月別パイプライン取得
   *
   * FY = 10月〜翌9月（例: FY2026 = 2025年10月〜2026年9月）
   */
  router.get('/pipeline-monthly', permissionMiddleware(['dashboard:read']), async (c) => {
    try {
      const fiscalYearParam = c.req.query('fiscalYear');
      const sectorId = c.req.query('sectorId');

      // デフォルト: 現在のFY（10月始まり）
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const defaultFY = currentMonth >= 10 ? now.getFullYear() + 1 : now.getFullYear();
      const fiscalYear = fiscalYearParam ? parseInt(fiscalYearParam, 10) : defaultFY;

      // FY2026 = 2025-10 ~ 2026-09
      const startYear = fiscalYear - 1;
      const months: string[] = [];
      for (let m = 10; m <= 12; m++) {
        months.push(`${startYear}-${String(m).padStart(2, '0')}`);
      }
      for (let m = 1; m <= 9; m++) {
        months.push(`${fiscalYear}-${String(m).padStart(2, '0')}`);
      }

      // フェーズ一覧取得
      const phases = await prisma.opportunityPhase.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
      });

      // 商談フィルタ条件
      const oppWhere: any = {
        isDeleted: false,
      };
      if (sectorId) oppWhere.sectorId = sectorId;

      // 月別売上データのみで集計（OpportunityMonthlyRevenueテーブル参照）
      const monthlyRevenues = await prisma.opportunityMonthlyRevenue.findMany({
        where: {
          yearMonth: { in: months },
          opportunity: oppWhere,
        },
        select: {
          opportunityNo: true,
          yearMonth: true,
          amount: true,
          opportunity: {
            select: { phaseCode: true },
          },
        },
      });

      // 月別・フェーズ別集計
      const pipeline: Record<string, Record<string, { count: number; amount: number }>> = {};
      months.forEach((m) => {
        pipeline[m] = {};
      });

      // 商談ごとのカウント重複を防止（1商談1回だけカウント）
      const countedOpps = new Set<string>();

      monthlyRevenues.forEach((r) => {
        const ym = r.yearMonth;
        const phaseKey = String(r.opportunity.phaseCode);
        if (!pipeline[ym]) return;
        if (!pipeline[ym][phaseKey]) {
          pipeline[ym][phaseKey] = { count: 0, amount: 0 };
        }
        pipeline[ym][phaseKey].amount += toNumber(r.amount);

        // 各商談のカウントは最初の月でのみ1回計上
        const countKey = `${r.opportunityNo}:${phaseKey}`;
        if (!countedOpps.has(countKey)) {
          countedOpps.add(countKey);
          pipeline[ym][phaseKey].count += 1;
        }
      });

      // 売上目標・計画取得
      const salesTargets = await prisma.salesTarget.findMany({
        where: {
          yearMonth: { in: months },
          ...(sectorId ? { sectorId } : {}),
        },
      });

      const salesTargetByMonth: Record<string, number> = {};
      const salesPlanByMonth: Record<string, number> = {};
      months.forEach((m) => {
        salesTargetByMonth[m] = 0;
        salesPlanByMonth[m] = 0;
      });

      salesTargets.forEach((t) => {
        if (salesTargetByMonth[t.yearMonth] !== undefined) {
          salesTargetByMonth[t.yearMonth] += toNumber(t.targetAmount);
        }
        if (salesPlanByMonth[t.yearMonth] !== undefined) {
          salesPlanByMonth[t.yearMonth] += toNumber(t.planAmount);
        }
      });

      return success(c, {
        months,
        pipeline,
        salesTargets: salesTargetByMonth,
        salesPlans: salesPlanByMonth,
        phases: phases.map((p) => ({
          code: p.code,
          name: p.name,
          probability: p.probability,
        })),
      });
    } catch (err) {
      console.error('Get pipeline-monthly error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // パイプライン API
  // ===========================================

  /**
   * GET /dashboard/pipeline - パイプライン詳細取得
   *
   * フェーズごとの商談一覧を取得
   */
  router.get('/pipeline', permissionMiddleware(['dashboard:read']), async (c) => {
    try {
      const sectorId = c.req.query('sectorId');
      const ownerId = c.req.query('ownerId');

      // フェーズ一覧取得
      const phases = await prisma.opportunityPhase.findMany({
        where: { isActive: true, isClosed: false },
        orderBy: { displayOrder: 'asc' },
      });

      // 商談取得
      const where: any = {
        isClosed: false,
        isDeleted: false,
      };
      if (sectorId) where.sectorId = sectorId;
      if (ownerId) where.opportunityOwnerId = ownerId;

      const opportunities = await prisma.opportunity.findMany({
        where,
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          opportunityOwner: {
            select: { id: true, name: true },
          },
          phase: true,
        },
        orderBy: [
          { phaseCode: 'asc' },
          { expectedCloseDate: 'asc' },
        ],
      });

      // フェーズごとにグループ化
      const pipeline = phases.map((phase) => {
        const phaseOpportunities = opportunities.filter(
          (o) => o.phaseCode === phase.code
        );
        return {
          phaseCode: phase.code,
          phaseName: phase.name,
          probability: phase.probability,
          count: phaseOpportunities.length,
          totalAmount: phaseOpportunities.reduce(
            (sum, o) => sum + toNumber(o.expectedAmount),
            0
          ),
          weightedAmount: phaseOpportunities.reduce(
            (sum, o) =>
              sum + toNumber(o.expectedAmount) * ((phase.probability ?? 0) / 100),
            0
          ),
          opportunities: phaseOpportunities.map((o) => ({
            opportunityNo: o.opportunityNo,
            name: o.name,
            accountCode: o.accountCode,
            accountName: o.account?.name,
            expectedAmount: toNumber(o.expectedAmount),
            expectedCloseDate: o.expectedCloseDate,
            ownerName: o.opportunityOwner?.name,
          })),
        };
      });

      return success(c, pipeline);
    } catch (err) {
      console.error('Get pipeline error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // アクティビティ API
  // ===========================================

  /**
   * GET /dashboard/activities - 最近のアクティビティ取得
   */
  router.get('/activities', permissionMiddleware(['dashboard:read']), async (c) => {
    try {
      const limit = Math.min(parseInt(c.req.query('limit') ?? '20', 10), 100);
      const actionType = c.req.query('actionType');
      const accountCode = c.req.query('accountCode');
      const opportunityNo = c.req.query('opportunityNo');

      const where: any = {};
      if (actionType) where.actionType = actionType;
      if (accountCode) where.accountCode = accountCode;
      if (opportunityNo) where.opportunityNo = opportunityNo;

      const activities = await prisma.actionLog.findMany({
        where,
        take: limit,
        orderBy: { actionDate: 'desc' },
        include: {
          opportunity: {
            select: { opportunityNo: true, name: true },
          },
          account: {
            select: { accountCode: true, name: true },
          },
          project: {
            select: { projectNo: true, name: true },
          },
          lead: {
            select: { id: true, title: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      return success(c, activities.map((a) => ({
        id: a.id,
        actionType: a.actionType,
        content: a.content,
        actionDate: a.actionDate,
        createdAt: a.createdAt,
        opportunity: a.opportunity ? {
          opportunityNo: a.opportunity.opportunityNo,
          name: a.opportunity.name,
        } : null,
        account: a.account ? {
          accountCode: a.account.accountCode,
          name: a.account.name,
        } : null,
        project: a.project ? {
          projectNo: a.project.projectNo,
          name: a.project.name,
        } : null,
        lead: a.lead ? {
          id: a.lead.id,
          title: a.lead.title,
        } : null,
        createdBy: {
          id: a.createdByUser?.id,
          name: a.createdByUser?.displayName,
        },
      })));
    } catch (err) {
      console.error('Get activities error:', err);
      return serverError(c);
    }
  });

  return router;
}
