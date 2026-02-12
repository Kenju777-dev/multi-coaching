#!/usr/bin/env node
/**
 * Gate 2.5: 仕様書登録ゲート（Phase 5専用）
 *
 * Phase 3/4 の開発引継ぎマニフェストと、承認済み成果物フォルダの状況を照合する。
 * マニフェストに記載された全ファイルが承認済み成果物フォルダに存在することを検証する。
 *
 * 検証内容:
 * - Phase 3/4 の development-handoff.json が存在し、承認済みか
 * - マニフェストの全ファイルが承認済み成果物フォルダに存在するか
 * - 独自作成ファイル（マニフェストにないファイル）が存在しないか
 *
 * Usage:
 *   node gate2-5-spec-registration.js [project-path]
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename, relative } from 'node:path';

// プロジェクトルートを探す
function findProjectRoot(startPath) {
  let dir = startPath || process.cwd();

  if (existsSync(join(dir, 'PROJECT_STATUS.md'))) {
    return dir;
  }

  if (existsSync(join(dir, 'プロジェクト', 'PROJECT_STATUS.md'))) {
    return join(dir, 'プロジェクト');
  }

  return null;
}

// マニフェストを読み込み
function loadManifest(projectRoot, phaseNumber) {
  const phaseName = phaseNumber === 3 ? 'phase3-基本設計' : 'phase4-詳細設計';
  const manifestPath = join(projectRoot, phaseName, '3_承認済み成果物', 'development-handoff.json');

  if (!existsSync(manifestPath)) {
    return { exists: false, path: manifestPath };
  }

  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));

    // v7: E-19 — マニフェスト基本バリデーション
    if (!manifest || typeof manifest !== 'object') {
      return { exists: false, error: 'マニフェストが空またはオブジェクトではありません', path: manifestPath };
    }
    if (!manifest.files || !Array.isArray(manifest.files) || manifest.files.length === 0) {
      return { exists: false, error: 'マニフェストにファイルリスト（files）がありません', path: manifestPath };
    }
    if (!manifest.status) {
      return { exists: false, error: 'マニフェストにステータス（status）がありません', path: manifestPath };
    }

    return { exists: true, manifest, path: manifestPath };
  } catch (e) {
    return { exists: false, error: e.message, path: manifestPath };
  }
}

// 承認済み成果物フォルダをスキャン（Phase 3 + Phase 4）
function scanApprovedDeliverables(projectRoot) {
  const phase3Path = join(projectRoot, 'phase3-基本設計', '3_承認済み成果物');
  const phase4Path = join(projectRoot, 'phase4-詳細設計', '3_承認済み成果物');

  const files = [];
  let foundAny = false;

  function scanDir(dirPath, relativePath = '') {
    if (!existsSync(dirPath)) return;
    const entries = readdirSync(dirPath);
    for (const entry of entries) {
      const fullPath = join(dirPath, entry);
      const relPath = relativePath ? `${relativePath}/${entry}` : entry;
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        scanDir(fullPath, relPath);
      } else {
        // development-handoff.json 自体は除外（マニフェストファイル）
        if (entry !== 'development-handoff.json') {
          files.push(relPath);
        }
      }
    }
  }

  if (existsSync(phase3Path)) {
    foundAny = true;
    scanDir(phase3Path);
  }
  if (existsSync(phase4Path)) {
    foundAny = true;
    scanDir(phase4Path);
  }

  if (!foundAny) {
    return { exists: false, path: `${phase3Path} / ${phase4Path}` };
  }

  return { exists: true, files, path: `Phase 3/4 承認済み成果物フォルダ` };
}

// ファイル名の正規化（パス区切り、拡張子など）
function normalizeFileName(fileName) {
  return fileName
    .replace(/\\/g, '/')
    .toLowerCase();
}

// 検証実行
function checkGate25(projectPath) {
  let passed = true;
  const errors = [];
  const warnings = [];

  console.log('\n========================================');
  console.log('  Gate 2.5: 仕様書登録ゲート (Phase 5)');
  console.log('========================================\n');

  const projectRoot = findProjectRoot(projectPath);
  if (!projectRoot) {
    console.log('❌ PROJECT_STATUS.md が見つかりません');
    process.exit(1);
  }

  // マニフェストの確認
  console.log('■ マニフェスト確認\n');

  const manifests = [];
  for (const phaseNum of [3, 4]) {
    const result = loadManifest(projectRoot, phaseNum);
    const phaseName = phaseNum === 3 ? 'Phase 3 (基本設計)' : 'Phase 4 (詳細設計)';

    if (!result.exists) {
      console.log(`❌ ${phaseName}: マニフェストなし`);
      console.log(`   期待パス: ${result.path}`);
      passed = false;
      errors.push(`${phaseName} のマニフェストを生成してください`);
    } else if (result.manifest.status !== 'approved') {
      console.log(`⚠ ${phaseName}: マニフェスト未承認 (status: ${result.manifest.status})`);
      warnings.push(`${phaseName} のマニフェストを承認してください`);
    } else {
      console.log(`✓ ${phaseName}: マニフェスト承認済み (${result.manifest.totalFiles}件)`);
      manifests.push(result.manifest);
    }
  }

  if (manifests.length === 0) {
    console.log('\n❌ 有効なマニフェストがありません');
    console.log('   Phase 3/4 完了時にマニフェストを生成・承認してください');
    process.exit(1);
  }

  // 承認済み成果物の確認
  console.log('\n■ 承認済み成果物フォルダ確認\n');

  const deliverableResult = scanApprovedDeliverables(projectRoot);
  if (!deliverableResult.exists) {
    console.log('❌ 承認済み成果物フォルダが存在しません');
    console.log('   Phase 3/4 の承認済み成果物を格納してください');
    process.exit(1);
  }

  console.log(`✓ 承認済み成果物フォルダに ${deliverableResult.files.length}件 のファイルが存在`);

  // 照合
  console.log('\n■ マニフェストと承認済み成果物の照合\n');

  // マニフェストの全ファイルを集約
  const expectedFiles = new Set();
  for (const manifest of manifests) {
    for (const file of manifest.files) {
      expectedFiles.add(normalizeFileName(file));
    }
  }

  // 承認済み成果物ファイルを正規化
  const actualFiles = new Set(
    deliverableResult.files.map(f => normalizeFileName(f))
  );

  // 未存在ファイルの検出
  // v12: H-01/BYPASS-14 — basename比較→相対パス比較に変更（同名別ファイルのすり抜け防止）
  const notFound = [];
  for (const expected of expectedFiles) {
    const isFound = actualFiles.has(expected);

    if (!isFound) {
      notFound.push(expected);
    }
  }

  // 独自作成ファイルの検出（マニフェストにないファイル）
  // v12: H-01/BYPASS-14 — basename比較→相対パス比較に変更
  const customFiles = [];
  for (const actual of actualFiles) {
    const isExpected = expectedFiles.has(actual);

    if (!isExpected) {
      customFiles.push(actual);
    }
  }

  // 結果表示
  if (notFound.length === 0) {
    console.log(`✓ マニフェストの全ファイルが承認済み成果物に存在 (${expectedFiles.size}件)`);
  } else {
    console.log(`❌ 未存在ファイルあり (${notFound.length}件)`);
    notFound.forEach(f => console.log(`   - ${f}`));
    passed = false;
    errors.push('マニフェストの全ファイルを承認済み成果物フォルダに格納してください');
  }

  if (customFiles.length > 0) {
    console.log(`\n⚠ マニフェストにないファイルが存在しています (${customFiles.length}件)`);
    customFiles.forEach(f => console.log(`   - ${f}`));
    console.log('\n   これらが承認済み成果物でない場合、確認してください');
    warnings.push('マニフェストにないファイルの確認が必要です');
  }

  // 最終結果
  console.log('\n----------------------------------------');

  if (passed && warnings.length === 0) {
    console.log('✅ Gate 2.5 PASSED');
    console.log('   仕様書登録が正しく完了しています');
    console.log('   開発を開始できます\n');
    process.exit(0);
  } else if (passed && warnings.length > 0) {
    console.log('⚠ Gate 2.5 PASSED (警告あり)');
    console.log('\n確認が必要な項目:');
    warnings.forEach(w => console.log(`  - ${w}`));
    console.log('');
    process.exit(0);
  } else {
    console.log('❌ Gate 2.5 FAILED');
    console.log('\n修正が必要な項目:');
    errors.forEach(e => console.log(`  - ${e}`));
    if (warnings.length > 0) {
      console.log('\n確認が必要な項目:');
      warnings.forEach(w => console.log(`  - ${w}`));
    }
    console.log('');
    process.exit(1);
  }
}

// Main
const projectPath = process.argv[2];
checkGate25(projectPath);
