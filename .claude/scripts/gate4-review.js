#!/usr/bin/env node
/**
 * Gate 4: レビューゲート
 *
 * 検証内容:
 * - レビュー報告書が存在するか
 * - 最低文字数チェック（空に近いファイル防止）
 * - 「形式レビュー」「内容レビュー」両方の記載があるか
 * - PASS/FAIL判定の記載があるか
 * - チェックリストテーブルの存在
 * - 指摘サマリーの存在（WARNING）
 * - レビュー対象ファイルの実在チェック（v4: A-05対応）
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

function checkGate4(reviewFilePath) {
  let passed = true;

  console.log(`\n========================================`);
  console.log(`  Gate 4: レビューゲート`);
  console.log(`========================================\n`);

  // Check 1: レビュー報告書が存在するか
  if (existsSync(reviewFilePath)) {
    console.log(`✓ レビュー報告書存在: ${reviewFilePath}`);
  } else {
    console.log(`❌ レビュー報告書が存在しません: ${reviewFilePath}`);
    console.log('\n----------------------------------------');
    console.log('❌ Gate 4 FAILED');
    console.log('   レビューを実施してから再実行してください\n');
    process.exit(1);
  }

  const content = readFileSync(reviewFilePath, 'utf-8');

  // Check 2: 最低文字数チェック（空に近いファイル防止）
  const MIN_REVIEW_LENGTH = 500;
  if (content.length >= MIN_REVIEW_LENGTH) {
    console.log(`✓ レビュー報告書の文字数: ${content.length}文字（最低${MIN_REVIEW_LENGTH}文字: OK）`);
  } else {
    console.log(`❌ レビュー報告書の文字数が不足しています: ${content.length}文字（最低${MIN_REVIEW_LENGTH}文字必要）`);
    passed = false;
  }

  // Check 3: 形式レビューの記載があるか
  if (content.includes('形式レビュー') || content.includes('第1層')) {
    console.log('✓ 「形式レビュー」の記載あり');
  } else {
    console.log('❌ 「形式レビュー」の記載がありません');
    passed = false;
  }

  // Check 4: 内容レビューの記載があるか
  if (content.includes('内容レビュー') || content.includes('第2層')) {
    console.log('✓ 「内容レビュー」の記載あり');
  } else {
    console.log('❌ 「内容レビュー」の記載がありません');
    passed = false;
  }

  // Check 5: PASS/FAIL判定が独立行として存在するか（v12: G-02/BYPASS-06 強化）
  // 文中の PASS/FAIL を除外し、「レビュー結果: PASS」形式の独立行を要求
  const verdictLinePattern = /^(?:#+\s*)?レビュー結果[：:]\s*(PASS|FAIL)/m;
  if (verdictLinePattern.test(content)) {
    const match = content.match(verdictLinePattern);
    console.log(`✓ 判定結果の記載あり（独立行: レビュー結果: ${match[1]}）`);
  } else if (content.includes('PASS') || content.includes('FAIL')) {
    console.log('❌ PASS/FAILが文中に存在しますが、「レビュー結果: PASS」形式の独立行がありません');
    console.log('   「## レビュー結果: PASS」または「レビュー結果: FAIL」を独立行として記載してください');
    passed = false;
  } else {
    console.log('❌ 判定結果（PASS/FAIL）の記載がありません');
    passed = false;
  }

  // Check 6: チェックリストテーブルの存在 + 最低5項目（v12: G-02/BYPASS-06 強化）
  const hasChecklist = /\|.*チェック.*\|/i.test(content) || /\|.*確認.*\|.*結果.*\|/i.test(content) || /- \[[ x]\]/i.test(content);
  if (hasChecklist) {
    // テーブル行数をカウント（ヘッダー行とセパレーター行を除外）
    const MIN_CHECKLIST_ROWS = 5;
    const tableLines = content.split('\n').filter(line => {
      const trimmed = line.trim();
      // テーブル行（|で始まる）かつセパレーター行（|---|）でない
      return trimmed.startsWith('|') && !/^\|[\s-:]+\|/.test(trimmed);
    });
    // ヘッダー行を除外（最初のテーブル行はヘッダーと見なす）
    const dataRows = tableLines.length > 1 ? tableLines.length - 1 : tableLines.length;

    // チェックボックス形式もカウント
    const checkboxLines = content.split('\n').filter(line => /- \[[ x]\]/i.test(line.trim()));
    const totalCheckItems = Math.max(dataRows, checkboxLines.length);

    if (totalCheckItems >= MIN_CHECKLIST_ROWS) {
      console.log(`✓ チェックリストの記載あり（${totalCheckItems}項目、最低${MIN_CHECKLIST_ROWS}項目: OK）`);
    } else {
      console.log(`❌ チェックリストの項目数不足: ${totalCheckItems}項目（最低${MIN_CHECKLIST_ROWS}項目必要）`);
      console.log('   レビュー報告書のチェックリストに十分な項目を記載してください');
      passed = false;
    }
  } else {
    console.log('❌ チェックリスト（テーブルまたはチェックボックス）がありません');
    console.log('   レビュー報告書にはチェック項目と結果を含むテーブルが必要です');
    passed = false;
  }

  // Check 7: 指摘サマリーの存在
  const hasSummary = /指摘.*サマリー|指摘.*件|Critical.*\d|Major.*\d/i.test(content);
  if (hasSummary) {
    console.log('✓ 指摘サマリーの記載あり');
  } else {
    console.log('⚠ 指摘サマリー（Critical/Major件数等）がありません');
  }

  // Check 9: 照合証跡チェック（v15: 照合型改革）
  console.log('\n--- 照合レビュー証跡チェック ---');
  const hasUpstreamRef = /入力A|上流成果物|照合対象|あるべき姿/.test(content);
  const hasIdPattern = /(?:SCR|API|TBL|FR|IF|DAT|SC|CL|SEQ|E|NFR|BR)-\d{2,4}/.test(content);
  const hasCoverage = /\d+件中\d+件|\d+\/\d+.*(?:\d+%|%)/.test(content);

  if (hasUpstreamRef && hasIdPattern && hasCoverage) {
    console.log('✓ 照合レビューの証跡あり（上流参照 + ID抽出 + カバレッジ計算）');
  } else {
    console.log('⚠ 照合レビューの証跡が不完全です（WARNING — FAILにはしません）');
    if (!hasUpstreamRef) console.log('   - 上流成果物（入力A）の参照が見つかりません');
    if (!hasIdPattern) console.log('   - 仕様ID（SCR-xxx, API-xxx等）が見つかりません');
    if (!hasCoverage) console.log('   - カバレッジ（XX件中YY件）が見つかりません');
  }

  // Check 10: 「問題なし」過剰使用検出（v15）
  const okPhrases = (content.match(/問題な[いし]|特に問題|概ね一致|全体的に良好/g) || []).length;
  if (okPhrases > 3) {
    console.log(`⚠ 曖昧な肯定表現が多すぎます（${okPhrases}回）— 照合結果は件数で報告してください（WARNING）`);
  } else {
    console.log('✓ 曖昧な肯定表現の過剰使用なし');
  }

  // Check 8: レビュー対象ファイルの実在チェック（v4: A-05対応）
  console.log('\n--- レビュー対象ファイル実在チェック ---');
  // レビュー報告書からファイルパスパターンを抽出
  const filePathPatterns = [
    /(?:src|lib|app|pages|components|utils|hooks|services|routes|models)\/[\w/.-]+\.\w+/g,   // src/xxx.ts 等
    /`([^`]+\.\w{2,4})`/g,   // バッククォート内のファイル名
  ];

  const referencedFiles = new Set();
  for (const pattern of filePathPatterns) {
    const matches = content.matchAll(pattern);
    for (const match of matches) {
      const filePath = match[1] || match[0];
      // テスト結果やテンプレートパスを除外
      if (!/template|example|サンプル/i.test(filePath)) {
        referencedFiles.add(filePath);
      }
    }
  }

  if (referencedFiles.size > 0) {
    // レビューファイルのディレクトリからプロジェクトルートを推定（E-25/F-09改善）
    let projectRoot = dirname(reviewFilePath);
    let projectRootFound = false;
    // reviews/ ディレクトリの親を探す（.project-config.json、package.json、src の順で探索）
    for (let i = 0; i < 5; i++) {
      if (existsSync(join(projectRoot, '.project-config.json'))) {
        projectRootFound = true;
        break;
      }
      if (existsSync(join(projectRoot, 'package.json')) || existsSync(join(projectRoot, 'src'))) {
        projectRootFound = true;
        break;
      }
      projectRoot = dirname(projectRoot);
    }

    if (!projectRootFound) {
      console.log(`⚠ プロジェクトルートの推定に失敗しました（WARNING: ${projectRoot}）`);
      console.log('   .project-config.json / package.json / src が見つかりませんでした');
      // WARNING扱いにしてFAILにはしない（推定失敗はファイル実在チェックをスキップ）
    } else {
      let foundCount = 0;
      let checkedCount = 0;
      for (const fp of referencedFiles) {
        const fullPath = join(projectRoot, fp);
        if (existsSync(fullPath)) foundCount++;
        checkedCount++;
        if (checkedCount >= 10) break; // 最大10件チェック
      }

      if (foundCount > 0) {
        console.log(`✓ レビュー対象ファイル実在: ${foundCount}/${checkedCount}件（参照総数: ${referencedFiles.size}件, ルート: ${projectRoot}）`);
      } else {
        console.log(`❌ レビュー対象ファイルが1件も実在しません（参照: ${referencedFiles.size}件, ルート: ${projectRoot}）`);
        console.log('   レビュー報告書が実際のソースコードを参照しているか確認してください');
        passed = false;
      }
    }
  } else {
    console.log('⚠ レビュー報告書にファイルパスの参照がありません（WARNING）');
  }

  // 結果
  console.log('\n----------------------------------------');
  if (passed) {
    console.log('✅ Gate 4 PASSED');
    console.log('   レビューが適切に実施されています\n');
    process.exit(0);
  } else {
    console.log('❌ Gate 4 FAILED');
    console.log('   二層レビュー（形式＋内容）を実施してください\n');
    process.exit(1);
  }
}

// Main
const reviewFilePath = process.argv[2];
if (!reviewFilePath) {
  console.log('Usage: node gate4-review.js <review-file-path>');
  process.exit(1);
}

checkGate4(reviewFilePath);
