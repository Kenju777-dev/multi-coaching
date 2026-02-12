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

  // Check 2.5: Phase 3/4 完了時の development-handoff.json 必須チェック
  if (phaseNumber === 3 || phaseNumber === 4) {
    console.log('\n--- development-handoff.json 必須チェック ---');
    const approvedPath = join(phasePath, '3_承認済み成果物');
    const manifestPath = join(approvedPath, 'development-handoff.json');

    if (existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

        // status チェック
        if (manifest.status === 'approved') {
          console.log(`✓ マニフェスト承認済み（${manifest.approvedAt}）`);
        } else {
          console.log(`❌ マニフェストが未承認です（status: ${manifest.status}）`);
          console.log('   node .claude/scripts/generate-handoff-manifest.js ' + phaseNumber + ' --approve で承認してください');
          passed = false;
          errors.push('development-handoff.json が未承認です');
        }

        // specSummary チェック
        if (manifest.specSummary && manifest.specSummary.counts && manifest.specSummary.counts.total > 0) {
          const c = manifest.specSummary.counts;
          console.log(`✓ 仕様サマリーあり（画面${c.screens}, API${c.apis}, テーブル${c.tables}, 合計${c.total}）`);
        } else {
          console.log('⚠ 仕様サマリー（specSummary）が空または未生成です');
          console.log('  マニフェストを再生成してください: node .claude/scripts/generate-handoff-manifest.js ' + phaseNumber);
        }

        // ファイル数チェック
        if (manifest.totalFiles > 0) {
          console.log(`✓ マニフェストファイル数: ${manifest.totalFiles}件`);
        } else {
          console.log('❌ マニフェストにファイルが含まれていません');
          passed = false;
          errors.push('development-handoff.json にファイルが含まれていません');
        }
      } catch (e) {
        console.log(`❌ development-handoff.json の解析に失敗: ${e.message}`);
        passed = false;
        errors.push('development-handoff.json が不正な形式です');
      }
    } else {
      console.log(`❌ development-handoff.json が存在しません: ${manifestPath}`);
      console.log('   Phase ' + phaseNumber + ' 完了前にマニフェストを生成してください:');
      console.log('   node .claude/scripts/generate-handoff-manifest.js ' + phaseNumber);
      passed = false;
      errors.push('development-handoff.json が存在しません。マニフェストを生成してください。');
    }
  }

  // Check 3: WBS完了タスクの成果物パス実在チェック（v12: G-04/BYPASS-08）
  if (existsSync(wbsPath)) {
    console.log('\n--- WBS成果物パス突合チェック（v12: G-04/BYPASS-08） ---');
    const wbsContent = readFileSync(wbsPath, 'utf-8');
    const wbsLines = wbsContent.split('\n').filter(line => line.trim().startsWith('|'));

    // ヘッダーから「成果物」カラムの位置を特定
    const headerLine = wbsLines.find(line => /成果物|deliverable|アウトプット/i.test(line));
    if (headerLine) {
      const headerCells = headerLine.split('|').map(c => c.trim());
      const deliverableColIndex = headerCells.findIndex(c => /成果物|deliverable|アウトプット/i.test(c));
      const statusColIndex = headerCells.findIndex(c => /ステータス/i.test(c));

      if (deliverableColIndex >= 0 && statusColIndex >= 0) {
        const headerIdx = wbsLines.indexOf(headerLine);
        const dataLines = wbsLines.slice(headerIdx + 2); // ヘッダー + セパレーターをスキップ

        let checkedCount = 0;
        let missingPaths = [];

        for (const line of dataLines) {
          const cells = line.split('|').map(c => c.trim());
          const status = (cells[statusColIndex] || '').trim();
          const deliverable = (cells[deliverableColIndex] || '').trim();

          // 完了タスクで成果物パスが記載されている場合のみチェック
          if (/完了/.test(status) && deliverable && deliverable !== '-' && deliverable !== 'N/A') {
            // パスパターンを抽出（相対パスまたはファイル名）
            const pathPatterns = deliverable.match(/[\w\u3000-\u9FFF/\\._-]+\.\w{2,4}/g);
            if (pathPatterns) {
              for (const pathPattern of pathPatterns) {
                checkedCount++;
                // プロジェクトルートからの相対パスとフェーズパスからの相対パスの両方を試す
                const fullPath1 = join(projectRoot, pathPattern);
                const fullPath2 = join(phasePath, pathPattern);
                const fullPath3 = join(phasePath, '3_Work in progress', pathPattern);
                const fullPath4 = join(phasePath, '3_承認済み成果物', pathPattern);
                if (!existsSync(fullPath1) && !existsSync(fullPath2) && !existsSync(fullPath3) && !existsSync(fullPath4)) {
                  missingPaths.push(pathPattern);
                }
              }
            }
          }
        }

        if (checkedCount === 0) {
          console.log('  ⚠ WBSに成果物パスが記載されていません（チェックスキップ）');
        } else if (missingPaths.length === 0) {
          console.log(`  ✓ WBS成果物パス全件実在（${checkedCount}件チェック）`);
        } else {
          console.log(`  ⚠ WBS成果物パス不在: ${missingPaths.length}/${checkedCount}件（WARNING）`);
          for (const mp of missingPaths.slice(0, 5)) {
            console.log(`    不在: ${mp}`);
          }
          if (missingPaths.length > 5) {
            console.log(`    ... 他 ${missingPaths.length - 5}件`);
          }
          // WARNING段階（将来的にFAIL昇格予定）
        }
      } else {
        console.log('  ⚠ WBSテーブルに「成果物」または「ステータス」カラムが見つかりません');
      }
    } else {
      console.log('  ⚠ WBSテーブルに「成果物」カラムのヘッダーが見つかりません');
    }
  }

  // Check 4: N/A フェーズのチェック（機能追加プロジェクト対応）
  const statusPath = join(projectRoot, 'PROJECT_STATUS.md');
  if (existsSync(statusPath)) {
    const statusContent = readFileSync(statusPath, 'utf-8');
    const naPattern = new RegExp(`Phase ${phaseNumber}.*N/A`, 'i');
    if (naPattern.test(statusContent)) {
      console.log(`⚠ Phase ${phaseNumber} は N/A（このプロジェクト種別ではスキップ対象）`);
      console.log('  N/A フェーズに対して Gate 6 を実行する必要はありません');
    }
  }

  // Check 5: 3_Work in progressが存在するか（まだ承認前）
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
