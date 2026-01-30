#!/usr/bin/env node
/**
 * Gate 5: 品質ゲート（Phase 5専用）
 *
 * 検証内容:
 * - ソースコードが存在するか
 * - .mesh/フォルダが存在するか（The Mesh使用証跡）
 * - ビルドが成功するか
 * - テストが通るか
 */

import { existsSync, readdirSync } from 'node:fs';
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

function checkGate5(projectPath) {
  let passed = true;
  const errors = [];

  console.log(`\n========================================`);
  console.log(`  Gate 5: 品質ゲート (Phase 5)`);
  console.log(`========================================\n`);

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

  // 結果
  console.log('\n----------------------------------------');
  if (passed) {
    console.log('✅ Gate 5 PASSED');
    console.log('   品質ゲートを通過しました\n');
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
