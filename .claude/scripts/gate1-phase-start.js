#!/usr/bin/env node
/**
 * Gate 1: フェーズ開始ゲート
 *
 * 検証内容:
 * - 前フェーズが完了しているか
 * - 前フェーズのフォルダ名が「3_承認済み成果物」になっているか
 */

import { existsSync, readFileSync } from 'node:fs';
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

function checkGate1(phaseNumber) {
  const results = [];
  let passed = true;

  console.log(`\n========================================`);
  console.log(`  Gate 1: フェーズ開始ゲート (Phase ${phaseNumber})`);
  console.log(`========================================\n`);

  const projectRoot = findProjectRoot();

  if (!projectRoot) {
    console.log('❌ PROJECT_STATUS.md が見つかりません');
    process.exit(1);
  }

  // Phase 1は前フェーズチェック不要
  if (phaseNumber === 1) {
    console.log('✓ Phase 1 は前フェーズチェック不要');
    console.log('\n✅ Gate 1 PASSED\n');
    process.exit(0);
  }

  const prevPhase = phaseNumber - 1;
  const prevPhaseName = PHASE_NAMES[prevPhase];

  // Check 0: PROJECT_STATUS.md で前フェーズが N/A（機能追加プロジェクト等でスキップ）かどうか
  const statusPath = join(projectRoot, 'PROJECT_STATUS.md');
  if (existsSync(statusPath)) {
    const content = readFileSync(statusPath, 'utf-8');
    const naPattern = new RegExp(`Phase ${prevPhase}.*N/A`, 'i');
    if (naPattern.test(content)) {
      console.log(`✓ Phase ${prevPhase} は N/A（このプロジェクト種別ではスキップ）`);
      console.log('\n✅ Gate 1 PASSED\n');
      process.exit(0);
    }
  }

  // Check 1: PROJECT_STATUS.md で前フェーズが完了しているか
  if (existsSync(statusPath)) {
    const content = readFileSync(statusPath, 'utf-8');
    const phasePattern = new RegExp(`Phase ${prevPhase}.*完了`, 'i');
    if (phasePattern.test(content)) {
      console.log(`✓ PROJECT_STATUS.md: Phase ${prevPhase} 完了を確認`);
    } else {
      console.log(`❌ PROJECT_STATUS.md: Phase ${prevPhase} が完了していません`);
      passed = false;
    }
  } else {
    console.log('❌ PROJECT_STATUS.md が存在しません');
    passed = false;
  }

  // Check 2: 前フェーズのフォルダ名が「3_承認済み成果物」か
  const approvedPath = join(projectRoot, prevPhaseName, '3_承認済み成果物');
  const wipPath = join(projectRoot, prevPhaseName, '3_Work in progress');

  if (existsSync(approvedPath)) {
    console.log(`✓ ${prevPhaseName}/3_承認済み成果物 が存在`);
  } else if (existsSync(wipPath)) {
    console.log(`❌ ${prevPhaseName}/3_Work in progress がまだ存在（未承認）`);
    passed = false;
  } else {
    // v12: G-03/BYPASS-07 — WARNING→FAIL昇格（フォルダ構造不在はフェーズ未完了と同義）
    console.log(`❌ ${prevPhaseName}/3_承認済み成果物 フォルダが存在しません`);
    console.log('   前フェーズの成果物が承認され、3_承認済み成果物 にリネームされている必要があります');
    passed = false;
  }

  // 結果
  console.log('\n----------------------------------------');
  if (passed) {
    console.log('✅ Gate 1 PASSED');
    console.log(`   Phase ${phaseNumber} を開始できます\n`);
    process.exit(0);
  } else {
    console.log('❌ Gate 1 FAILED');
    console.log(`   Phase ${prevPhase} を完了してから再実行してください\n`);
    process.exit(1);
  }
}

// Main
const phaseNumber = parseInt(process.argv[2], 10);
if (isNaN(phaseNumber) || phaseNumber < 1 || phaseNumber > 7) {
  console.log('Usage: node gate1-phase-start.js <phase-number>');
  console.log('  phase-number: 1-7');
  process.exit(1);
}

checkGate1(phaseNumber);
