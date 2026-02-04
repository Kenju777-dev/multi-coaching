/**
 * 認証API バリデーションスキーマ
 */

import { z } from 'zod';

export const loginSchema = z.object({
  loginId: z.string().min(1, 'ログインIDは必須です'),
  password: z.string().min(1, 'パスワードは必須です'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'リフレッシュトークンは必須です'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, '現在のパスワードは必須です'),
  newPassword: z
    .string()
    .min(8, 'パスワードは8文字以上必要です')
    .max(128, 'パスワードは128文字以内で入力してください')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z0-9])|(?=.*[A-Z])(?=.*[a-z0-9])|(?=.*[0-9])(?=.*[a-zA-Z])/,
      'パスワードは英大文字、英小文字、数字から2種以上含める必要があります'
    ),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
