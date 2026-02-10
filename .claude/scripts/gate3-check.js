#!/usr/bin/env node
/**
 * Gate 3: 成果物作成ゲート（改訂版）
 *
 * Claude Code Hooks (PreToolUse) から呼び出される
 *
 * チェック対象:
 * 1. NickQ-system内のソースコード → .mesh/ の存在を確認
 * 2. 外部FW出力先 → 外部FW連携が開始されているか確認
 * 3. deliverables/ → 外部FW連携が検証済みか確認
 *
 * 入力: stdin (JSON形式)
 * 出力: stdout (JSON形式) または stderr + exit 2 (ブロック)
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const EXTERNAL_FW_STATE_FILE = join(__dirname, '..', 'external-fw-state.json');

// ========================================
// 状態管理
// ========================================

function loadExternalFwState() {
  if (!existsSync(EXTERNAL_FW_STATE_FILE)) {
    return { activeLinks: [], completedLinks: [] };
  }
  try {
    return JSON.parse(readFileSync(EXTERNAL_FW_STATE_FILE, 'utf-8'));
  } catch {
    return { activeLinks: [], completedLinks: [] };
  }
}

// ========================================
// パス判定
// ========================================

function normalizePath(filePath) {
  return filePath.replace(/\\/g, '/').toLowerCase();
}

/**
 * NickQ-system内のソースコードパスか判定
 */
function isNickQSystemSourcePath(filePath) {
  const normalizedPath = normalizePath(filePath);

  // NickQ-system のルートディレクトリを取得
  const nickqSystemRoot = normalizePath(join(__dirname, '..', '..'));

  // NickQ-system 内のパスでない場合は false
  if (!normalizedPath.startsWith(nickqSystemRoot)) {
    return false;
  }

  // deliverables/ は除外（別のチェックで処理）
  if (normalizedPath.includes('/deliverables/')) {
    return false;
  }

  // .claude/ 配下は除外（フレームワーク自身のソースコードであり、プロジェクト成果物ではない）
  if (normalizedPath.includes('/.claude/')) {
    return false;
  }

  // ソースコードディレクトリのパターン
  const sourcePatterns = ['/src/', '/apps/', '/packages/', '/lib/', '/components/'];
  const codeExtensions = ['.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte'];

  const isSourceDir = sourcePatterns.some(pattern => normalizedPath.includes(pattern));
  const isCodeFile = codeExtensions.some(ext => normalizedPath.endsWith(ext));

  return isSourceDir && isCodeFile;
}

/**
 * 外部FW出力先パスか判定し、該当する連携情報を返す
 */
function findExternalFwLink(filePath, state) {
  const normalizedPath = normalizePath(filePath);

  // アクティブな連携から検索
  for (const link of state.activeLinks) {
    const linkPath = normalizePath(link.outputPath);
    if (normalizedPath.startsWith(linkPath) || normalizedPath.includes(linkPath)) {
      return { type: 'active', link };
    }
  }

  // 完了済み連携から検索
  for (const link of state.completedLinks) {
    const linkPath = normalizePath(link.outputPath);
    if (normalizedPath.startsWith(linkPath) || normalizedPath.includes(linkPath)) {
      return { type: 'completed', link };
    }
  }

  return null;
}

/**
 * 外部FW出力先パターンに一致するか（連携未登録の場合）
 */
function isExternalFwOutputPattern(filePath) {
  const normalizedPath = normalizePath(filePath);

  // 既知の外部FWパターン
  const patterns = [
    '/nickq-dev/outputs/',
  ];

  return patterns.some(pattern => normalizedPath.includes(pattern));
}

/**
 * deliverables/ パスか判定し、タスクIDを抽出
 */
function parseDeliverablesPath(filePath) {
  const normalizedPath = normalizePath(filePath);

  if (!normalizedPath.includes('/deliverables/')) {
    return null;
  }

  // deliverables/Task-XXX_YYY/... からタスクIDを抽出
  const match = normalizedPath.match(/\/deliverables\/(task-[^/]+)/i);
  if (match) {
    return { taskId: match[1].split('_')[0] }; // Task-DEV-001_UserAuth → Task-DEV-001
  }

  return { taskId: null };
}

