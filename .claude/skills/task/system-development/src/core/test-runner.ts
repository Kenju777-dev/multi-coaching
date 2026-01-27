/**
 * Test Runner
 *
 * Vitest 専用のテストランナー。
 */

import { spawnSync } from 'node:child_process';

export interface TestResult {
  success: boolean;
  passed: number;
  failed: number;
  skipped: number;
  total: number;
  output: string;
  command: string;
}

/**
 * Vitest でテストを実行
 */
export function runTests(
  testPatterns: string[],
  options: { cwd?: string } = {}
): TestResult {
  const cwd = options.cwd ?? process.cwd();

  const args = [
    'vitest',
    'run',
    '--reporter=verbose',
    ...testPatterns,
  ];

  const result = spawnSync('npx', args, {
    cwd,
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const output = result.stdout + result.stderr;

  // Vitest の出力からテスト結果をパース
  const stats = parseVitestOutput(output);

  return {
    success: result.status === 0,
    passed: stats.passed,
    failed: stats.failed,
    skipped: stats.skipped,
    total: stats.total,
    output,
    command: `npx ${args.join(' ')}`,
  };
}

/**
 * 全テストを実行（パターン指定なし）
 */
export function runAllTests(options: { cwd?: string } = {}): TestResult {
  const cwd = options.cwd ?? process.cwd();

  const args = ['vitest', 'run', '--reporter=verbose'];

  const result = spawnSync('npx', args, {
    cwd,
    encoding: 'utf-8',
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const output = result.stdout + result.stderr;
  const stats = parseVitestOutput(output);

  return {
    success: result.status === 0,
    passed: stats.passed,
    failed: stats.failed,
    skipped: stats.skipped,
    total: stats.total,
    output,
    command: `npx ${args.join(' ')}`,
  };
}

/**
 * Vitest の出力からテスト結果をパース
 */
function parseVitestOutput(output: string): {
  passed: number;
  failed: number;
  skipped: number;
  total: number;
} {
  // Vitest の典型的な出力パターン:
  // "Tests  3 passed | 1 failed | 1 skipped (5)"
  // "Tests  10 passed (10)"

  const match = output.match(/Tests\s+(\d+)\s+passed(?:\s+\|\s+(\d+)\s+failed)?(?:\s+\|\s+(\d+)\s+skipped)?/);

  if (match) {
    const passed = parseInt(match[1] ?? '0', 10);
    const failed = parseInt(match[2] ?? '0', 10);
    const skipped = parseInt(match[3] ?? '0', 10);
    return {
      passed,
      failed,
      skipped,
      total: passed + failed + skipped,
    };
  }

  // パースできなかった場合は exit code で判定
  return {
    passed: 0,
    failed: 0,
    skipped: 0,
    total: 0,
  };
}

/**
 * テスト結果のサマリー文字列
 */
export function formatTestResult(result: TestResult): string {
  if (result.total > 0) {
    const parts = [`${result.passed} passed`];
    if (result.failed > 0) parts.push(`${result.failed} failed`);
    if (result.skipped > 0) parts.push(`${result.skipped} skipped`);
    return parts.join(', ');
  }
  return result.success ? 'passed' : 'failed';
}
