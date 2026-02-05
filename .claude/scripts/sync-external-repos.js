#!/usr/bin/env node
/**
 * sync-external-repos.js
 *
 * 外部フレームワーク（NickQ-prototype, NickQ-dev）を最新化する同期スクリプト
 * Claude Code セッション開始時やフック経由で自動実行される
 *
 * 使用方法:
 *   node sync-external-repos.js           # 通常実行（閾値チェックあり）
 *   node sync-external-repos.js --force   # 強制同期
 *   node sync-external-repos.js --status  # 状態表示のみ
 *   node sync-external-repos.js --quiet   # 出力抑制（フック用）
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { expandEnv, checkRequiredEnvVars } = require('./expand-env');

// =============================================================================
// 定数
// =============================================================================

const CONFIG_PATH = path.join(__dirname, '..', 'config', 'external-frameworks.json');
const STATE_PATH = path.join(__dirname, '..', 'sync-state.json');
const DEFAULT_SYNC_INTERVAL_MS = 3600000; // 1時間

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
    return {
      lastSync: null,
      repositories: {}
    };
  }
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf-8'));
  } catch (e) {
    log('WARN', `状態ファイルの読み込みに失敗: ${e.message}`);
    return {
      lastSync: null,
      repositories: {}
    };
  }
}

function saveState(state) {
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), 'utf-8');
}

function shouldSync(state, intervalMs) {
  if (!state.lastSync) {
    return true;
  }

  const lastSyncTime = new Date(state.lastSync).getTime();
  const now = Date.now();
  return (now - lastSyncTime) >= intervalMs;
}

function getGitCommit(repoPath) {
  try {
    const commit = execSync(`git -C "${repoPath}" rev-parse --short HEAD`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe']
    }).trim();
    return commit;
  } catch (e) {
    return null;
  }
}

function syncRepository(frameworkName, source, state) {
  const localPath = expandEnv(source.localPath);
  const result = {
    name: frameworkName,
    path: localPath,
    status: 'unknown',
    commit: null,
    message: ''
  };

  // ローカルパスの存在確認
  if (!fs.existsSync(localPath)) {
    // ローカルが存在しない場合、Clone
    if (!source.githubUrl) {
      result.status = 'error';
      result.message = 'ローカルパスが存在せず、githubUrl も設定されていません';
      return result;
    }

    log('INFO', `${frameworkName}: ローカルが存在しないためCloneします`);
    try {
      fs.mkdirSync(path.dirname(localPath), { recursive: true });
      execSync(`git clone --branch ${source.branch || 'main'} "${source.githubUrl}" "${localPath}"`, {
        stdio: quietMode ? 'pipe' : 'inherit'
      });
      result.status = 'cloned';
      result.commit = getGitCommit(localPath);
      result.message = 'Clone完了';
      log('SUCCESS', `${frameworkName}: Clone完了`);
    } catch (e) {
      result.status = 'error';
      result.message = `Clone失敗: ${e.message}`;
      log('ERROR', `${frameworkName}: Clone失敗 - ${e.message}`);
    }
    return result;
  }

  // ローカルが存在する場合、Pull
  log('INFO', `${frameworkName}: リポジトリを更新中...`);

  // 現在のコミットを記録
  const beforeCommit = getGitCommit(localPath);

  try {
    // fetchしてからmerge（pullより安全）
    execSync(`git -C "${localPath}" fetch origin ${source.branch || 'main'}`, {
      stdio: quietMode ? 'pipe' : 'inherit'
    });

    // ローカル変更があるか確認
    const status = execSync(`git -C "${localPath}" status --porcelain`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe']
    }).trim();

    if (status) {
      // ローカル変更がある場合はスキップ
      result.status = 'skipped';
      result.commit = beforeCommit;
      result.message = 'ローカル変更があるためスキップ';
      log('WARN', `${frameworkName}: ローカル変更があるためスキップ`);
      return result;
    }

    // マージ実行
    execSync(`git -C "${localPath}" merge origin/${source.branch || 'main'} --ff-only`, {
      stdio: quietMode ? 'pipe' : 'inherit'
    });

    const afterCommit = getGitCommit(localPath);

    if (beforeCommit === afterCommit) {
      result.status = 'up-to-date';
      result.commit = afterCommit;
      result.message = '最新です';
      log('SUCCESS', `${frameworkName}: 最新です (${afterCommit})`);
    } else {
      result.status = 'updated';
      result.commit = afterCommit;
      result.message = `更新完了 (${beforeCommit} → ${afterCommit})`;
      log('SUCCESS', `${frameworkName}: 更新完了 (${beforeCommit} → ${afterCommit})`);
    }
  } catch (e) {
    result.status = 'error';
    result.commit = beforeCommit;
    result.message = `更新失敗: ${e.message}`;
    log('WARN', `${frameworkName}: 更新失敗 - ${e.message}`);
    log('INFO', `${frameworkName}: 既存のローカルリポジトリをそのまま使用します`);
  }

  return result;
}

// =============================================================================
// メイン処理
// =============================================================================

function showStatus() {
  const state = loadState();

  console.log('');
  console.log('════════════════════════════════════════════════════════════');
  console.log('  外部リポジトリ同期状態');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');

  if (state.lastSync) {
    const lastSyncDate = new Date(state.lastSync);
    const elapsed = Math.round((Date.now() - lastSyncDate.getTime()) / 1000 / 60);
    console.log(`  最終同期: ${lastSyncDate.toLocaleString()} (${elapsed}分前)`);
  } else {
    console.log('  最終同期: 未実行');
  }
  console.log('');

  console.log('  リポジトリ:');
  console.log('  ────────────────────────────────────────────────────────');

  if (Object.keys(state.repositories).length === 0) {
    console.log('    (同期履歴なし)');
  } else {
    for (const [name, info] of Object.entries(state.repositories)) {
      console.log(`    ${name}:`);
      console.log(`      ステータス: ${info.status}`);
      console.log(`      コミット:   ${info.commit || 'N/A'}`);
      console.log(`      最終同期:   ${info.lastSync ? new Date(info.lastSync).toLocaleString() : 'N/A'}`);
      console.log('');
    }
  }

  console.log('════════════════════════════════════════════════════════════');
  console.log('');
}

function main() {
  const args = process.argv.slice(2);
  const forceSync = args.includes('--force');
  const statusOnly = args.includes('--status');
  quietMode = args.includes('--quiet');

  // 状態表示のみ
  if (statusOnly) {
    showStatus();
    process.exit(0);
  }

  // 環境変数チェック
  if (!checkRequiredEnvVars()) {
    process.exit(1);
  }

  // 設定読み込み
  const config = loadConfig();
  const state = loadState();

  // 同期間隔の取得
  const syncIntervalMs = config.repositoryPolicy?.syncIntervalMs || DEFAULT_SYNC_INTERVAL_MS;

  // 同期が必要か判定
  if (!forceSync && !shouldSync(state, syncIntervalMs)) {
    if (!quietMode) {
      const lastSyncDate = new Date(state.lastSync);
      const nextSyncTime = new Date(lastSyncDate.getTime() + syncIntervalMs);
      log('SKIP', `同期間隔内のためスキップ (次回: ${nextSyncTime.toLocaleString()})`);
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
  const results = [];

  for (const [name, framework] of Object.entries(config.frameworks)) {
    if (!framework.enabled) {
      log('SKIP', `${name}: 無効化されています`);
      continue;
    }

    const result = syncRepository(name, framework.source, state);
    results.push(result);

    // 状態を更新
    state.repositories[name] = {
      lastSync: new Date().toISOString(),
      status: result.status,
      commit: result.commit
    };
  }

  // 全体の状態を更新
  state.lastSync = new Date().toISOString();
  saveState(state);

  if (!quietMode) {
    console.log('');
    console.log('────────────────────────────────────────────────────────────');
    console.log('  同期完了');
    console.log('════════════════════════════════════════════════════════════');
    console.log('');
  }

  // エラーがあれば警告終了
  const errors = results.filter(r => r.status === 'error');
  if (errors.length > 0) {
    process.exit(0); // エラーでも続行可能なので0で終了
  }

  process.exit(0);
}

main();
