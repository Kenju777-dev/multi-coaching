/**
 * エラーハンドリングミドルウェア
 */

import type { Context, Next } from 'hono';
import { ZodError } from 'zod';
import { validationError, serverError } from '../utils/response.js';

/**
 * グローバルエラーハンドラー
 */
export async function errorMiddleware(c: Context, next: Next) {
  try {
    await next();
  } catch (error) {
    console.error('Unhandled error:', error);

    if (error instanceof ZodError) {
      const details = error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return validationError(c, details);
    }

    // 本番環境ではエラー詳細を隠す
    if (process.env.NODE_ENV === 'production') {
      return serverError(c);
    }

    return serverError(
      c,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
}

/**
 * 404ハンドラー
 */
export function notFoundHandler(c: Context) {
  return c.json(
    {
      error: {
        code: 'NOT_FOUND',
        message: 'エンドポイントが見つかりません',
      },
    },
    404
  );
}
