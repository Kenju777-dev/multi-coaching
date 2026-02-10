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

  // Check 2: WBSに「使用スキル」がテーブルカラムとして存在するか
  const wbsContent = readFileSync(wbsPath, 'utf-8');
  const tableLines = wbsContent.split('\n').filter(line => line.trim().startsWith('|'));
  const skillHeaderLine = tableLines.find(line => /使用スキル/i.test(line));

  if (skillHeaderLine) {
    console.log('✓ WBSテーブルに「使用スキル」カラムあり');

    // ヘッダー行のカラム位置を特定
    const headerCells = skillHeaderLine.split('|').map(c => c.trim());
    const skillColIndex = headerCells.findIndex(c => /使用スキル/i.test(c));

    // テーブルデータ行（ヘッダーとセパレーター行を除く）でスキル記載を確認
    const headerIdx = tableLines.indexOf(skillHeaderLine);
    const dataLines = tableLines.slice(headerIdx + 2); // header + separator をスキップ
    const filledSkillRows = dataLines.filter(line => {
      const cells = line.split('|').map(c => c.trim());
      const skillCell = cells[skillColIndex] || '';
      return skillCell.length > 0 && skillCell !== '-' && !/^-+$/.test(skillCell);
    });

    if (filledSkillRows.length > 0) {
      console.log(`✓ 使用スキル記載あり（${filledSkillRows.length}タスク）`);
    } else {
      console.log('❌ WBSテーブルの「使用スキル」カラムにスキル名が記載されていません');
      passed = false;
    }
  } else if (wbsContent.includes('使用スキル')) {
    console.log('⚠ 「使用スキル」は存在しますが、テーブルカラムとして検出できません');
    console.log('   WBSテーブルのヘッダー行に | 使用スキル | を含めてください');
    passed = false;
  } else {
    console.log('❌ WBSに「使用スキル」欄がありません');
    passed = false;
  }

  // v12: H-09/BYPASS-24 — WBS最低タスク数検証（3件未満でWARNING）
  if (skillHeaderLine) {
    const headerIdx = tableLines.indexOf(skillHeaderLine);
    const wbsDataLines = tableLines.slice(headerIdx + 2).filter(line => {
      // 空行やセパレーター行を除外
      const cells = line.split('|').map(c => c.trim()).filter(c => c.length > 0);
      return cells.length > 0 && !/^-+$/.test(cells[0]);
    });
    if (wbsDataLines.length < 3) {
      console.log(`⚠ WBSタスク数が少なすぎます: ${wbsDataLines.length}件（最低3件推奨）`);
    } else {
      console.log(`✓ WBSタスク数: ${wbsDataLines.length}件`);
    }
  }

  // Check 3: Phase 5の場合、system-developmentがWBSテーブル内に記載されているか
  if (phaseNumber === 5) {
    // テーブル行内での system-development 存在を確認（本文中のコメント等を除外）
    const hasSystemDev = tableLines.some(line => line.includes('system-development'));
    if (hasSystemDev) {
      console.log('✓ WBSテーブルに「system-development」記載あり');
    } else if (wbsContent.includes('system-development')) {
      console.log('⚠ 「system-development」はWBS内に存在しますが、テーブル行にありません');
      console.log('   使用スキル欄に system-development を記載してください');
      passed = false;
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
