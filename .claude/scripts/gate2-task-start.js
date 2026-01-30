#!/usr/bin/env node
/**
 * Gate 2: タスク開始ゲート
 *
 * 検証内容:
 * - WBSが存在するか
 * - WBSに「使用スキル」欄があるか
 * - Phase 5の場合、system-developmentが記載されているか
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

function checkGate2(phaseNumber) {
  let passed = true;

  console.log(`\n========================================`);
  console.log(`  Gate 2: タスク開始ゲート (Phase ${phaseNumber})`);
  console.log(`========================================\n`);

  const projectRoot = findProjectRoot();
  if (!projectRoot) {
    console.log('❌ PROJECT_STATUS.md が見つかりません');
    process.exit(1);
  }

  const phaseName = PHASE_NAMES[phaseNumber];
  const wbsPath = join(projectRoot, phaseName, '1_プロジェクト管理', 'wbs.md');

  // Check 1: WBSが存在するか
  if (existsSync(wbsPath)) {
    console.log(`✓ WBS存在: ${phaseName}/1_プロジェクト管理/wbs.md`);
  } else {
    console.log(`❌ WBS未作成: ${wbsPath}`);
    passed = false;
    console.log('\n----------------------------------------');
    console.log('❌ Gate 2 FAILED');
    console.log('   WBSを作成してから再実行してください\n');
    process.exit(1);
  }

  // Check 2: WBSに「使用スキル」欄があるか
  const wbsContent = readFileSync(wbsPath, 'utf-8');
  if (wbsContent.includes('使用スキル')) {
    console.log('✓ WBSに「使用スキル」欄あり');
  } else {
    console.log('❌ WBSに「使用スキル」欄がありません');
    passed = false;
  }

  // Check 3: Phase 5の場合、system-developmentが記載されているか
  if (phaseNumber === 5) {
    if (wbsContent.includes('system-development')) {
      console.log('✓ WBSに「system-development」記載あり');
    } else {
      console.log('❌ Phase 5: WBSに「system-development」が記載されていません');
      passed = false;
    }
  }

  // 結果
  console.log('\n----------------------------------------');
  if (passed) {
    console.log('✅ Gate 2 PASSED');
    console.log('   タスク実行を開始できます\n');
    process.exit(0);
  } else {
    console.log('❌ Gate 2 FAILED');
    console.log('   WBSを修正してから再実行してください\n');
    process.exit(1);
  }
}

// Main
const phaseNumber = parseInt(process.argv[2], 10);
if (isNaN(phaseNumber) || phaseNumber < 1 || phaseNumber > 7) {
  console.log('Usage: node gate2-task-start.js <phase-number>');
  console.log('  phase-number: 1-7');
  process.exit(1);
}

checkGate2(phaseNumber);
