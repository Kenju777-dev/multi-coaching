/**
 * エラーレスポンステストヘルパー
 *
 * canon-design.md 14.3.7節準拠
 * 標準エラーレスポンス形式の検証
 */

import { expect } from 'vitest';

/**
 * 標準エラーコード
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: 400,
  AUTH_REQUIRED: 401,
  ACCESS_DENIED: 403,
  NOT_FOUND: 404,
  BUSINESS_RULE_ERROR: 422,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

/**
 * 標準エラーレスポンス形式
 */
export interface StandardErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Array<{
      path: string;
      rule: string;
      message?: string;
    }>;
  };
}

/**
 * 標準エラーレスポンス形式の検証
 *
 * @example
 * const res = await app.request('/api/users/1');
 * await expectErrorResponse(res, 401, 'AUTH_REQUIRED');
 */
export async function expectErrorResponse(
  response: Response,
  expectedStatus: number,
  expectedCode: string
): Promise<void> {
  expect(response.status).toBe(expectedStatus);

  const body = await response.json() as StandardErrorResponse;

  expect(body).toHaveProperty('error');
  expect(body.error).toHaveProperty('code', expectedCode);
  expect(body.error).toHaveProperty('message');
  expect(typeof body.error.message).toBe('string');
}

/**
 * バリデーションエラー詳細の検証
 *
 * @example
 * await expectValidationError(res, 'input.body.email', 'format');
 */
export async function expectValidationError(
  response: Response,
  expectedPath: string,
  expectedRule: string
): Promise<void> {
  expect(response.status).toBe(400);

  const body = await response.json() as StandardErrorResponse;

  expect(body.error.code).toBe('VALIDATION_ERROR');
  expect(body.error.details).toBeDefined();
  expect(Array.isArray(body.error.details)).toBe(true);

  const detail = body.error.details?.find(
    (d) => d.path === expectedPath && d.rule === expectedRule
  );
  expect(detail).toBeDefined();
}

/**
 * 404 Not Found の検証
 */
export async function expectNotFound(response: Response): Promise<void> {
  await expectErrorResponse(response, 404, 'NOT_FOUND');
}

/**
 * 401 Unauthorized の検証
 */
export async function expectUnauthorized(response: Response): Promise<void> {
  await expectErrorResponse(response, 401, 'AUTH_REQUIRED');
}

/**
 * 403 Forbidden の検証
 */
export async function expectForbidden(response: Response): Promise<void> {
  await expectErrorResponse(response, 403, 'ACCESS_DENIED');
}
