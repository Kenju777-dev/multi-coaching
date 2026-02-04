#!/usr/bin/env node
/**
 * Gate 5-C: UI整合性ゲート
 *
 * プロトタイプのUIデザインが本番実装に正しく反映されているかを検証する。
 *
 * 検証内容:
 * - UIテンプレートが存在し、Page層でimportされているか
 * - デザイントークン（CSS変数/テーマ）が使用されているか
 * - インラインスタイルでの色直書きがないか
 * - 共通レイアウト（サイドバー、ヘッダー）が実装されているか
 *
 * Usage:
 *   node gate5-ui-fidelity.js <project-path>
 *
 * Example:
 *   node gate5-ui-fidelity.js SalesQuest
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// 再帰的にファイルを収集
function collectFiles(dirPath, pattern, files = []) {
  if (!existsSync(dirPath)) return files;
  const entries = readdirSync(dirPath);
  for (const entry of entries) {
    const fullPath = join(dirPath, entry);
    try {
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        if (entry !== 'node_modules' && entry !== '.next' && entry !== 'dist') {
          collectFiles(fullPath, pattern, files);
        }
      } else if (pattern.test(entry)) {
        files.push(fullPath);
      }
    } catch { /* skip */ }
  }
  return files;
}

function checkGate5C(projectPath) {
  let passed = true;
  const errors = [];
  const warnings = [];

  console.log('\n========================================');
  console.log('  Gate 5-C: UI整合性ゲート');
  console.log('========================================\n');

  if (!existsSync(projectPath)) {
    console.log(`❌ プロジェクトパスが存在しません: ${projectPath}`);
    process.exit(1);
  }

  const webAppDir = join(projectPath, 'apps', 'web');
  if (!existsSync(webAppDir)) {
    console.log('❌ apps/web/ が存在しません');
    process.exit(1);
  }

  // ===========================================
  // Check 1: 共通レイアウト（サイドバー/ヘッダー）の検証
  // ===========================================
  console.log('■ 共通レイアウトの検証\n');

  const layoutFile = join(webAppDir, 'app', 'layout.tsx');
  if (existsSync(layoutFile)) {
    const layoutContent = readFileSync(layoutFile, 'utf-8');

    // サイドバー参照チェック
    if (layoutContent.includes('Sidebar') || layoutContent.includes('sidebar') ||
        layoutContent.includes('side-nav') || layoutContent.includes('sideNav')) {
      console.log('✓ レイアウトにサイドバー参照あり');
    } else {
      console.log('❌ レイアウトにサイドバーが実装されていません');
      console.log('  プロトタイプの240pxサイドバーを実装してください');
      passed = false;
      errors.push('共通レイアウトにサイドバーを実装してください');
    }

    // ヘッダー/ナビゲーション参照チェック
    if (layoutContent.includes('Header') || layoutContent.includes('header') ||
        layoutContent.includes('GlobalBar') || layoutContent.includes('titleBar')) {
      console.log('✓ レイアウトにヘッダー/ナビゲーション参照あり');
    } else {
      console.log('⚠ レイアウトにグローバルヘッダーが見つかりません');
      warnings.push('グローバルヘッダーの実装を確認してください');
    }
  } else {
    console.log('❌ apps/web/app/layout.tsx が存在しません');
    passed = false;
    errors.push('ルートレイアウトを作成してください');
  }

  // ===========================================
  // Check 2: グローバルCSSの検証
  // ===========================================
  console.log('\n■ グローバルスタイルの検証\n');

  const globalCssFiles = [
    join(webAppDir, 'app', 'globals.css'),
    join(webAppDir, 'styles', 'globals.css'),
    join(webAppDir, 'app', 'global.css'),
    join(webAppDir, 'styles', 'styles.css')
  ];

  let hasGlobalCss = false;
  let globalCssContent = '';
  for (const cssPath of globalCssFiles) {
    if (existsSync(cssPath)) {
      hasGlobalCss = true;
      globalCssContent = readFileSync(cssPath, 'utf-8');
      console.log(`✓ グローバルCSS: ${relative(projectPath, cssPath)}`);
      break;
    }
  }

  if (!hasGlobalCss) {
    console.log('❌ グローバルCSSファイルが見つかりません');
    console.log('  プロトタイプのstyles.cssを移植してください');
    passed = false;
    errors.push('グローバルCSSを作成してください');
  }

  // CSS変数の検証
  if (globalCssContent) {
    if (globalCssContent.includes('--primary') || globalCssContent.includes('--sidebar')) {
      console.log('✓ CSS変数（カスタムプロパティ）が定義されています');
    } else {
      console.log('⚠ CSS変数が定義されていません（プロトタイプのデザイントークンを使用推奨）');
      warnings.push('CSS変数（--primary-color等）の定義を確認してください');
    }

    // フォント指定の検証
    if (globalCssContent.includes('Noto Sans') || globalCssContent.includes('noto-sans')) {
      console.log('✓ Noto Sans JPフォントが指定されています');
    } else {
      console.log('⚠ Noto Sans JPフォントが指定されていません');
      warnings.push('プロトタイプで使用しているNoto Sans JPフォントの指定を確認してください');
    }
  }

  // ===========================================
  // Check 3: インラインスタイルでの色直書き検出
  // ===========================================
  console.log('\n■ インラインスタイル直書きの検出\n');

  const pageFiles = collectFiles(join(webAppDir, 'app'), /\.tsx$/);
  let inlineColorCount = 0;
  const inlineColorFiles = [];

  // Bootstrap/直書き色パターン
  const hardcodedColorPattern = /(?:backgroundColor|color|borderColor|border):\s*['"]#[0-9a-fA-F]{3,8}['"]/g;

  for (const file of pageFiles) {
    const content = readFileSync(file, 'utf-8');
    const matches = content.match(hardcodedColorPattern);
    if (matches && matches.length > 3) { // 3箇所以上の直書きを問題とする
      inlineColorCount += matches.length;
      inlineColorFiles.push({
        file: relative(projectPath, file),
        count: matches.length
      });
    }
  }

  if (inlineColorCount === 0) {
    console.log('✓ インラインスタイルでの色直書きなし（またはごく少数）');
  } else {
    console.log(`⚠ インラインスタイルでの色直書き検出: ${inlineColorCount}箇所`);
    inlineColorFiles.forEach(f => {
      console.log(`   ${f.file}: ${f.count}箇所`);
    });
    console.log('  CSS変数またはデザイントークンの使用を推奨します');
    warnings.push(`インラインスタイルでの色直書きが${inlineColorCount}箇所あります`);
  }

  // ===========================================
  // Check 4: UIテンプレートの使用検証
  // ===========================================
  console.log('\n■ UIテンプレートの検証\n');

  const templatesDir = join(webAppDir, 'src', 'templates');
  if (existsSync(templatesDir)) {
    const templates = readdirSync(templatesDir).filter(f => f.endsWith('.tsx') || f.endsWith('.jsx'));
    console.log(`✓ UIテンプレート: ${templates.length}ファイル`);

    // テンプレートがPage層でimportされているか確認
    let importedCount = 0;
    for (const template of templates) {
      const templateName = template.replace(/\.(tsx|jsx)$/, '');
      const isImported = pageFiles.some(pageFile => {
        const content = readFileSync(pageFile, 'utf-8');
        return content.includes(templateName);
      });
      if (isImported) {
        importedCount++;
      }
    }

    if (importedCount > 0) {
      console.log(`✓ Page層でimport済み: ${importedCount}/${templates.length}`);
    } else {
      console.log('⚠ UIテンプレートがPage層でimportされていません');
      warnings.push('UIテンプレートをPage層（app/*/page.tsx）でimportしてください');
    }
  } else {
    console.log('⚠ apps/web/src/templates/ が存在しません');
    console.log('  Presentational/Containerパターンが未適用です');
    warnings.push('UIテンプレートフォルダが存在しません');
  }

  // ===========================================
  // 最終結果
  // ===========================================
  console.log('\n----------------------------------------');

  if (passed && warnings.length === 0) {
    console.log('✅ Gate 5-C PASSED');
    console.log('   UIがプロトタイプと整合しています\n');
    process.exit(0);
  } else if (passed && warnings.length > 0) {
    console.log('⚠ Gate 5-C PASSED (警告あり)');
    console.log('\n確認が必要な項目:');
    warnings.forEach(w => console.log(`  - ${w}`));
    console.log('');
    process.exit(0);
  } else {
    console.log('❌ Gate 5-C FAILED');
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
if (!projectPath) {
  console.log('Usage: node gate5-ui-fidelity.js <project-path>');
  console.log('  project-path: プロジェクトのルートディレクトリ');
  console.log('');
  console.log('Example:');
  console.log('  node gate5-ui-fidelity.js SalesQuest');
  process.exit(1);
}

checkGate5C(projectPath);
