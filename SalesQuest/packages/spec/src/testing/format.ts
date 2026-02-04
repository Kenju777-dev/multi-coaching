/**
 * フォーマットバリデーションテストヘルパー
 *
 * canon-design.md 3.1.5節準拠
 * - email, date-time, uuid, uri など
 */

/**
 * 標準フォーマットの有効/無効値
 */
export const formatTestValues = {
  email: {
    valid: [
      'test@example.com',
      'user.name+tag@domain.co.jp',
      'a@b.co',
    ],
    invalid: [
      'invalid',
      'no-at-sign',
      '@no-local',
      'no-domain@',
      'spaces not@allowed.com',
    ],
  },
  uuid: {
    valid: [
      '550e8400-e29b-41d4-a716-446655440000',
      '123e4567-e89b-12d3-a456-426614174000',
    ],
    invalid: [
      'not-a-uuid',
      '550e8400-e29b-41d4-a716',
      '550e8400e29b41d4a716446655440000',
      '',
    ],
  },
  'date-time': {
    valid: [
      '2024-01-15T10:00:00Z',
      '2024-01-15T10:00:00.000Z',
      '2024-12-31T23:59:59Z',
    ],
    invalid: [
      '2024-01-15',
      '10:00:00',
      'not-a-date',
      '2024/01/15T10:00:00Z',
    ],
  },
  date: {
    valid: [
      '2024-01-15',
      '2024-12-31',
      '1970-01-01',
    ],
    invalid: [
      '2024/01/15',
      '01-15-2024',
      'not-a-date',
      '',
    ],
  },
  uri: {
    valid: [
      'https://example.com',
      'http://localhost:3000/path',
      'https://example.com/path?query=value',
    ],
    invalid: [
      'not-a-uri',
      'example.com',
      '://missing-scheme',
    ],
  },
} as const;

export type FormatType = keyof typeof formatTestValues;

export interface FormatTestCase {
  name: string;
  value: string;
  shouldPass: boolean;
}

/**
 * フォーマットテストケースを生成
 *
 * @example
 * const cases = formatTests('email', 'email');
 * it.each(cases)('$name', async ({ value, shouldPass }) => { ... });
 */
export function formatTests(
  fieldName: string,
  format: FormatType
): FormatTestCase[] {
  const values = formatTestValues[format];
  const cases: FormatTestCase[] = [];

  for (const value of values.valid) {
    cases.push({
      name: `${fieldName}: accepts valid ${format} "${value.slice(0, 30)}..."`,
      value,
      shouldPass: true,
    });
  }

  for (const value of values.invalid) {
    cases.push({
      name: `${fieldName}: rejects invalid ${format} "${value || '(empty)'}"`,
      value,
      shouldPass: false,
    });
  }

  return cases;
}
