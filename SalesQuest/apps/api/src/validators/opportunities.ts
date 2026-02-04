/**
 * 商談管理 バリデーションスキーマ
 */

import { z } from 'zod';

// 商談作成
export const createOpportunitySchema = z.object({
  opportunityNo: z
    .string()
    .min(1, '商談番号は必須です')
    .max(20, '商談番号は20文字以内で入力してください'),
  accountCode: z
    .string()
    .min(1, '取引先コードは必須です')
    .max(20, '取引先コードは20文字以内で入力してください'),
  name: z
    .string()
    .min(1, '商談名は必須です')
    .max(200, '商談名は200文字以内で入力してください'),
  sectorId: z.string().uuid().optional().nullable(),
  opportunityOwnerId: z.string().uuid().optional().nullable(),
  phaseCode: z.number().int().min(0, 'フェーズコードは0以上の整数を指定してください'),
  probability: z.number().int().min(0).max(100).optional().nullable(),
  expectedAmount: z.number().min(0).optional().nullable(),
  expectedCloseDate: z.string().optional().nullable(),
  actualAmount: z.number().min(0).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  tierId: z.string().uuid().optional().nullable(),
  dealTypeId: z.string().uuid().optional().nullable(),
  contractTypeId: z.string().uuid().optional().nullable(),
  endUserAccountCode: z.string().max(20).optional().nullable(),
  description: z.string().optional().nullable(),
});

// 商談更新
export const updateOpportunitySchema = z.object({
  name: z.string().min(1).max(200).optional(),
  sectorId: z.string().uuid().optional().nullable(),
  opportunityOwnerId: z.string().uuid().optional().nullable(),
  phaseCode: z.number().int().min(0).optional(),
  probability: z.number().int().min(0).max(100).optional().nullable(),
  expectedAmount: z.number().min(0).optional().nullable(),
  expectedCloseDate: z.string().optional().nullable(),
  actualAmount: z.number().min(0).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  tierId: z.string().uuid().optional().nullable(),
  dealTypeId: z.string().uuid().optional().nullable(),
  contractTypeId: z.string().uuid().optional().nullable(),
  endUserAccountCode: z.string().max(20).optional().nullable(),
  description: z.string().optional().nullable(),
  pmId: z.string().uuid().optional().nullable(),
  bantcB: z.string().optional().nullable(),
  bantcA: z.string().optional().nullable(),
  bantcN: z.string().optional().nullable(),
  bantcT: z.string().optional().nullable(),
  bantcC: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

// フェーズ変更
export const changePhaseSchema = z.object({
  phaseCode: z.number().int().min(0, 'フェーズコードは必須です'),
  reason: z.string().optional().nullable(),
});

// 受注クローズ
export const closeWonSchema = z.object({
  actualAmount: z.number().min(0, '受注金額は0以上を指定してください'),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
});

// 失注クローズ
export const closeLostSchema = z.object({
  lostReasonId: z.string().uuid('失注理由IDはUUID形式で指定してください'),
  lostReasonDetail: z.string().optional().nullable(),
});

// 商談明細作成
export const createLineItemSchema = z.object({
  lineNumber: z.number().int().min(1, '行番号は1以上を指定してください'),
  sectorId: z.string().uuid().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
  memberId: z.string().uuid().optional().nullable(),
  memberName: z.string().max(100).optional().nullable(),
  quantity: z.number().int().min(1).default(1),
  targetPrice: z.number().min(0).optional().nullable(),
  rr: z.number().min(0).max(10).optional().nullable(),
  monthlyPrice: z.number().min(0).optional().nullable(),
  discount: z.number().min(0).default(0).optional(),
  calcFlag: z.boolean().default(true),
  defaultUtilization: z.number().int().min(0).max(100).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

// 商談明細更新
export const updateLineItemSchema = z.object({
  sectorId: z.string().uuid().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
  memberId: z.string().uuid().optional().nullable(),
  memberName: z.string().max(100).optional().nullable(),
  quantity: z.number().int().min(1).optional(),
  targetPrice: z.number().min(0).optional().nullable(),
  rr: z.number().min(0).max(10).optional().nullable(),
  monthlyPrice: z.number().min(0).optional().nullable(),
  discount: z.number().min(0).optional().nullable(),
  calcFlag: z.boolean().optional(),
  defaultUtilization: z.number().int().min(0).max(100).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

// 検索パラメータ
export const opportunitySearchSchema = z.object({
  name: z.string().optional(),
  accountCode: z.string().optional(),
  opportunityOwnerId: z.string().uuid().optional(),
  sectorId: z.string().uuid().optional(),
  phaseCode: z.preprocess((v) => v ? parseInt(String(v), 10) : undefined, z.number().int().optional()),
  isClosed: z.preprocess((v) => {
    if (v === 'true' || v === true) return true;
    if (v === 'false' || v === false) return false;
    return undefined;
  }, z.boolean().optional()),
  expectedCloseDateFrom: z.string().optional(),
  expectedCloseDateTo: z.string().optional(),
  page: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1)).default(1),
  pageSize: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1).max(100)).default(20),
});

// 月別売上一括更新
export const batchUpsertMonthlyRevenuesSchema = z.object({
  revenues: z.array(
    z.object({
      yearMonth: z.string().regex(/^\d{4}-\d{2}$/, 'YYYY-MM形式で指定してください'),
      amount: z.number().min(0).default(0),
    })
  ),
});

// 型エクスポート
export type CreateOpportunityInput = z.infer<typeof createOpportunitySchema>;
export type UpdateOpportunityInput = z.infer<typeof updateOpportunitySchema>;
export type ChangePhaseInput = z.infer<typeof changePhaseSchema>;
export type CloseWonInput = z.infer<typeof closeWonSchema>;
export type CloseLostInput = z.infer<typeof closeLostSchema>;
export type CreateLineItemInput = z.infer<typeof createLineItemSchema>;
export type UpdateLineItemInput = z.infer<typeof updateLineItemSchema>;
export type OpportunitySearchParams = z.infer<typeof opportunitySearchSchema>;
