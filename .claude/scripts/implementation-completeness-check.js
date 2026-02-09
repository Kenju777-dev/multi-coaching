#!/usr/bin/env node
/**
 * 実装完全性チェック
 *
 * フロントエンドのCUD操作がバックエンドAPIを呼び出しているかを静的解析で検証する。
 *
 * チェック内容:
 * 1. FEのCUD関数がAPI呼び出しを含むこと
 * 2. localStorage単独保存パターンの検出
 * 3. 未使用CUDエンドポイントの検出
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// --- 定数定義 ---

const FE_DIRS = [
  'public/js',
  'src/frontend',
  'src/components',
  'src/pages',
  'src/app',
  'src/features',
  'src/views',
];

const BE_DIRS = [
  'src/routes',
  'src/backend',
  'src/api',
  'routes',
];

const SOURCE_EXTENSIONS = ['.js', '.ts', '.jsx', '.tsx'];

const TEST_FILE_PATTERN = /\.(test|spec)\./;

const CUD_KEYWORDS = ['save', 'create', 'update', 'delete', 'remove', 'submit'];

// 関数定義を検出する正規表現パターン群
const FUNCTION_PATTERNS = [
  // function save(...) / async function save(...)
  /(?:async\s+)?function\s+(\w+)\s*\(/g,
  // const save = / let save = / var save =
  /(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?\(?/g,
  // オブジェクトメソッド: save(...) { / async save(...) {
  /(?:async\s+)?(\w+)\s*\([^)]*\)\s*\{/g,
  // アロー関数: save: (...) => / save: async (...) =>
  /(\w+)\s*:\s*(?:async\s+)?\(?[^)]*\)?\s*=>/g,
];

const API_CALL_PATTERNS = [
  /fetch\s*\(/,
  /api\./,
  /axios\./,
  /\$\.ajax/,
  /XMLHttpRequest/,
  /useMutation/,
  /useSWRMutation/,
  /\.post\s*\(/,
  /\.put\s*\(/,
  /\.patch\s*\(/,
  /\.delete\s*\(/,
];

const LOCAL_STORAGE_SET_PATTERN = /localStorage\.setItem/;

const ENDPOINT_PATTERNS = [
  // router.post('/path', ...) / app.post('/path', ...)
  /(?:router|app)\.(post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/g,
  // @app.post('/path') (Python decorator style)
  /@app\.(post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/g,
];

// --- ユーティリティ関数 ---

function findFiles(dir, extensions, excludeTests = false) {
  const files = [];
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist') {
        files.push(...findFiles(fullPath, extensions, excludeTests));
      } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
        if (excludeTests && TEST_FILE_PATTERN.test(entry.name)) continue;
        files.push(fullPath);
      }
    }
  } catch (e) {
    // ディレクトリが存在しない場合は空配列
  }
  return files;
}

function isCudFunction(name) {
  const lower = name.toLowerCase();
  return CUD_KEYWORDS.some(kw => lower.includes(kw));
}

function hasApiCall(text) {
  return API_CALL_PATTERNS.some(pattern => pattern.test(text));
}

function hasLocalStorageSet(text) {
  return LOCAL_STORAGE_SET_PATTERN.test(text);
}

/**
 * 関数のおおまかな本体を抽出する（ヒューリスティック）
 * 関数定義位置から、ブレースのネスト or 一定行数でスコープを推定
 */
function extractFunctionBody(lines, startLine, maxLines = 50) {
  let braceCount = 0;
  let started = false;
  const bodyLines = [];

  for (let i = startLine; i < Math.min(lines.length, startLine + maxLines); i++) {
    const line = lines[i];
    bodyLines.push(line);

    for (const ch of line) {
      if (ch === '{') {
        braceCount++;
        started = true;
      } else if (ch === '}') {
        braceCount--;
        if (started && braceCount <= 0) {
          return bodyLines.join('\n');
        }
      }
    }

    // アロー関数で {} を使わないケース（1行）
    if (i === startLine && !line.includes('{') && line.includes('=>')) {
      return line;
    }
  }

  return bodyLines.join('\n');
}

// --- Check 1: CUD関数のAPI呼び出し確認 ---

