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

  // Check 1: WBSの全タスクが完了しているか
  const wbsPath = join(phasePath, '1_プロジェクト管理', 'wbs.md');
  if (existsSync(wbsPath)) {
    const wbsContent = readFileSync(wbsPath, 'utf-8');

    // ステータスをカウント
    const completedCount = (wbsContent.match(/ステータス.*完了/gi) || []).length;
    const inProgressCount = (wbsContent.match(/ステータス.*進行中/gi) || []).length;
    const pendingCount = (wbsContent.match(/ステータス.*未着手/gi) || []).length;

    if (inProgressCount === 0 && pendingCount === 0 && completedCount > 0) {
      console.log(`✓ WBS: 全タスク完了 (${completedCount}件)`);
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

  // Check 3: Phase 3 のプロトタイプ資産が存在するか
  if (phaseNumber === 3) {
    console.log('\n■ プロトタイプ資産チェック\n');

    const approvedDir = join(phasePath, '3_承認済み成果物');
    const prototypeDir = join(approvedDir, 'プロトタイプ');
    const htmlPrototypeDir = join(approvedDir, 'prototype');

    // HTMLプロトタイプの存在確認
    if (existsSync(htmlPrototypeDir)) {
      const htmlFiles = readdirSync(htmlPrototypeDir).filter(f => f.endsWith('.html'));
      if (htmlFiles.length > 0) {
        console.log(`✓ HTMLプロトタイプ: ${htmlFiles.length}画面 (prototype/)`);
      }
    }

    // Reactプロトタイプの検証
    if (existsSync(prototypeDir)) {
      const templatesDir = join(prototypeDir, 'src', 'templates');
      const componentsDir = join(prototypeDir, 'src', 'components');
      const designDir = join(prototypeDir, 'design');

      let protoOk = true;

      // templates/ チェック
      if (existsSync(templatesDir)) {
        const templates = readdirSync(templatesDir).filter(f => f.endsWith('.tsx') || f.endsWith('.jsx'));
        if (templates.length > 0) {
          console.log(`✓ UIテンプレート: ${templates.length}ファイル (プロトタイプ/src/templates/)`);
        } else {
          console.log('❌ プロトタイプ/src/templates/ にテンプレートファイルがありません');
          protoOk = false;
        }
      } else {
        console.log('❌ プロトタイプ/src/templates/ が存在しません');
        protoOk = false;
      }

      // components/ チェック
      if (existsSync(componentsDir)) {
        const components = readdirSync(componentsDir);
        if (components.length > 0) {
          console.log(`✓ 共通コンポーネント: ${components.length}件 (プロトタイプ/src/components/)`);
        } else {
          console.log('❌ プロトタイプ/src/components/ が空です');
          protoOk = false;
        }
      } else {
        console.log('❌ プロトタイプ/src/components/ が存在しません');
        protoOk = false;
      }

      // design/ チェック
      if (existsSync(designDir)) {
        const designFiles = readdirSync(designDir);
        if (designFiles.length > 0) {
          console.log(`✓ デザイントークン: ${designFiles.length}ファイル (プロトタイプ/design/)`);
        } else {
          console.log('❌ プロトタイプ/design/ が空です');
          protoOk = false;
        }
      } else {
        console.log('❌ プロトタイプ/design/ が存在しません');
        protoOk = false;
      }

      // README.md の「状態」チェック
      const readmePath = join(prototypeDir, 'README.md');
      if (existsSync(readmePath)) {
        const readmeContent = readFileSync(readmePath, 'utf-8');
        if (readmeContent.includes('状態: 未作成') || readmeContent.includes('状態：未作成')) {
          console.log('❌ プロトタイプREADME.md の状態が「未作成」のままです');
          protoOk = false;
        }
      }

      if (!protoOk) {
        console.log('\n⚠ プロトタイプのReactコンポーネント化が未完了です');
        console.log('  Phase 5でUIを正しく引き継ぐには以下が必要です:');
        console.log('  - プロトタイプ/src/templates/ に全画面のUIテンプレート(.tsx)');
        console.log('  - プロトタイプ/src/components/ に共通UIコンポーネント');
        console.log('  - プロトタイプ/design/ にデザイントークン(tokens.json)');
        passed = false;
        errors.push('プロトタイプのReactコンポーネント化を完了してください');
      }
    } else {
      console.log('❌ プロトタイプ/ フォルダが存在しません');
      passed = false;
      errors.push('プロトタイプを作成してください（NickQ-prototypeで作成）');
    }
  }

  // Check 4: 3_Work in progressが存在するか（まだ承認前）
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
