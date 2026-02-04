/**
 * リード管理 バリデーションスキーマ
 */

import { z } from 'zod';

// リードステータス
export const leadStatusEnum = z.enum(['new', 'contacted', 'qualified', 'converted', 'lost']);
export type LeadStatus = z.infer<typeof leadStatusEnum>;

// リード作成
export const createLeadSchema = z.object({
  leadCode: z
    .string()
    .min(1, 'リードコードは必須です')
    .max(20, 'リードコードは20文字以内で入力してください'),
  accountCode: z
    .string()
    .min(1, '取引先コードは必須です')
    .max(20, '取引先コードは20文字以内で入力してください'),
  title: z
    .string()
    .min(1, 'タイトルは必須です')
    .max(200, 'タイトルは200文字以内で入力してください'),
  leadSource: z.string().max(50).optional().nullable(),
  leadOwnerId: z.string().uuid().optional().nullable(),
  status: leadStatusEnum.default('new'),
  expectedAmount: z.number().min(0).optional().nullable(),
  expectedStartDate: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});

// リード更新
export const updateLeadSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  leadSource: z.string().max(50).optional().nullable(),
  leadOwnerId: z.string().uuid().optional().nullable(),
  status: leadStatusEnum.optional(),
  expectedAmount: z.number().min(0).optional().nullable(),
  expectedStartDate: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  lostReason: z.string().max(200).optional().nullable(),
});

// リード検索パラメータ
export const leadSearchSchema = z.object({
  title: z.string().optional(),
  leadCode: z.string().optional(),
  accountCode: z.string().optional(),
  leadOwnerId: z.string().uuid().optional(),
  status: leadStatusEnum.optional(),
  isDeleted: z.preprocess((v) => v === 'true' || v === true, z.boolean()).optional(),
  page: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1)).default(1),
  pageSize: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1).max(100)).default(20),
});

// リード転換（商談への変換）
export const convertLeadSchema = z.object({
  opportunityNo: z
    .string()
    .min(1, '商談番号は必須です')
    .max(20, '商談番号は20文字以内で入力してください'),
  opportunityName: z
    .string()
    .min(1, '商談名は必須です')
    .max(200, '商談名は200文字以内で入力してください'),
  phaseCode: z.number().int().min(1).default(1),
  expectedAmount: z.number().min(0).optional().nullable(),
  expectedCloseDate: z.string().optional().nullable(),
});

// 型エクスポート
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type LeadSearchParams = z.infer<typeof leadSearchSchema>;
export type ConvertLeadInput = z.infer<typeof convertLeadSchema>;