function checkCudFunctions(projectPath) {
  console.log('\n--- Check 1: CUD関数のAPI呼び出し確認 ---');

  const feDirs = FE_DIRS.map(d => join(projectPath, d)).filter(d => existsSync(d));

  if (feDirs.length === 0) {
    console.log('⚠ フロントエンドディレクトリが見つかりません（スキップ）');
    return { issues: [], warnings: [] };
  }

  let feFiles = [];
  for (const dir of feDirs) {
    feFiles.push(...findFiles(dir, SOURCE_EXTENSIONS, true));
  }

  if (feFiles.length === 0) {
    console.log('⚠ フロントエンドソースファイルが見つかりません（スキップ）');
    return { issues: [], warnings: [] };
  }

  const issues = [];
  const warnings = [];
  let checkedCount = 0;

  for (const filePath of feFiles) {
    const content = readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const relPath = relative(projectPath, filePath);

    // 全パターンで関数定義を検出
    const detectedFunctions = new Map(); // name -> lineIndex

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // コメント行をスキップ
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue;

      for (const pattern of FUNCTION_PATTERNS) {
        // 正規表現をリセット
        const re = new RegExp(pattern.source, pattern.flags);
        let match;
        while ((match = re.exec(line)) !== null) {
          const funcName = match[1];
          if (funcName && isCudFunction(funcName) && !detectedFunctions.has(`${funcName}:${i}`)) {
            detectedFunctions.set(`${funcName}:${i}`, { name: funcName, line: i });
          }
        }
      }
    }

    // 各CUD関数の本体をチェック
    for (const [, { name, line: lineIdx }] of detectedFunctions) {
      checkedCount++;
      const body = extractFunctionBody(lines, lineIdx);
      const bodyHasApi = hasApiCall(body);
      const bodyHasLocalStorage = hasLocalStorageSet(body);

      if (bodyHasApi) {
        console.log(`✓ ${name} (${relPath}) — API呼び出し確認`);
      } else if (bodyHasLocalStorage) {
        console.log(`❌ ${name} (${relPath}) — API呼び出しなし（localStorage.setItemのみ）`);
        issues.push({ funcName: name, file: relPath, reason: 'API呼び出しなし（localStorage.setItemのみ）' });
      } else {
        console.log(`⚠ ${name} (${relPath}) — API呼び出しが検出されませんでした`);
        warnings.push({ funcName: name, file: relPath, reason: 'API呼び出しが検出されませんでした' });
      }
    }
  }

  if (checkedCount === 0) {
    console.log('✓ CUD関数は検出されませんでした');
  }

  return { issues, warnings };
}

// --- Check 2: localStorage単独保存パターン検出 ---

function checkLocalStorageOnly(projectPath) {
  console.log('\n--- Check 2: localStorage単独保存パターン ---');

  const feDirs = FE_DIRS.map(d => join(projectPath, d)).filter(d => existsSync(d));

  if (feDirs.length === 0) {
    console.log('⚠ フロントエンドディレクトリが見つかりません（スキップ）');
    return { filesWithIssue: [], isFail: false };
  }

  let feFiles = [];
  for (const dir of feDirs) {
    feFiles.push(...findFiles(dir, SOURCE_EXTENSIONS, true));
  }

  const filesWithIssue = [];

  for (const filePath of feFiles) {
    const content = readFileSync(filePath, 'utf-8');
    const relPath = relative(projectPath, filePath);

    if (hasLocalStorageSet(content) && !hasApiCall(content)) {
      console.log(`⚠ ${relPath} — localStorage.setItem あり、API呼び出しなし`);
      filesWithIssue.push(relPath);
    }
  }

  if (filesWithIssue.length === 0) {
    console.log('✓ localStorage単独保存パターンは検出されませんでした');
  }

  const isFail = filesWithIssue.length >= 3;
  if (isFail) {
    console.log(`❌ ${filesWithIssue.length}ファイル以上で検出（閾値: 3）— FAIL`);
  }

  return { filesWithIssue, isFail };
}

// --- Check 3: 未使用CUDエンドポイント検出 ---

