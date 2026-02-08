#!/usr/bin/env node

/**
 * output-result.js
 *
 * 外部フレームワークからのタスク実行結果を出力するスクリプト
 *
 * 配置先: 外部フレームワークの .claude/scripts/output-result.js
 *
 * 使用例:
 *   node output-result.js --task-id Task-EXT-001 --status completed --summary "完了しました"
 *   node output-result.js --task-id Task-EXT-001 --status error --errors "ビルド失敗"
 */

const fs = require('fs');
const path = require('path');

// =============================================================================
// 定数
// =============================================================================

// Legacy: result is now stored at projects/{slug}/.tasks/{task-id}/result.json
// This script is a template; actual path is controlled by --project-dir
const RESULTS_DIR = '.task-results';

// =============================================================================
// ヘルパー関数
// =============================================================================

function log(level, message) {
  const timestamp = new Date().toISOString();
  const prefix = {
    'INFO': '\x1b[36m[INFO]\x1b[0m',
    'WARN': '\x1b[33m[WARN]\x1b[0m',
    'ERROR': '\x1b[31m[ERROR]\x1b[0m',
    'SUCCESS': '\x1b[32m[SUCCESS]\x1b[0m'
  };
  console.log(`${timestamp} ${prefix[level] || '[LOG]'} ${message}`);
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true;
      args[key] = value;
      if (value !== true) i++;
    }
  }
  return args;
}

function ensureResultsDir() {
  const resultsPath = path.join(process.cwd(), RESULTS_DIR);
  if (!fs.existsSync(resultsPath)) {
    fs.mkdirSync(resultsPath, { recursive: true });
    log('INFO', `結果ディレクトリを作成: ${resultsPath}`);
  }
  return resultsPath;
}

function parseList(value) {
  if (!value || value === true) return [];
  return value.split(',').map(s => s.trim()).filter(s => s.length > 0);
}

// =============================================================================
// メイン処理
// =============================================================================

function main() {
  const args = parseArgs(process.argv.slice(2));

  // ヘルプ表示
  if (args.help || args.h) {
    console.log(`
タスク結果出力スクリプト

使用方法:
  node output-result.js --task-id <id> --status <status> [options]

必須オプション:
  --task-id       タスクID（例: Task-EXT-001）
  --status        ステータス（completed | partial | failed | error）

オプション:
  --summary       結果サマリー
  --artifacts     成果物パス（カンマ区切り）
  --errors        エラーメッセージ（カンマ区切り）
  --warnings      警告メッセージ（カンマ区切り）
  --help, -h      このヘルプを表示

例:
  # 正常完了
  node output-result.js \\
    --task-id Task-EXT-001 \\
    --status completed \\
    --summary "全画面のプロトタイプを作成しました" \\
    --artifacts "src/components/Login.tsx,src/pages/Dashboard.tsx"

  # エラー終了
  node output-result.js \\
    --task-id Task-EXT-001 \\
    --status error \\
    --summary "ビルドエラーにより完了できませんでした" \\
    --errors "TypeError: Cannot read property 'x' of undefined"
    `.trim());
    process.exit(0);
  }

  // 必須パラメータチェック
  if (!args['task-id']) {
    log('ERROR', '--task-id は必須です');
    process.exit(1);
  }

  if (!args.status) {
    log('ERROR', '--status は必須です');
    process.exit(1);
  }

  const validStatuses = ['completed', 'partial', 'failed', 'error'];
  if (!validStatuses.includes(args.status)) {
    log('ERROR', `--status は ${validStatuses.join(', ')} のいずれかである必要があります`);
    process.exit(1);
  }

  // 結果オブジェクト作成
  const result = {
    taskId: args['task-id'],
    status: args.status,
    artifacts: parseList(args.artifacts),
    summary: args.summary || '',
    errors: parseList(args.errors),
    warnings: parseList(args.warnings),
    timestamp: new Date().toISOString()
  };

  // 結果ディレクトリ確保
  const resultsPath = ensureResultsDir();

  // 結果ファイル出力
  const resultFile = path.join(resultsPath, `${result.taskId}.json`);
  fs.writeFileSync(resultFile, JSON.stringify(result, null, 2), 'utf-8');

  log('SUCCESS', `結果を出力しました: ${resultFile}`);
  log('INFO', `ステータス: ${result.status}`);
  log('INFO', `サマリー: ${result.summary}`);
  log('INFO', `成果物: ${result.artifacts.length}件`);

  if (result.errors.length > 0) {
    log('WARN', `エラー: ${result.errors.length}件`);
    result.errors.forEach(e => log('WARN', `  - ${e}`));
  }

  if (result.warnings.length > 0) {
    log('WARN', `警告: ${result.warnings.length}件`);
    result.warnings.forEach(w => log('WARN', `  - ${w}`));
  }

  // 結果をJSONで出力（パイプ連携用）
  console.log(JSON.stringify(result, null, 2));

  process.exit(0);
}

// 実行
main();
