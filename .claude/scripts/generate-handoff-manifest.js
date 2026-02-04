#!/usr/bin/env node
/**
 * 開発引継ぎマニフェスト生成スクリプト
 *
 * Phase 3/4 完了時に実行し、開発に引き継ぐ成果物一覧を生成する。
 * ユーザーに確認を依頼し、承認を得てからマニフェストを確定する。
 *
 * Usage:
 *   node generate-handoff-manifest.js <phase-number> [project-path]
 *
 * Example:
 *   node generate-handoff-manifest.js 3
 *   node generate-handoff-manifest.js 4 ./プロジェクト
 */

import { existsSync, readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

const PHASE_NAMES = {
  3: 'phase3-基本設計',
  4: 'phase4-詳細設計'
};

// 除外パターンを読み込み
function loadExcludePatterns() {
  const configPath = join(process.cwd(), '.claude', 'config', 'handoff-exclude-patterns.json');
  if (existsSync(configPath)) {
    try {
      return JSON.parse(readFileSync(configPath, 'utf-8'));
    } catch (e) {
      console.warn('警告: 除外パターン設定の読み込みに失敗しました。デフォルトを使用します。');
    }
  }

  // デフォルト除外パターン
  return {
    excludePatterns: [
      'WBS*.md',
      'wbs*.md',
      'レビュー結果*.md',
      'QA*.md',
      '議事録*.md',
      '意思決定記録*.md',
      '変更管理*.md',
      '*.json',
      '*.log'
    ],
    excludeFolders: ['レビュー', 'QA', '議事録']
  };
}

// グロブパターンを正規表現に変換
function globToRegex(pattern) {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

// ファイルが除外対象か判定
function shouldExclude(fileName, patterns) {
  return patterns.some(pattern => {
    const regex = globToRegex(pattern);
    return regex.test(fileName);
  });
}

// フォルダが除外対象か判定
function shouldExcludeFolder(folderName, excludeFolders) {
  return excludeFolders.some(folder =>
    folderName.toLowerCase() === folder.toLowerCase()
  );
}

// ディレクトリを再帰的にスキャン
function scanDirectory(dirPath, excludePatterns, excludeFolders, relativePath = '') {
  const files = [];
  const excluded = [];

  if (!existsSync(dirPath)) {
    return { files, excluded };
  }

  const entries = readdirSync(dirPath);

  for (const entry of entries) {
    const fullPath = join(dirPath, entry);
    const relPath = relativePath ? `${relativePath}/${entry}` : entry;
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      if (shouldExcludeFolder(entry, excludeFolders)) {
        excluded.push({ path: relPath, reason: 'フォルダ除外' });
      } else {
        const subResult = scanDirectory(fullPath, excludePatterns, excludeFolders, relPath);
        files.push(...subResult.files);
        excluded.push(...subResult.excluded);
      }
    } else {
      if (shouldExclude(entry, excludePatterns)) {
        excluded.push({ path: relPath, reason: 'パターン除外' });
      } else {
        files.push(relPath);
      }
    }
  }

  return { files, excluded };
}

// プロジェクトルートを探す
function findProjectRoot(startPath) {
  let dir = startPath || process.cwd();

  // プロジェクトフォルダ直下にいる場合
  if (existsSync(join(dir, 'PROJECT_STATUS.md'))) {
    return dir;
  }

  // プロジェクトフォルダの親にいる場合
  if (existsSync(join(dir, 'プロジェクト', 'PROJECT_STATUS.md'))) {
    return join(dir, 'プロジェクト');
  }

  return null;
}

// マニフェストを生成
function generateManifest(phaseNumber, projectPath) {
  const phaseName = PHASE_NAMES[phaseNumber];
  if (!phaseName) {
    console.error(`エラー: Phase ${phaseNumber} は対応していません（3または4を指定）`);
    process.exit(1);
  }

  const projectRoot = findProjectRoot(projectPath);
  if (!projectRoot) {
    console.error('エラー: PROJECT_STATUS.md が見つかりません');
    process.exit(1);
  }

  const approvedPath = join(projectRoot, phaseName, '3_承認済み成果物');

  if (!existsSync(approvedPath)) {
    console.error(`エラー: ${approvedPath} が存在しません`);
    console.error('       フェーズ完了後に 3_Work in progress/ を 3_承認済み成果物/ にリネームしてください');
    process.exit(1);
  }

  const config = loadExcludePatterns();
  const result = scanDirectory(approvedPath, config.excludePatterns, config.excludeFolders);

  const manifest = {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    phase: phaseNumber,
    phaseName: phaseName,
    sourcePath: `${phaseName}/3_承認済み成果物`,
    status: 'pending_approval',
    approvedBy: null,
    approvedAt: null,
    files: result.files.sort(),
    excluded: result.excluded,
    totalFiles: result.files.length,
    totalExcluded: result.excluded.length
  };

  return manifest;
}

// 結果を表示
function displayManifest(manifest) {
  console.log('\n========================================');
  console.log(`  開発引継ぎマニフェスト (Phase ${manifest.phase})`);
  console.log('========================================\n');

  console.log(`■ 対象: ${manifest.sourcePath}`);
  console.log(`■ 生成日時: ${manifest.generatedAt}`);
  console.log('');

  console.log(`■ 開発に連携する成果物（${manifest.totalFiles}件）`);
  manifest.files.forEach(file => {
    console.log(`  ✓ ${file}`);
  });
  console.log('');

  if (manifest.excluded.length > 0) {
    console.log(`■ 除外（開発に不要）（${manifest.totalExcluded}件）`);
    manifest.excluded.forEach(item => {
      console.log(`  - ${item.path} (${item.reason})`);
    });
    console.log('');
  }

  console.log('----------------------------------------');
  console.log('上記で問題ありませんか？');
  console.log('追加・除外したいファイルがあればお知らせください。');
  console.log('');
  console.log('承認後、以下のコマンドでマニフェストを確定します:');
  console.log(`  node .claude/scripts/generate-handoff-manifest.js ${manifest.phase} --approve`);
  console.log('');
}

// マニフェストをファイルに保存
function saveManifest(manifest, projectPath) {
  const projectRoot = findProjectRoot(projectPath);
  const outputPath = join(
    projectRoot,
    manifest.phaseName,
    '3_承認済み成果物',
    'development-handoff.json'
  );

  writeFileSync(outputPath, JSON.stringify(manifest, null, 2), 'utf-8');
  console.log(`✓ マニフェストを保存しました: ${outputPath}`);
  return outputPath;
}

// マニフェストを承認済みとしてマーク
function approveManifest(phaseNumber, projectPath) {
  const projectRoot = findProjectRoot(projectPath);
  const phaseName = PHASE_NAMES[phaseNumber];
  const manifestPath = join(
    projectRoot,
    phaseName,
    '3_承認済み成果物',
    'development-handoff.json'
  );

  if (!existsSync(manifestPath)) {
    console.error('エラー: マニフェストが見つかりません');
    console.error('       先にマニフェストを生成してください');
    process.exit(1);
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  manifest.status = 'approved';
  manifest.approvedAt = new Date().toISOString();
  manifest.approvedBy = 'user';

  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');

  console.log('\n========================================');
  console.log('  マニフェスト承認完了');
  console.log('========================================\n');
  console.log(`✓ Phase ${phaseNumber} の開発引継ぎマニフェストが承認されました`);
  console.log(`✓ 承認日時: ${manifest.approvedAt}`);
  console.log(`✓ ファイル数: ${manifest.totalFiles}件`);
  console.log('');
}

// Main
const args = process.argv.slice(2);
const phaseNumber = parseInt(args[0], 10);
const approveFlag = args.includes('--approve');
const projectPath = args.find(arg => !arg.startsWith('--') && isNaN(parseInt(arg, 10)));

if (isNaN(phaseNumber) || (phaseNumber !== 3 && phaseNumber !== 4)) {
  console.log('Usage: node generate-handoff-manifest.js <phase-number> [--approve]');
  console.log('  phase-number: 3 または 4');
  console.log('  --approve: マニフェストを承認済みとしてマーク');
  process.exit(1);
}

if (approveFlag) {
  approveManifest(phaseNumber, projectPath);
} else {
  const manifest = generateManifest(phaseNumber, projectPath);
  displayManifest(manifest);
  saveManifest(manifest, projectPath);
}