function checkUnusedEndpoints(projectPath) {
  console.log('\n--- Check 3: 未使用CUDエンドポイント ---');

  const beDirs = BE_DIRS.map(d => join(projectPath, d)).filter(d => existsSync(d));

  if (beDirs.length === 0) {
    console.log('⚠ バックエンドルートディレクトリが見つかりません（スキップ）');
    return { unusedEndpoints: [] };
  }

  // バックエンドファイルからエンドポイント定義を収集
  let beFiles = [];
  for (const dir of beDirs) {
    beFiles.push(...findFiles(dir, SOURCE_EXTENSIONS, false));
  }

  const endpoints = []; // { method, path, file }

  for (const filePath of beFiles) {
    const content = readFileSync(filePath, 'utf-8');
    const relPath = relative(projectPath, filePath);

    for (const pattern of ENDPOINT_PATTERNS) {
      const re = new RegExp(pattern.source, pattern.flags);
      let match;
      while ((match = re.exec(content)) !== null) {
        const method = match[1].toUpperCase();
        const path = match[2];
        endpoints.push({ method, path, file: relPath });
      }
    }
  }

  if (endpoints.length === 0) {
    console.log('⚠ CUDエンドポイント定義が見つかりませんでした（スキップ）');
    return { unusedEndpoints: [] };
  }

  // フロントエンドファイルの全内容を結合
  const feDirs = FE_DIRS.map(d => join(projectPath, d)).filter(d => existsSync(d));
  let allFeContent = '';

  for (const dir of feDirs) {
    const files = findFiles(dir, SOURCE_EXTENSIONS, true);
    for (const f of files) {
      allFeContent += readFileSync(f, 'utf-8') + '\n';
    }
  }

  const unusedEndpoints = [];

  for (const ep of endpoints) {
    // パスの部分文字列をフロントエンドで検索
    // パス全体、または末尾のセグメントで検索
    const pathSegments = ep.path.split('/').filter(Boolean);
    const lastSegment = pathSegments[pathSegments.length - 1] || ep.path;

    // パス文字列がそのまま参照されているか、最後のセグメントが参照されているか
    const isReferenced = allFeContent.includes(ep.path) ||
      (lastSegment.length > 3 && allFeContent.includes(lastSegment));

    if (isReferenced) {
      console.log(`✓ ${ep.method} ${ep.path} (${ep.file}) — フロントエンドから参照あり`);
    } else {
      console.log(`⚠ ${ep.method} ${ep.path} (${ep.file}) — フロントエンドから参照なし`);
      unusedEndpoints.push(ep);
    }
  }

  return { unusedEndpoints };
}

// --- メイン ---

function main() {
  const projectPath = process.argv[2] || process.cwd();

  console.log('========================================');
  console.log('  実装完全性チェック');
  console.log('========================================');

  let hasFail = false;
  const failReasons = [];

  // Check 1
  const check1 = checkCudFunctions(projectPath);
  if (check1.issues.length > 0) {
    hasFail = true;
    for (const issue of check1.issues) {
      failReasons.push(`${issue.funcName} (${issue.file}): API呼び出しを追加してください`);
    }
  }

  // Check 2
  const check2 = checkLocalStorageOnly(projectPath);
  if (check2.isFail) {
    hasFail = true;
    failReasons.push(`localStorage単独保存が${check2.filesWithIssue.length}ファイルで検出されました（閾値: 3）`);
  }

  // Check 3
  const check3 = checkUnusedEndpoints(projectPath);
  // 未使用エンドポイントはWARNINGのみ（FAILにはしない）

  // 結果出力
  console.log('\n========================================');
  if (hasFail) {
    console.log('❌ 実装完全性チェック FAILED');
    console.log('修正が必要な項目:');
    for (const reason of failReasons) {
      console.log(`  - ${reason}`);
    }
    console.log('');
    process.exit(1);
  } else {
    const warningCount = check1.warnings.length + check2.filesWithIssue.length + check3.unusedEndpoints.length;
    if (warningCount > 0) {
      console.log(`✅ 実装完全性チェック PASSED（WARNING: ${warningCount}件）`);
    } else {
      console.log('✅ 実装完全性チェック PASSED');
    }
    console.log('');
    process.exit(0);
  }
}

main();
