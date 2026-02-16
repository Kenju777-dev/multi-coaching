#!/usr/bin/env node
/**
 * 外部フレームワーク連携開始スクリプト
 *
 * Usage:
 *   node .claude/scripts/external-fw-start.js <task-id> <framework> <output-path>
 *
 * Example:
 *   node .claude/scripts/external-fw-start.js Task-DEV-001 nickq-dev "C:/path/to/outputs/Task-DEV-001_UserAuth"
 */

import { readFileSync, writeFileSync, existsSync, statSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const STATE_FILE = join(__dirname, '..', 'external-fw-state.json');

// v7: E-17 — 排他制御（簡易ロック）
function acquireLock(stateFilePath) {
  const lockPath = stateFilePath + '.lock';
  if (existsSync(lockPath)) {
    const lockAge = Date.now() - statSync(lockPath).mtimeMs;
    if (lockAge < 60000) { // 1分以内のロックは有効
      throw new Error(`external-fw-state.json はロック中です（${Math.round(lockAge / 1000)}秒前に取得）`);
    }
    // 古いロックは除去
    unlinkSync(lockPath);
  }
  writeFileSync(lockPath, JSON.stringify({ pid: process.pid, time: new Date().toISOString() }));
  return () => { try { unlinkSync(lockPath); } catch (e) { /* ignore */ } };
}

function loadState() {
  if (!existsSync(STATE_FILE)) {
    return { activeLinks: [], completedLinks: [] };
  }
  return JSON.parse(readFileSync(STATE_FILE, 'utf-8'));
}

function saveState(state) {
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function main() {
  const args = process.argv.slice(2);

  if (args.length < 3) {
    console.error('');
    console.error('Usage: node external-fw-start.js <task-id> <framework> <output-path>');
    console.error('');
    console.error('Example:');
    console.error('  node external-fw-start.js Task-DEV-001 nickq-dev "C:/path/to/outputs"');
    console.error('');
    process.exit(1);
  }

  const [taskId, framework, outputPath] = args;

  // パスを正規化（Windows対応）
  const normalizedPath = outputPath.replace(/\\/g, '/');

  // v7: E-17 — ロック取得
  const releaseLock = acquireLock(STATE_FILE);
  let state;
  try {
    state = loadState();
  } catch (e) {
    releaseLock();
    throw e;
  }

  // 既存のアクティブ連携をチェック
  const existing = state.activeLinks.find(l => l.taskId === taskId);
  if (existing) {
    console.error('');
    console.error(`❌ Task ${taskId} は既に外部FW連携中です`);
    console.error(`   Framework: ${existing.framework}`);
    console.error(`   Output: ${existing.outputPath}`);
    console.error('');
    console.error('   完了するには: node .claude/scripts/external-fw-complete.js ' + taskId);
    console.error('');
    process.exit(1);
  }

  // 新しい連携を追加
  const newLink = {
    taskId,
    framework,
    outputPath: normalizedPath,
    status: 'in_progress',
    startedAt: new Date().toISOString(),
    completedAt: null,
    devVerification: null,
  };

  state.activeLinks.push(newLink);
  saveState(state);
  releaseLock(); // v7: E-17 — ロック解放

  console.log('');
  console.log('════════════════════════════════════════════════════════════');
  console.log('  外部フレームワーク連携を開始しました');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Task ID:    ${taskId}`);
  console.log(`  Framework:  ${framework}`);
  console.log(`  Output:     ${normalizedPath}`);
  console.log(`  Status:     in_progress`);
  console.log('');
  console.log('────────────────────────────────────────────────────────────');
  console.log('  このパスへの書き込みが許可されました。');
  console.log('  外部FWで仕様駆動開発を実行してください。');
  console.log('');
  console.log('  完了後:');
  console.log(`    node .claude/scripts/external-fw-complete.js ${taskId}`);
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
}

main();
