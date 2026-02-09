#!/usr/bin/env node
/**
 * Gate 6: フェーズ完了ゲート
 *
 * 検証内容:
 * - WBSの全タスクが完了しているか
 * - 4_ユーザ確認フォルダに成果物がコピーされているか
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const PHASE_NAMES = {
  1: 'phase1-構想策定',
  2: 'phase2-要件定義',
  3: 'phase3-基本設計',
  4: 'phase4-詳細設計',
  5: 'phase5-開発テスト',
  6: 'phase6-UAT',
  7: 'phase7-本番移行'
};

function findProjectRoot() {
  let dir = process.cwd();
  while (dir !== '/') {
    if (existsSync(join(dir, 'PROJECT_STATUS.md'))) {
      return dir;
    }
    if (existsSync(join(dir, 'プロジェクト', 'PROJECT_STATUS.md'))) {
      return join(dir, 'プロジェクト');
    }
    dir = join(dir, '..');
  }
  return null;
}

function checkGate6(phaseNumber) {
  let passed = true;
  const errors = [];

  console.log(`\n========================================`);
  console.log(`  Gate 6: フェーズ完了ゲート (Phase ${phaseNumber})`);
  console.log(`========================================\n`);

  const projectRoot = findProjectRoot();
  if (!projectRoot) {
    console.log('❌ PROJECT_STATUS.md が見つかりません');
    process.exit(1);
  }

  const phaseName = PHASE_NAMES[phaseNumber];
  const phasePath = join(projectRoot, phaseName);

  // Check 1: WBSの全タスクが完了しているか（テーブル行解析）
  const wbsPath = join(phasePath, '1_プロジェクト管理', 'wbs.md');
  if (existsSync(wbsPath)) {
    const wbsContent = readFileSync(wbsPath, 'utf-8');
    const tableLines = wbsContent.split('\n').filter(line => line.trim().startsWith('|'));

    // ステータスカラムの位置を特定
    const headerLine = tableLines.find(line => /ステータス/i.test(line));
    let completedCount = 0;
    let inProgressCount = 0;
    let pendingCount = 0;

    if (headerLine) {
      const headerCells = headerLine.split('|').map(c => c.trim());
      const statusColIndex = headerCells.findIndex(c => /ステータス/i.test(c));

      if (statusColIndex >= 0) {
        const headerIdx = tableLines.indexOf(headerLine);
        // ヘッダー + セパレーター行の後をデータ行とする
        const dataLines = tableLines.slice(headerIdx + 2);

        for (const line of dataLines) {
          const cells = line.split('|').map(c => c.trim());
          const status = (cells[statusColIndex] || '').trim();
          if (/完了/.test(status)) completedCount++;
          else if (/進行中|作業中/.test(status)) inProgressCount++;
          else if (/未着手|未開始/.test(status)) pendingCount++;
        }

        console.log(`  WBSステータス集計: 完了=${completedCount}, 進行中=${inProgressCount}, 未着手=${pendingCount}`);
      } else {
        // フォールバック: カラム位置特定失敗時はregexで検索
        completedCount = (wbsContent.match(/完了/gi) || []).length;
        inProgressCount = (wbsContent.match(/進行中/gi) || []).length;
        pendingCount = (wbsContent.match(/未着手/gi) || []).length;
        console.log('  ⚠ ステータスカラム位置の特定に失敗（regex フォールバック）');
      }
    } else {
      // フォールバック: ヘッダー行なしの場合はregexで検索
      completedCount = (wbsContent.match(/完了/gi) || []).length;
      inProgressCount = (wbsContent.match(/進行中/gi) || []).length;
      pendingCount = (wbsContent.match(/未着手/gi) || []).length;
      console.log('  ⚠ WBSテーブルヘッダーが見つかりません（regex フォールバック）');
    }

    if (inProgressCount === 0 && pendingCount === 0 && completedCount > 0) {
      console.log(`✓ WBS: 全タスク完了 (${completedCount}件)`);
    } else if (completedCount === 0 && inProgressCount === 0 && pendingCount === 0) {
      console.log('❌ WBS: タスクのステータスが検出できません');
      console.log('   WBSテーブルに「ステータス」カラムを追加し、各タスクの状態を記載してください');
      passed = false;
      errors.push('WBSにステータスが記載されていません');
    } else {
      console.log(`❌ WBS: 未完了タスクあり (進行中: ${inProgressCount}, 未着手: ${pendingCount})`);
      passed = false;
      errors.push('未完了タスクを完了させてください');
    }
  } else {
    console.log('❌ WBSが存在しません');
    passed = false;
    errors.push('WBSを作成してください');
  }

  // Check 2: 4_ユーザ確認フォルダに成果物がコピーされているか
  const userConfirmPath = join(phasePath, '4_ユーザ確認');
  if (existsSync(userConfirmPath)) {
    try {
      const entries = readdirSync(userConfirmPath);
      if (entries.length > 0) {
        console.log(`✓ 4_ユーザ確認フォルダに成果物あり (${entries.length}件)`);
      } else {
        console.log('❌ 4_ユーザ確認フォルダが空です');
        passed = false;
        errors.push('成果物を4_ユーザ確認フォルダにコピーしてください');
      }
    } catch (e) {
      console.log('❌ 4_ユーザ確認フォルダの読み取りに失敗');
      passed = false;
    }
  } else {
    console.log('❌ 4_ユーザ確認フォルダが存在しません');
    passed = false;
    errors.push('4_ユーザ確認フォルダを作成し、成果物をコピーしてください');
  }

  // Check 3: 3_Work in progressが存在するか（まだ承認前）
  const wipPath = join(phasePath, '3_Work in progress');
  const approvedPath = join(phasePath, '3_承認済み成果物');
  if (existsSync(wipPath)) {
    console.log('⚠ 3_Work in progress がまだ存在（ユーザー承認待ち）');
  } else if (existsSync(approvedPath)) {
    console.log('✓ 3_承認済み成果物 に変更済み');
  }

  // 結果
  console.log('\n----------------------------------------');
  if (passed) {
    console.log('✅ Gate 6 PASSED');
    console.log('   フェーズ完了の準備ができています');
    console.log('   ユーザー承認を取得してください\n');
    process.exit(0);
  } else {
    console.log('❌ Gate 6 FAILED');
    console.log('\n修正が必要な項目:');
    errors.forEach(e => console.log(`  - ${e}`));
    console.log('');
    process.exit(1);
  }
}

// Main
const phaseNumber = parseInt(process.argv[2], 10);
if (isNaN(phaseNumber) || phaseNumber < 1 || phaseNumber > 7) {
  console.log('Usage: node gate6-phase-complete.js <phase-number>');
  console.log('  phase-number: 1-7');
  process.exit(1);
}

checkGate6(phaseNumber);
