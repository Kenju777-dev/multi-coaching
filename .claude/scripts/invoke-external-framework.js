#!/usr/bin/env node

/**
 * invoke-external-framework.js
 *
 * NickQ-system から外部 Claude Code フレームワークにタスクを委譲するスクリプト
 *
 * 使用例:
 *   node invoke-external-framework.js --framework NickQ-prototype --task .task-handoff/Task-EXT-001.md
 *   node invoke-external-framework.js --framework NickQ-dev --task .task-handoff/Task-EXT-002.md
 *   node invoke-external-framework.js --help
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn, exec } = require('child_process');
const { expandEnv, checkRequiredEnvVars } = require('./expand-env');
const { getCleanEnv } = require('./clean-env');

// =============================================================================
// 定数
// =============================================================================

const CONFIG_PATH = path.join(__dirname, '..', 'config', 'external-frameworks.json');
const DEFAULT_TIMEOUT = 600000; // 10分

// プロジェクト名を取得（カレントディレクトリ名、ファイル名として安全な形式に変換）
function getProjectName() {
  const dirName = path.basename(process.cwd());
  // ファイル名に使えない文字を置換
  return dirName.replace(/[<>:"/\\|?*\s]/g, '-').replace(/-+/g, '-');
}

/**
 * プロジェクト名からプロジェクトスラッグ（kebab-case）を生成
 * 日本語名はローマ字に変換せず、先頭文字で略称化
 */
function generateProjectSlug(projectName) {
  if (!projectName) return 'unknown-project';

  // 既にkebab-caseっぽい場合はそのまま
  if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(projectName)) {
    return projectName;
  }

  // スペース/アンダースコアをハイフンに、小文字化
  return projectName
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'unknown-project';
}

// =============================================================================
// ヘルパー関数
// =============================================================================

/**
 * フェーズディレクトリを解決するヘルパー
 * <root>/<phase> または <root>/プロジェクト/<phase> を探索する
 */
function resolvePhaseDir(rootDir, phaseDirName) {
  // 直接配下を優先
  const directPath = path.join(rootDir, phaseDirName);
  if (fs.existsSync(directPath)) return directPath;

  // プロジェクト/配下を探索
  const projectPath = path.join(rootDir, 'プロジェクト', phaseDirName);
  if (fs.existsSync(projectPath)) return projectPath;

  // PJ*_*/配下を探索（NickQ-system v18: マルチプロジェクト対応）
  try {
    const entries = fs.readdirSync(rootDir);
    for (const entry of entries) {
      if (/^PJ\d+_/.test(entry)) {
        const pjPath = path.join(rootDir, entry, phaseDirName);
        if (fs.existsSync(pjPath)) return pjPath;
      }
    }
  } catch (e) { /* ignore */ }

  return directPath; // フォールバック（存在しなくてもそのまま返す）
}

function log(level, message) {
  const timestamp = new Date().toISOString();
  const prefix = {
    'INFO': '\x1b[36m[INFO]\x1b[0m',
    'WARN': '\x1b[33m[WARN]\x1b[0m',
    'ERROR': '\x1b[31m[ERROR]\x1b[0m',
    'SUCCESS': '\x1b[32m[SUCCESS]\x1b[0m'
  };
  console.log(`${timestamp} ${prefix[level] || '[LOG]'} ${message}`);
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`設定ファイルが見つかりません: ${CONFIG_PATH}`);
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

function validateFramework(config, frameworkName) {
  const framework = config.frameworks[frameworkName];
  if (!framework) {
    throw new Error(`フレームワーク "${frameworkName}" が設定に存在しません`);
  }
  if (!framework.enabled) {
    throw new Error(`フレームワーク "${frameworkName}" は無効化されています`);
  }
  return framework;
}

/**
 * localPath から環境変数プレースホルダーを除去してフレームワークのディレクトリ名を取得
 * 例: "$NICKQ_PROJECTS_DIR/NickQ-dev" → "NickQ-dev"
 */
function extractFrameworkDirName(localPath) {
  return path.basename(localPath.replace(/\$\{?\w+\}?\/?/g, ''));
}

function resolveFrameworkPath(framework, config) {
  const expandedLocalPath = expandEnv(framework.source.localPath);
  const source = { ...framework.source, localPath: expandedLocalPath };
  const policy = config.repositoryPolicy?.policy || 'auto';

  log('INFO', `リポジトリポリシー: ${policy}`);

  // 環境変数が未展開（$VAR がそのまま残っている）かどうかチェック
  const isUnexpanded = /\$\{?\w+\}?/.test(source.localPath);
  if (isUnexpanded) {
    log('WARN', `localPath に未展開の環境変数が含まれています: ${source.localPath}`);
  }

  // ローカルパスを確認（環境変数は展開済み）
  let localExists = !isUnexpanded && source.localPath && fs.existsSync(source.localPath);

  // 未展開の場合、兄弟ディレクトリからフレームワーク名で直接探索する
  let resolvedPath = source.localPath;
  if (!localExists) {
    const projectRoot = path.resolve(__dirname, '..', '..');
    const parentDir = path.dirname(projectRoot);
    // framework.source.localPath の末尾ディレクトリ名を取得（例: "NickQ-dev"）
    const fwDirName = extractFrameworkDirName(framework.source.localPath);
    const siblingPath = path.join(parentDir, fwDirName);

    if (fwDirName && fs.existsSync(siblingPath)) {
      log('INFO', `兄弟ディレクトリで検出: ${siblingPath}`);
      localExists = true;
      resolvedPath = siblingPath;
    }
  }

  if (policy === 'never') {
    // never: ローカル必須
    if (!localExists) {
      throw new Error(`ローカルパスが存在しません: ${source.localPath}\nポリシーが 'never' のため、Clone は実行しません。`);
    }
    log('INFO', `ローカルリポジトリを使用: ${resolvedPath}`);
    return resolvedPath;
  }

  if (policy === 'auto') {
    // auto: ローカルあれば使用、なければ Clone
    if (localExists) {
      log('INFO', `ローカルリポジトリを使用: ${resolvedPath}`);
      return resolvedPath;
    }

    // ローカルがない場合、GitHub から Clone
    if (!source.githubUrl) {
      throw new Error(`ローカルパスが存在せず、githubUrl も設定されていません: ${source.localPath}`);
    }

    log('INFO', `ローカルリポジトリが見つかりません: ${source.localPath}`);
    log('INFO', `GitHub から Clone します: ${source.githubUrl}`);

    // clone先: 環境変数が未展開の場合は NickQ-system の兄弟ディレクトリにclone
    let cloneDir;
    if (isUnexpanded) {
      const projectRoot = path.resolve(__dirname, '..', '..');
      const parentDir = path.dirname(projectRoot);
      const fwDirName = extractFrameworkDirName(framework.source.localPath);
      cloneDir = path.join(parentDir, fwDirName);
      log('INFO', `環境変数が未設定のため、兄弟ディレクトリに Clone します: ${cloneDir}`);
    } else {
      cloneDir = source.localPath;
    }

    fs.mkdirSync(path.dirname(cloneDir), { recursive: true });
    execSync(`git clone --branch ${source.branch || 'main'} "${source.githubUrl}" "${cloneDir}"`, {
      stdio: 'inherit'
    });
    log('SUCCESS', `Clone 完了: ${cloneDir}`);
    return cloneDir;
  }

  if (policy === 'always') {
    // always: 毎回 Pull（最新取得）
    if (localExists) {
      log('INFO', `既存リポジトリを更新中: ${resolvedPath}`);
      try {
        execSync(`git -C "${resolvedPath}" pull origin ${source.branch || 'main'}`, {
          stdio: 'inherit'
        });
        log('SUCCESS', `Pull 完了: ${resolvedPath}`);
      } catch (e) {
        log('WARN', `Pull に失敗しました（ローカル変更がある可能性）: ${e.message}`);
        log('INFO', `既存のローカルリポジトリをそのまま使用します`);
      }
      return resolvedPath;
    }

    // ローカルがない場合、Clone
    if (!source.githubUrl) {
      throw new Error(`ローカルパスが存在せず、githubUrl も設定されていません: ${source.localPath}`);
    }

    log('INFO', `GitHub から Clone します: ${source.githubUrl}`);
    let cloneDir;
    if (isUnexpanded) {
      const projectRoot = path.resolve(__dirname, '..', '..');
      const parentDir = path.dirname(projectRoot);
      const fwDirName = extractFrameworkDirName(framework.source.localPath);
      cloneDir = path.join(parentDir, fwDirName);
      log('INFO', `環境変数が未設定のため、兄弟ディレクトリに Clone します: ${cloneDir}`);
    } else {
      cloneDir = source.localPath;
    }

    fs.mkdirSync(path.dirname(cloneDir), { recursive: true });
    execSync(`git clone --branch ${source.branch || 'main'} "${source.githubUrl}" "${cloneDir}"`, {
      stdio: 'inherit'
    });
    log('SUCCESS', `Clone 完了: ${cloneDir}`);
    return cloneDir;
  }

  throw new Error(`不明なリポジトリポリシー: ${policy}`);
}

