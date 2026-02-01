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

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const STATE_FILE = join(__dirname, '..', 'external-fw-state.json');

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

  const state = loadState();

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
    tddVerification: null,
  };

  state.activeLinks.push(newLink);
  saveState(state);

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
  console.log('  外部FWでTDD開発を実行してください。');
  console.log('');
  console.log('  完了後:');
  console.log(`    node .claude/scripts/external-fw-complete.js ${taskId}`);
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
}

main();
