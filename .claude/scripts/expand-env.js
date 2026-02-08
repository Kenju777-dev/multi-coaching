/**
 * expand-env.js
 *
 * 文字列中の $VAR / ${VAR} を process.env で展開するヘルパー
 * + 必須環境変数の事前チェック機能
 * + .env ファイルからの環境変数読み込み
 */

const path = require('path');
const fs = require('fs');

/**
 * プロジェクトルートの .env ファイルを読み込み process.env にセットする
 * - # 行・空行はスキップ
 * - クォート（' / "）は除去
 * - 既存のシェル環境変数は上書きしない（シェル優先）
 */
function loadDotEnv() {
  const projectRoot = path.resolve(__dirname, '..', '..');
  const envPath = path.join(projectRoot, '.env');

  if (!fs.existsSync(envPath)) {
    return;
  }

  const content = fs.readFileSync(envPath, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    // 空行・コメント行はスキップ
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    // クォート除去（先頭と末尾が同じクォートで囲まれている場合）
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    // 既存のシェル環境変数は上書きしない
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

/**
 * NICKQ_PROJECTS_DIR が未設定の場合、NickQ-system の親ディレクトリを基点に
 * 兄弟ディレクトリから NickQ-dev / NickQ-prototype を探索して自動設定する。
 *
 * 想定ディレクトリ構成:
 *   ~/Desktop/claude/          ← この親ディレクトリを NICKQ_PROJECTS_DIR に設定
 *     ├── NickQ-system/        ← 本プロジェクト
 *     ├── NickQ-dev/           ← 外部FW（開発）
 *     └── NickQ-prototype/     ← 外部FW（プロトタイプ）
 */
function autoDetectProjectsDir() {
  // すでに設定されていれば何もしない
  if (process.env.NICKQ_PROJECTS_DIR) return;

  const projectRoot = path.resolve(__dirname, '..', '..');
  const parentDir = path.dirname(projectRoot);

  // 兄弟ディレクトリに NickQ-dev または NickQ-prototype があるか確認
  const targets = ['NickQ-dev', 'NickQ-prototype'];
  const found = targets.filter(name => {
    const candidate = path.join(parentDir, name);
    return fs.existsSync(candidate);
  });

  if (found.length > 0) {
    process.env.NICKQ_PROJECTS_DIR = parentDir;
    console.log(`[auto-detect] NICKQ_PROJECTS_DIR = ${parentDir} (検出: ${found.join(', ')})`);
  }
}

// require 時に自動実行
loadDotEnv();
autoDetectProjectsDir();

/**
 * 文字列中の $VAR / ${VAR} を process.env で展開する
 */
function expandEnv(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/\$\{(\w+)\}|\$(\w+)/g, (match, braced, bare) => {
    const key = braced || bare;
    const value = process.env[key];
    if (value === undefined) return match; // 未定義の変数はそのまま残す
    return value;
  });
}

/**
 * NickQ-system で必須の環境変数が設定されているか検証する
 * 未設定の場合、推奨値とともに設定方法を表示して false を返す
 */
function checkRequiredEnvVars() {
  const missing = [];

  if (!process.env.NICKQ_PROJECTS_DIR) {
    // 推奨値: NickQ-system の親ディレクトリ
    const nickqSystemRoot = path.resolve(__dirname, '..', '..');
    const recommended = path.dirname(nickqSystemRoot);

    missing.push({
      name: 'NICKQ_PROJECTS_DIR',
      description: '外部フレームワーク（NickQ-prototype, NickQ-dev）の親ディレクトリ',
      recommended: recommended,
    });
  }

  if (missing.length === 0) {
    return true;
  }

  // ガイダンス表示
  console.error('');
  console.error('════════════════════════════════════════════════════════════');
  console.error('  NickQ-system: 環境変数が未設定です');
  console.error('════════════════════════════════════════════════════════════');
  console.error('');
  console.error('  以下の環境変数を設定してください:');
  console.error('');

  for (const v of missing) {
    console.error(`  変数名:   ${v.name}`);
    console.error(`  用途:     ${v.description}`);
    console.error(`  推奨値:   ${v.recommended}`);
    console.error('');
  }

  console.error('────────────────────────────────────────────────────────────');
  console.error('  設定方法:');
  console.error('');
  console.error('    cp .claude/docs/env.example .env');
  console.error('    # .env を編集して値を設定');
  console.error('');
  console.error('  ※ 通常は自動検出されるため、手動設定が必要になることは稀です。');
  console.error('    NickQ-dev / NickQ-prototype を NickQ-system と同じ');
  console.error('    親ディレクトリに配置すれば自動検出されます。');
  console.error('');
  console.error('════════════════════════════════════════════════════════════');
  console.error('');

  return false;
}

module.exports = { expandEnv, checkRequiredEnvVars, loadDotEnv, autoDetectProjectsDir };