// v18: copyDirectoryRecursive を copy-utils.js に抽出
const { copyDirectoryRecursive } = require('./copy-utils');

/**
 * 承認済み成果物から仕様IDを抽出し、spec-summary.json を生成
 */
function generateSpecSummary(projectRoot) {
  const summary = {
    generatedAt: new Date().toISOString(),
    screens: { ids: [], total: 0 },
    apis: { ids: [], total: 0 },
    tables: { ids: [], total: 0 },
    allIds: [],
    totalSpecItems: 0
  };

  const phaseDirs = ['phase3-基本設計', 'phase4-詳細設計'];
  for (const phaseDir of phaseDirs) {
    const approvedPath = path.join(resolvePhaseDir(projectRoot, phaseDir), '3_承認済み成果物');
    if (!fs.existsSync(approvedPath)) continue;

    const scanDir = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(fullPath);
        } else if (entry.name.endsWith('.md')) {
          try {
            const content = fs.readFileSync(fullPath, 'utf-8');
            // 画面ID
            const scrMatches = content.match(/SCR-\d+/g);
            if (scrMatches) summary.screens.ids.push(...scrMatches);
            // API ID
            const apiMatches = content.match(/API-\d+/g);
            if (apiMatches) summary.apis.ids.push(...apiMatches);
            // テーブルID
            const tblMatches = content.match(/TBL-\d+/g);
            if (tblMatches) summary.tables.ids.push(...tblMatches);
          } catch (e) { /* skip unreadable files */ }
        }
      }
    };

    scanDir(approvedPath);
  }

  // 一意化
  summary.screens.ids = [...new Set(summary.screens.ids)].sort();
  summary.apis.ids = [...new Set(summary.apis.ids)].sort();
  summary.tables.ids = [...new Set(summary.tables.ids)].sort();
  summary.screens.total = summary.screens.ids.length;
  summary.apis.total = summary.apis.ids.length;
  summary.tables.total = summary.tables.ids.length;
  summary.allIds = [...summary.screens.ids, ...summary.apis.ids, ...summary.tables.ids];
  summary.totalSpecItems = summary.allIds.length;

  return summary;
}

/**
 * プロジェクトの技術スタックを動的検出
 * 方式設計書 → プロトタイプのpackage.json → フォールバック
 */
function detectProjectTechStack(projectRoot) {
  // 1. 方式設計書から検出
  const phase3Approved = resolvePhaseDir(projectRoot, 'phase3-基本設計') + path.sep + '3_承認済み成果物';
  if (fs.existsSync(phase3Approved)) {
    const entries = fs.readdirSync(phase3Approved);
    const designDoc = entries.find(f => /方式設計書/.test(f) && f.endsWith('.md'));
    if (designDoc) {
      const content = fs.readFileSync(path.join(phase3Approved, designDoc), 'utf-8');
      const uiMatch = content.match(/UI(?:ライブラリ|フレームワーク)[：:\s]*(.+)/m);
      const apiMatch = content.match(/(?:API|バックエンド)(?:フレームワーク)[：:\s]*(.+)/m);
      if (uiMatch || apiMatch) {
        const parts = [];
        if (uiMatch) parts.push(uiMatch[1].trim());
        if (apiMatch) parts.push(apiMatch[1].trim());
        return parts.join(' + ');
      }
    }
  }

  // 2. プロトタイプの package.json から検出
  const protoDir = path.join(phase3Approved || '', 'プロトタイプ');
  if (fs.existsSync(path.join(protoDir, 'package.json'))) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(protoDir, 'package.json'), 'utf-8'));
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      const detected = [];
      if (deps.react) detected.push('React');
      if (deps.vue) detected.push('Vue.js');
      if (deps.svelte) detected.push('Svelte');
      if (deps['@mui/material']) detected.push('MUI');
      if (deps.next) detected.push('Next.js');
      if (detected.length > 0) return detected.join(' + ');
      // HTML/CSS/JS（依存なし）
      return 'Vanilla HTML/CSS/JS';
    } catch (e) { /* fall through */ }
  }

  // 3. プロトタイプに .html があればVanilla
  if (fs.existsSync(protoDir)) {
    try {
      const files = fs.readdirSync(protoDir);
      if (files.some(f => f.endsWith('.html'))) return 'Vanilla HTML/CSS/JS';
    } catch (e) { /* fall through */ }
  }

  return null; // 検出不能
}

function checkRequiredFiles(frameworkPath, requiredFiles) {
  const missing = [];
  for (const file of requiredFiles) {
    const filePath = path.join(frameworkPath, file);
    if (!fs.existsSync(filePath)) {
      missing.push(file);
    }
  }
  return missing;
}

function readTaskFile(taskPath) {
  if (!fs.existsSync(taskPath)) {
    throw new Error(`タスク指示書が見つかりません: ${taskPath}`);
  }
  return fs.readFileSync(taskPath, 'utf-8');
}

