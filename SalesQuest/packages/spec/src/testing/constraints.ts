/**
 * L3 Constraints DSL テストヘルパー
 *
 * canon-design.md 7.4節準拠
 * constraints DSL からテストケースを生成
 */

/**
 * Constraint DSL の演算子
 */
export type ConstraintOp = 'lte' | 'gte' | 'lt' | 'gt' | 'eq' | 'ne' | 'requiredIf';

/**
 * Constraint DSL の式
 */
export interface ConstraintExpr {
  op: ConstraintOp;
  left?: string;  // $input.xxx 形式のパス
  right?: string; // $input.xxx 形式のパス or リテラル
  field?: string; // requiredIf 用
  when?: ConstraintExpr;
}

export interface ConstraintTestCase {
  name: string;
  op: ConstraintOp;
  input: Record<string, unknown>;
  shouldPass: boolean;
  description: string;
}

/**
 * 比較演算子用のテストケース生成
 */
function comparisonTestCases(
  op: 'lte' | 'gte' | 'lt' | 'gt' | 'eq' | 'ne',
  leftField: string,
  rightField: string
): ConstraintTestCase[] {
  const leftKey = leftField.replace('$input.', '');
  const rightKey = rightField.replace('$input.', '');

  switch (op) {
    case 'lte':
      return [
        {
          name: `${leftKey} <= ${rightKey}: accepts when equal`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: `${leftKey} == ${rightKey}`,
        },
        {
          name: `${leftKey} <= ${rightKey}: accepts when less`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: `${leftKey} < ${rightKey}`,
        },
        {
          name: `${leftKey} <= ${rightKey}: rejects when greater`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: `${leftKey} > ${rightKey}`,
        },
      ];
    case 'gte':
      return [
        {
          name: `${leftKey} >= ${rightKey}: accepts when equal`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: `${leftKey} == ${rightKey}`,
        },
        {
          name: `${leftKey} >= ${rightKey}: accepts when greater`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: `${leftKey} > ${rightKey}`,
        },
        {
          name: `${leftKey} >= ${rightKey}: rejects when less`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: `${leftKey} < ${rightKey}`,
        },
      ];
    case 'lt':
      return [
        {
          name: `${leftKey} < ${rightKey}: accepts when less`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: `${leftKey} < ${rightKey}`,
        },
        {
          name: `${leftKey} < ${rightKey}: rejects when equal`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: `${leftKey} == ${rightKey}`,
        },
        {
          name: `${leftKey} < ${rightKey}: rejects when greater`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: `${leftKey} > ${rightKey}`,
        },
      ];
    case 'gt':
      return [
        {
          name: `${leftKey} > ${rightKey}: accepts when greater`,
          op,
          input: { [leftKey]: '2024-01-16', [rightKey]: '2024-01-15' },
          shouldPass: true,
          description: `${leftKey} > ${rightKey}`,
        },
        {
          name: `${leftKey} > ${rightKey}: rejects when equal`,
          op,
          input: { [leftKey]: '2024-01-15', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: `${leftKey} == ${rightKey}`,
        },
        {
          name: `${leftKey} > ${rightKey}: rejects when less`,
          op,
          input: { [leftKey]: '2024-01-14', [rightKey]: '2024-01-15' },
          shouldPass: false,
          description: `${leftKey} < ${rightKey}`,
        },
      ];
    case 'eq':
      return [
        {
          name: `${leftKey} == ${rightKey}: accepts when equal`,
          op,
          input: { [leftKey]: 'value', [rightKey]: 'value' },
          shouldPass: true,
          description: `${leftKey} == ${rightKey}`,
        },
        {
          name: `${leftKey} == ${rightKey}: rejects when not equal`,
          op,
          input: { [leftKey]: 'value1', [rightKey]: 'value2' },
          shouldPass: false,
          description: `${leftKey} != ${rightKey}`,
        },
      ];
    case 'ne':
      return [
        {
          name: `${leftKey} != ${rightKey}: accepts when not equal`,
          op,
          input: { [leftKey]: 'value1', [rightKey]: 'value2' },
          shouldPass: true,
          description: `${leftKey} != ${rightKey}`,
        },
        {
          name: `${leftKey} != ${rightKey}: rejects when equal`,
          op,
          input: { [leftKey]: 'value', [rightKey]: 'value' },
          shouldPass: false,
          description: `${leftKey} == ${rightKey}`,
        },
      ];
  }
}

/**
 * requiredIf 用のテストケース生成
 */
function requiredIfTestCases(
  field: string,
  conditionField: string,
  conditionValue: unknown
): ConstraintTestCase[] {
  const fieldKey = field.replace('$input.', '');
  const condKey = conditionField.replace('$input.', '');

  return [
    {
      name: `${fieldKey}: required when ${condKey} is ${conditionValue}`,
      op: 'requiredIf',
      input: { [condKey]: conditionValue }, // field が missing
      shouldPass: false,
      description: `${fieldKey} missing when condition is true`,
    },
    {
      name: `${fieldKey}: accepts value when ${condKey} is ${conditionValue}`,
      op: 'requiredIf',
      input: { [condKey]: conditionValue, [fieldKey]: 'some-value' },
      shouldPass: true,
      description: `${fieldKey} provided when condition is true`,
    },
    {
      name: `${fieldKey}: optional when condition is false`,
      op: 'requiredIf',
      input: { [condKey]: 'other-value' }, // condition is false, field missing
      shouldPass: true,
      description: `${fieldKey} optional when condition is false`,
    },
  ];
}

/**
 * Constraint DSL からテストケースを生成
 *
 * @example
 * const constraints = [
 *   { op: 'lte', left: '$input.startDate', right: '$input.endDate' },
 *   { op: 'requiredIf', field: '$input.reason', when: { op: 'eq', left: '$input.status', right: 'CANCELLED' } },
 * ];
 * const cases = constraintsTests(constraints);
 */
export function constraintsTests(constraints: ConstraintExpr[]): ConstraintTestCase[] {
  const cases: ConstraintTestCase[] = [];

  for (const constraint of constraints) {
    if (constraint.op === 'requiredIf' && constraint.field && constraint.when) {
      // requiredIf の場合
      const whenExpr = constraint.when;
      if (whenExpr.left && whenExpr.right) {
        const conditionField = whenExpr.left;
        // right がリテラルの場合（$input. で始まらない）
        const conditionValue = whenExpr.right.startsWith('$input.')
          ? 'matched-value'
          : whenExpr.right;
        cases.push(...requiredIfTestCases(constraint.field, conditionField, conditionValue));
      }
    } else if (constraint.left && constraint.right) {
      // 比較演算子の場合
      const op = constraint.op as 'lte' | 'gte' | 'lt' | 'gt' | 'eq' | 'ne';
      cases.push(...comparisonTestCases(op, constraint.left, constraint.right));
    }
  }

  return cases;
}

/**
 * 日付比較用のバリューファクトリ
 */
export function dateValues(base: string): { less: string; equal: string; greater: string } {
  const date = new Date(base);
  const less = new Date(date);
  less.setDate(less.getDate() - 1);
  const greater = new Date(date);
  greater.setDate(greater.getDate() + 1);

  return {
    less: less.toISOString().split('T')[0],
    equal: base,
    greater: greater.toISOString().split('T')[0],
  };
}

/**
 * 数値比較用のバリューファクトリ
 */
export function numericValues(base: number): { less: number; equal: number; greater: number } {
  return {
    less: base - 1,
    equal: base,
    greater: base + 1,
  };
}
