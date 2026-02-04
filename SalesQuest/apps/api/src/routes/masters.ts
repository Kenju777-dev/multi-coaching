/**
 * マスタ管理API ルーター
 *
 * /sectors - セクター
 * /classes - クラス
 * /opportunity-phases - 商談フェーズ
 * /tiers - Tier
 * /deal-types - 商談タイプ
 * /contract-types - 契約形態
 * /lost-reasons - 失注理由
 */

import { Hono } from 'hono';
import type { PrismaClient } from '@prisma/client';
import {
  createSectorSchema,
  updateSectorSchema,
  createClassSchema,
  updateClassSchema,
  createOpportunityPhaseSchema,
  updateOpportunityPhaseSchema,
  createTierSchema,
  updateTierSchema,
  createDealTypeSchema,
  updateDealTypeSchema,
  createContractTypeSchema,
  updateContractTypeSchema,
  createLostReasonSchema,
  updateLostReasonSchema,
} from '../validators/masters.js';
import {
  success,
  created,
  noContent,
  notFound,
  validationError,
  serverError,
} from '../utils/response.js';
import { authMiddleware, permissionMiddleware } from '../middleware/auth.js';

/**
 * マスタ管理ルーターを作成
 */
export function createMastersRouter(prisma: PrismaClient): Hono {
  const router = new Hono();

  // 認証必須
  router.use('*', authMiddleware);

  // ===========================================
  // セクター API
  // ===========================================

  /**
   * GET /sectors - セクター一覧取得
   */
  router.get('/sectors', permissionMiddleware('master:read'), async (c) => {
    try {
      const sectors = await prisma.sector.findMany({
        orderBy: { displayOrder: 'asc' },
      });
      return success(c, sectors);
    } catch (error) {
      console.error('Get sectors error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /sectors/:id - セクター詳細取得
   */
  router.get('/sectors/:id', permissionMiddleware('master:read'), async (c) => {
    try {
      const { id } = c.req.param();
      const sector = await prisma.sector.findUnique({
        where: { id },
      });

      if (!sector) {
        return notFound(c, 'セクターが見つかりません');
      }

      return success(c, sector);
    } catch (error) {
      console.error('Get sector error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /sectors - セクター作成
   */
  router.post('/sectors', permissionMiddleware('master:create'), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createSectorSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const sector = await prisma.sector.create({
        data: parseResult.data,
      });

      return created(c, sector);
    } catch (error) {
      console.error('Create sector error:', error);
      return serverError(c);
    }
  });

  /**
   * PUT /sectors/:id - セクター更新
   */
  router.put('/sectors/:id', permissionMiddleware('master:update'), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateSectorSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const existing = await prisma.sector.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, 'セクターが見つかりません');
      }

      const sector = await prisma.sector.update({
        where: { id },
        data: parseResult.data,
      });

      return success(c, sector);
    } catch (error) {
      console.error('Update sector error:', error);
      return serverError(c);
    }
  });

  /**
   * DELETE /sectors/:id - セクター削除
   */
  router.delete('/sectors/:id', permissionMiddleware('master:delete'), async (c) => {
    try {
      const { id } = c.req.param();

      const existing = await prisma.sector.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, 'セクターが見つかりません');
      }

      await prisma.sector.delete({ where: { id } });

      return noContent(c);
    } catch (error) {
      console.error('Delete sector error:', error);
      return serverError(c);
    }
  });

  // ===========================================
  // クラス API
  // ===========================================

  /**
   * GET /classes - クラス一覧取得
   */
  router.get('/classes', permissionMiddleware('master:read'), async (c) => {
    try {
      const classes = await prisma.class.findMany({
        orderBy: { level: 'asc' },
      });
      return success(c, classes);
    } catch (error) {
      console.error('Get classes error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /classes/:id - クラス詳細取得
   */
  router.get('/classes/:id', permissionMiddleware('master:read'), async (c) => {
    try {
      const { id } = c.req.param();
      const classItem = await prisma.class.findUnique({
        where: { id },
      });

      if (!classItem) {
        return notFound(c, 'クラスが見つかりません');
      }

      return success(c, classItem);
    } catch (error) {
      console.error('Get class error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /classes - クラス作成
   */
  router.post('/classes', permissionMiddleware('master:create'), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createClassSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const classItem = await prisma.class.create({
        data: parseResult.data,
      });

      return created(c, classItem);
    } catch (error) {
      console.error('Create class error:', error);
      return serverError(c);
    }
  });

  /**
   * PUT /classes/:id - クラス更新
   */
  router.put('/classes/:id', permissionMiddleware('master:update'), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateClassSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const existing = await prisma.class.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, 'クラスが見つかりません');
      }

      const classItem = await prisma.class.update({
        where: { id },
        data: parseResult.data,
      });

      return success(c, classItem);
    } catch (error) {
      console.error('Update class error:', error);
      return serverError(c);
    }
  });

  /**
   * DELETE /classes/:id - クラス削除
   */
  router.delete('/classes/:id', permissionMiddleware('master:delete'), async (c) => {
    try {
      const { id } = c.req.param();

      const existing = await prisma.class.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, 'クラスが見つかりません');
      }

      await prisma.class.delete({ where: { id } });

      return noContent(c);
    } catch (error) {
      console.error('Delete class error:', error);
      return serverError(c);
    }
  });

  // ===========================================
  // 商談フェーズ API
  // ===========================================

  /**
   * GET /opportunity-phases - 商談フェーズ一覧取得
   */
  router.get('/opportunity-phases', permissionMiddleware('master:read'), async (c) => {
    try {
      const phases = await prisma.opportunityPhase.findMany({
        orderBy: { displayOrder: 'asc' },
      });
      return success(c, phases);
    } catch (error) {
      console.error('Get opportunity phases error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /opportunity-phases/:code - 商談フェーズ詳細取得
   */
  router.get('/opportunity-phases/:code', permissionMiddleware('master:read'), async (c) => {
    try {
      const code = parseInt(c.req.param('code'), 10);
      if (isNaN(code)) {
        return notFound(c, 'フェーズが見つかりません');
      }

      const phase = await prisma.opportunityPhase.findUnique({
        where: { code },
      });

      if (!phase) {
        return notFound(c, 'フェーズが見つかりません');
      }

      return success(c, phase);
    } catch (error) {
      console.error('Get opportunity phase error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /opportunity-phases - 商談フェーズ作成
   */
  router.post('/opportunity-phases', permissionMiddleware('master:create'), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createOpportunityPhaseSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const phase = await prisma.opportunityPhase.create({
        data: parseResult.data,
      });

      return created(c, phase);
    } catch (error) {
      console.error('Create opportunity phase error:', error);
      return serverError(c);
    }
  });

  /**
   * PUT /opportunity-phases/:code - 商談フェーズ更新
   */
  router.put('/opportunity-phases/:code', permissionMiddleware('master:update'), async (c) => {
    try {
      const code = parseInt(c.req.param('code'), 10);
      if (isNaN(code)) {
        return notFound(c, 'フェーズが見つかりません');
      }

      const body = await c.req.json();
      const parseResult = updateOpportunityPhaseSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const existing = await prisma.opportunityPhase.findUnique({ where: { code } });
      if (!existing) {
        return notFound(c, 'フェーズが見つかりません');
      }

      const phase = await prisma.opportunityPhase.update({
        where: { code },
        data: parseResult.data,
      });

      return success(c, phase);
    } catch (error) {
      console.error('Update opportunity phase error:', error);
      return serverError(c);
    }
  });

  /**
   * DELETE /opportunity-phases/:code - 商談フェーズ削除
   */
  router.delete('/opportunity-phases/:code', permissionMiddleware('master:delete'), async (c) => {
    try {
      const code = parseInt(c.req.param('code'), 10);
      if (isNaN(code)) {
        return notFound(c, 'フェーズが見つかりません');
      }

      const existing = await prisma.opportunityPhase.findUnique({ where: { code } });
      if (!existing) {
        return notFound(c, 'フェーズが見つかりません');
      }

      await prisma.opportunityPhase.delete({ where: { code } });

      return noContent(c);
    } catch (error) {
      console.error('Delete opportunity phase error:', error);
      return serverError(c);
    }
  });

  // ===========================================
  // Tier API
  // ===========================================

  /**
   * GET /tiers - Tier一覧取得
   */
  router.get('/tiers', permissionMiddleware('master:read'), async (c) => {
    try {
      const tiers = await prisma.tier.findMany({
        orderBy: { sortOrder: 'asc' },
      });
      return success(c, tiers);
    } catch (error) {
      console.error('Get tiers error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /tiers/:id - Tier詳細取得
   */
  router.get('/tiers/:id', permissionMiddleware('master:read'), async (c) => {
    try {
      const { id } = c.req.param();
      const tier = await prisma.tier.findUnique({
        where: { id },
      });

      if (!tier) {
        return notFound(c, 'Tierが見つかりません');
      }

      return success(c, tier);
    } catch (error) {
      console.error('Get tier error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /tiers - Tier作成
   */
  router.post('/tiers', permissionMiddleware('master:create'), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createTierSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const tier = await prisma.tier.create({
        data: parseResult.data,
      });

      return created(c, tier);
    } catch (error) {
      console.error('Create tier error:', error);
      return serverError(c);
    }
  });

  /**
   * PUT /tiers/:id - Tier更新
   */
  router.put('/tiers/:id', permissionMiddleware('master:update'), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateTierSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const existing = await prisma.tier.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, 'Tierが見つかりません');
      }

      const tier = await prisma.tier.update({
        where: { id },
        data: parseResult.data,
      });

      return success(c, tier);
    } catch (error) {
      console.error('Update tier error:', error);
      return serverError(c);
    }
  });

  /**
   * DELETE /tiers/:id - Tier削除
   */
  router.delete('/tiers/:id', permissionMiddleware('master:delete'), async (c) => {
    try {
      const { id } = c.req.param();

      const existing = await prisma.tier.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, 'Tierが見つかりません');
      }

      await prisma.tier.delete({ where: { id } });

      return noContent(c);
    } catch (error) {
      console.error('Delete tier error:', error);
      return serverError(c);
    }
  });

  // ===========================================
  // DealType API
  // ===========================================

  /**
   * GET /deal-types - 商談タイプ一覧取得
   */
  router.get('/deal-types', permissionMiddleware('master:read'), async (c) => {
    try {
      const dealTypes = await prisma.dealType.findMany({
        orderBy: { sortOrder: 'asc' },
      });
      return success(c, dealTypes);
    } catch (error) {
      console.error('Get deal types error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /deal-types/:id - 商談タイプ詳細取得
   */
  router.get('/deal-types/:id', permissionMiddleware('master:read'), async (c) => {
    try {
      const { id } = c.req.param();
      const dealType = await prisma.dealType.findUnique({
        where: { id },
      });

      if (!dealType) {
        return notFound(c, '商談タイプが見つかりません');
      }

      return success(c, dealType);
    } catch (error) {
      console.error('Get deal type error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /deal-types - 商談タイプ作成
   */
  router.post('/deal-types', permissionMiddleware('master:create'), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createDealTypeSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const dealType = await prisma.dealType.create({
        data: parseResult.data,
      });

      return created(c, dealType);
    } catch (error) {
      console.error('Create deal type error:', error);
      return serverError(c);
    }
  });

  /**
   * PUT /deal-types/:id - 商談タイプ更新
   */
  router.put('/deal-types/:id', permissionMiddleware('master:update'), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateDealTypeSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const existing = await prisma.dealType.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, '商談タイプが見つかりません');
      }

      const dealType = await prisma.dealType.update({
        where: { id },
        data: parseResult.data,
      });

      return success(c, dealType);
    } catch (error) {
      console.error('Update deal type error:', error);
      return serverError(c);
    }
  });

  /**
   * DELETE /deal-types/:id - 商談タイプ削除
   */
  router.delete('/deal-types/:id', permissionMiddleware('master:delete'), async (c) => {
    try {
      const { id } = c.req.param();

      const existing = await prisma.dealType.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, '商談タイプが見つかりません');
      }

      await prisma.dealType.delete({ where: { id } });

      return noContent(c);
    } catch (error) {
      console.error('Delete deal type error:', error);
      return serverError(c);
    }
  });

  // ===========================================
  // ContractType API
  // ===========================================

  /**
   * GET /contract-types - 契約形態一覧取得
   */
  router.get('/contract-types', permissionMiddleware('master:read'), async (c) => {
    try {
      const contractTypes = await prisma.contractType.findMany({
        orderBy: { sortOrder: 'asc' },
      });
      return success(c, contractTypes);
    } catch (error) {
      console.error('Get contract types error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /contract-types/:id - 契約形態詳細取得
   */
  router.get('/contract-types/:id', permissionMiddleware('master:read'), async (c) => {
    try {
      const { id } = c.req.param();
      const contractType = await prisma.contractType.findUnique({
        where: { id },
      });

      if (!contractType) {
        return notFound(c, '契約形態が見つかりません');
      }

      return success(c, contractType);
    } catch (error) {
      console.error('Get contract type error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /contract-types - 契約形態作成
   */
  router.post('/contract-types', permissionMiddleware('master:create'), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createContractTypeSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const contractType = await prisma.contractType.create({
        data: parseResult.data,
      });

      return created(c, contractType);
    } catch (error) {
      console.error('Create contract type error:', error);
      return serverError(c);
    }
  });

  /**
   * PUT /contract-types/:id - 契約形態更新
   */
  router.put('/contract-types/:id', permissionMiddleware('master:update'), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateContractTypeSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const existing = await prisma.contractType.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, '契約形態が見つかりません');
      }

      const contractType = await prisma.contractType.update({
        where: { id },
        data: parseResult.data,
      });

      return success(c, contractType);
    } catch (error) {
      console.error('Update contract type error:', error);
      return serverError(c);
    }
  });

  /**
   * DELETE /contract-types/:id - 契約形態削除
   */
  router.delete('/contract-types/:id', permissionMiddleware('master:delete'), async (c) => {
    try {
      const { id } = c.req.param();

      const existing = await prisma.contractType.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, '契約形態が見つかりません');
      }

      await prisma.contractType.delete({ where: { id } });

      return noContent(c);
    } catch (error) {
      console.error('Delete contract type error:', error);
      return serverError(c);
    }
  });

  // ===========================================
  // LostReason API
  // ===========================================

  /**
   * GET /lost-reasons - 失注理由一覧取得
   */
  router.get('/lost-reasons', permissionMiddleware('master:read'), async (c) => {
    try {
      const lostReasons = await prisma.lostReason.findMany({
        orderBy: { sortOrder: 'asc' },
      });
      return success(c, lostReasons);
    } catch (error) {
      console.error('Get lost reasons error:', error);
      return serverError(c);
    }
  });

  /**
   * GET /lost-reasons/:id - 失注理由詳細取得
   */
  router.get('/lost-reasons/:id', permissionMiddleware('master:read'), async (c) => {
    try {
      const { id } = c.req.param();
      const lostReason = await prisma.lostReason.findUnique({
        where: { id },
      });

      if (!lostReason) {
        return notFound(c, '失注理由が見つかりません');
      }

      return success(c, lostReason);
    } catch (error) {
      console.error('Get lost reason error:', error);
      return serverError(c);
    }
  });

  /**
   * POST /lost-reasons - 失注理由作成
   */
  router.post('/lost-reasons', permissionMiddleware('master:create'), async (c) => {
    try {
      const body = await c.req.json();
      const parseResult = createLostReasonSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const lostReason = await prisma.lostReason.create({
        data: parseResult.data,
      });

      return created(c, lostReason);
    } catch (error) {
      console.error('Create lost reason error:', error);
      return serverError(c);
    }
  });

  /**
   * PUT /lost-reasons/:id - 失注理由更新
   */
  router.put('/lost-reasons/:id', permissionMiddleware('master:update'), async (c) => {
    try {
      const { id } = c.req.param();
      const body = await c.req.json();
      const parseResult = updateLostReasonSchema.safeParse(body);

      if (!parseResult.success) {
        const details = parseResult.error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        return validationError(c, details);
      }

      const existing = await prisma.lostReason.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, '失注理由が見つかりません');
      }

      const lostReason = await prisma.lostReason.update({
        where: { id },
        data: parseResult.data,
      });

      return success(c, lostReason);
    } catch (error) {
      console.error('Update lost reason error:', error);
      return serverError(c);
    }
  });

  /**
   * DELETE /lost-reasons/:id - 失注理由削除
   */
  router.delete('/lost-reasons/:id', permissionMiddleware('master:delete'), async (c) => {
    try {
      const { id } = c.req.param();

      const existing = await prisma.lostReason.findUnique({ where: { id } });
      if (!existing) {
        return notFound(c, '失注理由が見つかりません');
      }

      await prisma.lostReason.delete({ where: { id } });

      return noContent(c);
    } catch (error) {
      console.error('Delete lost reason error:', error);
      return serverError(c);
    }
  });

  // ===========================================
  // SectorPrice API
  // ===========================================

  /**
   * GET /sector-prices - セクター別単価一覧取得
   */
  router.get('/sector-prices', permissionMiddleware('master:read'), async (c) => {
    try {
      const sectorPrices = await prisma.sectorPrice.findMany({
        where: { isActive: true },
        include: { sector: true, class: true },
        orderBy: [{ sectorId: 'asc' }, { classId: 'asc' }],
      });
      return success(c, sectorPrices);
    } catch (error) {
      console.error('Get sector prices error:', error);
      return serverError(c);
    }
  });

  return router;
}