function preValidateTaskInstruction(taskContent, frameworkName) {
  // NickQ-prototype向けタスク指示書の品質チェック
  if (frameworkName !== 'NickQ-prototype') return;

  const warnings = [];

  if (!taskContent.includes('グローバルナビゲーション構造')) {
    warnings.push('[WARN] タスク指示書に「グローバルナビゲーション構造」セクションがありません。画面遷移図のナビ構造を転記してください。');
  }

  if (!taskContent.includes('URL体系')) {
    warnings.push('[WARN] タスク指示書に「URL体系」セクションがありません。画面遷移図のURL一覧を転記してください。');
  }

  if (warnings.length > 0) {
    log('WARN', '━━━ タスク指示書 品質チェック ━━━');
    warnings.forEach(w => log('WARN', w));
    log('WARN', '上記セクションが欠落しています。プロトタイプのナビ構造・URL体系が設計書と乖離するリスクがあります。');
    log('WARN', '━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  }
}

function extractTaskId(taskContent) {
  const match = taskContent.match(/タスクID:\s*(Task-[A-Z0-9-]+)/);
  return match ? match[1] : `Task-EXT-${Date.now()}`;
}

function extractProjectSlug(taskContent) {
  // タスク指示書からプロジェクトスラッグを抽出
  const match = taskContent.match(/プロジェクトスラッグ:\s*(\S+)/);
  if (match) return match[1];

  // プロジェクト名からスラッグを生成（フォールバック）
  const nameMatch = taskContent.match(/プロジェクト名:\s*(.+?)[\r\n]/);
  if (nameMatch) return generateProjectSlug(nameMatch[1].trim());

  // プロジェクトディレクトリ名からスラッグを推定（最終フォールバック）
  const cwd = process.cwd();
  const dirName = path.basename(cwd);
  if (dirName && dirName !== '.' && dirName !== '/') {
    const slug = generateProjectSlug(dirName);
    if (slug && slug !== 'unknown-project') {
      log('INFO', `プロジェクトスラッグをディレクトリ名から推定: ${slug} (元: ${dirName})`);
      return slug;
    }
  }

  return null;
}

function resolveClaudePath() {
  try {
    const cmd = process.platform === 'win32' ? 'where claude' : 'which claude';
    const result = execSync(cmd, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
    // where claude は複数行返すことがあるので最初の行を使用
    const firstLine = result.split(/\r?\n/)[0].trim();
    if (firstLine) {
      log('INFO', `Claude CLI パス: ${firstLine}`);
      return firstLine;
    }
  } catch (e) {
    log('WARN', `Claude CLI のパス解決に失敗しました: ${e.message}`);
  }
  log('WARN', 'Claude CLI パスをフォールバック: claude（PATH依存）');
  return 'claude';
}

function buildPrompt(taskContent, frameworkPath, taskId, projectSlug, frameworkName) {
  const completeCmd = projectSlug
    ? `node .claude/scripts/complete-task.js --task-id ${taskId} --project-dir projects/${projectSlug}`
    : `node .claude/scripts/complete-task.js --task-id ${taskId}`;
  const resultPath = projectSlug
    ? `projects/${projectSlug}/.tasks/${taskId}/result.json`
    : `.task-results/${taskId}.json`;

  return `
あなたはタスク受信モードで動作しています。

【技術スタックの優先順位 - 厳守】
1. タスク指示書の「プロジェクト固有」技術スタック ← 最優先
2. タスク指示書の「デフォルト」技術スタック
3. 本フレームワークの標準定義（prototype-rules.md / TECH-STACK.md）
${frameworkName === 'NickQ-dev' ? (() => {
    const detectedStack = detectProjectTechStack(process.cwd());
    const stackLabel = detectedStack || '（方式設計書/プロトタイプから自動検出）';
    return `※ タスク指示書で「プロトタイプ流用」が指定されている場合、プロトタイプの技術スタック（${stackLabel}）をそのまま本番フロントエンドとする。\n※ プロトタイプの技術と異なるフレームワークで作り直すことは禁止。`;
  })() : ''}

【コンテンツの優先順位 - 厳守】
タスク指示書の内容とコンテキストファイル（設計書原典）が矛盾する場合、以下のルールに従うこと:
- SCR-ID体系（画面ID） → コンテキストファイル（画面仕様書）が正
- URL体系 → コンテキストファイル（画面遷移図）が正
- サイドバーメニュー構成 → コンテキストファイル（画面遷移図）が正
- 各画面のUI構成 → コンテキストファイル（画面仕様書）が正
- 作成対象画面リスト → タスク指示書が正
矛盾を検出した場合は specs/矛盾検出レポート.md に記録すること。

以下のタスク指示書に従って作業を実行してください。

**重要: 全ステップ完了後、必ず \`node .claude/scripts/complete-task.js\` を実行すること。このスクリプトを実行しないと NickQ-system 側で成果物を認識できない。**

---
${taskContent}
---

////////////////////////////////////////////////////////////////////////////////
//                                                                            //
//  【CRITICAL - 必読】タスク完了時の必須アクション                            //
//                                                                            //
////////////////////////////////////////////////////////////////////////////////

┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                                                                              ┃
┃  以下のコマンドを実行しないと、タスクは【未完了】扱いになります              ┃
┃                                                                              ┃
┃  ${completeCmd}
┃                                                                              ┃
┃  このコマンドを実行せずにタスクを終了することは禁止されています             ┃
┃                                                                              ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

## このコマンドが行うこと

1. フレームワーク固有の品質ゲート検証（テスト実行含む）
2. 成果物の整合性検証（画面対応・カバレッジ等）
3. 成果物の自動収集
4. 結果JSONの出力

## 実行結果

- 検証PASSED → status=completed で結果出力
- 検証FAILED → status=failed で結果出力（自動判定、変更不可）

## 検証失敗時

1. エラーメッセージを確認
2. 不足しているTemplateを作成、またはテストを修正
3. 再度実行: ${completeCmd}

////////////////////////////////////////////////////////////////////////////////
//                                                                            //
//  【警告】結果ファイルが存在しない場合、タスクは失敗として扱われます         //
//  確認: ${resultPath} が生成されていること
//                                                                            //
////////////////////////////////////////////////////////////////////////////////
================================================================================

`.trim();
}

function invokeClaudeCli(frameworkPath, prompt, timeout, options = {}) {
  const { newWindow = false, waitForWindow = false, taskId = 'unknown', projectSlug = null } = options;
  const projectName = getProjectName();

  return new Promise((resolve, reject) => {
    log('INFO', `Claude CLI 呼び出し開始: ${frameworkPath}`);
    log('INFO', `タイムアウト: ${timeout}ms`);
    if (newWindow) {
      log('INFO', `モード: 別ウィンドウで実行${waitForWindow ? '（完了待ち）' : '（バックグラウンド）'}`);
    }

    const startTime = Date.now();

    // プロンプトをファイルに保存（コマンドラインが長すぎる問題を回避）
    // ファイル名にプロジェクト名、フレームワーク名、タスクIDを含めて同時呼び出しの競合を防止
    const fwName = options.frameworkName || 'unknown';
    let promptFile, scriptFile, promptFileName;
    if (projectSlug) {
      const taskDir = path.join(frameworkPath, 'projects', projectSlug, '.tasks', taskId);
      if (!fs.existsSync(taskDir)) {
        fs.mkdirSync(taskDir, { recursive: true });
      }
      promptFile = path.join(taskDir, 'prompt.txt');
      promptFileName = path.join('projects', projectSlug, '.tasks', taskId, 'prompt.txt').replace(/\\/g, '/');
    } else {
      promptFile = path.join(frameworkPath, `.task-prompt-${projectName}-${fwName}-${taskId}.txt`);
      promptFileName = `.task-prompt-${projectName}-${fwName}-${taskId}.txt`;
    }
    fs.writeFileSync(promptFile, prompt, 'utf-8');

    if (newWindow) {
      // 別ウィンドウで実行 - PowerShell スクリプトを作成して実行
      if (projectSlug) {
        const taskDir = path.join(frameworkPath, 'projects', projectSlug, '.tasks', taskId);
        scriptFile = path.join(taskDir, 'run.ps1');
      } else {
        scriptFile = path.join(frameworkPath, `.run-claude-task-${projectName}-${fwName}-${taskId}.ps1`);
      }
      const scriptContent = `
$ErrorActionPreference = 'Continue'

# ===== Bug Fix: UTF-8 エンコーディング強制 =====
# 日本語 Windows のデフォルトは Shift-JIS (cp932) のため、
# PowerShell のパイプでネイティブコマンドに渡す際に日本語が文字化けする。
# $OutputEncoding は PowerShell → ネイティブコマンドのパイプエンコーディング
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
chcp 65001 | Out-Null

Set-Location "${frameworkPath}"
Write-Host "========================================"
Write-Host "  NickQ External Framework"
Write-Host "  Project: ${projectName}"
Write-Host "  Task: ${options.taskPath || 'unknown'}"
Write-Host "========================================"
Write-Host ""

# ===== Bug Fix: CLAUDECODE 環境変数をクリア =====
# Claude Code は CLAUDECODE=1 を設定してネスト起動を禁止する。
# 外部FW連携では独立プロセスとして起動するため、この変数を除去する。
if ($env:CLAUDECODE) {
    Write-Host "[INFO] Clearing CLAUDECODE env var (was: $env:CLAUDECODE)" -ForegroundColor Yellow
}
$env:CLAUDECODE = $null
Remove-Item Env:\\CLAUDECODE -ErrorAction SilentlyContinue
$env:CLAUDE_CODE_ENTRYPOINT = $null
Remove-Item Env:\\CLAUDE_CODE_ENTRYPOINT -ErrorAction SilentlyContinue

# Claude CLI のパスを PowerShell 内で動的に解決（日本語パスの文字化け対策）
$claudeCmd = Get-Command claude -ErrorAction SilentlyContinue
if ($claudeCmd) {
    $claudePath = $claudeCmd.Source
} else {
    # Get-Command で見つからない場合、where.exe でフォールバック
    $claudePath = (where.exe claude 2>$null | Select-Object -First 1)
}
if (-not $claudePath) {
    Write-Host "[ERROR] Claude CLI が見つかりません" -ForegroundColor Red
    Write-Host "PATH に claude が含まれているか確認してください。" -ForegroundColor Red
    Read-Host "Press Enter to close"
    exit 1
}
Write-Host "Claude CLI: $claudePath"
Write-Host "Starting Claude CLI (interactive mode with --dangerously-skip-permissions)..."
Write-Host ""

# 対話モード: 進捗が見えるようにインタラクティブモードで起動
# プロンプトファイルの内容を初期メッセージとして渡す
$promptContent = Get-Content -Path "${promptFileName}" -Raw -Encoding UTF8
& $claudePath --dangerously-skip-permissions $promptContent

# ===== Post-completion processing =====
$taskId = "${taskId}"
$promptFile = "${promptFileName}"
$resultFile = "${projectSlug ? `projects/${projectSlug}/.tasks/${taskId}/result.json` : `.task-results/${taskId}.json`}"

Write-Host ""
Write-Host "========================================"
Write-Host "  Post-completion check"
Write-Host "========================================"

if (Test-Path $resultFile) {
    $result = Get-Content $resultFile -Raw | ConvertFrom-Json
    $status = $result.status
    $artifactCount = $result.artifacts.Count

    if ($status -eq "completed") {
        Write-Host "  Status: $status" -ForegroundColor Green
    } elseif ($status -eq "partial") {
        Write-Host "  Status: $status" -ForegroundColor Yellow
    } else {
        Write-Host "  Status: $status" -ForegroundColor Red
    }
    Write-Host "  Artifacts: $artifactCount files"

    # Clean up temp prompt file (no longer needed, already read by Claude CLI)
    if (Test-Path $promptFile) {
        Remove-Item -Path $promptFile -Force -ErrorAction SilentlyContinue
    }
} else {
    Write-Host "  Result file not found: $resultFile" -ForegroundColor Red
    Write-Host "  Task may not have completed properly." -ForegroundColor Red
}

Write-Host ""
Write-Host "========================================"
Write-Host "  Press Enter to close."
Write-Host "========================================"
Read-Host
`;
      // UTF-8 BOM 付きで保存（Windows PowerShell の文字化け対策）
      const BOM = '\uFEFF';
      fs.writeFileSync(scriptFile, BOM + scriptContent, 'utf-8');

      const isWindowsTerminal = process.env.WT_SESSION;
      let command;

      if (isWindowsTerminal) {
        // Windows Terminal を使用
        command = `wt -w 0 new-tab -d "${frameworkPath}" --title "NickQ External Framework" powershell -ExecutionPolicy Bypass -File "${scriptFile}"`;
      } else {
        // 通常のコマンドプロンプト - cmd.exe を明示的に使用
        const waitFlag = waitForWindow ? '/wait' : '';
        command = `cmd.exe /c start "NickQ External Framework" ${waitFlag} powershell -ExecutionPolicy Bypass -File "${scriptFile}"`;
      }

      log('INFO', `実行コマンド: ${command}`);

      // Bug Fix: CLAUDECODE 環境変数を除去して子プロセスに渡す
      // PS1 スクリプト内でもクリアしているが、cmd.exe → powershell の経路でも念のため除去
      const cleanEnvForWindow = getCleanEnv();

      // execSync を使用して別ウィンドウを開く（start コマンドはすぐ戻る）
      let windowExitCode = 0;
      try {
        execSync(command, {
          cwd: frameworkPath,
          env: cleanEnvForWindow,
          windowsHide: false,
          stdio: 'inherit'
        });
      } catch (error) {
        windowExitCode = error.status ?? 1;
        log('WARN', `ウィンドウ起動エラー (code=${windowExitCode}): ${error.message}`);
      }

      if (waitForWindow) {
        // execSync + start /wait ですでにブロック済みなので、直接 resolve
        const duration = Date.now() - startTime;
        log('INFO', `Claude CLI 終了: code=${windowExitCode}, duration=${duration}ms`);
        // 一時ファイル削除
        try { fs.unlinkSync(promptFile); } catch (e) {}
        try { fs.unlinkSync(scriptFile); } catch (e) {}
        if (windowExitCode !== 0) {
          reject(new Error(`外部ウィンドウがエラーコード ${windowExitCode} で終了しました`));
        } else {
          resolve({ stdout: '', stderr: '', code: 0, duration });
        }
      } else {
        // バックグラウンド実行（待たない）
        log('INFO', '別ウィンドウでClaude CLIを起動しました');
        log('INFO', '処理完了後、以下のコマンドで結果を確認してください:');
        log('INFO', `  node .claude/scripts/invoke-external-framework.js --check-result --task ${options.taskPath || '[タスクパス]'}`);

        // すぐに戻る
        resolve({ stdout: '', stderr: '', code: 0, duration: 0, background: true });
      }
    } else {
      // 同一ウィンドウで実行（従来の動作）
      // Bug Fix: CLAUDECODE 環境変数を除去して子プロセスに渡す
      // Bug Fix: --cwd は Claude CLI に存在しない → spawn の cwd オプションを使用
      // Bug Fix: プロンプトは stdin 経由でパイプ入力する（引数長制限回避）
      const cleanEnv = getCleanEnv();

      const claude = spawn('claude', [
        '--dangerously-skip-permissions'
      ], {
        cwd: frameworkPath,
        env: cleanEnv,
        shell: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: timeout
      });

      // プロンプトをstdin経由で送信
      claude.stdin.write(prompt);
      claude.stdin.end();

      let stdout = '';
      let stderr = '';

      claude.stdout.on('data', (data) => {
        stdout += data.toString();
        process.stdout.write(data);
      });

      claude.stderr.on('data', (data) => {
        stderr += data.toString();
        process.stderr.write(data);
      });

      claude.on('close', (code) => {
        const duration = Date.now() - startTime;
        log('INFO', `Claude CLI 終了: code=${code}, duration=${duration}ms`);
        // プロンプトファイル削除
        try { fs.unlinkSync(promptFile); } catch (e) {}

        if (code === 0) {
          resolve({ stdout, stderr, code, duration });
        } else {
          reject(new Error(`Claude CLI がエラーコード ${code} で終了しました`));
        }
      });

      claude.on('error', (err) => {
        try { fs.unlinkSync(promptFile); } catch (e) {}
        reject(new Error(`Claude CLI 実行エラー: ${err.message}`));
      });

      // タイムアウト処理
      setTimeout(() => {
        claude.kill('SIGTERM');
        try { fs.unlinkSync(promptFile); } catch (e) {}
        reject(new Error(`タイムアウト: ${timeout}ms を超過しました`));
      }, timeout);
    }
  });
}

/**
 * NickQ-dev の結果 JSON 完全性チェック
 *
 * NickQ-dev の output-result.js が出力するフィールドに基づいて検証。
 * フルパイプライン（Step 1-7）が実行されていない兆候を検出する。
 */
function validateNickqDevResult(result, frameworkName) {
  if (frameworkName !== 'NickQ-dev') return { errors: [], warnings: [] };

  const warnings = [];
  const errors = [];

  // 1. testResults の存在・内容チェック
  if (!result.testResults) {
    errors.push('testResults セクションが存在しません');
  } else if (result.testResults.totalTests === 0) {
    errors.push('テストが実行されていません（totalTests = 0）');
  }

  // 2. qualityGate の存在・完全性チェック
  if (!result.qualityGate) {
    errors.push('qualityGate セクションが存在しません（品質ゲート未実行の可能性）');
  } else {
    // completed なのに qualityGate.passed === false は異常
    if (result.status === 'completed' && !result.qualityGate.passed) {
      errors.push('qualityGate が FAIL ですが status が completed になっています');
    }
    // checks の数で簡易的にパイプライン完全性を判定
    // NickQ-dev フルパイプライン: gate1-gate8 の 8 項目
    // Step 2-3 で停止した場合: gate1, gate2 の 2 項目程度
    const checks = result.qualityGate.checks || {};
    const checkCount = Object.keys(checks).length;
    if (checkCount <= 3) {
      warnings.push(
        `qualityGate.checks が ${checkCount} 項目のみです（フルパイプラインでは gate1-gate8 の 8 項目が期待されます）。` +
        `Step 2-3 で停止した可能性があります。`
      );
    }
  }

  // 3. coverage の存在チェック
  if (!result.coverage) {
    warnings.push('coverage セクションが存在しません');
  }

  // エラーがある場合、status を "partial" に降格
  if (errors.length > 0 && result.status === 'completed') {
    log('WARN', '========================================');
    log('WARN', '  NickQ-dev 結果の完全性チェックでエラーを検出');
    log('WARN', '  status を "completed" → "partial" に降格します');
    log('WARN', '========================================');
    errors.forEach(e => log('WARN', `  - ${e}`));
    result.status = 'partial';
    result.warnings = [...(result.warnings || []), ...warnings];
    result.errors = [...(result.errors || []), ...errors];
  } else if (warnings.length > 0) {
    log('WARN', 'NickQ-dev 結果の完全性チェックで警告を検出:');
    warnings.forEach(w => log('WARN', `  - ${w}`));
    result.warnings = [...(result.warnings || []), ...warnings];
  }

  return { errors, warnings };
}

function collectResults(frameworkPath, taskId, config, projectSlug) {
  let resultFile;
  if (projectSlug) {
    // 新方式: projects/{slug}/.tasks/{task-id}/result.json
    resultFile = path.join(frameworkPath, 'projects', projectSlug, '.tasks', taskId, 'result.json');
  } else {
    // レガシー方式: .task-results/{task-id}.json
    const resultsDir = path.join(frameworkPath, config.directories?.taskResults || '.task-results');
    resultFile = path.join(resultsDir, `${taskId}.json`);
  }

  if (fs.existsSync(resultFile)) {
    const result = JSON.parse(fs.readFileSync(resultFile, 'utf-8'));
    log('SUCCESS', `結果ファイル取得: ${resultFile}`);
    return result;
  }

  // 結果ファイルがない場合はデフォルト結果を返す
  log('WARN', `結果ファイルが見つかりません: ${resultFile}`);
  return {
    taskId: taskId,
    status: 'unknown',
    artifacts: [],
    summary: '結果ファイルが生成されませんでした',
    errors: ['結果ファイルが見つかりません'],
    warnings: []
  };
}

async function pollForResult(frameworkPath, taskId, config, options = {}) {
  const { interval = 10000, timeout = 600000, projectSlug = null } = options;
  let resultFile;
  if (projectSlug) {
    resultFile = path.join(frameworkPath, 'projects', projectSlug, '.tasks', taskId, 'result.json');
  } else {
    const resultsDir = path.join(frameworkPath, config.directories?.taskResults || '.task-results');
    resultFile = path.join(resultsDir, `${taskId}.json`);
  }
  const startTime = Date.now();

  log('INFO', `ポーリング開始: ${resultFile}`);
  log('INFO', `間隔: ${interval / 1000}秒, タイムアウト: ${timeout / 1000}秒`);

  // 既存の結果ファイルがある場合、ポーリング開始前の mtime を記録
  let existingMtime = 0;
  if (fs.existsSync(resultFile)) {
    existingMtime = fs.statSync(resultFile).mtimeMs;
    log('WARN', `既存の結果ファイルを検出（前回の実行結果の可能性）。新しい結果を待機します...`);
  }

  while (Date.now() - startTime < timeout) {
    if (fs.existsSync(resultFile)) {
      try {
        const stat = fs.statSync(resultFile);
        // 既存ファイルが更新されていない場合はスキップ（前回の結果）
        if (existingMtime > 0 && stat.mtimeMs <= existingMtime) {
          // まだ更新されていない → 待機続行
        } else {
          const content = fs.readFileSync(resultFile, 'utf-8');
          const result = JSON.parse(content);
          const elapsed = Math.round((Date.now() - startTime) / 1000);
          process.stdout.write('\n');
          log('SUCCESS', `結果ファイルを検出 (${elapsed}秒後): status=${result.status}`);
          return result;
        }
      } catch (e) {
        // JSONパースエラー（書き込み中の可能性） → 次の間隔まで待つ
        log('WARN', `結果ファイルの読み込みに失敗（書き込み中？）: ${e.message}`);
      }
    }

    // 進捗表示
    const elapsed = Math.round((Date.now() - startTime) / 1000);
    const remaining = Math.round((timeout - (Date.now() - startTime)) / 1000);
    process.stdout.write(`\r  待機中... ${elapsed}秒経過 (残り${remaining}秒)  `);

    await new Promise(r => setTimeout(r, interval));
  }

  // タイムアウト
  process.stdout.write('\n');
  log('ERROR', `ポーリングタイムアウト: ${timeout / 1000}秒`);
  return null;
}

function copyResultToLocal(result, taskId, config) {
  const localResultsDir = path.join(process.cwd(), config.directories?.taskResults || '.task-results');
  if (!fs.existsSync(localResultsDir)) {
    fs.mkdirSync(localResultsDir, { recursive: true });
  }

  const localResultFile = path.join(localResultsDir, `${taskId}.json`);
  fs.writeFileSync(localResultFile, JSON.stringify(result, null, 2), 'utf-8');
  log('INFO', `結果をローカルにコピー: ${localResultFile}`);
  return localResultFile;
}

// =============================================================================
// メイン処理
// =============================================================================

async function main() {
  const args = process.argv.slice(2);

  // ヘルプ表示
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
外部フレームワーク呼び出しスクリプト

使用方法:
  node invoke-external-framework.js --framework <name> --task <path>

オプション:
  --framework, -f   呼び出すフレームワーク名（必須）
                    例: NickQ-prototype, NickQ-dev
  --task, -t        タスク指示書のパス（必須）
                    例: .task-handoff/Task-EXT-001.md
  --timeout         タイムアウト（ミリ秒、デフォルト: 設定ファイルの値）
  --new-window      別ウィンドウで実行（バックグラウンド）
  --wait            別ウィンドウで実行し、完了を待つ（--new-window と併用）
  --poll            別ウィンドウで実行後、結果ファイルをポーリングで待機
                    （--new-window と併用）
  --check-result    結果ファイルの確認のみ（実行はしない）
  --dry-run         実際には実行せず、設定を確認のみ
  --help, -h        このヘルプを表示

設定ファイル:
  ${CONFIG_PATH}

例:
  # 同一画面で実行（出力が流れる）
  node invoke-external-framework.js -f NickQ-prototype -t .task-handoff/Task-EXT-001.md

  # 別ウィンドウで実行（バックグラウンド）
  node invoke-external-framework.js -f NickQ-prototype -t .task-handoff/Task-EXT-001.md --new-window

  # 別ウィンドウで実行し、完了を待つ
  node invoke-external-framework.js -f NickQ-prototype -t .task-handoff/Task-EXT-001.md --new-window --wait

  # 別ウィンドウで実行し、結果ファイルをポーリングで待機
  node invoke-external-framework.js -f NickQ-prototype -t .task-handoff/Task-EXT-001.md --new-window --poll

  # 結果確認のみ
  node invoke-external-framework.js -f NickQ-prototype -t .task-handoff/Task-EXT-001.md --check-result
    `.trim());
    process.exit(0);
  }

  // 環境変数チェック（ハードゲートではなく警告に変更）
  // autoDetectProjectsDir() で自動検出済みのため、通常はここを通過する。
  // 自動検出でも見つからない場合、GitHub clone の可能性があるため続行する。
  const envVarsOk = checkRequiredEnvVars();
  if (!envVarsOk) {
    log('WARN', '環境変数が未設定ですが、GitHub clone 等の可能性があるため続行します');
  }

  // 引数パース
  const getArg = (names) => {
    for (const name of names) {
      const idx = args.indexOf(name);
      if (idx !== -1 && args[idx + 1]) {
        return args[idx + 1];
      }
    }
    return null;
  };

  const frameworkName = getArg(['--framework', '-f']);
  const taskPath = getArg(['--task', '-t']);
  const timeoutArg = getArg(['--timeout']);
  const dryRun = args.includes('--dry-run');
  const newWindow = args.includes('--new-window');
  const waitForWindow = args.includes('--wait');
  const pollEnabled = args.includes('--poll');
  const checkResultOnly = args.includes('--check-result');

  if (!frameworkName) {
    log('ERROR', '--framework オプションは必須です');
    process.exit(1);
  }

  if (!taskPath) {
    log('ERROR', '--task オプションは必須です');
    process.exit(1);
  }

  try {
    // 1. 設定読み込み
    log('INFO', '設定ファイル読み込み中...');
    const config = loadConfig();

    // 2. フレームワーク検証
    log('INFO', `フレームワーク検証中: ${frameworkName}`);
    const framework = validateFramework(config, frameworkName);

    // 3. フレームワークパス解決
    const frameworkPath = resolveFrameworkPath(framework, config);
    log('INFO', `フレームワークパス: ${frameworkPath}`);

    // 4. 必須ファイル確認
    const missingFiles = checkRequiredFiles(frameworkPath, framework.requiredFiles || []);
    if (missingFiles.length > 0) {
      log('WARN', `以下のファイルが外部フレームワークに不足しています:`);
      missingFiles.forEach(f => log('WARN', `  - ${f}`));
      log('WARN', 'タスク受信機構が正しく動作しない可能性があります');
    }

    // 5. タスク指示書読み込み
    log('INFO', `タスク指示書読み込み中: ${taskPath}`);
    const taskContent = readTaskFile(taskPath);
    const taskId = extractTaskId(taskContent);
    const projectSlug = extractProjectSlug(taskContent);
    log('INFO', `タスクID: ${taskId}`);
    if (projectSlug) {
      log('INFO', `プロジェクトスラッグ: ${projectSlug}`);
    } else {
      log('WARN', 'プロジェクトスラッグが抽出できませんでした');
      log('WARN', 'タスク指示書のメタデータに「プロジェクトスラッグ: <slug>」を追加してください');
      log('WARN', 'スラッグなしの場合、Phase 3/4 成果物の自動コピーがスキップされます');
    }

    // 5.5. タスク指示書の事前品質チェック
    preValidateTaskInstruction(taskContent, frameworkName);

    // 6. プロンプト生成
    const prompt = buildPrompt(taskContent, frameworkPath, taskId, projectSlug, frameworkName);

    // 6.5. endpoint-spec.json をフレームワークの .task-handoff/ に配置（NickQ-dev 向け）
    if (frameworkName === 'NickQ-dev') {
      const endpointSpecSources = [
        path.join(__dirname, '..', 'config', 'endpoint-spec.json'),
        path.join(process.cwd(), 'deliverables', 'endpoint-spec.json'),
      ];

      let specContent = null;
      for (const src of endpointSpecSources) {
        if (fs.existsSync(src)) {
          specContent = fs.readFileSync(src, 'utf-8');
          log('INFO', `endpoint-spec.json を検出: ${src}`);
          break;
        }
      }

      if (specContent) {
        let destPath;
        if (projectSlug) {
          // v2.0: projects/{slug}/specs/ に配置
          const specsDir = path.join(frameworkPath, 'projects', projectSlug, 'specs');
          if (!fs.existsSync(specsDir)) {
            fs.mkdirSync(specsDir, { recursive: true });
          }
          destPath = path.join(specsDir, 'endpoint-spec.json');
        } else {
          // レガシー: .task-handoff/ に配置
          const taskHandoffDir = path.join(frameworkPath, config.directories?.taskHandoff || '.task-handoff');
          if (!fs.existsSync(taskHandoffDir)) {
            fs.mkdirSync(taskHandoffDir, { recursive: true });
          }
          destPath = path.join(taskHandoffDir, 'endpoint-spec.json');
        }
        fs.writeFileSync(destPath, specContent, 'utf-8');
        log('SUCCESS', `endpoint-spec.json を配置: ${destPath}`);
      } else {
        log('WARN', 'endpoint-spec.json が見つかりません（エンドポイントカバレッジチェックはスキップされます）');
        log('WARN', '  配置先候補:');
        endpointSpecSources.forEach(s => log('WARN', `    - ${s}`));
      }
    }

    // 6.6. Phase 3/4 全成果物 + プロトタイプの物理コピー（NickQ-dev 向け）
    if (frameworkName === 'NickQ-dev' && projectSlug) {
      log('INFO', '=== Step 6.6: Phase 3/4 成果物 + プロトタイプのNickQ-devへのコピー ===');

      const specsBase = path.join(frameworkPath, 'projects', projectSlug, 'specs');

      // 6.6.1. development-handoff.json を読み、マニフェスト記載ファイルをコピー
      const phaseDirs = [
        { phase: 'phase3-基本設計', dest: 'phase3' },
        { phase: 'phase4-詳細設計', dest: 'phase4' }
      ];

      let manifestFound = false;
      for (const { phase, dest } of phaseDirs) {
        const approvedPath = path.join(resolvePhaseDir(process.cwd(), phase), '3_承認済み成果物');
        if (!fs.existsSync(approvedPath)) {
          log('WARN', `${phase}/3_承認済み成果物 が存在しません`);
          continue;
        }

        const manifestPath = path.join(approvedPath, 'development-handoff.json');
        const destDir = path.join(specsBase, dest);
        fs.mkdirSync(destDir, { recursive: true });

        if (fs.existsSync(manifestPath)) {
          manifestFound = true;
          const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
          log('INFO', `マニフェスト読み込み: ${manifestPath} (${manifest.totalFiles}ファイル)`);

          // マニフェスト記載ファイルをコピー
          let copiedCount = 0;
          for (const file of manifest.files) {
            const srcFile = path.join(approvedPath, file);
            const destFile = path.join(destDir, file);
            if (fs.existsSync(srcFile)) {
              fs.mkdirSync(path.dirname(destFile), { recursive: true });
              fs.copyFileSync(srcFile, destFile);
              copiedCount++;
            } else {
              log('WARN', `マニフェスト記載ファイルが不在: ${file}`);
            }
          }
          // マニフェスト自体もコピー（NickQ-dev Gate 5-1a / detectSpecFiles が参照）
          const manifestDest = path.join(destDir, 'development-handoff.json');
          fs.copyFileSync(manifestPath, manifestDest);
          copiedCount++;
          log('SUCCESS', `${phase} 成果物コピー: ${copiedCount}ファイル（manifest含む） → ${destDir}`);
        } else {
          // マニフェストなし: ディレクトリ全体をコピー（フォールバック）
          log('WARN', `マニフェストが見つかりません: ${manifestPath} — ディレクトリ全体をコピーします`);
          const count = copyDirectoryRecursive(approvedPath, destDir);
          log('INFO', `${phase} 成果物コピー（フォールバック）: ${count}ファイル → ${destDir}`);
        }
      }

      if (!manifestFound) {
        log('WARN', 'development-handoff.json が見つかりませんでした。Phase 3/4 完了時にマニフェストを生成してください。');
      }

      // 6.6.2. プロトタイプの物理コピー
      const resolvedPhase3 = resolvePhaseDir(process.cwd(), 'phase3-基本設計');
      const protoSources = [
        path.join(resolvedPhase3, '3_承認済み成果物', 'プロトタイプ'),
        path.join(resolvedPhase3, '3_承認済み成果物', 'prototype'),
      ];
      let protoSrc = protoSources.find(p => fs.existsSync(p));
      if (protoSrc) {
        const protoDest = path.join(specsBase, 'phase3', 'prototype');
        const protoCount = copyDirectoryRecursive(protoSrc, protoDest);
        log('SUCCESS', `プロトタイプコピー: ${protoCount}ファイル → ${protoDest}`);

        // コピー後の検証: package.json or .html が存在するか
        const hasPackageJson = fs.existsSync(path.join(protoDest, 'package.json'));
        const hasHtml = fs.readdirSync(protoDest).some(f => f.endsWith('.html'));
        if (!hasPackageJson && !hasHtml) {
          log('WARN', 'プロトタイプに package.json も .html も見つかりません。プロトタイプ構造を確認してください。');
        }
      } else {
        log('WARN', 'プロトタイプディレクトリが見つかりません（プロトタイプなしプロジェクトの可能性）');
        protoSources.forEach(p => log('WARN', `  検索パス: ${p}`));
      }

      // 6.6.3. IT/ST仕様書の物理コピー（v17追加: P4SD教訓対応）
      const currentProjectRoot = process.cwd();
      const phase5Dir = resolvePhaseDir(currentProjectRoot, 'phase5-開発テスト');
      const wipBase = path.join(phase5Dir, '3_Work in progress');
      // WIPフォルダ名が異なる可能性があるので、存在チェック（phase5フォルダ内で '3_' プレフィックスを探索）
      let wipDir = wipBase;
      if (!fs.existsSync(wipBase) && fs.existsSync(phase5Dir)) {
        const phase5Entries = fs.readdirSync(phase5Dir);
        const wipCandidate = phase5Entries.find(e => e.startsWith('3_') && e.includes('Work'));
        if (wipCandidate) wipDir = path.join(phase5Dir, wipCandidate);
      }

      const itStSpecSources = [
        { srcDir: path.join(wipDir, '2_結合テスト'), destDir: path.join(frameworkPath, 'projects', projectSlug, 'integration-tests'), label: 'IT仕様書' },
        { srcDir: path.join(wipDir, '3_システムテスト'), destDir: path.join(frameworkPath, 'projects', projectSlug, 'system-tests'), label: 'ST仕様書' }
      ];

      let itStCopyFailures = [];
      for (const { srcDir, destDir, label } of itStSpecSources) {
        if (!fs.existsSync(srcDir)) {
          itStCopyFailures.push(`${label}ソースディレクトリが見つかりません: ${srcDir}`);
          continue;
        }

        fs.mkdirSync(destDir, { recursive: true });
        let specCopied = 0;

        const srcEntries = fs.readdirSync(srcDir);
        for (const entry of srcEntries) {
          // .md ファイル（仕様書・計画書）とテストデータディレクトリをコピー
          const srcPath = path.join(srcDir, entry);
          const destPath = path.join(destDir, entry);
          const stat = fs.statSync(srcPath);

          if (stat.isFile() && (entry.endsWith('.md') || entry.endsWith('.json'))) {
            fs.copyFileSync(srcPath, destPath);
            specCopied++;
          } else if (stat.isDirectory() && (entry.includes('テストデータ') || entry === 'evidence')) {
            const dirCount = copyDirectoryRecursive(srcPath, destPath);
            specCopied += dirCount;
          }
        }

        if (specCopied > 0) {
          log('SUCCESS', `${label}コピー: ${specCopied}ファイル → ${destDir}`);
        } else {
          itStCopyFailures.push(`${label}がコピーされませんでした（仕様書が未作成の可能性）: ${srcDir}`);
        }
      }

      if (itStCopyFailures.length > 0) {
        for (const msg of itStCopyFailures) log('ERROR', msg);
        log('ERROR', 'IT/ST仕様書のコピーに失敗しました。NickQ-system Phase 5 Step 3/4 でIT/ST仕様書を作成してから再実行してください。');
        throw new Error('IT/ST仕様書コピー失敗: NickQ-devへの委譲を中止します。Step 3（IT仕様書作成）・Step 4（ST仕様書作成）を先に完了してください。');
      }

      // 6.6.4. spec-summary.json の生成と配置
      const specSummary = generateSpecSummary(process.cwd());
      const specSummaryPath = path.join(specsBase, 'spec-summary.json');
      fs.writeFileSync(specSummaryPath, JSON.stringify(specSummary, null, 2), 'utf-8');
      log('SUCCESS', `spec-summary.json 生成: 画面${specSummary.screens.total}件, API${specSummary.apis.total}件, テーブル${specSummary.tables.total}件`);
      log('INFO', `  配置先: ${specSummaryPath}`);

      if (specSummary.totalSpecItems === 0) {
        log('WARN', '仕様IDが1件も抽出されませんでした。成果物に SCR-/API-/TBL- 形式のIDが含まれているか確認してください。');
      }
    }

    if (dryRun) {
      log('INFO', '=== ドライラン モード ===');
      log('INFO', `フレームワーク: ${frameworkName}`);
      log('INFO', `パス: ${frameworkPath}`);
      log('INFO', `タスクID: ${taskId}`);
      log('INFO', `タイムアウト: ${timeoutArg || framework.timeout || DEFAULT_TIMEOUT}ms`);
      log('INFO', `別ウィンドウ: ${newWindow ? 'Yes' : 'No'}`);
      log('INFO', '=== プロンプト ===');
      console.log(prompt);
      process.exit(0);
    }

    // 7. 結果確認のみモード
    if (checkResultOnly) {
      log('INFO', '=== 結果確認モード ===');
      const result = collectResults(frameworkPath, taskId, config, projectSlug);

      if (result.status === 'unknown') {
        log('WARN', 'まだ結果ファイルが生成されていません');
        log('INFO', '処理が完了するまでお待ちください');
        process.exit(1);
      }

      // NickQ-dev 結果の完全性チェック
      validateNickqDevResult(result, frameworkName);

      // 追加検証: テスト実行情報の確認
      if (result.testExecution) {
        if (!result.testExecution.executed) {
          log('WARN', '========================================');
          log('WARN', '  【警告】テストが実行されていません');
          log('WARN', '========================================');
          log('WARN', '--skip-tests オプションが使用された可能性があります。');

          if (result.status === 'completed') {
            log('WARN', 'status を "completed" から "partial" に降格します');
            result.status = 'partial';
            result.warnings = result.warnings || [];
            result.warnings.push('テストが実行されていないため、partial に降格されました');
          }
        }
      }

      // 追加検証: 欠損成果物の確認
      if (result.missingArtifacts && result.missingArtifacts.length > 0) {
        log('WARN', `欠損成果物: ${result.missingArtifacts.length}件`);
        result.missingArtifacts.forEach(f => log('WARN', `  - ${f}`));
      }

      const localResultPath = copyResultToLocal(result, taskId, config);

      if (result.status === 'completed') {
        log('SUCCESS', '=== 結果取得完了 ===');
      } else if (result.status === 'partial') {
        log('WARN', '=== 結果取得完了（部分完了） ===');
      } else {
        log('ERROR', '=== 結果取得完了（失敗） ===');
      }
      log('INFO', `ステータス: ${result.status}`);
      log('INFO', `サマリー: ${result.summary}`);
      log('INFO', `成果物: ${result.artifacts.length}件`);
      if (result.testExecution) {
        log('INFO', `テスト実行: ${result.testExecution.executed ? 'YES' : 'NO'}`);
      }
      log('INFO', `結果ファイル: ${localResultPath}`);
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.status === 'completed' ? 0 : 1);
    }

    // 8. Claude CLI 呼び出し
    const timeout = parseInt(timeoutArg) || framework.timeout || DEFAULT_TIMEOUT;
    const cliResult = await invokeClaudeCli(frameworkPath, prompt, timeout, {
      newWindow,
      waitForWindow,
      taskPath,
      taskId,
      frameworkName,
      projectSlug
    });

    // バックグラウンド実行の場合
    if (cliResult.background) {
      if (pollEnabled) {
        // ポーリングモード: 結果ファイルを監視
        log('INFO', '');
        log('INFO', '=== 別ウィンドウで実行中（ポーリング待機） ===');
        log('INFO', `外部フレームワーク: ${frameworkName}`);
        log('INFO', `タスクID: ${taskId}`);
        log('INFO', '');

        const pollInterval = config.polling?.intervalMs || 10000;
        const pollTimeout = parseInt(timeoutArg) || framework.timeout || DEFAULT_TIMEOUT;
        const pollResult = await pollForResult(frameworkPath, taskId, config, {
          interval: pollInterval,
          timeout: pollTimeout,
          projectSlug
        });

        if (!pollResult) {
          // タイムアウト
          log('WARN', '');
          log('WARN', '=== ポーリングタイムアウト ===');
          log('WARN', `${pollTimeout / 1000}秒経過しましたが、結果ファイルが生成されませんでした。`);
          log('WARN', '外部ウィンドウがまだ実行中の可能性があります。');
          log('INFO', '');
          log('INFO', '手動で結果を確認してください:');
          log('INFO', `  node .claude/scripts/invoke-external-framework.js -f ${frameworkName} -t ${taskPath} --check-result`);
          process.exit(1);
        }
        // ポーリング成功 → 後続の「9. 結果収集」へフォールスルー
        log('INFO', 'ポーリングで結果を検出。結果検証に進みます...');
      } else {
        // 従来のバックグラウンド実行（すぐ戻る）
        log('INFO', '');
        log('INFO', '=== 別ウィンドウで実行中 ===');
        log('INFO', `外部フレームワーク: ${frameworkName}`);
        log('INFO', `タスクID: ${taskId}`);
        log('INFO', '');
        log('INFO', '処理完了後、以下のコマンドで結果を確認:');
        log('INFO', `  node .claude/scripts/invoke-external-framework.js -f ${frameworkName} -t ${taskPath} --check-result`);
        process.exit(0);
      }
    }

    // 9. 結果収集
    log('INFO', '結果収集中...');
    const result = collectResults(frameworkPath, taskId, config, projectSlug);

    // 9.0.5 NickQ-dev 結果の完全性チェック
    validateNickqDevResult(result, frameworkName);

    // 9.1 status=unknown のチェック（output-result.js が実行されなかった場合）
    if (result.status === 'unknown') {
      log('ERROR', '========================================');
      log('ERROR', '  タスク失敗: 結果ファイルが生成されませんでした');
      log('ERROR', '========================================');
      log('ERROR', 'output-result.js が実行されなかった可能性があります。');
      log('ERROR', '以下を確認してください:');
      log('ERROR', '  1. タスク実行中にエラーが発生しなかったか');
      log('ERROR', '  2. output-result.js が正しく呼び出されたか');
      log('ERROR', '  3. タスク指示書の完了条件を満たしたか');

      // status を error に変更
      result.status = 'error';
      result.errors.push('output-result.js が実行されませんでした。タスクは未完了です。');
    }

    // 9.2 追加検証: テスト実行情報の確認
    if (result.testExecution) {
      if (!result.testExecution.executed) {
        log('WARN', '========================================');
        log('WARN', '  【警告】テストが実行されていません');
        log('WARN', '========================================');
        log('WARN', '--skip-tests オプションが使用された可能性があります。');
        log('WARN', '完全な検証にはテストを実行してください。');

        // completed でもテスト未実行なら partial 扱いに降格
        if (result.status === 'completed') {
          log('WARN', 'status を "completed" から "partial" に降格します');
          result.status = 'partial';
          result.warnings = result.warnings || [];
          result.warnings.push('テストが実行されていないため、partial に降格されました');
        }
      }
    }

    // 9.3 追加検証: 欠損成果物の確認
    if (result.missingArtifacts && result.missingArtifacts.length > 0) {
      log('WARN', '========================================');
      log('WARN', `  【警告】欠損成果物: ${result.missingArtifacts.length}件`);
      log('WARN', '========================================');
      result.missingArtifacts.forEach(f => log('WARN', `  - ${f}`));
    }

    // 9.4 追加検証: partial は成功としない
    if (result.status === 'partial') {
      log('WARN', '========================================');
      log('WARN', '  【警告】タスクは部分的にしか完了していません');
      log('WARN', '========================================');
      log('WARN', '完全な completed を得るには、問題を修正して再実行してください。');
    }

    // 10. 結果をローカルにコピー
    const localResultPath = copyResultToLocal(result, taskId, config);

    // 11. 結果出力
    if (result.status === 'completed') {
      log('SUCCESS', '=== タスク完了 ===');
    } else if (result.status === 'partial') {
      log('WARN', '=== タスク部分完了 ===');
    } else {
      log('ERROR', '=== タスク失敗 ===');
    }
    log('INFO', `ステータス: ${result.status}`);
    log('INFO', `サマリー: ${result.summary}`);
    log('INFO', `成果物: ${result.artifacts.length}件`);
    if (result.testExecution) {
      log('INFO', `テスト実行: ${result.testExecution.executed ? 'YES' : 'NO'}`);
    }
    log('INFO', `結果ファイル: ${localResultPath}`);

    if (result.errors && result.errors.length > 0) {
      log('ERROR', `エラー: ${result.errors.length}件`);
      result.errors.forEach(e => log('ERROR', `  - ${e}`));
    }

    if (result.warnings && result.warnings.length > 0) {
      log('WARN', `警告: ${result.warnings.length}件`);
      result.warnings.forEach(w => log('WARN', `  - ${w}`));
    }

    // 結果を標準出力にも出力（パイプ連携用）
    console.log(JSON.stringify(result, null, 2));

    process.exit(result.status === 'completed' ? 0 : 1);

  } catch (error) {
    log('ERROR', error.message);

    // エラー結果を出力
    const errorResult = {
      taskId: 'unknown',
      status: 'error',
      artifacts: [],
      summary: error.message,
      errors: [error.message],
      warnings: []
    };

    console.log(JSON.stringify(errorResult, null, 2));
    process.exit(1);
  }
}

// 実行
main().catch(err => {
  log('ERROR', `予期せぬエラー: ${err.message}`);
  process.exit(1);
});
