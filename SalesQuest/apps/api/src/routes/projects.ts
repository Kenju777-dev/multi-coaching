/**
 * 案件管理API ルーター
 *
 * /projects - 案件 CRUD
 * /projects/:projectNo/line-items - アサイン明細
 * /projects/:projectNo/line-items/:lineNumber/monthly - 月次稼働
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createProjectSchema,
  updateProjectSchema,
  createProjectLineItemSchema,
  updateProjectLineItemSchema,
  projectSearchSchema,
} from '../validators/projects.js';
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
import { getProjectActionLogs } from './action-logs.js';

/**
 * 案件管理ルーターを作成
 */
export function createProjectsRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // 案件 API
  // ===========================================

  /**
   * GET /projects - 案件一覧取得
   */
  router.get('/', permissionMiddleware(['project:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = projectSearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const {
        name,
        projectNo,
        accountCode,
        sectorId,
        projectManagerId,
        status,
        isDeleted,
        page,
        pageSize,
      } = parseResult.data;

      // 検索条件構築
      const where: any = {};
      if (name) {
        where.name = { contains: name };
      }
      if (projectNo) {
        where.projectNo = { contains: projectNo };
      }
      if (accountCode) {
        where.accountCode = accountCode;
      }
      if (sectorId) {
        where.sectorId = sectorId;
      }
      if (projectManagerId) {
        where.projectManagerId = projectManagerId;
      }
      if (status) {
        where.status = status;
      }
      if (isDeleted !== undefined) {
        where.isDeleted = isDeleted;
      } else {
        // デフォルトは削除されていない案件のみ
        where.isDeleted = false;
      }

      // 総件数取得
      const totalCount = await prisma.project.count({ where });

      // データ取得
      const projects = await prisma.project.findMany({
        where,
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          projectManager: {
            select: { id: true, memberCode: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
        },
        orderBy: { projectNo: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      return c.json({
        data: projects,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get projects error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /projects/:projectNo - 案件詳細取得
   */
  router.get('/:projectNo', permissionMiddleware(['project:read']), async (c) => {
    try {
      const { projectNo } = c.req.param();

      const project = await prisma.project.findUnique({
        where: { projectNo },
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          projectManager: {
            select: { id: true, memberCode: true, name: true },
          },
          sourceOpportunity: {
            select: { opportunityNo: true, name: true },
          },
          previousProject: {
            select: { projectNo: true, name: true },
          },
          lineItems: {
            include: {
              member: {
                select: { id: true, memberCode: true, name: true },
              },
              sector: {
                select: { id: true, code: true, name: true },
              },
              class: {
                select: { id: true, code: true, name: true },
              },
              supervisor: {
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
        },
      });

      if (!project || project.isDeleted) {
        return notFound(c, '案件が見つかりません');
      }

      return success(c, project);
    } catch (err) {
      console.error('Get project error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /projects - 案件作成
   */
  router.post('/', permissionMiddleware(['project:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createProjectSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;
      const user = c.get('user');

      // 案件番号重複チェック
      const existing = await prisma.project.findUnique({
        where: { projectNo: data.projectNo },
      });

      if (existing) {
        return error(c, 'DUPLICATE', '案件番号が既に存在します', 409);
      }

      // 取引先存在チェック
      const account = await prisma.account.findUnique({
        where: { accountCode: data.accountCode },
      });

      if (!account || !account.isActive) {
        return error(c, 'INVALID_ACCOUNT', '指定された取引先が存在しません', 400);
      }

      // 日付変換
      const projectData: any = {
        ...data,
        isDeleted: false,
        createdBy: user.sub,
        updatedBy: user.sub,
      };

      if (data.startDate) {
        projectData.startDate = new Date(data.startDate);
      }
      if (data.endDate) {
        projectData.endDate = new Date(data.endDate);
      }

      // 作成
      const project = await prisma.project.create({
        data: projectData,
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          projectManager: {
            select: { id: true, memberCode: true, name: true },
          },
        },
      });

      return created(c, project);
    } catch (err) {
      console.error('Create project error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /projects/:projectNo - 案件更新
   */
  router.put('/:projectNo', permissionMiddleware(['project:update']), async (c) => {
    try {
      const { projectNo } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateProjectSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.project.findUnique({
        where: { projectNo },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, '案件が見つかりません');
      }

      const user = c.get('user');
      const data = parseResult.data;

      // 取引先変更時の存在チェック
      if (data.accountCode) {
        const account = await prisma.account.findUnique({
          where: { accountCode: data.accountCode },
        });
        if (!account || !account.isActive) {
          return error(c, 'INVALID_ACCOUNT', '指定された取引先が存在しません', 400);
        }
      }

      // 日付変換
      const updateData: any = {
        ...data,
        updatedBy: user.sub,
      };

      if (data.startDate !== undefined) {
        updateData.startDate = data.startDate ? new Date(data.startDate) : null;
      }
      if (data.endDate !== undefined) {
        updateData.endDate = data.endDate ? new Date(data.endDate) : null;
      }

      // 更新
      const project = await prisma.project.update({
        where: { projectNo },
        data: updateData,
        include: {
          account: {
            select: { accountCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          projectManager: {
            select: { id: true, memberCode: true, name: true },
          },
        },
      });

      return success(c, project);
    } catch (err) {
      console.error('Update project error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /projects/:projectNo - 案件削除（論理削除）
   */
  router.delete('/:projectNo', permissionMiddleware(['project:delete']), async (c) => {
    try {
      const { projectNo } = c.req.param();

      // 存在チェック
      const existing = await prisma.project.findUnique({
        where: { projectNo },
      });

      if (!existing || existing.isDeleted) {
        return notFound(c, '案件が見つかりません');
      }

      const user = c.get('user');

      // 論理削除
      await prisma.project.update({
        where: { projectNo },
        data: {
          isDeleted: true,
          deletedAt: new Date(),
          updatedBy: user.sub,
        },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete project error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // アサイン明細 API
  // ===========================================

  /**
   * GET /projects/:projectNo/line-items - アサイン明細一覧取得
   */
  router.get('/:projectNo/line-items', permissionMiddleware(['project:read']), async (c) => {
    try {
      const { projectNo } = c.req.param();

      // 案件存在チェック
      const project = await prisma.project.findUnique({
        where: { projectNo },
      });

      if (!project || project.isDeleted) {
        return notFound(c, '案件が見つかりません');
      }

      const lineItems = await prisma.projectLineItem.findMany({
        where: { projectNo },
        include: {
          member: {
            select: { id: true, memberCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          class: {
            select: { id: true, code: true, name: true },
          },
          supervisor: {
            select: { id: true, memberCode: true, name: true },
          },
          createdByUser: {
            select: { id: true, displayName: true },
          },
          updatedByUser: {
            select: { id: true, displayName: true },
          },
        },
        orderBy: { lineNumber: 'asc' },
      });

      return success(c, lineItems);
    } catch (err) {
      console.error('Get project line items error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /projects/:projectNo/line-items - アサイン明細追加
   */
  router.post('/:projectNo/line-items', permissionMiddleware(['project:create']), async (c) => {
    try {
      const { projectNo } = c.req.param();
      const body = await c.req.json();
      const parseResult = createProjectLineItemSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 案件存在チェック
      const project = await prisma.project.findUnique({
        where: { projectNo },
      });

      if (!project || project.isDeleted) {
        return notFound(c, '案件が見つかりません');
      }

      const data = parseResult.data;
      const user = c.get('user');

      // 明細番号重複チェック
      const existingLineItem = await prisma.projectLineItem.findUnique({
        where: {
          projectNo_lineNumber: {
            projectNo,
            lineNumber: data.lineNumber,
          },
        },
      });

      if (existingLineItem) {
        return error(c, 'DUPLICATE', '明細番号が既に存在します', 409);
      }

      // メンバー存在チェック
      const member = await prisma.member.findUnique({
        where: { id: data.memberId },
      });

      if (!member || !member.isActive) {
        return error(c, 'INVALID_MEMBER', '指定されたメンバーが存在しません', 400);
      }

      // 日付変換
      const lineItemData: any = {
        projectNo,
        ...data,
        memberName: data.memberName || member.name,
        createdBy: user.sub,
        updatedBy: user.sub,
      };

      if (data.startDate) {
        lineItemData.startDate = new Date(data.startDate);
      }
      if (data.endDate) {
        lineItemData.endDate = new Date(data.endDate);
      }

      // 作成
      const lineItem = await prisma.projectLineItem.create({
        data: lineItemData,
        include: {
          member: {
            select: { id: true, memberCode: true, name: true },
          },
          sector: {
            select: { id: true, code: true, name: true },
          },
          class: {
            select: { id: true, code: true, name: true },
          },
          supervisor: {
            select: { id: true, memberCode: true, name: true },
          },
        },
      });

      return created(c, lineItem);
    } catch (err) {
      console.error('Create project line item error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /projects/:projectNo/line-items/:lineNumber - アサイン明細更新
   */
  router.put(
    '/:projectNo/line-items/:lineNumber',
    permissionMiddleware(['project:update']),
    async (c) => {
      try {
        const { projectNo, lineNumber } = c.req.param();
        const lineNum = parseInt(lineNumber, 10);

        if (isNaN(lineNum)) {
          return error(c, 'INVALID_LINE_NUMBER', '明細番号が不正です', 400);
        }

        const body = await c.req.json();
        const parseResult = updateProjectLineItemSchema.safeParse(body);

        if (!parseResult.success) {
          const details = parseResult.error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          }));
          return validationError(c, details);
        }

        // 案件存在チェック
        const project = await prisma.project.findUnique({
          where: { projectNo },
        });

        if (!project || project.isDeleted) {
          return notFound(c, '案件が見つかりません');
        }

        // 明細存在チェック
        const existingLineItem = await prisma.projectLineItem.findUnique({
          where: {
            projectNo_lineNumber: {
              projectNo,
              lineNumber: lineNum,
            },
          },
        });

        if (!existingLineItem) {
          return notFound(c, 'アサイン明細が見つかりません');
        }

        const data = parseResult.data;
        const user = c.get('user');

        // メンバー変更時の存在チェック
        if (data.memberId) {
          const member = await prisma.member.findUnique({
            where: { id: data.memberId },
          });
          if (!member || !member.isActive) {
            return error(c, 'INVALID_MEMBER', '指定されたメンバーが存在しません', 400);
          }
        }

        // 日付変換
        const updateData: any = {
          ...data,
          updatedBy: user.sub,
        };

        if (data.startDate !== undefined) {
          updateData.startDate = data.startDate ? new Date(data.startDate) : null;
        }
        if (data.endDate !== undefined) {
          updateData.endDate = data.endDate ? new Date(data.endDate) : null;
        }

        // 更新
        const lineItem = await prisma.projectLineItem.update({
          where: {
            projectNo_lineNumber: {
              projectNo,
              lineNumber: lineNum,
            },
          },
          data: updateData,
          include: {
            member: {
              select: { id: true, memberCode: true, name: true },
            },
            sector: {
              select: { id: true, code: true, name: true },
            },
            class: {
              select: { id: true, code: true, name: true },
            },
            supervisor: {
              select: { id: true, memberCode: true, name: true },
            },
          },
        });

        return success(c, lineItem);
      } catch (err) {
        console.error('Update project line item error:', err);
        return serverError(c);
      }
    }
  );

  // ===========================================
  // 月次稼働 API
  // ===========================================

  /**
   * GET /projects/:projectNo/line-items/:lineNumber/monthly - 月次稼働一覧取得
   */
  router.get(
    '/:projectNo/line-items/:lineNumber/monthly',
    permissionMiddleware(['project:read']),
    async (c) => {
      try {
        const { projectNo, lineNumber } = c.req.param();
        const lineNum = parseInt(lineNumber, 10);

        if (isNaN(lineNum)) {
          return error(c, 'INVALID_LINE_NUMBER', '明細番号が不正です', 400);
        }

        // 案件存在チェック
        const project = await prisma.project.findUnique({
          where: { projectNo },
        });

        if (!project || project.isDeleted) {
          return notFound(c, '案件が見つかりません');
        }

        // 明細存在チェック
        const lineItem = await prisma.projectLineItem.findUnique({
          where: {
            projectNo_lineNumber: {
              projectNo,
              lineNumber: lineNum,
            },
          },
        });

        if (!lineItem) {
          return notFound(c, 'アサイン明細が見つかりません');
        }

        const monthlyItems = await prisma.projectLineItemMonthly.findMany({
          where: {
            projectNo,
            lineNumber: lineNum,
          },
          include: {
            createdByUser: {
              select: { id: true, displayName: true },
            },
            updatedByUser: {
              select: { id: true, displayName: true },
            },
          },
          orderBy: { workingMonth: 'asc' },
        });

        return success(c, monthlyItems);
      } catch (err) {
        console.error('Get monthly items error:', err);
        return serverError(c);
      }
    }
  );

  // ===========================================
  // アクションログ API
  // ===========================================

  /**
   * GET /projects/:projectNo/action-logs - 案件のアクションログ一覧取得
   */
  router.get('/:projectNo/action-logs', permissionMiddleware(['project:read', 'action-log:read']), async (c) => {
    const { projectNo } = c.req.param();
    return getProjectActionLogs(c, prisma, projectNo);
  });

  return router;
}
