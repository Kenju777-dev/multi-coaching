/**
 * アクションログ バリデーションスキーマ
 */

import { z } from 'zod';

// アクションタイプ
export const actionTypeEnum = z.enum([
  'call',        // 電話
  'email',       // メール
  'meeting',     // 打合せ
  'visit',       // 訪問
  'proposal',    // 提案
  'demo',        // デモ
  'negotiation', // 交渉
  'other',       // その他
]);
export type ActionType = z.infer<typeof actionTypeEnum>;

// アクションログ作成
export const createActionLogSchema = z.object({
  leadId: z.string().uuid().optional().nullable(),
  opportunityNo: z.string().max(20).optional().nullable(),
  accountCode: z.string().max(20).optional().nullable(),
  projectNo: z.string().max(20).optional().nullable(),
  actionType: actionTypeEnum,
  content: z
    .string()
    .min(1, '内容は必須です')
    .max(10000, '内容は10000文字以内で入力してください'),
  nextAction: z
    .string()
    .max(10000, 'ネクストアクションは10000文字以内で入力してください')
    .optional()
    .nullable(),
  actionDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), 'アクション日時は有効な日時形式で入力してください'),
}).refine(
  (data) => data.leadId || data.opportunityNo || data.accountCode || data.projectNo,
  {
    message: 'リードID、商談番号、取引先コード、案件番号のいずれか1つは必須です',
    path: ['leadId'],
  }
);

// アクションログ検索パラメータ
export const actionLogSearchSchema = z.object({
  leadId: z.string().uuid().optional(),
  opportunityNo: z.string().optional(),
  accountCode: z.string().optional(),
  projectNo: z.string().optional(),
  actionType: actionTypeEnum.optional(),
  actionDateFrom: z.string().optional(),
  actionDateTo: z.string().optional(),
  createdBy: z.string().uuid().optional(),
  page: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1)).default(1),
  pageSize: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1).max(100)).default(20),
});

// 型エクスポート
export type CreateActionLogInput = z.infer<typeof createActionLogSchema>;
export type ActionLogSearchParams = z.infer<typeof actionLogSearchSchema>;
