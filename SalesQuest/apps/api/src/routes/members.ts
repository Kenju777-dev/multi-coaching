/**
 * メンバー管理API ルーター
 *
 * /members - メンバー CRUD
 * /members/:id/assignments - アサイン状況
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createMemberSchema,
  updateMemberSchema,
  memberSearchSchema,
} from '../validators/members.js';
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
 * メンバー管理ルーターを作成
 */
export function createMembersRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // メンバー API
  // ===========================================

  /**
   * GET /members - メンバー一覧取得
   */
  router.get('/', permissionMiddleware(['member:read']), async (c) => {
    try {
      const query = c.req.query();
      const parseResult = memberSearchSchema.safeParse(query);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const {
        name,
        memberCode,
        sectorId,
        classId,
        employmentType,
        employmentStatus,
        isActive,
        page,
        pageSize,
      } = parseResult.data;

      // 検索条件構築
      const where: any = {};
      if (name) {
        where.name = { contains: name };
      }
      if (memberCode) {
        where.memberCode = { contains: memberCode };
      }
      if (sectorId) {
        where.sectorId = sectorId;
      }
      if (classId) {
        where.classId = classId;
      }
      if (employmentType) {
        where.employmentType = employmentType;
      }
      if (employmentStatus) {
        where.employmentStatus = employmentStatus;
      }
      if (isActive !== undefined) {
        where.isActive = isActive;
      } else {
        // デフォルトは有効なメンバーのみ
        where.isActive = true;
      }

      // 総件数取得
      const totalCount = await prisma.member.count({ where });

      // データ取得
      const members = await prisma.member.findMany({
        where,
        include: {
          sector: true,
          class: true,
          user: {
            select: { id: true, displayName: true, email: true },
          },
        },
        orderBy: { memberCode: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });

      return c.json({
        data: members,
        meta: {
          totalCount,
          page,
          pageSize,
          totalPages: Math.ceil(totalCount / pageSize),
        },
      });
    } catch (err) {
      console.error('Get members error:', err);
      return serverError(c);
    }
  });

  /**
   * GET /members/:id - メンバー詳細取得
   */
  router.get('/:id', permissionMiddleware(['member:read']), async (c) => {
    try {
      const { id } = c.req.param();

      const member = await prisma.member.findUnique({
        where: { id },
        include: {
          sector: true,
          class: true,
          user: {
            select: { id: true, displayName: true, email: true },
          },
        },
      });

      if (!member || !member.isActive) {
        return notFound(c, 'メンバーが見つかりません');
      }

      return success(c, member);
    } catch (err) {
      console.error('Get member error:', err);
      return serverError(c);
    }
  });

  /**
   * POST /members - メンバー作成
   */
  router.post('/', permissionMiddleware(['member:create']), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createMemberSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const data = parseResult.data;

      // メンバーコード重複チェック
      const existing = await prisma.member.findUnique({
        where: { memberCode: data.memberCode },
      });

      if (existing) {
        return error(c, 'DUPLICATE', 'メンバーコードが既に存在します', 409);
      }

      // ユーザーID重複チェック（指定されている場合）
      if (data.userId) {
        const existingUser = await prisma.member.findUnique({
          where: { userId: data.userId },
        });
        if (existingUser) {
          return error(c, 'DUPLICATE', '指定されたユーザーは既に他のメンバーに紐付けられています', 409);
        }
      }

      // 日付変換
      const memberData: any = {
        ...data,
        joinDate: data.joinDate ? new Date(data.joinDate) : null,
        leaveDate: data.leaveDate ? new Date(data.leaveDate) : null,
      };

      // 作成
      const member = await prisma.member.create({
        data: memberData,
        include: {
          sector: true,
          class: true,
          user: {
            select: { id: true, displayName: true, email: true },
          },
        },
      });

      return created(c, member);
    } catch (err) {
      console.error('Create member error:', err);
      return serverError(c);
    }
  });

  /**
   * PUT /members/:id - メンバー更新
   */
  router.put('/:id', permissionMiddleware(['member:update']), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateMemberSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      // 存在チェック
      const existing = await prisma.member.findUnique({
        where: { id },
      });

      if (!existing || !existing.isActive) {
        return notFound(c, 'メンバーが見つかりません');
      }

      const data = parseResult.data;

      // ユーザーID重複チェック（変更される場合）
      if (data.userId && data.userId !== existing.userId) {
        const existingUser = await prisma.member.findUnique({
          where: { userId: data.userId },
        });
        if (existingUser && existingUser.id !== id) {
          return error(c, 'DUPLICATE', '指定されたユーザーは既に他のメンバーに紐付けられています', 409);
        }
      }

      // 日付変換
      const updateData: any = { ...data };
      if (data.joinDate !== undefined) {
        updateData.joinDate = data.joinDate ? new Date(data.joinDate) : null;
      }
      if (data.leaveDate !== undefined) {
        updateData.leaveDate = data.leaveDate ? new Date(data.leaveDate) : null;
      }

      // 更新
      const member = await prisma.member.update({
        where: { id },
        data: updateData,
        include: {
          sector: true,
          class: true,
          user: {
            select: { id: true, displayName: true, email: true },
          },
        },
      });

      return success(c, member);
    } catch (err) {
      console.error('Update member error:', err);
      return serverError(c);
    }
  });

  /**
   * DELETE /members/:id - メンバー削除（論理削除）
   */
  router.delete('/:id', permissionMiddleware(['member:delete']), async (c) => {
    try {
      const { id } = c.req.param();

      // 存在チェック
      const existing = await prisma.member.findUnique({
        where: { id },
      });

      if (!existing || !existing.isActive) {
        return notFound(c, 'メンバーが見つかりません');
      }

      // 論理削除
      await prisma.member.update({
        where: { id },
        data: {
          isActive: false,
        },
      });

      return noContent(c);
    } catch (err) {
      console.error('Delete member error:', err);
      return serverError(c);
    }
  });

  // ===========================================
  // アサイン状況 API
  // ===========================================

  /**
   * GET /members/:id/assignments - メンバーのアサイン状況取得
   */
  router.get('/:id/assignments', permissionMiddleware(['member:read']), async (c) => {
    try {
      const { id } = c.req.param();
      const query = c.req.query();

      // メンバー存在チェック
      const member = await prisma.member.findUnique({
        where: { id },
      });

      if (!member || !member.isActive) {
        return notFound(c, 'メンバーが見つかりません');
      }

      // 案件アサイン（ProjectLineItem）
      const projectAssignments = await prisma.projectLineItem.findMany({
        where: {
          memberId: id,
        },
        include: {
          project: {
            select: {
              projectNo: true,
              name: true,
              status: true,
              startDate: true,
              endDate: true,
              account: {
                select: {
                  accountCode: true,
                  name: true,
                },
              },
            },
          },
          sector: true,
          class: true,
          monthlyItems: {
            orderBy: { workingMonth: 'asc' },
          },
        },
        orderBy: [
          { startDate: 'desc' },
          { project: { projectNo: 'desc' } },
        ],
      });

      // 商談アサイン（OpportunityLineItem）
      const opportunityAssignments = await prisma.opportunityLineItem.findMany({
        where: {
          memberId: id,
        },
        include: {
          opportunity: {
            select: {
              opportunityNo: true,
              name: true,
              phaseCode: true,
              expectedCloseDate: true,
              isClosed: true,
              account: {
                select: {
                  accountCode: true,
                  name: true,
                },
              },
            },
          },
          sector: true,
          class: true,
          monthlyItems: {
            orderBy: { workingMonth: 'asc' },
          },
        },
        orderBy: [
          { startDate: 'desc' },
          { opportunity: { opportunityNo: 'desc' } },
        ],
      });

      return success(c, {
        memberId: id,
        memberCode: member.memberCode,
        memberName: member.name,
        projects: projectAssignments,
        opportunities: opportunityAssignments,
        summary: {
          totalProjects: projectAssignments.length,
          totalOpportunities: opportunityAssignments.length,
          activeProjects: projectAssignments.filter(
            (a) => a.project.status === 'in_progress'
          ).length,
          openOpportunities: opportunityAssignments.filter(
            (a) => !a.opportunity.isClosed
          ).length,
        },
      });
    } catch (err) {
      console.error('Get member assignments error:', err);
      return serverError(c);
    }
  });

  return router;
}
