#!/usr/bin/env node
/**
 * Gate 3: 成果物作成ゲート
 *
 * Claude Code Hooks (PreToolUse) から呼び出される
 * Phase 5でソースコード（src/, apps/, packages/）に書き込む際に
 * .mesh/フォルダが存在するかチェックする
 *
 * 入力: stdin (JSON形式)
 * 出力: stdout (JSON形式) または stderr + exit 2 (ブロック)
 */

import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

function findMeshFolder(startPath) {
  let dir = startPath;
  const maxDepth = 10;
  let depth = 0;

  while (depth < maxDepth && dir.length > 3) {
    const meshPath = join(dir, '.mesh');
    if (existsSync(meshPath)) {
      return meshPath;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
    depth++;
  }
  return null;
}

function isSourceCodePath(filePath) {
  const normalizedPath = filePath.replace(/\\/g, '/').toLowerCase();

  // ソースコードディレクトリのパターン
  const sourcePatterns = [
    '/src/',
    '/apps/',
    '/packages/',
    '/lib/',
    '/components/',
  ];

  // 拡張子のパターン
  const codeExtensions = ['.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte'];

  const isSourceDir = sourcePatterns.some(pattern => normalizedPath.includes(pattern));
  const isCodeFile = codeExtensions.some(ext => normalizedPath.endsWith(ext));

  return isSourceDir && isCodeFile;
}

async function main() {
  // stdinからJSONを読み取る
  let input = '';
  for await (const chunk of process.stdin) {
    input += chunk;
  }

  let data;
  try {
    data = JSON.parse(input);
  } catch (e) {
    // JSON解析失敗時は許可
    process.exit(0);
  }

  // tool_inputからfile_pathを取得
  const filePath = data.tool_input?.file_path;

  if (!filePath) {
    // file_pathがない場合は許可
    process.exit(0);
  }

  // ソースコードパスでない場合は許可
  if (!isSourceCodePath(filePath)) {
    process.exit(0);
  }

  // .mesh/フォルダを探す
  const meshPath = findMeshFolder(dirname(filePath));

  if (meshPath) {
    // .mesh/が存在する場合は許可
    const output = {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "allow",
        permissionDecisionReason: "Gate 3 PASSED: .mesh folder exists"
      }
    };
    console.log(JSON.stringify(output));
    process.exit(0);
  } else {
    // .mesh/が存在しない場合はブロック
    console.error('');
    console.error('========================================');
    console.error('  Gate 3: 成果物作成ゲート BLOCKED');
    console.error('========================================');
    console.error('');
    console.error('Phase 5でソースコードを作成する前に');
    console.error('The Mesh を使用してください');
    console.error('');
    console.error('実行コマンド:');
    console.error('  node .claude/skills/task/system-development/bin/mesh.js init');
    console.error('');
    console.error('----------------------------------------');
    process.exit(2);  // exit 2 = ブロック
  }
}

main();