// ========================================
// The Mesh チェック
// ========================================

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

// ========================================
// Gate 3 メインロジック
// ========================================

function allow(reason) {
  const output = {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "allow",
      permissionDecisionReason: reason
    }
  };
  console.log(JSON.stringify(output));
  process.exit(0);
}

function block(title, message, hint) {
  console.error('');
  console.error('========================================');
  console.error(`  Gate 3: ${title}`);
  console.error('========================================');
  console.error('');
  console.error(message);
  console.error('');
  if (hint) {
    console.error('実行コマンド:');
    console.error(`  ${hint}`);
    console.error('');
  }
  console.error('----------------------------------------');
  process.exit(2);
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
    // v12: H-07/BYPASS-22 — JSON解析失敗時はブロック（不正入力によるゲートバイパス防止）
    console.error('Gate 3: stdin JSON解析失敗 — 不正な入力形式です');
    console.error(`  エラー: ${e.message}`);
    process.exit(2);
  }

  const filePath = data.tool_input?.file_path;
  if (!filePath) {
    process.exit(0);
  }

  const state = loadExternalFwState();

  // ========================================
  // 1. deliverables/ への書き込み
  // ========================================
  const deliverables = parseDeliverablesPath(filePath);
  if (deliverables) {
    // タスクIDが抽出できた場合、検証済み連携を確認
    if (deliverables.taskId) {
      const normalizedTaskId = deliverables.taskId.toLowerCase();
      const verifiedLink = state.completedLinks.find(
        l => l.taskId.toLowerCase() === normalizedTaskId && l.status === 'verified'
      );

      if (verifiedLink) {
        allow(`Gate 3 PASSED: 外部FW連携が検証済み (${verifiedLink.taskId})`);
      }

      // アクティブな連携があるかチェック
      const activeLink = state.activeLinks.find(
        l => l.taskId.toLowerCase() === normalizedTaskId
      );

      if (activeLink) {
        block(
          '外部FW連携が未完了',
          `Task ${activeLink.taskId} の外部FW連携は開始されていますが、\nTDD証跡の確認が完了していません。`,
          `node .claude/scripts/external-fw-complete.js ${activeLink.taskId}`
        );
      }
    }

    // F-05(v7): verified済みタスクフォルダ内のファイル修正は許可
    // completedLinks を確認し、書き込み先パスが completedLinks 内のタスクフォルダに属する場合は許可
    const normalizedPath = normalizePath(filePath);
    for (const completed of state.completedLinks) {
      if (completed.status === 'verified' && completed.outputPath) {
        const completedOutputPath = normalizePath(completed.outputPath);
        // deliverables/Task-XXX_YYY/ のパスが completedLinks の outputPath に含まれるか
        if (normalizedPath.includes(completedOutputPath) || normalizedPath.includes(`/deliverables/${completed.taskId.toLowerCase()}`)) {
          allow(`Gate 3 PASSED: verified済みタスクフォルダ内のファイル修正 (${completed.taskId})`);
        }
      }
    }

    // v7: E-18 → v12: F-04 — deliverables/ 内の非ソースファイル
    // Phase 5（外部FW使用中）: verified 状態を要求
    // Phase 1-4（外部FW未使用）: 従来通り許可
    const nonSourceExtensions = ['.md', '.json', '.log', '.txt', '.csv', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.pdf', '.html', '.css'];
    const isNonSource = nonSourceExtensions.some(ext => normalizedPath.endsWith(ext));

    if (isNonSource) {
      // 外部FW使用中（activeLinks にエントリあり）ならverified要求
      const hasActiveExternalFw = state.activeLinks && state.activeLinks.length > 0;
      const hasCompletedExternalFw = state.completedLinks && state.completedLinks.length > 0;

      if (hasActiveExternalFw && !hasCompletedExternalFw) {
        // 外部FW開始済みだが未完了 → ブロック
        block(
          'deliverables/ 非ソースファイル: 外部FW未完了',
          'Phase 5 で外部FW連携中は、deliverables/ への書き込みは\n外部FW検証完了後のみ許可されます。',
          `node .claude/scripts/external-fw-complete.js ${state.activeLinks[0].taskId}`
        );
      }
      // 外部FW未使用（Phase 1-4）または検証完了済み → 許可
      allow('Gate 3 PASSED: deliverables/ 内の非ソースファイル');
    }

    // deliverables/ だがタスクIDなし、または連携情報なし
    // ソースコードは外部FW連携の検証が必要
    const codeExtensions = ['.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte'];
    const isCodeFile = codeExtensions.some(ext => normalizedPath.endsWith(ext));

    if (!isCodeFile) {
      allow('Gate 3 PASSED: deliverables/ 内の非コードファイル');
    }

    block(
      '外部FW連携が未登録',
      'deliverables/ へのソースコード書き込みには、\n外部FW連携の検証が必要です。',
      'node .claude/scripts/external-fw-start.js <task-id> <framework> <output-path>'
    );
  }

  // ========================================
  // 2. 外部FW出力先への書き込み
  // ========================================
  const fwLink = findExternalFwLink(filePath, state);
  if (fwLink) {
    if (fwLink.type === 'active') {
      allow(`Gate 3 PASSED: 外部FW連携中 (${fwLink.link.taskId})`);
    } else {
      // completed の場合も許可（追加の修正など）
      allow(`Gate 3 PASSED: 外部FW連携済み (${fwLink.link.taskId})`);
    }
  }

  // 外部FWパターンに一致するが、連携が登録されていない場合
  if (isExternalFwOutputPattern(filePath)) {
    block(
      '外部FW連携が未開始',
      '外部フレームワークの出力先に書き込むには、\n先に連携を開始してください。',
      'node .claude/scripts/external-fw-start.js <task-id> nickq-dev <output-path>'
    );
  }

  // ========================================
  // 3. NickQ-system内のソースコード
  // ========================================
  if (isNickQSystemSourcePath(filePath)) {
    const meshPath = findMeshFolder(dirname(filePath));

    if (meshPath) {
      allow('Gate 3 PASSED: .mesh folder exists');
    } else {
      block(
        '成果物作成ゲート BLOCKED',
        'Phase 5でソースコードを作成する前に\nThe Mesh を使用してください',
        'node .claude/skills/task/system-development/bin/mesh.js init'
      );
    }
  }

  // ========================================
  // 4. 保護パスへの直接書き込みブロック（v12: F-03/H-19）
  // ========================================
  const normalizedFilePath = normalizePath(filePath);

  // v12: H-19/BYPASS-37 — .gates/ ディレクトリはゲートスクリプトのみが書き込み可
  if (normalizedFilePath.includes('/.gates/')) {
    block(
      '.gates/ 直接書き込み禁止',
      '.gates/ ディレクトリへの直接書き込みは禁止されています。\nゲート結果はゲートスクリプト（gate-runner.js）経由で記録されます。',
      'ゲートスクリプトが自動的に .gates/ に結果を書き込みます'
    );
  }

  // v12: F-03/BYPASS-03 — external-fw-state.json はスクリプト経由のみ
  if (normalizedFilePath.endsWith('/external-fw-state.json') && normalizedFilePath.includes('/.claude/')) {
    block(
      'external-fw-state.json 直接書き込み禁止',
      'external-fw-state.json への直接書き込みは禁止されています。\n必ず以下のスクリプト経由で操作してください。',
      'node .claude/scripts/external-fw-start.js <task-id> <framework> <output-path>\nnode .claude/scripts/external-fw-complete.js <task-id>'
    );
  }

  // ========================================
  // 5. その他のパス（許可）
  // ========================================
  process.exit(0);
}

main();
