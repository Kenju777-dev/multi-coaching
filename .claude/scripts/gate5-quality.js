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

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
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
    console.log('❌ mandatory-screenshots フォルダが存在しません');
    console.log('   Phase 5 ではブラウザテスト（Playwright）の実行が必須です');
    console.log('   パス例: テスト結果/システムテスト/evidence/mandatory-screenshots/');
    return {
      passed: false,
      errors: [
        'mandatory-screenshots フォルダが存在しません。Playwright でブラウザテストを実行し、スクリーンショットを保存してください。'
      ],
      warning: false
    };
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
    for (const f of tooSmallFiles) {
      console.log(`❌ "${f.name}" のサイズが ${MIN_SCREENSHOT_SIZE} バイト未満（${f.size} バイト）`);
      passed = false;
      errors.push(`スクリーンショット "${f.name}" が ${f.size} バイトしかありません（最低 ${MIN_SCREENSHOT_SIZE} バイト必要）`);
    }
  } else if (pngFiles.length > 0) {
    console.log(`✓ 全スクリーンショットが ${MIN_SCREENSHOT_SIZE} バイト以上`);
  }

  return { passed, errors, warning: false };
}

function scanTestFilesForMockViolations(dir) {
  const violations = [];
  const BANNED = [
    { regex: /vi\.mock\s*\(/, name: 'vi.mock()' },
    { regex: /jest\.mock\s*\(/, name: 'jest.mock()' },
    { regex: /vi\.spyOn\s*\([^)]*\)\s*\.mock(?:Implementation|ReturnValue|ResolvedValue|RejectedValue)/, name: 'vi.spyOn().mock*()' },
    { regex: /jest\.spyOn\s*\([^)]*\)\s*\.mock(?:Implementation|ReturnValue|ResolvedValue|RejectedValue)/, name: 'jest.spyOn().mock*()' },
    { regex: /new\s+Hono\s*\(/, name: 'new Hono()' },
    { regex: /express\s*\(\s*\)/, name: 'express()' },
  ];

  function scan(d) {
    try {
      const entries = readdirSync(d, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name === 'dist') continue;
        const full = join(d, entry.name);
        if (entry.isDirectory()) {
          scan(full);
        } else if (entry.isFile() && (/\.test\.tsx?$/.test(entry.name) || /\.spec\.tsx?$/.test(entry.name))) {
          const content = readFileSync(full, 'utf-8');
          const lines = content.split('\n');
          for (let i = 0; i < lines.length; i++) {
            const trimmed = lines[i].trim();
            if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue;
            const codeOnly = lines[i].replace(/\/\/.*$/, '');
            for (const b of BANNED) {
              if (b.regex.test(codeOnly)) {
                violations.push({ file: full, line: i + 1, pattern: b.name });
              }
            }
          }
        }
      }
    } catch {}
  }

  scan(dir);
  return violations;
}

function checkGate5C(projectPath) {
  console.log('\n--- Gate 5-C: モック禁止チェック ---');

  const testDirs = [
    join(projectPath, 'tests'),
    join(projectPath, 'test'),
    join(projectPath, 'src'),
  ].filter(d => existsSync(d));

  if (testDirs.length === 0) {
    console.log('⚠ テストディレクトリが見つかりません（スキップ）');
    return { passed: true, errors: [], skipped: true };
  }

  let allViolations = [];
  for (const dir of testDirs) {
    allViolations = allViolations.concat(scanTestFilesForMockViolations(dir));
  }

  if (allViolations.length === 0) {
    console.log('✓ 禁止モックパターンなし');
    return { passed: true, errors: [] };
  }

  console.log(`❌ 禁止モックパターン検出: ${allViolations.length}件`);
  for (const v of allViolations.slice(0, 10)) {
    console.log(`  ${v.pattern} — ${v.file}:${v.line}`);
  }
  if (allViolations.length > 10) {
    console.log(`  ... 他 ${allViolations.length - 10}件`);
  }

  return {
    passed: false,
    errors: [`禁止モックパターンが ${allViolations.length}件検出されました。DI パターン（createApp + mockRepository）に変更してください。`],
  };
}

function checkGate5D(projectPath) {
  console.log('\n--- Gate 5-D: エンドポイント完全性チェック ---');

  // .test-quality-metrics.json から NickQ-dev のチェック結果を読み取る
  const metricsFile = join(projectPath, '.test-quality-metrics.json');
  if (existsSync(metricsFile)) {
    try {
      const metrics = JSON.parse(readFileSync(metricsFile, 'utf-8'));
      if (metrics.metrics?.endpointCoverage === 'complete') {
        console.log('✓ 全エンドポイントにテストあり（NickQ-dev チェック結果）');
        return { passed: true, errors: [] };
      } else if (metrics.metrics?.endpointCoverage) {
        console.log(`❌ エンドポイント未カバー: ${metrics.metrics.endpointCoverage}`);
        return {
          passed: false,
          errors: [`エンドポイントカバレッジ不足: ${metrics.metrics.endpointCoverage}`],
        };
      }
    } catch {}
  }

  // endpoint-spec.json の存在確認
  const specPaths = [
    join(projectPath, 'specs', 'endpoint-spec.json'),
    join(projectPath, '.claude', 'config', 'endpoint-spec.json'),
    join(projectPath, '.task-handoff', 'endpoint-spec.json'),
  ];

  const specExists = specPaths.some(p => existsSync(p));
  if (!specExists) {
    console.log('⚠ endpoint-spec.json が見つかりません（スキップ）');
    return { passed: true, errors: [], skipped: true };
  }

  console.log('⚠ NickQ-dev の品質メトリクスがありません。手動でエンドポイント確認が必要です。');
  return { passed: true, errors: [], warning: true };
}

function checkGate5(projectPath) {
  let passed = true;
  const errors = [];

  console.log(`\n========================================`);
  console.log(`  Gate 5: 品質ゲート (Phase 5)`);
  console.log(`========================================`);
  console.log(`  - Gate 5-A: 基本品質チェック`);
  console.log(`  - Gate 5-B: ブラウザテスト検証`);
  console.log(`  - Gate 5-C: モック禁止チェック`);
  console.log(`  - Gate 5-D: エンドポイント完全性チェック`);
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

  // Gate 5-C: モック禁止チェック
  const mockResult = checkGate5C(projectPath);
  if (!mockResult.passed) {
    passed = false;
    errors.push(...mockResult.errors);
  }

  // Gate 5-D: エンドポイント完全性チェック（Gate 5-C が FAIL なら SKIP）
  if (mockResult.passed) {
    const endpointResult = checkGate5D(projectPath);
    if (!endpointResult.passed) {
      passed = false;
      errors.push(...endpointResult.errors);
    }
  } else {
    console.log('\n--- Gate 5-D: エンドポイント完全性チェック ---');
    console.log('⚠ Gate 5-C が FAIL のためスキップ（モック修正後に再実行してください）');
  }

  // 結果
  console.log('\n========================================');
  if (passed) {
    console.log('✅ Gate 5 PASSED');
    console.log('   品質ゲートを通過しました');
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
