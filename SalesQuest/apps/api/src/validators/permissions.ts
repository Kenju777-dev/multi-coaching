/**
 * 権限管理API バリデーションスキーマ
 */

import { z } from 'zod';

// ========================================
// ユーザー関連スキーマ
// ========================================

export const createUserSchema = z.object({
  loginId: z
    .string()
    .min(1, 'ログインIDは必須です')
    .max(100, 'ログインIDは100文字以内で入力してください'),
  password: z
    .string()
    .min(8, 'パスワードは8文字以上必要です')
    .max(128, 'パスワードは128文字以内で入力してください')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z0-9])|(?=.*[A-Z])(?=.*[a-z0-9])|(?=.*[0-9])(?=.*[a-zA-Z])/,
      'パスワードは英大文字、英小文字、数字から2種以上含める必要があります'
    ),
  displayName: z
    .string()
    .min(1, '表示名は必須です')
    .max(100, '表示名は100文字以内で入力してください'),
  email: z
    .string()
    .min(1, 'メールアドレスは必須です')
    .email('有効なメールアドレスを入力してください')
    .max(200, 'メールアドレスは200文字以内で入力してください'),
  roleId: z.string().min(1, 'ロールIDは必須です'),
});

export const updateUserSchema = z.object({
  displayName: z
    .string()
    .min(1, '表示名は必須です')
    .max(100, '表示名は100文字以内で入力してください')
    .optional(),
  email: z
    .string()
    .email('有効なメールアドレスを入力してください')
    .max(200, 'メールアドレスは200文字以内で入力してください')
    .optional(),
  roleId: z.string().min(1, 'ロールIDは必須です').optional(),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'locked'], {
    required_error: 'ステータスは必須です',
    invalid_type_error: 'ステータスはactive、inactive、lockedのいずれかを指定してください',
  }),
});

export const userSearchSchema = z.object({
  loginId: z.string().optional(),
  displayName: z.string().optional(),
  email: z.string().optional(),
  roleId: z.string().optional(),
  status: z.enum(['active', 'inactive', 'locked']).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

// ========================================
// ロール関連スキーマ
// ========================================

export const createRoleSchema = z.object({
  code: z
    .string()
    .min(1, 'コードは必須です')
    .max(20, 'コードは20文字以内で入力してください')
    .regex(/^[A-Z_]+$/, 'コードは大文字英字とアンダースコアのみ使用できます'),
  name: z
    .string()
    .min(1, '名前は必須です')
    .max(50, '名前は50文字以内で入力してください'),
  description: z
    .string()
    .max(500, '説明は500文字以内で入力してください')
    .optional(),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .min(1, '名前は必須です')
    .max(50, '名前は50文字以内で入力してください')
    .optional(),
  description: z
    .string()
    .max(500, '説明は500文字以内で入力してください')
    .optional(),
  isActive: z.boolean().optional(),
});

export const updateRolePermissionsSchema = z.object({
  permissionIds: z.array(z.string().min(1, '権限IDは必須です')),
});

// ========================================
// 権限関連スキーマ
// ========================================

export const createPermissionSchema = z.object({
  code: z
    .string()
    .min(1, 'コードは必須です')
    .max(50, 'コードは50文字以内で入力してください')
    .regex(/^[a-z_:]+$/, 'コードは小文字英字、アンダースコア、コロンのみ使用できます'),
  name: z
    .string()
    .min(1, '名前は必須です')
    .max(100, '名前は100文字以内で入力してください'),
  screenId: z
    .string()
    .min(1, '画面IDは必須です')
    .max(50, '画面IDは50文字以内で入力してください'),
  action: z
    .string()
    .min(1, 'アクションは必須です')
    .max(20, 'アクションは20文字以内で入力してください'),
  description: z
    .string()
    .max(500, '説明は500文字以内で入力してください')
    .optional(),
});

export const updatePermissionSchema = z.object({
  name: z
    .string()
    .min(1, '名前は必須です')
    .max(100, '名前は100文字以内で入力してください')
    .optional(),
  description: z
    .string()
    .max(500, '説明は500文字以内で入力してください')
    .optional(),
});

// ========================================
// 型定義
// ========================================

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UserSearchInput = z.infer<typeof userSearchSchema>;

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
export type UpdateRolePermissionsInput = z.infer<typeof updateRolePermissionsSchema>;

export type CreatePermissionInput = z.infer<typeof createPermissionSchema>;
export type UpdatePermissionInput = z.infer<typeof updatePermissionSchema>;
