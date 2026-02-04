/**
 * メンバー管理 バリデーションスキーマ
 */

import { z } from 'zod';

// メンバー作成
export const createMemberSchema = z.object({
  memberCode: z
    .string()
    .min(1, 'メンバーコードは必須です')
    .max(20, 'メンバーコードは20文字以内で入力してください'),
  name: z
    .string()
    .min(1, '名前は必須です')
    .max(100, '名前は100文字以内で入力してください'),
  email: z.string().email('メールアドレスの形式が正しくありません').max(200).optional().nullable(),
  sectorId: z.string().uuid('セクターIDはUUID形式で入力してください').optional().nullable(),
  classId: z.string().uuid('クラスIDはUUID形式で入力してください').optional().nullable(),
  employmentType: z
    .string()
    .min(1, '雇用形態は必須です')
    .max(20, '雇用形態は20文字以内で入力してください'),
  employmentStatus: z.string().max(20).default('active'),
  standardRate: z.number().min(0, '標準単価は0以上で入力してください').optional().nullable(),
  bpCost: z.number().min(0, 'BP単価は0以上で入力してください').optional().nullable(),
  joinDate: z.string().optional().nullable(),
  leaveDate: z.string().optional().nullable(),
  userId: z.string().uuid('ユーザーIDはUUID形式で入力してください').optional().nullable(),
  isActive: z.boolean().default(true),
});

// メンバー更新
export const updateMemberSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().max(200).optional().nullable(),
  sectorId: z.string().uuid().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
  employmentType: z.string().min(1).max(20).optional(),
  employmentStatus: z.string().max(20).optional(),
  standardRate: z.number().min(0).optional().nullable(),
  bpCost: z.number().min(0).optional().nullable(),
  joinDate: z.string().optional().nullable(),
  leaveDate: z.string().optional().nullable(),
  userId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
});

// 検索パラメータ
export const memberSearchSchema = z.object({
  name: z.string().optional(),
  memberCode: z.string().optional(),
  sectorId: z.string().uuid().optional(),
  classId: z.string().uuid().optional(),
  employmentType: z.string().optional(),
  employmentStatus: z.string().optional(),
  isActive: z.preprocess((v) => v === 'true' || v === true, z.boolean()).optional(),
  page: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1)).default(1),
  pageSize: z.preprocess((v) => parseInt(String(v), 10), z.number().int().min(1).max(100)).default(20),
});

// 型エクスポート
export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type MemberSearchParams = z.infer<typeof memberSearchSchema>;
