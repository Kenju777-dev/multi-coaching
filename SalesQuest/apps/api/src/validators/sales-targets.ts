/**
 * 売上目標 バリデーションスキーマ
 */

import { z } from 'zod';

// 年月形式（YYYY-MM）
const yearMonthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

// 売上目標作成
export const createSalesTargetSchema = z.object({
  fiscalYear: z
    .number()
    .int('年度は整数で入力してください')
    .min(2000, '年度は2000以上で入力してください')
    .max(2100, '年度は2100以下で入力してください'),
  sectorId: z
    .string()
    .uuid('セクターIDはUUID形式で入力してください'),
  yearMonth: z
    .string()
    .regex(yearMonthRegex, '年月はYYYY-MM形式で入力してください'),
  targetAmount: z
    .number()
    .min(0, '目標金額は0以上で入力してください')
    .default(0),
  planAmount: z
    .number()
    .min(0, '計画金額は0以上で入力してください')
    .default(0),
});

// 売上目標更新
export const updateSalesTargetSchema = z.object({
  fiscalYear: z
    .number()
    .int()
    .min(2000)
    .max(2100)
    .optional(),
  sectorId: z
    .string()
    .uuid()
    .optional(),
  yearMonth: z
    .string()
    .regex(yearMonthRegex, '年月はYYYY-MM形式で入力してください')
    .optional(),
  targetAmount: z
    .number()
    .min(0)
    .optional(),
  planAmount: z
    .number()
    .min(0)
    .optional(),
});

// 検索パラメータ
export const salesTargetSearchSchema = z.object({
  fiscalYear: z.preprocess(
    (v) => (v ? parseInt(String(v), 10) : undefined),
    z.number().int().min(2000).max(2100).optional()
  ),
  sectorId: z.string().uuid().optional(),
  yearMonth: z.string().regex(yearMonthRegex).optional(),
  page: z.preprocess(
    (v) => parseInt(String(v), 10),
    z.number().int().min(1)
  ).default(1),
  pageSize: z.preprocess(
    (v) => parseInt(String(v), 10),
    z.number().int().min(1).max(100)
  ).default(20),
});

// サマリー検索パラメータ
export const salesTargetSummarySchema = z.object({
  fiscalYear: z.preprocess(
    (v) => (v ? parseInt(String(v), 10) : undefined),
    z.number().int().min(2000).max(2100).optional()
  ),
});

// 型エクスポート
export type CreateSalesTargetInput = z.infer<typeof createSalesTargetSchema>;
export type UpdateSalesTargetInput = z.infer<typeof updateSalesTargetSchema>;
export type SalesTargetSearchParams = z.infer<typeof salesTargetSearchSchema>;
export type SalesTargetSummaryParams = z.infer<typeof salesTargetSummarySchema>;
