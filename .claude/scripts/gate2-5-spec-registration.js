#!/usr/bin/env node
/**
 * Gate 2.5: 仕様書登録ゲート（Phase 5専用）
 *
 * Phase 3/4 の開発引継ぎマニフェストと、The Mesh への仕様書登録状況を照合する。
 * マニフェストに記載された全ファイルが登録されていることを検証する。
 *
 * 検証内容:
 * - Phase 3/4 の development-handoff.json が存在し、承認済みか
 * - マニフェストの全ファイルが The Mesh に登録されているか
 * - 独自作成ファイル（マニフェストにないファイル）が登録されていないか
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
    return { exists: true, manifest, path: manifestPath };
  } catch (e) {
    return { exists: false, error: e.message, path: manifestPath };
  }
}

// The Mesh の specs ディレクトリをスキャン
function scanMeshSpecs(projectRoot) {
  const meshSpecsPath = join(projectRoot, '.mesh', 'specs');

  if (!existsSync(meshSpecsPath)) {
    return { exists: false, path: meshSpecsPath };
  }

  const files = [];

  function scanDir(dirPath, relativePath = '') {
    const entries = readdirSync(dirPath);
    for (const entry of entries) {
      const fullPath = join(dirPath, entry);
      const relPath = relativePath ? `${relativePath}/${entry}` : entry;
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        scanDir(fullPath, relPath);
      } else {
        files.push(relPath);
      }
    }
  }

  scanDir(meshSpecsPath);
  return { exists: true, files, path: meshSpecsPath };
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

  // The Mesh specs の確認
  console.log('\n■ The Mesh 仕様書登録状況\n');

  const meshResult = scanMeshSpecs(projectRoot);
  if (!meshResult.exists) {
    console.log('❌ .mesh/specs/ が存在しません');
    console.log('   mesh spec register で仕様書を登録してください');
    process.exit(1);
  }

  console.log(`✓ .mesh/specs/ に ${meshResult.files.length}件 のファイルが登録済み`);

  // 照合
  console.log('\n■ マニフェストと登録状況の照合\n');

  // マニフェストの全ファイルを集約
  const expectedFiles = new Set();
  for (const manifest of manifests) {
    for (const file of manifest.files) {
      expectedFiles.add(normalizeFileName(file));
    }
  }

  // 登録済みファイルを正規化
  const registeredFiles = new Set(
    meshResult.files.map(f => normalizeFileName(f))
  );

  // 未登録ファイルの検出
  const notRegistered = [];
  for (const expected of expectedFiles) {
    // ファイル名のみで比較（パスの差異を吸収）
    const expectedBasename = basename(expected);
    const isRegistered = [...registeredFiles].some(
      reg => basename(reg) === expectedBasename
    );

    if (!isRegistered) {
      notRegistered.push(expected);
    }
  }

  // 独自作成ファイルの検出（マニフェストにないファイル）
  const customFiles = [];
  for (const registered of registeredFiles) {
    const registeredBasename = basename(registered);
    const isExpected = [...expectedFiles].some(
      exp => basename(exp) === registeredBasename
    );

    if (!isExpected) {
      customFiles.push(registered);
    }
  }

  // 結果表示
  if (notRegistered.length === 0) {
    console.log(`✓ マニフェストの全ファイルが登録済み (${expectedFiles.size}件)`);
  } else {
    console.log(`❌ 未登録ファイルあり (${notRegistered.length}件)`);
    notRegistered.forEach(f => console.log(`   - ${f}`));
    passed = false;
    errors.push('マニフェストの全ファイルを The Mesh に登録してください');
  }

  if (customFiles.length > 0) {
    console.log(`\n⚠ マニフェストにないファイルが登録されています (${customFiles.length}件)`);
    customFiles.forEach(f => console.log(`   - ${f}`));
    console.log('\n   これらが承認済み成果物でない場合、削除してください');
    console.log('   （独自に作成した統合仕様書などは禁止されています）');
    warnings.push('マニフェストにないファイルの確認が必要です');
  }

  // Check: プロトタイプ資産の配置検証（Phase 3マニフェストにprototypeAssetsがある場合）
  const phase3Manifest = manifests.find(m => m.phase === 3);
  if (phase3Manifest && phase3Manifest.prototypeAssets && phase3Manifest.prototypeAssets.length > 0) {
    console.log('\n■ プロトタイプ資産の配置検証\n');

    // プロジェクトディレクトリの特定（SalesQuest等）
    const projectDirs = readdirSync(join(projectRoot, '..')).filter(d => {
      const fullPath = join(projectRoot, '..', d);
      try {
        return statSync(fullPath).isDirectory() &&
               existsSync(join(fullPath, 'package.json')) &&
               d !== 'プロジェクト' && !d.startsWith('.');
      } catch { return false; }
    });

    if (projectDirs.length > 0) {
      const projectDir = join(projectRoot, '..', projectDirs[0]);
      const webAppDir = join(projectDir, 'apps', 'web');

      // テンプレート配置チェック
      const templatesDir = join(webAppDir, 'src', 'templates');
      const componentsDir = join(webAppDir, 'src', 'components');
      const designDir = join(webAppDir, 'design');

      let protoDeployed = true;

      if (existsSync(templatesDir)) {
        const templates = readdirSync(templatesDir).filter(f => f.endsWith('.tsx') || f.endsWith('.jsx'));
        if (templates.length > 0) {
          console.log(`✓ UIテンプレート配置済み: ${templates.length}ファイル (apps/web/src/templates/)`);
        } else {
          console.log('❌ apps/web/src/templates/ にテンプレートが配置されていません');
          protoDeployed = false;
        }
      } else {
        console.log('❌ apps/web/src/templates/ が存在しません');
        console.log('   プロトタイプからコピーしてください:');
        console.log('   cp -r プロトタイプ/src/templates/ apps/web/src/templates/');
        protoDeployed = false;
      }

      if (existsSync(componentsDir)) {
        const components = readdirSync(componentsDir);
        if (components.length > 0) {
          console.log(`✓ 共通コンポーネント配置済み: ${components.length}件 (apps/web/src/components/)`);
        } else {
          console.log('❌ apps/web/src/components/ が空です');
          protoDeployed = false;
        }
      } else {
        console.log('⚠ apps/web/src/components/ が存在しません（プロトタイプからコピー推奨）');
      }

      if (existsSync(designDir)) {
        console.log(`✓ デザイントークン配置済み (apps/web/design/)`);
      } else {
        console.log('⚠ apps/web/design/ が存在しません（デザイントークンのコピー推奨）');
      }

      if (!protoDeployed) {
        console.log('\n⚠ プロトタイプ資産が開発プロジェクトに配置されていません');
        console.log('  Phase 5 でプロトタイプUIを引き継ぐには、資産の配置が必要です');
        warnings.push('プロトタイプ資産を開発プロジェクトにコピーしてください');
      }
    }
  } else if (phase3Manifest) {
    console.log('\n⚠ Phase 3 マニフェストにプロトタイプ資産が含まれていません');
    console.log('  Phase 5 でUIを正しく引き継ぐには、マニフェストを再生成してください');
    warnings.push('Phase 3 マニフェストにプロトタイプ資産がありません');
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
