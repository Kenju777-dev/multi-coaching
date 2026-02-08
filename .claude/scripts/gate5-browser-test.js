#!/usr/bin/env node
/**
 * Gate 5-B: ブラウザテスト検証ゲート
 *
 * 検証内容:
 * 1. evidence/mandatory-screenshots/ フォルダ存在
 * 2. 必須スクリーンショット存在
 *    - root.png または *root* パターン
 *    - login*.png パターン
 *    - dashboard*.png または after-login*.png パターン
 * 3. 最低3件のスクリーンショット
 * 4. テスト結果報告書に「Playwright」キーワード存在
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

function findFiles(dir, pattern) {
  const files = [];
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isFile() && pattern.test(entry.name)) {
        files.push(fullPath);
      }
    }
  } catch (e) {
    // ディレクトリが存在しない場合は空配列
  }
  return files;
}

function findTestResultReport(projectPath) {
  // テスト結果報告書を探す
  const possiblePaths = [
    join(projectPath, 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'プロジェクト', 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
  ];

  for (const p of possiblePaths) {
    if (existsSync(p)) {
      return p;
    }
  }

  // 再帰的に探す
  try {
    const findReport = (dir, depth = 0) => {
      if (depth > 5) return null;
      try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
          const fullPath = join(dir, entry.name);
          if (entry.isFile() && entry.name.includes('システムテスト結果報告書')) {
            return fullPath;
          }
          if (entry.isDirectory()) {
            const found = findReport(fullPath, depth + 1);
            if (found) return found;
          }
        }
      } catch (e) {}
      return null;
    };
    return findReport(projectPath);
  } catch (e) {
    return null;
  }
}

function findMandatoryScreenshotsDir(projectPath) {
  // mandatory-screenshots フォルダを探す
  const possiblePaths = [
    join(projectPath, 'テスト結果', 'システムテスト', 'evidence', 'mandatory-screenshots'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'evidence', 'mandatory-screenshots'),
    join(projectPath, 'プロジェクト', 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'evidence', 'mandatory-screenshots'),
  ];

  for (const p of possiblePaths) {
    if (existsSync(p)) {
      return p;
    }
  }

  // 再帰的に探す
  try {
    const findDir = (dir, depth = 0) => {
      if (depth > 5) return null;
      try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
          const fullPath = join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === 'mandatory-screenshots') {
              return fullPath;
            }
            const found = findDir(fullPath, depth + 1);
            if (found) return found;
          }
        }
      } catch (e) {}
      return null;
    };
    return findDir(projectPath);
  } catch (e) {
    return null;
  }
}

function checkGate5Browser(projectPath) {
  let passed = true;
  const errors = [];
  const warnings = [];

  console.log(`\n========================================`);
  console.log(`  Gate 5-B: ブラウザテスト検証ゲート`);
  console.log(`========================================\n`);

  // Check 1: mandatory-screenshots フォルダの存在
  const mandatoryDir = findMandatoryScreenshotsDir(projectPath);

  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log(`✓ mandatory-screenshots フォルダ存在: ${mandatoryDir}`);
  } else {
    console.log('❌ mandatory-screenshots フォルダが存在しません');
    passed = false;
    errors.push('mandatory-screenshots フォルダを作成し、必須スクリーンショットを保存してください');
    errors.push('パス例: テスト結果/システムテスト/evidence/mandatory-screenshots/');
  }

  // Check 2: 必須スクリーンショットの存在
  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log('\n--- 必須スクリーンショット確認 ---');

    const allFiles = readdirSync(mandatoryDir);
    const pngFiles = allFiles.filter(f => f.toLowerCase().endsWith('.png'));

    // root スクリーンショット
    const rootPattern = /root/i;
    const hasRoot = pngFiles.some(f => rootPattern.test(f));
    if (hasRoot) {
      console.log('✓ ルート画面スクリーンショット存在');
    } else {
      console.log('❌ ルート画面スクリーンショットが存在しません（root.png または *root*.png）');
      passed = false;
      errors.push('root.png を mandatory-screenshots/ に保存してください');
    }

    // login スクリーンショット
    const loginPattern = /login/i;
    const hasLogin = pngFiles.some(f => loginPattern.test(f));
    if (hasLogin) {
      console.log('✓ ログイン画面スクリーンショット存在');
    } else {
      console.log('❌ ログイン画面スクリーンショットが存在しません（login*.png）');
      passed = false;
      errors.push('login-page.png を mandatory-screenshots/ に保存してください');
    }

    // after-login / dashboard スクリーンショット
    const afterLoginPattern = /(after[-_]?login|dashboard|home)/i;
    const hasAfterLogin = pngFiles.some(f => afterLoginPattern.test(f));
    if (hasAfterLogin) {
      console.log('✓ ログイン後画面スクリーンショット存在');
    } else {
      console.log('❌ ログイン後画面スクリーンショットが存在しません（dashboard*.png または after-login*.png）');
      passed = false;
      errors.push('after-login.png または dashboard.png を mandatory-screenshots/ に保存してください');
    }

    // Check 3: 最低3件のスクリーンショット
    console.log(`\n--- スクリーンショット数確認 ---`);
    if (pngFiles.length >= 3) {
      console.log(`✓ スクリーンショット数: ${pngFiles.length} ファイル（最低3件: OK）`);
    } else {
      console.log(`❌ スクリーンショット数: ${pngFiles.length} ファイル（最低3件必要）`);
      passed = false;
      errors.push(`スクリーンショットが不足しています（現在: ${pngFiles.length}件、必要: 3件以上）`);
    }

    // スクリーンショットの最小サイズチェック（空ファイル・ダミーファイル防止）
    const MIN_SCREENSHOT_SIZE = 1024; // 1KB
    const tooSmallFiles = [];

    for (const file of pngFiles) {
      const filePath = join(mandatoryDir, file);
      try {
        const stats = statSync(filePath);
        if (stats.size < MIN_SCREENSHOT_SIZE) {
          tooSmallFiles.push({ name: file, size: stats.size });
        }
      } catch (e) {
        // statSync 失敗は無視
      }
    }

    if (tooSmallFiles.length > 0) {
      console.log(`\n--- スクリーンショットサイズ確認 ---`);
      for (const f of tooSmallFiles) {
        console.log(`❌ "${f.name}" のサイズが ${MIN_SCREENSHOT_SIZE} バイト未満です（${f.size} バイト）`);
        passed = false;
        errors.push(`スクリーンショット "${f.name}" が ${f.size} バイトしかありません（最低 ${MIN_SCREENSHOT_SIZE} バイト必要）`);
      }
    } else if (pngFiles.length > 0) {
      console.log(`\n--- スクリーンショットサイズ確認 ---`);
      console.log(`✓ 全スクリーンショットが ${MIN_SCREENSHOT_SIZE} バイト以上`);
    }

    // ファイル一覧を表示
    if (pngFiles.length > 0) {
      console.log('\n保存されているスクリーンショット:');
      pngFiles.forEach(f => console.log(`  - ${f}`));
    }
  }

  // Check 4: テスト結果報告書に Playwright キーワード
  console.log('\n--- テスト結果報告書確認 ---');
  const reportPath = findTestResultReport(projectPath);

  if (reportPath && existsSync(reportPath)) {
    console.log(`✓ テスト結果報告書存在: ${reportPath}`);

    try {
      const content = readFileSync(reportPath, 'utf-8');
      const hasPlaywright = /playwright/i.test(content);

      if (hasPlaywright) {
        console.log('✓ Playwright キーワード存在（ブラウザテスト実行の証跡）');
      } else {
        console.log('❌ Playwright キーワードが見つかりません');
        console.log('   テスト結果報告書に Playwright の使用記録が必要です');
        passed = false;
        errors.push('テスト結果報告書に Playwright キーワードがありません。Playwright MCP によるブラウザテストを実行してください。');
      }
    } catch (e) {
      console.log('⚠ テスト結果報告書の読み込みに失敗');
      warnings.push('テスト結果報告書の読み込みに失敗しました');
    }
  } else {
    console.log('⚠ テスト結果報告書が見つかりません');
    warnings.push('システムテスト結果報告書.md が見つかりません');
  }

  // 結果
  console.log('\n----------------------------------------');
  if (passed) {
    console.log('✅ Gate 5-B PASSED');
    console.log('   ブラウザテスト検証を通過しました\n');
    if (warnings.length > 0) {
      console.log('警告:');
      warnings.forEach(w => console.log(`  ⚠ ${w}`));
      console.log('');
    }
    process.exit(0);
  } else {
    console.log('❌ Gate 5-B FAILED');
    console.log('\n修正が必要な項目:');
    errors.forEach(e => console.log(`  - ${e}`));
    if (warnings.length > 0) {
      console.log('\n警告:');
      warnings.forEach(w => console.log(`  ⚠ ${w}`));
    }
    console.log('\n----------------------------------------');
    console.log('Gate 5-B を通過するには:');
    console.log('1. Playwright MCP を使用して画面テストを実行');
    console.log('2. mandatory-screenshots/ フォルダを作成');
    console.log('3. 必須スクリーンショット（root, login, after-login）を保存');
    console.log('4. 最低3件のスクリーンショットを確保');
    console.log('');
    process.exit(1);
  }
}

// Main
const projectPath = process.argv[2] || process.cwd();
checkGate5Browser(projectPath);
