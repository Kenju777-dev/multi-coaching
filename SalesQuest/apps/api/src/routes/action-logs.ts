/**
 * アクションログAPI ルーター
 *
 * /action-logs - アクションログ CRUD
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createActionLogSchema,
  actionLogSearchSchema,
} from '../validators/action-logs.js';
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
 * アクションログ管理ルーターを作成
 */
export function createActionLogsRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // アクションログ API
  // ===========================================

  /**
   * GET /action-logs - アクションログ一覧取得
   */
  router.get('/', permissionMiddleware(['action-log:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = actionLogSearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const {
        leadId,
        opportunityNo,
        accountCode,
        projectNo,
        actionType,
        actionDateFrom,
        actionDateTo,
        createdBy,
        page,
        pageSize,
      } = parseResult.data;

      // 検索条件構築
      const where: any = {};
      if (leadId) {
        where.leadId = leadId;
      }
      if (opportunityNo) {
        where.opportunityNo = opportunityNo;
      }
      if (accountCode) {
        where.accountCode = accountCode;
      }
      if (projectNo) {
        where.projectNo = projectNo;
      }
      if (actionType) {
        where.actionType = actionType;
      }
      if (createdBy) {
        where.createdBy = createdBy;
      }
      if (actionDateFrom || actionDateTo) {
        where.actionDate = {};
        if (actionDateFrom) {
          where.actionDate.gte = new Date(actionDateFrom);
        }
        if (actionDateTo) {
          where.actionDate.lte = new Date(actionDateTo);
        }
      }

      // 総件数取得
      const totalCount = await prisma.actionLog.count({ where });

      // データ取得
      const actionLogs = await prisma.actionLog.findMany({
        where,
        include: {
          lead: {
            select: { id: true, leadCode: true, title: true },
          },
          opportunity: {
            select: { opportunityNo: true, name: true },
          },
          account: {
            select: { accountCode: true, name: true },
          },
          project: {
            select: { projectNo: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
        },
        orderBy: { actionDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      return c.json({
        data: actionLogs,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get action logs error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /action-logs/:id - アクションログ詳細取得
   */
  router.get('/:id', permissionMiddleware(['action-log:read']), async (c) => {
    try {
      const { id } = c.req.param();

      const actionLog = await prisma.actionLog.findUnique({
        where: { id },
        include: {
          lead: {
            select: { id: true, leadCode: true, title: true },
          },
          opportunity: {
            select: { opportunityNo: true, name: true },
          },
          account: {
            select: { accountCode: true, name: true },
          },
          project: {
            select: { projectNo: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      if (!actionLog) {
        return notFound(c, 'アクションログが見つかりません');
      }

      return success(c, actionLog);
    } catch (err) {
      console.error('Get action log error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /action-logs - アクションログ作成
   */
  router.post('/', permissionMiddleware(['action-log:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createActionLogSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // 関連エンティティの存在チェック
      if (data.leadId) {
        const lead = await prisma.lead.findUnique({
          where: { id: data.leadId },
        });
        if (!lead || lead.isDeleted) {
          return error(c, 'INVALID_LEAD', 'リードが見つかりません', 400);
        }
      }

      if (data.opportunityNo) {
        const opportunity = await prisma.opportunity.findUnique({
          where: { opportunityNo: data.opportunityNo },
        });
        if (!opportunity || opportunity.isDeleted) {
          return error(c, 'INVALID_OPPORTUNITY', '商談が見つかりません', 400);
        }
      }

      if (data.accountCode) {
        const account = await prisma.account.findUnique({
          where: { accountCode: data.accountCode },
        });
        if (!account || !account.isActive) {
          return error(c, 'INVALID_ACCOUNT', '取引先が見つかりません', 400);
        }
      }

      if (data.projectNo) {
        const project = await prisma.project.findUnique({
          where: { projectNo: data.projectNo },
        });
        if (!project || project.isDeleted) {
          return error(c, 'INVALID_PROJECT', '案件が見つかりません', 400);
        }
      }

      // 作成
      const actionLog = await prisma.actionLog.create({
        data: {
          leadId: data.leadId,
          opportunityNo: data.opportunityNo,
          accountCode: data.accountCode,
          projectNo: data.projectNo,
          actionType: data.actionType,
          content: data.content,
          nextAction: data.nextAction ?? null,
          actionDate: new Date(data.actionDate),
          createdBy: user.sub,
        },
        include: {
          lead: {
            select: { id: true, leadCode: true, title: true },
          },
          opportunity: {
            select: { opportunityNo: true, name: true },
          },
          account: {
            select: { accountCode: true, name: true },
          },
          project: {
            select: { projectNo: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      // 商談の最終アクション日時を更新
      if (data.opportunityNo) {
        const actionDateObj = new Date(data.actionDate);
        await prisma.opportunity.update({
          where: { opportunityNo: data.opportunityNo },
          data: {
            lastActionDate: actionDateObj,
            lastActionTime: actionDateObj,
          },
        });
      }

      return created(c, actionLog);
    } catch (err) {
      console.error('Create action log error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /action-logs/:id - アクションログ更新
   */
  router.put('/:id', permissionMiddleware(['action-log:create']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();

      const existing = await prisma.actionLog.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, 'アクションログが見つかりません');
      }

      const updateData: any = {};
      if (body.actionType !== undefined) updateData.actionType = body.actionType;
      if (body.content !== undefined) updateData.content = body.content;
      if (body.nextAction !== undefined) updateData.nextAction = body.nextAction;
      if (body.actionDate !== undefined) updateData.actionDate = new Date(body.actionDate);

      const actionLog = await prisma.actionLog.update({
        where: { id },
        data: updateData,
        include: {
          createdByUser: {
            select: { id: true, displayName: true },
          },
        },
      });

      return success(c, actionLog);
    } catch (err) {
      console.error('Update action log error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /action-logs/:id/attachments - 添付追加
   */
  router.post('/:id/attachments', permissionMiddleware(['action-log:create']), async (c) => {
    try {
      const { id } = c.req.param();
      const user = c.get('user');

      const existing = await prisma.actionLog.findUnique({ where: { id } });
      if (!existing) return notFound(c, 'アクションログが見つかりません');

      const body = await c.req.json();
      const { attachType, name, url: attachUrl } = body;

      if (!attachType || !name) {
        return validationError(c, [{ field: 'name', message: '名前は必須です' }]);
      }

      const attachment = await prisma.actionLogAttachment.create({
        data: {
          actionLogId: id,
          attachType: attachType ?? 'url',
          name,
          url: attachUrl ?? null,
          createdBy: user.sub,
        },
        include: {
          createdByUser: { select: { id: true, displayName: true } },
        },
      });

      return created(c, attachment);
    } catch (err) {
      console.error('Create attachment error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /action-logs/:id/attachments/:attachmentId - 添付削除
   */
  router.delete('/:id/attachments/:attachmentId', permissionMiddleware(['action-log:create']), async (c) => {
    try {
      const { attachmentId } = c.req.param();

      const existing = await prisma.actionLogAttachment.findUnique({ where: { id: attachmentId } });
      if (!existing) return notFound(c, '添付ファイルが見つかりません');

      await prisma.actionLogAttachment.delete({ where: { id: attachmentId } });
      return noContent(c);
    } catch (err) {
      console.error('Delete attachment error:', err);
      return serverError(c);
    }
  });

  return router;
}

/**
 * 取引先のアクションログ取得用ハンドラ
 * GET /accounts/:accountCode/action-logs
 */
export async function getAccountActionLogs(
  c: any,
  prisma: PrismaClient,
  accountCode: string
) {
  try {
    const query = c.req.query();
    const page = parseInt(query.page || '1', 10);
    const pageSize = Math.min(parseInt(query.pageSize || '20', 10), 100);

    // 取引先存在チェック
    const account = await prisma.account.findUnique({
      where: { accountCode },
    });

    if (!account || !account.isActive) {
      return notFound(c, '取引先が見つかりません');
    }

    const where = { accountCode };

    const totalCount = await prisma.actionLog.count({ where });

    const actionLogs = await prisma.actionLog.findMany({
      where,
      include: {
        createdByUser: {
          select: { id: true, displayName: true },
        },
      },
      orderBy: { actionDate: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return c.json({
      data: actionLogs,
      meta: {
        totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(totalCount / pageSize),
      },
    });
  } catch (err) {
    console.error('Get account action logs error:', err);
    return serverError(c);
  }
}

/**
 * リードのアクションログ取得用ハンドラ
 * GET /leads/:id/action-logs
 */
export async function getLeadActionLogs(
  c: any,
  prisma: PrismaClient,
  leadId: string
) {
  try {
    const query = c.req.query();
    const page = parseInt(query.page || '1', 10);
    const pageSize = Math.min(parseInt(query.pageSize || '20', 10), 100);

    // リード存在チェック
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
    });

    if (!lead || lead.isDeleted) {
      return notFound(c, 'リードが見つかりません');
    }

    const where = { leadId };

    const totalCount = await prisma.actionLog.count({ where });

    const actionLogs = await prisma.actionLog.findMany({
      where,
      include: {
        createdByUser: {
          select: { id: true, displayName: true },
        },
      },
      orderBy: { actionDate: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return c.json({
      data: actionLogs,
      meta: {
        totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(totalCount / pageSize),
      },
    });
  } catch (err) {
    console.error('Get lead action logs error:', err);
    return serverError(c);
  }
}

/**
 * 商談のアクションログ取得用ハンドラ
 * GET /opportunities/:opportunityNo/action-logs
 */
export async function getOpportunityActionLogs(
  c: any,
  prisma: PrismaClient,
  opportunityNo: string
) {
  try {
    const query = c.req.query();
    const page = parseInt(query.page || '1', 10);
    const pageSize = Math.min(parseInt(query.pageSize || '20', 10), 100);

    // 商談存在チェック
    const opportunity = await prisma.opportunity.findUnique({
      where: { opportunityNo },
    });

    if (!opportunity || opportunity.isDeleted) {
      return notFound(c, '商談が見つかりません');
    }

    const where = { opportunityNo };

    const totalCount = await prisma.actionLog.count({ where });

    const actionLogs = await prisma.actionLog.findMany({
      where,
      include: {
        createdByUser: {
          select: { id: true, displayName: true },
        },
        attachments: {
          include: {
            createdByUser: { select: { id: true, displayName: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { actionDate: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return c.json({
      data: actionLogs,
      meta: {
        totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(totalCount / pageSize),
      },
    });
  } catch (err) {
    console.error('Get opportunity action logs error:', err);
    return serverError(c);
  }
}

/**
 * 案件のアクションログ取得用ハンドラ
 * GET /projects/:projectNo/action-logs
 */
export async function getProjectActionLogs(
  c: any,
  prisma: PrismaClient,
  projectNo: string
) {
  try {
    const query = c.req.query();
    const page = parseInt(query.page || '1', 10);
    const pageSize = Math.min(parseInt(query.pageSize || '20', 10), 100);

    // 案件存在チェック
    const project = await prisma.project.findUnique({
      where: { projectNo },
    });

    if (!project || project.isDeleted) {
      return notFound(c, '案件が見つかりません');
    }

    const where = { projectNo };

    const totalCount = await prisma.actionLog.count({ where });

    const actionLogs = await prisma.actionLog.findMany({
      where,
      include: {
        createdByUser: {
          select: { id: true, displayName: true },
        },
      },
      orderBy: { actionDate: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return c.json({
      data: actionLogs,
      meta: {
        totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(totalCount / pageSize),
      },
    });
  } catch (err) {
    console.error('Get project action logs error:', err);
    return serverError(c);
  }
}
