#!/usr/bin/env node
/**
 * Gate 4: レビューゲート
 *
 * 検証内容:
 * - レビュー報告書が存在するか
 * - 「形式レビュー」「内容レビュー」両方の記載があるか
 */

import { existsSync, readFileSync } from 'node:fs';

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

  // Check 2: 形式レビューの記載があるか
  if (content.includes('形式レビュー') || content.includes('第1層')) {
    console.log('✓ 「形式レビュー」の記載あり');
  } else {
    console.log('❌ 「形式レビュー」の記載がありません');
    passed = false;
  }

  // Check 3: 内容レビューの記載があるか
  if (content.includes('内容レビュー') || content.includes('第2層')) {
    console.log('✓ 「内容レビュー」の記載あり');
  } else {
    console.log('❌ 「内容レビュー」の記載がありません');
    passed = false;
  }

  // Check 4: PASS/FAIL判定の記載があるか
  if (content.includes('PASS') || content.includes('FAIL')) {
    console.log('✓ 判定結果の記載あり');
  } else {
    console.log('⚠ 判定結果（PASS/FAIL）の記載がありません');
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
