#!/usr/bin/env node
/**
 * sync-external-repos.js
 *
 * 外部フレームワーク（NickQ-prototype, NickQ-dev）を最新化する同期スクリプト
 * Claude Code セッション開始時に1回のみ自動実行される
 *
 * 使用方法:
 *   node sync-external-repos.js           # 通常実行（セッション内で1回のみ）
 *   node sync-external-repos.js --force   # 強制同期
 *   node sync-external-repos.js --quiet   # 出力抑制（フック用）
 *
 * セッション管理:
 *   - 環境変数 CLAUDE_SESSION_ID があればそれを使用
 *   - なければ TTY + 日付（同一ターミナル・同一日 = 同一セッション）
 *   - 同一セッション内では2回目以降の実行はスキップ
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { expandEnv, checkRequiredEnvVars } = require('./expand-env');
const { getCleanEnv } = require('./clean-env');

// =============================================================================
// 定数
// =============================================================================

const CONFIG_PATH = path.join(__dirname, '..', 'config', 'external-frameworks.json');
const STATE_PATH = path.join(__dirname, '..', 'sync-state.json');

// =============================================================================
// ヘルパー関数
// =============================================================================

let quietMode = false;

function log(level, message) {
  if (quietMode && level !== 'ERROR') return;

  const timestamp = new Date().toISOString();
  const prefix = {
    'INFO': '\x1b[36m[INFO]\x1b[0m',
    'WARN': '\x1b[33m[WARN]\x1b[0m',
    'ERROR': '\x1b[31m[ERROR]\x1b[0m',
    'SUCCESS': '\x1b[32m[SUCCESS]\x1b[0m',
    'SKIP': '\x1b[90m[SKIP]\x1b[0m'
  };
  console.log(`${timestamp} ${prefix[level] || '[LOG]'} ${message}`);
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`設定ファイルが見つかりません: ${CONFIG_PATH}`);
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

function loadState() {
  if (!fs.existsSync(STATE_PATH)) {
    return { sessionId: null };
  }
  try {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf-8'));
    return { sessionId: state.sessionId || null };
  } catch (e) {
    log('WARN', `状態ファイルの読み込みに失敗: ${e.message}`);
    return { sessionId: null };
  }
}

function saveState(sessionId) {
  fs.writeFileSync(STATE_PATH, JSON.stringify({ sessionId }, null, 2), 'utf-8');
}

/**
 * 現在のセッションIDを取得
 * 優先順位:
 * 1. CLAUDE_SESSION_ID 環境変数
 * 2. TTY + 日付（同一ターミナル・同一日を同一セッションとみなす）
 */
function getSessionId() {
  // 環境変数があれば優先使用
  if (process.env.CLAUDE_SESSION_ID) {
    return process.env.CLAUDE_SESSION_ID;
  }

  // TTYを取得（同一ターミナルセッションの識別）
  let ttyName = 'notty';
  try {
    const ttyResult = execSync('tty 2>/dev/null || echo notty', {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: getCleanEnv()
    }).trim().replace(/\n/g, '').replace(/\s+/g, '-');
    // TTYパスを短縮（/dev/pts/0 → pts-0）
    ttyName = ttyResult.replace('/dev/', '').replace(/\//g, '-');
  } catch (e) {
    // TTY取得失敗時はnottyを使用
  }

  // 日付を追加（1日1回同期を保証）
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

  return `${ttyName}-${today}`;
}

/**
 * リポジトリを同期（git pull origin <branch>）
 */
function syncRepository(frameworkName, source) {
  const localPath = expandEnv(source.localPath);
  const branch = source.branch || 'master';

  // ローカルパスの存在確認
  if (!fs.existsSync(localPath)) {
    // ローカルが存在しない場合、Clone
    if (!source.githubUrl) {
      log('ERROR', `${frameworkName}: ローカルパスが存在せず、githubUrl も設定されていません`);
      return false;
    }

    log('INFO', `${frameworkName}: ローカルが存在しないためCloneします`);
    try {
      fs.mkdirSync(path.dirname(localPath), { recursive: true });
      execSync(`git clone --branch ${branch} "${source.githubUrl}" "${localPath}"`, {
        stdio: quietMode ? 'pipe' : 'inherit',
        env: getCleanEnv()
      });
      log('SUCCESS', `${frameworkName}: Clone完了`);
      return true;
    } catch (e) {
      log('ERROR', `${frameworkName}: Clone失敗 - ${e.message}`);
      return false;
    }
  }

  // ローカルが存在する場合、Pull
  log('INFO', `${frameworkName}: git pull origin ${branch}`);

  try {
    execSync(`git -C "${localPath}" pull origin ${branch}`, {
      stdio: quietMode ? 'pipe' : 'inherit',
      env: getCleanEnv()
    });
    log('SUCCESS', `${frameworkName}: 同期完了`);
    return true;
  } catch (e) {
    log('WARN', `${frameworkName}: pull失敗 - ${e.message}`);
    log('INFO', `${frameworkName}: 既存のローカルリポジトリをそのまま使用します`);
    return false;
  }
}

// =============================================================================
// メイン処理
// =============================================================================

function main() {
  const args = process.argv.slice(2);
  const forceSync = args.includes('--force');
  quietMode = args.includes('--quiet');

  // 環境変数チェック
  if (!checkRequiredEnvVars()) {
    process.exit(1);
  }

  // 設定読み込み
  const config = loadConfig();
  const state = loadState();

  // セッションIDの取得
  const currentSessionId = getSessionId();

  // 同一セッションならスキップ（--force でない限り）
  if (!forceSync && state.sessionId === currentSessionId) {
    if (!quietMode) {
      log('SKIP', `同一セッション内のためスキップ (sessionId: ${currentSessionId})`);
    }
    process.exit(0);
  }

  if (!quietMode) {
    console.log('');
    console.log('════════════════════════════════════════════════════════════');
    console.log('  外部リポジトリ同期開始');
    console.log('════════════════════════════════════════════════════════════');
    console.log('');
  }

  // 同期が有効かチェック
  if (config.repositoryPolicy?.syncOnSessionStart === false) {
    log('SKIP', 'syncOnSessionStart が無効のためスキップ');
    process.exit(0);
  }

  // 有効なフレームワークを同期
  for (const [name, framework] of Object.entries(config.frameworks)) {
    if (!framework.enabled) {
      log('SKIP', `${name}: 無効化されています`);
      continue;
    }

    syncRepository(name, framework.source);
  }

  // セッションIDを保存
  saveState(currentSessionId);

  if (!quietMode) {
    console.log('');
    console.log('────────────────────────────────────────────────────────────');
    console.log('  同期完了');
    console.log('════════════════════════════════════════════════════════════');
    console.log('');
  }

  process.exit(0);
}

main();
