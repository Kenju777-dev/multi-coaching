/**
 * 取引先管理 バリデーションスキーマ
 */

import { z } from 'zod';

// 取引先
export const createAccountSchema = z.object({
  accountCode: z
    .string()
    .min(1, '取引先コードは必須です')
    .max(20, '取引先コードは20文字以内で入力してください'),
  name: z
    .string()
    .min(1, '取引先名は必須です')
    .max(200, '取引先名は200文字以内で入力してください'),
  accountOwnerId: z.string().uuid().optional().nullable(),
  ndaStatus: z.boolean().optional().nullable(),
  contractStatus: z.string().max(20).optional().nullable(),
  paymentMethod: z.string().max(50).optional().nullable(),
  paymentTerms: z.string().max(100).optional().nullable(),
  invoiceFormat: z.string().max(50).optional().nullable(),
  invoiceDestination: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

export const updateAccountSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  accountOwnerId: z.string().uuid().optional().nullable(),
  ndaStatus: z.boolean().optional().nullable(),
  contractStatus: z.string().max(20).optional().nullable(),
  paymentMethod: z.string().max(50).optional().nullable(),
  paymentTerms: z.string().max(100).optional().nullable(),
  invoiceFormat: z.string().max(50).optional().nullable(),
  invoiceDestination: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

// 組織
export const createOrganizationSchema = z.object({
  hierarchyCode: z
    .string()
    .min(1, '階層コードは必須です')
    .max(20, '階層コードは20文字以内で入力してください'),
  name: z
    .string()
    .min(1, '組織名は必須です')
    .max(100, '組織名は100文字以内で入力してください'),
  parentHierarchyCode: z.string().max(20).optional().nullable(),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const updateOrganizationSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  parentHierarchyCode: z.string().max(20).optional().nullable(),
  sortOrder: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

// 連絡先
export const createContactSchema = z.object({
  hierarchyCode: z.string().max(20).optional().nullable(),
  name: z
    .string()
    .min(1, '名前は必須です')
    .max(100, '名前は100文字以内で入力してください'),
  title: z.string().max(100).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  mobile: z.string().max(20).optional().nullable(),
  email: z.string().email('メールアドレスの形式が正しくありません').max(200).optional().nullable(),
  businessCardImage: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const updateContactSchema = z.object({
  hierarchyCode: z.string().max(20).optional().nullable(),
  name: z.string().min(1).max(100).optional(),
  title: z.string().max(100).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  mobile: z.string().max(20).optional().nullable(),
  email: z.string().email().max(200).optional().nullable(),
  businessCardImage: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

// 契約
export const createContractSchema = z.object({
  contractName: z
    .string()
    .min(1, '契約名は必須です')
    .max(200, '契約名は200文字以内で入力してください'),
  contractType: z.string().max(50).optional().nullable(),
  startDate: z.string().datetime().optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
  amount: z.number().min(0).optional().nullable(),
  status: z.string().max(20).default('active'),
  notes: z.string().optional().nullable(),
});

export const updateContractSchema = z.object({
  contractName: z.string().min(1).max(200).optional(),
  contractType: z.string().max(50).optional().nullable(),
  startDate: z.string().datetime().optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
  amount: z.number().min(0).optional().nullable(),
  status: z.string().max(20).optional(),
  notes: z.string().optional().nullable(),
});

// 検索パラメータ
export const accountSearchSchema = z.object({
  name: z.string().optional(),
  accountCode: z.string().optional(),
  accountOwnerId: z.string().uuid().optional(),
  isActive: z.preprocess((v) => v === 'true' || v === true, z.boolean()).optional(),
  page: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1)).default(1),
  pageSize: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1).max(100)).default(20),
});

// 型エクスポート
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type CreateContractInput = z.infer<typeof createContractSchema>;
export type UpdateContractInput = z.infer<typeof updateContractSchema>;
export type AccountSearchParams = z.infer<typeof accountSearchSchema>;
