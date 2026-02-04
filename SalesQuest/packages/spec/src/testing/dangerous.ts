/**
 * Dangerous値テストヘルパー
 *
 * canon-design.md 7.1節準拠
 * - $NaN, $Infinity, $NegInfinity, $NegZero
 * - mustReject / edgeButValid
 * - Value-level / Wire-level 分類
 */

/**
 * Dangerous token の適用レイヤ分類
 * canon-design.md 7.1.5節準拠
 */
export type AppliesTo = 'value' | 'wire';

/**
 * Dangerous token の実値マッピング
 */
export const dangerousValues: Record<string, unknown> = {
  '$NaN': NaN,
  '$Infinity': Infinity,
  '$NegInfinity': -Infinity,
  '$NegZero': -0,
  '$MaxSafeInt': Number.MAX_SAFE_INTEGER,
  '$MinSafeInt': Number.MIN_SAFE_INTEGER,
  '$InvalidDate': 'invalid-date-string',
};

/**
 * デフォルトの appliesTo 分類
 * canon-design.md 7.1.5節「自動分類規約」準拠
 */
export const defaultAppliesTo: Record<string, AppliesTo> = {
  // Value-level: JS値としてのみ意味を持つ（JSONで表現できない）
  '$NaN': 'value',
  '$Infinity': 'value',
  '$NegInfinity': 'value',
  '$NegZero': 'value',
  // Wire-level: HTTP入力として再現可能
  '$InvalidDate': 'wire',
  '$MaxSafeInt': 'wire',
  '$MinSafeInt': 'wire',
};

export interface DangerousTestCase {
  name: string;
  token: string;
  value: unknown;
  shouldReject: boolean;
  appliesTo: AppliesTo;
}

/**
 * mustReject テストケース生成
 * これらの値は必ずリジェクトされるべき
 *
 * @param fieldName フィールド名
 * @param tokens テストするトークン
 * @param appliesTo 適用レイヤ（省略時は自動分類）
 *
 * @example
 * // Value-level（FE L2/L3）
 * const valueCases = mustRejectTests('amount', ['$NaN', '$Infinity'], 'value');
 *
 * // Wire-level（BE-C1）
 * const wireCases = mustRejectTests('date', ['$InvalidDate'], 'wire');
 *
 * // 自動分類
 * const autoCases = mustRejectTests('field', ['$NaN', '$InvalidDate']);
 */
export function mustRejectTests(
  fieldName: string,
  tokens: string[] = ['$NaN', '$Infinity', '$NegInfinity'],
  appliesTo?: AppliesTo
): DangerousTestCase[] {
  return tokens.map((token) => ({
    name: `${fieldName}: rejects ${token}`,
    token,
    value: dangerousValues[token],
    shouldReject: true,
    appliesTo: appliesTo ?? defaultAppliesTo[token] ?? 'value',
  }));
}

/**
 * edgeButValid テストケース生成
 * これらの値はエッジケースだが有効
 */
export function edgeButValidTests(
  fieldName: string,
  tokens: string[] = ['$NegZero', '$MaxSafeInt', '$MinSafeInt'],
  appliesTo?: AppliesTo
): DangerousTestCase[] {
  return tokens.map((token) => ({
    name: `${fieldName}: accepts edge case ${token}`,
    token,
    value: dangerousValues[token],
    shouldReject: false,
    appliesTo: appliesTo ?? defaultAppliesTo[token] ?? 'value',
  }));
}

/**
 * Value-level dangerous のみフィルタ
 * FE L2/L3 テスト用
 */
export function valueLevelTests(cases: DangerousTestCase[]): DangerousTestCase[] {
  return cases.filter((c) => c.appliesTo === 'value');
}

/**
 * Wire-level dangerous のみフィルタ
 * BE-C1 テスト用
 */
export function wireLevelTests(cases: DangerousTestCase[]): DangerousTestCase[] {
  return cases.filter((c) => c.appliesTo === 'wire');
}

/**
 * $Expr の評価（簡易版）
 * 注: 本番では安全なパーサーを使用すること
 */
export function evaluateExpr(expr: string): number {
  // $Expr(0.1+0.2) のような形式をパース
  const match = expr.match(/^\$Expr\((.+)\)$/);
  if (!match) {
    throw new Error(`Invalid $Expr format: ${expr}`);
  }

  // 安全な計算のみ許可（eval禁止）
  const expression = match[1];

  // 数値と演算子のみ許可
  if (!/^[\d.+\-*/() ]+$/.test(expression)) {
    throw new Error(`Unsafe expression: ${expression}`);
  }

  // Function コンストラクタで評価（eval より少しマシだが本番では要注意）
  return Function(`"use strict"; return (${expression})`)();
}
