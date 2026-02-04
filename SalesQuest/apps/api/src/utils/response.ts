/**
 * レスポンスフォーマッタ
 */

import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/**
 * 成功レスポンス（単一リソース）
 */
export interface SuccessResponse<T> {
  data: {
    id?: string;
    type?: string;
    attributes?: T;
  } | T;
}

/**
 * 成功レスポンス（コレクション）
 */
export interface CollectionResponse<T> {
  data: T[];
  meta: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

/**
 * エラーレスポンス
 */
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Array<{ field: string; message: string }>;
  };
}

/**
 * 成功レスポンスを返す
 */
export function success<T>(c: Context, data: T, status: ContentfulStatusCode = 200) {
  return c.json({ data }, status);
}

/**
 * 作成成功レスポンスを返す
 */
export function created<T>(c: Context, data: T) {
  return success(c, data, 201);
}

/**
 * No Content レスポンスを返す
 */
export function noContent(c: Context) {
  return c.body(null, 204);
}

/**
 * エラーレスポンスを返す
 */
export function error(
  c: Context,
  code: string,
  message: string,
  status: ContentfulStatusCode = 400,
  details?: Array<{ field: string; message: string }>
) {
  const response: ErrorResponse = {
    error: { code, message },
  };
  if (details) {
    response.error.details = details;
  }
  return c.json(response, status);
}

/**
 * バリデーションエラーを返す
 */
export function validationError(
  c: Context,
  details: Array<{ field: string; message: string }>
) {
  return error(c, 'VALIDATION_ERROR', '入力値に誤りがあります', 400, details);
}

/**
 * 認証エラーを返す
 */
export function unauthorized(c: Context, code: string, message: string) {
  return error(c, code, message, 401);
}

/**
 * 認可エラーを返す
 */
export function forbidden(c: Context, message: string = '権限がありません') {
  return error(c, 'FORBIDDEN', message, 403);
}

/**
 * Not Found エラーを返す
 */
export function notFound(c: Context, message: string = 'リソースが見つかりません') {
  return error(c, 'NOT_FOUND', message, 404);
}

/**
 * サーバーエラーを返す
 */
export function serverError(c: Context, message: string = 'サーバーエラーが発生しました') {
  return error(c, 'INTERNAL_ERROR', message, 500);
}
