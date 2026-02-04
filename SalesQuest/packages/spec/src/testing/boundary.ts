/**
 * 境界値テストヘルパー
 *
 * canon-design.md 13.1節準拠
 * - min/max
 * - minLength/maxLength
 * - minItems/maxItems
 */

export interface BoundaryConfig {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
}

export interface BoundaryTestCase {
  name: string;
  value: unknown;
  shouldPass: boolean;
}

/**
 * 境界値テストケースを生成
 *
 * @example
 * const cases = boundaryTests('name', { minLength: 1, maxLength: 100 }, (n) => 'a'.repeat(n));
 * it.each(cases)('$name', async ({ value, shouldPass }) => { ... });
 */
export function boundaryTests(
  fieldName: string,
  config: BoundaryConfig,
  createValue: (n: number) => unknown
): BoundaryTestCase[] {
  const cases: BoundaryTestCase[] = [];

  // 数値 min/max
  if (config.min !== undefined) {
    cases.push({
      name: `${fieldName}: accepts ${config.min} (min boundary)`,
      value: createValue(config.min),
      shouldPass: true,
    });
    if (config.min > 0) {
      cases.push({
        name: `${fieldName}: rejects ${config.min - 1} (below min)`,
        value: createValue(config.min - 1),
        shouldPass: false,
      });
    }
  }

  if (config.max !== undefined) {
    cases.push({
      name: `${fieldName}: accepts ${config.max} (max boundary)`,
      value: createValue(config.max),
      shouldPass: true,
    });
    cases.push({
      name: `${fieldName}: rejects ${config.max + 1} (above max)`,
      value: createValue(config.max + 1),
      shouldPass: false,
    });
  }

  // 文字列 minLength/maxLength
  if (config.minLength !== undefined) {
    cases.push({
      name: `${fieldName}: accepts length ${config.minLength} (minLength boundary)`,
      value: createValue(config.minLength),
      shouldPass: true,
    });
    if (config.minLength > 0) {
      cases.push({
        name: `${fieldName}: rejects length ${config.minLength - 1} (below minLength)`,
        value: createValue(config.minLength - 1),
        shouldPass: false,
      });
    }
  }

  if (config.maxLength !== undefined) {
    cases.push({
      name: `${fieldName}: accepts length ${config.maxLength} (maxLength boundary)`,
      value: createValue(config.maxLength),
      shouldPass: true,
    });
    cases.push({
      name: `${fieldName}: rejects length ${config.maxLength + 1} (above maxLength)`,
      value: createValue(config.maxLength + 1),
      shouldPass: false,
    });
  }

  // 配列 minItems/maxItems
  if (config.minItems !== undefined) {
    cases.push({
      name: `${fieldName}: accepts ${config.minItems} items (minItems boundary)`,
      value: createValue(config.minItems),
      shouldPass: true,
    });
    if (config.minItems > 0) {
      cases.push({
        name: `${fieldName}: rejects ${config.minItems - 1} items (below minItems)`,
        value: createValue(config.minItems - 1),
        shouldPass: false,
      });
    }
  }

  if (config.maxItems !== undefined) {
    cases.push({
      name: `${fieldName}: accepts ${config.maxItems} items (maxItems boundary)`,
      value: createValue(config.maxItems),
      shouldPass: true,
    });
    cases.push({
      name: `${fieldName}: rejects ${config.maxItems + 1} items (above maxItems)`,
      value: createValue(config.maxItems + 1),
      shouldPass: false,
    });
  }

  return cases;
}

/**
 * 数値用の境界値テストケースを簡単に生成
 */
export function numberBoundaryTests(
  fieldName: string,
  config: { min?: number; max?: number }
): BoundaryTestCase[] {
  return boundaryTests(fieldName, config, (n) => n);
}

/**
 * 文字列長用の境界値テストケースを簡単に生成
 */
export function stringLengthBoundaryTests(
  fieldName: string,
  config: { minLength?: number; maxLength?: number },
  char: string = 'a'
): BoundaryTestCase[] {
  return boundaryTests(
    fieldName,
    config,
    (n) => char.repeat(n)
  );
}

/**
 * 配列長用の境界値テストケースを簡単に生成
 */
export function arrayLengthBoundaryTests<T>(
  fieldName: string,
  config: { minItems?: number; maxItems?: number },
  createItem: () => T
): BoundaryTestCase[] {
  return boundaryTests(
    fieldName,
    config,
    (n) => Array.from({ length: n }, () => createItem())
  );
}
