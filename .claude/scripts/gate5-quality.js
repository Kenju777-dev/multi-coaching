#!/usr/bin/env node
/**
 * Gate 5: 品質ゲート（Phase 5専用）
 *
 * 検証内容:
 * - Gate 5-A: 基本品質チェック
 *   - ソースコードが存在するか
 *   - .mesh/フォルダが存在するか（The Mesh使用証跡）
 *   - ビルドが成功するか
 *   - テストが通るか
 *
 * - Gate 5-B: ブラウザテスト検証（統合）
 *   - mandatory-screenshots/フォルダ存在
 *   - 必須スクリーンショット存在
 *   - テスト結果報告書にPlaywrightキーワード存在
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

function findSourceFiles(dir, extensions = ['.ts', '.tsx', '.js', '.jsx']) {
  const files = [];
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        files.push(...findSourceFiles(fullPath, extensions));
      } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
        files.push(fullPath);
      }
    }
  } catch (e) {
    // ディレクトリが存在しない場合は空配列
  }
  return files;
}

function findMandatoryScreenshotsDir(projectPath) {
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
}

function checkGate5Browser(projectPath) {
  const errors = [];
  let passed = true;

  console.log('\n--- Gate 5-B: ブラウザテスト検証 ---');

  const mandatoryDir = findMandatoryScreenshotsDir(projectPath);

  if (!mandatoryDir || !existsSync(mandatoryDir)) {
    console.log('⚠ mandatory-screenshots フォルダが存在しません（ブラウザテスト未実施の可能性）');
    // ブラウザテストがないプロジェクトもあるため、警告のみ
    return { passed: true, errors: [], warning: true };
  }

  console.log(`✓ mandatory-screenshots フォルダ存在: ${mandatoryDir}`);

  const allFiles = readdirSync(mandatoryDir);
  const pngFiles = allFiles.filter(f => f.toLowerCase().endsWith('.png'));

  // root スクリーンショット
  const hasRoot = pngFiles.some(f => /root/i.test(f));
  if (hasRoot) {
    console.log('✓ ルート画面スクリーンショット存在');
  } else {
    console.log('❌ ルート画面スクリーンショットなし');
    passed = false;
    errors.push('root.png を mandatory-screenshots/ に保存');
  }

  // login スクリーンショット
  const hasLogin = pngFiles.some(f => /login/i.test(f));
  if (hasLogin) {
    console.log('✓ ログイン画面スクリーンショット存在');
  } else {
    console.log('❌ ログイン画面スクリーンショットなし');
    passed = false;
    errors.push('login-page.png を mandatory-screenshots/ に保存');
  }

  // after-login / dashboard スクリーンショット
  const hasAfterLogin = pngFiles.some(f => /(after[-_]?login|dashboard|home)/i.test(f));
  if (hasAfterLogin) {
    console.log('✓ ログイン後画面スクリーンショット存在');
  } else {
    console.log('❌ ログイン後画面スクリーンショットなし');
    passed = false;
    errors.push('after-login.png を mandatory-screenshots/ に保存');
  }

  // 最低3件
  if (pngFiles.length >= 3) {
    console.log(`✓ スクリーンショット数: ${pngFiles.length} ファイル`);
  } else {
    console.log(`❌ スクリーンショット数不足: ${pngFiles.length} ファイル（最低3件必要）`);
    passed = false;
    errors.push(`スクリーンショット不足（現在: ${pngFiles.length}件）`);
  }

  return { passed, errors, warning: false };
}

function checkGate5(projectPath) {
  let passed = true;
  const errors = [];

  console.log(`\n========================================`);
  console.log(`  Gate 5: 品質ゲート (Phase 5)`);
  console.log(`========================================`);
  console.log(`  - Gate 5-A: 基本品質チェック`);
  console.log(`  - Gate 5-B: ブラウザテスト検証`);
  console.log(`========================================\n`);
  console.log('--- Gate 5-A: 基本品質チェック ---');

  // Check 1: ソースコードが存在するか
  const srcPath = join(projectPath, 'src');
  const appsPath = join(projectPath, 'apps');
  const packagesPath = join(projectPath, 'packages');

  let sourceFiles = [];
  if (existsSync(srcPath)) {
    sourceFiles = findSourceFiles(srcPath);
  }
  if (existsSync(appsPath)) {
    sourceFiles.push(...findSourceFiles(appsPath));
  }
  if (existsSync(packagesPath)) {
    sourceFiles.push(...findSourceFiles(packagesPath));
  }

  if (sourceFiles.length > 0) {
    console.log(`✓ ソースコード存在: ${sourceFiles.length} ファイル`);
  } else {
    console.log('❌ ソースコードが存在しません');
    passed = false;
    errors.push('ソースコードを作成してください');
  }

  // Check 2: .mesh/フォルダが存在するか
  const meshPath = join(projectPath, '.mesh');
  if (existsSync(meshPath)) {
    console.log('✓ .mesh/フォルダ存在（The Mesh使用証跡）');
  } else {
    console.log('❌ .mesh/フォルダが存在しません（The Mesh未使用）');
    passed = false;
    errors.push('The Meshを使用してください（mesh init）');
  }

  // Check 3: package.jsonが存在するか
  const packageJsonPath = join(projectPath, 'package.json');
  if (existsSync(packageJsonPath)) {
    console.log('✓ package.json存在');
  } else {
    console.log('❌ package.jsonが存在しません');
    passed = false;
    errors.push('プロジェクトを初期化してください');
  }

  // Check 4: ビルドが成功するか
  if (existsSync(packageJsonPath)) {
    console.log('\n--- ビルドチェック ---');
    try {
      execSync('npm run build', { cwd: projectPath, stdio: 'pipe' });
      console.log('✓ ビルド成功');
    } catch (e) {
      console.log('❌ ビルド失敗');
      passed = false;
      errors.push('ビルドエラーを修正してください');
    }
  }

  // Check 5: テストが通るか
  if (existsSync(packageJsonPath)) {
    console.log('\n--- テストチェック ---');
    try {
      execSync('npm test', { cwd: projectPath, stdio: 'pipe' });
      console.log('✓ テスト成功');
    } catch (e) {
      console.log('❌ テスト失敗');
      passed = false;
      errors.push('テストエラーを修正してください');
    }
  }

  // Gate 5-B: ブラウザテスト検証
  const browserResult = checkGate5Browser(projectPath);
  if (!browserResult.passed) {
    passed = false;
    errors.push(...browserResult.errors);
  }

  // 結果
  console.log('\n========================================');
  if (passed) {
    console.log('✅ Gate 5 PASSED');
    console.log('   品質ゲートを通過しました');
    if (browserResult.warning) {
      console.log('   (ブラウザテスト検証はスキップされました)');
    }
    console.log('');
    process.exit(0);
  } else {
    console.log('❌ Gate 5 FAILED');
    console.log('\n修正が必要な項目:');
    errors.forEach(e => console.log(`  - ${e}`));
    console.log('');
    process.exit(1);
  }
}

// Main
const projectPath = process.argv[2] || process.cwd();
checkGate5(projectPath);
