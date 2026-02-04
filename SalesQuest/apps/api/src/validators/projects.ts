/**
 * 案件管理 バリデーションスキーマ
 */

import { z } from 'zod';

// ===========================================
// 案件ヘッダ
// ===========================================

export const createProjectSchema = z.object({
  projectNo: z
    .string()
    .min(1, '案件番号は必須です')
    .max(20, '案件番号は20文字以内で入力してください'),
  accountCode: z
    .string()
    .min(1, '取引先コードは必須です')
    .max(20, '取引先コードは20文字以内で入力してください'),
  sourceOpportunityNo: z.string().max(20).optional().nullable(),
  previousProjectNo: z.string().max(20).optional().nullable(),
  name: z
    .string()
    .min(1, '案件名は必須です')
    .max(200, '案件名は200文字以内で入力してください'),
  sectorId: z.string().uuid().optional().nullable(),
  projectManagerId: z.string().uuid().optional().nullable(),
  status: z.string().max(20).default('in_progress'),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  contractType: z.string().max(50).optional().nullable(),
  contractAmount: z.number().min(0).optional().nullable(),
  description: z.string().optional().nullable(),
});

export const updateProjectSchema = z.object({
  accountCode: z.string().min(1).max(20).optional(),
  sourceOpportunityNo: z.string().max(20).optional().nullable(),
  previousProjectNo: z.string().max(20).optional().nullable(),
  name: z.string().min(1).max(200).optional(),
  sectorId: z.string().uuid().optional().nullable(),
  projectManagerId: z.string().uuid().optional().nullable(),
  status: z.string().max(20).optional(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  contractType: z.string().max(50).optional().nullable(),
  contractAmount: z.number().min(0).optional().nullable(),
  description: z.string().optional().nullable(),
});

// ===========================================
// 案件明細（アサイン明細）
// ===========================================

export const createProjectLineItemSchema = z.object({
  lineNumber: z.number().int().min(1, '明細番号は1以上で入力してください'),
  memberId: z.string().uuid('メンバーIDはUUID形式で入力してください'),
  memberName: z.string().max(100).optional().nullable(),
  sectorId: z.string().uuid().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
  supervisorId: z.string().uuid().optional().nullable(),
  standardRate: z.number().min(0).optional().nullable(),
  contractRate: z.number().min(0).optional().nullable(),
  defaultUtilization: z.number().min(0).max(100).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

export const updateProjectLineItemSchema = z.object({
  memberId: z.string().uuid().optional(),
  memberName: z.string().max(100).optional().nullable(),
  sectorId: z.string().uuid().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
  supervisorId: z.string().uuid().optional().nullable(),
  standardRate: z.number().min(0).optional().nullable(),
  contractRate: z.number().min(0).optional().nullable(),
  defaultUtilization: z.number().min(0).max(100).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

// ===========================================
// 案件明細稼働月
// ===========================================

export const createProjectLineItemMonthlySchema = z.object({
  workingMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/, '稼働月はYYYY-MM形式で入力してください'),
  utilizationRate: z.number().min(0).max(100).optional().nullable(),
  revenue: z.number().min(0).optional().nullable(),
  cost: z.number().min(0).optional().nullable(),
  grossProfit: z.number().optional().nullable(),
  chargeRate: z.number().min(0).max(100).optional().nullable(),
});

export const updateProjectLineItemMonthlySchema = z.object({
  utilizationRate: z.number().min(0).max(100).optional().nullable(),
  revenue: z.number().min(0).optional().nullable(),
  cost: z.number().min(0).optional().nullable(),
  grossProfit: z.number().optional().nullable(),
  chargeRate: z.number().min(0).max(100).optional().nullable(),
});

// ===========================================
// 検索パラメータ
// ===========================================

export const projectSearchSchema = z.object({
  name: z.string().optional(),
  projectNo: z.string().optional(),
  accountCode: z.string().optional(),
  sectorId: z.string().uuid().optional(),
  projectManagerId: z.string().uuid().optional(),
  status: z.string().optional(),
  isDeleted: z.preprocess((v) => v === 'true' || v === true, z.boolean()).optional(),
  page: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1)).default(1),
  pageSize: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1).max(100)).default(20),
});

// ===========================================
// 型エクスポート
// ===========================================

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateProjectLineItemInput = z.infer<typeof createProjectLineItemSchema>;
export type UpdateProjectLineItemInput = z.infer<typeof updateProjectLineItemSchema>;
export type CreateProjectLineItemMonthlyInput = z.infer<typeof createProjectLineItemMonthlySchema>;
export type UpdateProjectLineItemMonthlyInput = z.infer<typeof updateProjectLineItemMonthlySchema>;
export type ProjectSearchParams = z.infer<typeof projectSearchSchema>;
