/**
 * マスタ管理 バリデーションスキーマ
 */

import { z } from 'zod';

// セクター
export const createSectorSchema = z.object({
  code: z.string().min(1, 'コードは必須です').max(20, 'コードは20文字以内で入力してください'),
  name: z.string().min(1, '名称は必須です').max(100, '名称は100文字以内で入力してください'),
  shortName: z.string().max(50, '略称は50文字以内で入力してください').optional(),
  displayOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateSectorSchema = z.object({
  code: z.string().min(1).max(20).optional(),
  name: z.string().min(1).max(100).optional(),
  shortName: z.string().max(50).optional().nullable(),
  displayOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

// クラス
export const createClassSchema = z.object({
  code: z.string().min(1, 'コードは必須です').max(10, 'コードは10文字以内で入力してください'),
  name: z.string().min(1, '名称は必須です').max(50, '名称は50文字以内で入力してください'),
  level: z.number().int().min(1, 'レベルは1以上で入力してください'),
  groupCode: z.string().max(20).optional().nullable(),
  standardRate: z.number().min(0).optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateClassSchema = z.object({
  code: z.string().min(1).max(10).optional(),
  name: z.string().min(1).max(50).optional(),
  level: z.number().int().min(1).optional(),
  groupCode: z.string().max(20).optional().nullable(),
  standardRate: z.number().min(0).optional().nullable(),
  isActive: z.boolean().optional(),
});

// 商談フェーズ
export const createOpportunityPhaseSchema = z.object({
  code: z.number().int().min(1, 'コードは必須です'),
  name: z.string().min(1, '名称は必須です').max(50, '名称は50文字以内で入力してください'),
  probability: z.number().int().min(0).max(100).optional().nullable(),
  displayOrder: z.number().int().min(0),
  isClosed: z.boolean().default(false),
  isWon: z.boolean().optional().nullable(),
  isLost: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const updateOpportunityPhaseSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  probability: z.number().int().min(0).max(100).optional().nullable(),
  displayOrder: z.number().int().min(0).optional(),
  isClosed: z.boolean().optional(),
  isWon: z.boolean().optional().nullable(),
  isLost: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

// Tier
export const createTierSchema = z.object({
  name: z.string().min(1, '名称は必須です').max(50, '名称は50文字以内で入力してください'),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateTierSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

// DealType
export const createDealTypeSchema = z.object({
  code: z.string().min(1, 'コードは必須です').max(20, 'コードは20文字以内で入力してください'),
  name: z.string().min(1, '名称は必須です').max(50, '名称は50文字以内で入力してください'),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateDealTypeSchema = z.object({
  code: z.string().min(1).max(20).optional(),
  name: z.string().min(1).max(50).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

// ContractType
export const createContractTypeSchema = z.object({
  code: z.string().min(1, 'コードは必須です').max(20, 'コードは20文字以内で入力してください'),
  name: z.string().min(1, '名称は必須です').max(50, '名称は50文字以内で入力してください'),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateContractTypeSchema = z.object({
  code: z.string().min(1).max(20).optional(),
  name: z.string().min(1).max(50).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

// LostReason
export const createLostReasonSchema = z.object({
  name: z.string().min(1, '名称は必須です').max(50, '名称は50文字以内で入力してください'),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateLostReasonSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

// 型エクスポート
export type CreateSectorInput = z.infer<typeof createSectorSchema>;
export type UpdateSectorInput = z.infer<typeof updateSectorSchema>;
export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type CreateOpportunityPhaseInput = z.infer<typeof createOpportunityPhaseSchema>;
export type UpdateOpportunityPhaseInput = z.infer<typeof updateOpportunityPhaseSchema>;
export type CreateTierInput = z.infer<typeof createTierSchema>;
export type UpdateTierInput = z.infer<typeof updateTierSchema>;
export type CreateDealTypeInput = z.infer<typeof createDealTypeSchema>;
export type UpdateDealTypeInput = z.infer<typeof updateDealTypeSchema>;
export type CreateContractTypeInput = z.infer<typeof createContractTypeSchema>;
export type UpdateContractTypeInput = z.infer<typeof updateContractTypeSchema>;
export type CreateLostReasonInput = z.infer<typeof createLostReasonSchema>;
export type UpdateLostReasonInput = z.infer<typeof updateLostReasonSchema>;
