/**
 * JWT ユーティリティ
 */

import jwt from 'jsonwebtoken';

export interface TokenPayload {
  sub: string;
  loginId: string;
  role: string;
  permissions?: string[];
  type?: 'access' | 'refresh';
  iat?: number;
  exp?: number;
}

/**
 * 環境変数から取得（遅延評価）
 * 本番環境では環境変数の設定が必須
 */
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable is required in production');
    }
    // 開発・テスト環境のみデフォルト値を許可
    return 'development-secret-key-do-not-use-in-production';
  }
  return secret;
}

function getJwtRefreshSecret(): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_REFRESH_SECRET environment variable is required in production');
    }
    // 開発・テスト環境のみデフォルト値を許可
    return 'development-refresh-secret-key-do-not-use-in-production';
  }
  return secret;
}

function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN || '1h';
}

function getJwtRefreshExpiresIn(): string {
  return process.env.JWT_REFRESH_EXPIRES_IN || '7d';
}

/**
 * アクセストークンを生成
 */
export function generateAccessToken(payload: Omit<TokenPayload, 'type'>): string {
  const expiresIn = getJwtExpiresIn();
  return jwt.sign(
    { ...payload, type: 'access' },
    getJwtSecret(),
    { expiresIn: expiresIn as jwt.SignOptions['expiresIn'] }
  );
}

/**
 * リフレッシュトークンを生成
 */
export function generateRefreshToken(userId: string): string {
  const expiresIn = getJwtRefreshExpiresIn();
  return jwt.sign(
    { sub: userId, type: 'refresh' },
    getJwtRefreshSecret(),
    { expiresIn: expiresIn as jwt.SignOptions['expiresIn'] }
  );
}

/**
 * アクセストークンを検証
 */
export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, getJwtSecret()) as TokenPayload;
}

/**
 * リフレッシュトークンを検証
 */
export function verifyRefreshToken(token: string): TokenPayload {
  const payload = jwt.verify(token, getJwtRefreshSecret()) as TokenPayload;
  if (payload.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  return payload;
}

/**
 * トークンの有効期限（秒）を取得
 */
export function getExpiresInSeconds(): number {
  const expiresIn = getJwtExpiresIn();
  const match = expiresIn.match(/^(\d+)([smhd])$/);
  if (!match) return 3600;

  const value = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case 's':
      return value;
    case 'm':
      return value * 60;
    case 'h':
      return value * 3600;
    case 'd':
      return value * 86400;
    default:
      return 3600;
  }
}
