/**
 * 認可テストヘルパー
 *
 * canon-design.md 13.2.5節準拠
 * - authn: required | optional | none
 * - policy: allow | deny
 */

/**
 * 認証レベル
 */
export type AuthnLevel = 'required' | 'optional' | 'none';

export interface AuthTestConfig {
  authn: AuthnLevel;
  allowRoles: string[];
  denyRoles: string[];
}

export interface AuthTestCase {
  name: string;
  role?: string;
  hasToken: boolean;
  expectedStatus: 200 | 401 | 403;
  expectedCode?: 'AUTH_REQUIRED' | 'ACCESS_DENIED';
}

/**
 * 認可テストケースを生成
 *
 * @example
 * const cases = authTests({
 *   authn: 'required',
 *   allowRoles: ['admin', 'owner'],
 *   denyRoles: ['guest'],
 * });
 */
export function authTests(config: AuthTestConfig): AuthTestCase[] {
  const cases: AuthTestCase[] = [];

  // authn: required の場合、未認証で401
  if (config.authn === 'required') {
    cases.push({
      name: 'returns 401 without authentication',
      hasToken: false,
      expectedStatus: 401,
      expectedCode: 'AUTH_REQUIRED',
    });
  }

  // allow roles → 200
  for (const role of config.allowRoles) {
    cases.push({
      name: `returns 200 for role: ${role}`,
      role,
      hasToken: true,
      expectedStatus: 200,
    });
  }

  // deny roles → 403
  for (const role of config.denyRoles) {
    cases.push({
      name: `returns 403 for role: ${role}`,
      role,
      hasToken: true,
      expectedStatus: 403,
      expectedCode: 'ACCESS_DENIED',
    });
  }

  return cases;
}

/**
 * テスト用トークン生成（モック）
 * 実際のプロジェクトでは適切な実装に置き換えること
 */
export function createMockToken(role: string, userId?: string): string {
  // これはモック実装。実際のJWT生成はプロジェクト固有
  return JSON.stringify({ role, userId: userId ?? 'test-user-id' });
}

/**
 * ヘッダー付きリクエストオプションを生成
 */
export function withAuth(
  token: string,
  init?: RequestInit
): RequestInit {
  return {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${token}`,
    },
  };
}
