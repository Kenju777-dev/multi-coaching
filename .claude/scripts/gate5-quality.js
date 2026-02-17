#!/usr/bin/env node
/**
 * Gate 5: 品質ゲート（Phase 5専用）
 *
 * TODO(E-13): このファイルは1,500行超。Gate 5B を gate5-browser.js、Gate 5E を gate5-implementation.js に分離すべき。
 *
 * 検証内容:
 * - Gate 5A: 基本品質チェック
 *   - ソースコードが存在するか
 *   - ビルドが成功するか
 *   - テストが通るか
 *   - テスト件数が1件以上あるか（テスト0件PASS防止）
 *
 * - Gate 5B: ブラウザテスト検証（統合）
 *   - mandatory-screenshots/フォルダ存在
 *   - 必須スクリーンショット存在（root, login, after-login）
 *   - PNGヘッダー検証 + 多様性チェック
 *   - テスト結果報告書にPlaywrightキーワード + MCPコマンド名存在
 *   - リロード検証スクリーンショット（after-reload*.png）
 *   - 破壊テスト実施証跡（destructive-test*.png）
 *   - テスト結果報告書のBLOCKEDチェック
 *   - CUD操作テストのAPI検証結果記載確認
 *   - tool-usage-log.json 検証（specifiedTool/actualTool突合、Playwright MCPコマンド記録）
 *
 * - Gate 5E: 実装完全性チェック
 *   - フロントエンドCUD関数のAPI呼び出し確認
 *   - プロトタイプコード残存チェック
 *
 * - Gate 5F: テスト品質メトリクス検証
 *   - .test-quality-metrics.json のメトリクス検証
 *
 * - Gate 5G: テストケースID突合検証
 *   - テスト仕様書と結果報告書のテストケースID照合
 *
 * - Gate 5H: IT実行証跡の独立検証（v4: A-02対応）
 *   - 結合テスト結果報告書にHTTPステータスコード存在
 *   - ITエビデンスディレクトリに実ファイル存在
 *   - テスト環境情報の記載確認
 *
 * - Gate 5I: 仕様カバレッジ率チェック（v13追加）
 *   - spec-summary.json vs ソースコード内の仕様ID突合
 *
 * - Gate 5J: プロダクションコード スタブ/TODOスキャン（v18追加）
 *   - TODO/FIXME/HACK/XXX/STUB検出（全言語共通）
 *   - NotImplemented/return null/return {}/hardcoded response検出（言語別）
 *   - NickQ-dev G5-2-C08 とは独立した二重チェック
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path'; // v12: H-15/BYPASS-30 resolve追加
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto'; // v12: H-17/BYPASS-35 SSハッシュ検証用
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { getCleanEnv } = require('./clean-env.js');

// v12: H-15/BYPASS-30 — Windows対応のプロジェクトルート検出
// `dir !== '/'` はWindowsで無限ループするため、resolve比較でルート判定
function findProjectRoot(startDir) {
  let dir = resolve(startDir || process.cwd());
  while (true) {
    if (existsSync(join(dir, 'PROJECT_STATUS.md'))) {
      return dir;
    }
    if (existsSync(join(dir, 'package.json'))) {
      return dir;
    }
    const parent = resolve(join(dir, '..'));
    if (parent === dir) break; // v12: H-15/BYPASS-30 ルート到達判定（Windows/Unix両対応）
    dir = parent;
  }
  return null;
}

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
    // NickQ-dev 直接構造（v15: R-2追加）
    join(projectPath, 'system-tests', 'evidence', 'mandatory-screenshots'),
    join(projectPath, 'evidence', 'mandatory-screenshots'),
    // NickQ-system Step A-5 コピー先構造
    join(projectPath, '3_システムテスト', 'evidence', 'mandatory-screenshots'),
    // レガシー構造
    join(projectPath, 'テスト結果', 'システムテスト', 'evidence', 'mandatory-screenshots'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'evidence', 'mandatory-screenshots'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', '3_システムテスト', 'evidence', 'mandatory-screenshots'),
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

/**
 * Gate 5B: ブラウザテスト検証
 */
function checkGate5Browser(projectPath) {
  const errors = [];
  let passed = true;

  console.log('\n--- Gate 5B: ブラウザテスト検証 ---');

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

  // PNGヘッダー検証（テキストファイルのリネーム検知）
  const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const invalidPngFiles = [];

  const tinyPngFiles = []; // v8: H-08 IHDRチャンク検証用
  const MIN_PNG_DIM = 100; // 最小100x100px

  for (const file of pngFiles) {
    const filePath = join(mandatoryDir, file);
    try {
      const fd = require('node:fs').openSync(filePath, 'r');
      const header = Buffer.alloc(24); // 8(sig) + 4(len) + 4(IHDR) + 4(w) + 4(h)
      require('node:fs').readSync(fd, header, 0, 24, 0);
      require('node:fs').closeSync(fd);
      if (!header.subarray(0, 8).equals(PNG_SIGNATURE)) {
        invalidPngFiles.push(file);
      } else {
        // v8: H-08 IHDRチャンク検証 — 幅・高さが100px以上か
        const chunkType = header.toString('ascii', 12, 16);
        if (chunkType === 'IHDR') {
          const width = header.readUInt32BE(16);
          const height = header.readUInt32BE(20);
          if (width < MIN_PNG_DIM || height < MIN_PNG_DIM) {
            tinyPngFiles.push(`${file}(${width}x${height})`);
          }
        }
      }
    } catch (e) {
      invalidPngFiles.push(file);
    }
  }

  if (invalidPngFiles.length > 0) {
    for (const f of invalidPngFiles) {
      console.log(`❌ "${f}" は有効なPNGファイルではありません（PNGヘッダーが不正）`);
      passed = false;
      errors.push(`"${f}" は有効なPNGファイルではありません。Playwrightで撮影した実際のスクリーンショットを保存してください。`);
    }
  } else if (pngFiles.length > 0) {
    console.log(`✓ 全PNGファイルのヘッダーが有効`);
  }

  if (tinyPngFiles.length > 0) {
    console.log(`❌ 極小PNG検出（${MIN_PNG_DIM}x${MIN_PNG_DIM}未満）: ${tinyPngFiles.join(', ')}`);
    passed = false;
    errors.push(`極小スクリーンショット検出: ${tinyPngFiles.join(', ')}。Playwrightで撮影した画面キャプチャは${MIN_PNG_DIM}x${MIN_PNG_DIM}px以上であるべきです。`);
  }

  // G-20(v7): スクリーンショット作成日時の鮮度チェック
  // テスト実行時に撮影されたSSであることを確認（作成から24時間以内）
  const now = Date.now();
  const MAX_SS_AGE_MS = 24 * 60 * 60 * 1000; // 24時間
  const staleSS = [];
  for (const file of pngFiles) {
    try {
      const ssPath = join(mandatoryDir, file);
      const ssStat = statSync(ssPath);
      const age = now - ssStat.mtimeMs;
      if (age > MAX_SS_AGE_MS) {
        staleSS.push(`${file}(${Math.round(age / 3600000)}h前)`);
      }
    } catch (e) {}
  }
  if (staleSS.length > 0) {
    console.log(`❌ SS鮮度チェック: 古いSS ${staleSS.length}件: ${staleSS.slice(0, 3).join(', ')}（再利用の疑い）`);
    passed = false;
    errors.push(`スクリーンショット${staleSS.length}件が24時間以上前に作成（再利用の疑い）: ${staleSS.slice(0, 3).join(', ')}`);
  } else if (pngFiles.length > 0) {
    console.log('✓ 全スクリーンショットが24時間以内に作成');
  }

  // TODO(E-09): 画像真正性の強化案:
  // 1. 画像ハッシュ比較（同一画像の再利用検出） → v12: H-17/BYPASS-35 で実装済み
  // 2. EXIF/メタデータ検証（Playwright生成画像の特徴チェック）
  // 3. OCRによる画面内容の整合性チェック

  // スクリーンショットの多様性チェック（同一ファイルのコピー検知）
  if (pngFiles.length >= 3) {
    const fileSizes = new Set();
    for (const file of pngFiles) {
      const filePath = join(mandatoryDir, file);
      try {
        const stats = statSync(filePath);
        fileSizes.add(stats.size);
      } catch (e) {}
    }

    if (fileSizes.size >= 2) {
      console.log(`✓ スクリーンショットに多様性あり（${fileSizes.size}種類のファイルサイズ）`);
    } else {
      console.log(`❌ 全スクリーンショットが同一サイズです`);
      passed = false;
      errors.push('全スクリーンショットが同一サイズです。異なる画面のスクリーンショットを撮影してください。');
    }

    // v12: H-17/BYPASS-35 — SHA-256ハッシュによるSSコンテンツ重複検出
    // ファイルサイズが異なっても内容が同一（メタデータ違いのみ）のケースを検出
    const hashToFiles = new Map(); // hash先頭8文字 → ファイル名リスト
    for (const file of pngFiles) {
      const filePath = join(mandatoryDir, file);
      try {
        const content = readFileSync(filePath);
        const hash = createHash('sha256').update(content).digest('hex').substring(0, 8);
        if (!hashToFiles.has(hash)) {
          hashToFiles.set(hash, []);
        }
        hashToFiles.get(hash).push(file);
      } catch (e) {}
    }
    const duplicateGroups = [...hashToFiles.entries()].filter(([, files]) => files.length >= 2);
    if (duplicateGroups.length > 0) {
      for (const [hash, files] of duplicateGroups) {
        console.log(`⚠ 同一ハッシュ(${hash})のSS検出: ${files.join(', ')}（WARNING: コピーの疑い）`);
      }
    } else {
      console.log(`✓ 全SSのコンテンツハッシュが一意（${hashToFiles.size}種類）`);
    }
  }

  // Check 4: テスト結果報告書の Playwright キーワード + MCPコマンド証跡
  console.log('\n--- テスト結果報告書確認 ---');
  const reportPath = findTestResultReport(projectPath);
  let reportContent = null;

  if (reportPath && existsSync(reportPath)) {
    console.log(`✓ テスト結果報告書存在: ${reportPath}`);

    try {
      reportContent = readFileSync(reportPath, 'utf-8');
      const hasPlaywright = /playwright/i.test(reportContent);

      if (hasPlaywright) {
        console.log('✓ Playwright キーワード存在');
      } else {
        console.log('❌ Playwright キーワードが見つかりません');
        passed = false;
        errors.push('テスト結果報告書に Playwright キーワードがありません。Playwright MCP によるブラウザテストを実行してください。');
      }

      // Playwright MCP コマンド名チェック
      console.log('\n--- Playwright MCPコマンド証跡確認 ---');
      const playwrightCommands = [
        'browser_navigate', 'browser_click', 'browser_snapshot',
        'browser_take_screenshot', 'browser_type', 'browser_fill_form',
        'browser_select_option', 'browser_hover', 'browser_press_key',
        'browser_evaluate', 'mcp__playwright',
      ];
      const foundCommands = playwrightCommands.filter(cmd => reportContent.includes(cmd));

      if (foundCommands.length >= 1) {
        console.log(`✓ Playwright MCPコマンド証跡存在: ${foundCommands.join(', ')}`);
      } else {
        console.log('❌ Playwright MCPコマンド名が見つかりません');
        console.log('   報告書に browser_navigate, browser_click 等のコマンド名が必要です');
        passed = false;
        errors.push('テスト結果報告書に Playwright MCPコマンド名（browser_navigate, browser_click等）がありません。');
      }

      // G-21(v7): tool-usage-log.json との Playwright コマンドクロスチェック
      const toolLogCandidates = [
        join(projectPath, 'evidence', 'tool-usage-log.json'),
        join(projectPath, 'system-tests', 'evidence', 'tool-usage-log.json'),
        join(projectPath, '3_システムテスト', 'evidence', 'tool-usage-log.json'),
        join(projectPath, 'テスト結果', 'システムテスト', 'evidence', 'tool-usage-log.json'),
      ];
      const toolLogPath = toolLogCandidates.find(p => existsSync(p));
      if (toolLogPath) {
        try {
          const toolLog = JSON.parse(readFileSync(toolLogPath, 'utf-8'));
          const playwrightCases = (toolLog.testCases || []).filter(tc =>
            tc.specifiedTool && /playwright/i.test(tc.specifiedTool)
          );
          const casesWithCommands = playwrightCases.filter(tc =>
            tc.commands && Array.isArray(tc.commands) && tc.commands.length > 0
          );
          if (playwrightCases.length > 0 && casesWithCommands.length === 0) {
            console.log('❌ tool-usage-log Playwright証跡: tool-usage-log.json にPlaywright MCPコマンド記録なし');
            passed = false;
            errors.push('tool-usage-log.json にPlaywright MCPコマンド記録なし');
          } else if (playwrightCases.length > 0) {
            console.log(`✓ tool-usage-log Playwright証跡: ${casesWithCommands.length}/${playwrightCases.length}ケースにコマンド記録あり`);
          }
        } catch (e) {
          console.log(`⚠ tool-usage-log Playwright証跡: tool-usage-log.json パースエラー: ${e.message}`);
        }
      }
    } catch (e) {
      console.log('⚠ テスト結果報告書の読み込みに失敗');
    }
  } else {
    // v12: G-14/BYPASS-34 — mandatory-screenshots/が存在するのに報告書がない場合はFAIL
    console.log('❌ mandatory-screenshots/ が存在するのにシステムテスト結果報告書が見つかりません');
    console.log('   スクリーンショットと報告書は両方必要です。システムテスト結果報告書を作成してください。');
    passed = false;
    errors.push('mandatory-screenshots/ が存在するのにシステムテスト結果報告書が見つかりません。テスト実行後に結果報告書を作成してください。');
  }

  // Check 5: リロード検証スクリーンショット
  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log('\n--- リロード検証スクリーンショット確認 ---');

    const reloadScreenshots = pngFiles.filter(f => /after[-_]?reload/i.test(f));

    if (reloadScreenshots.length >= 1) {
      console.log(`✓ リロード検証スクリーンショット存在: ${reloadScreenshots.length}件`);
    } else {
      console.log('❌ リロード検証スクリーンショットが見つかりません');
      console.log('   mandatory-screenshots/ に after-reload*.png を保存してください');
      passed = false;
      errors.push('リロード検証スクリーンショット（after-reload*.png）がありません。リロード後のデータ永続化を確認してください。');
    }
  }

  // Check 6: 破壊テスト実施証跡
  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log('\n--- 破壊テスト実施証跡確認 ---');

    const destructiveScreenshots = pngFiles.filter(f => /destructive[-_]?test/i.test(f));

    if (destructiveScreenshots.length >= 1) {
      console.log(`✓ 破壊テストスクリーンショット存在: ${destructiveScreenshots.length}件`);
    } else {
      console.log('❌ 破壊テストスクリーンショットが見つかりません');
      console.log('   mandatory-screenshots/ に destructive-test*.png を保存してください');
      passed = false;
      errors.push('破壊テストスクリーンショット（destructive-test*.png）がありません。破壊テストを実施してください。');
    }
  }

  // Check 7: テスト結果報告書の BLOCKED チェック
  console.log('\n--- BLOCKEDテスト確認 ---');
  if (reportContent !== null) {
    const blockedPattern = /BLOCKED/i;
    if (blockedPattern.test(reportContent)) {
      const zeroBlockedPattern = /BLOCKED\s*[:：]\s*0|BLOCKEDテスト\s*[:：]\s*0\s*件/i;
      if (zeroBlockedPattern.test(reportContent)) {
        console.log('✓ BLOCKEDテスト: 0件');
      } else {
        console.log('❌ BLOCKEDテストが存在します');
        passed = false;
        errors.push('テスト結果報告書にBLOCKEDテストが存在します。全てのBLOCKEDテストを解消してください。');
      }
    } else {
      console.log('✓ BLOCKEDキーワードなし');
    }
  } else {
    console.log('⚠ テスト結果報告書が見つからないためスキップ');
  }

  // Check 8: CUD操作テストの API 検証結果記載
  console.log('\n--- CUD操作テストのAPI検証結果記載確認 ---');
  if (reportContent !== null) {
    const apiVerificationKeywords = [
      'API検証', 'APIリクエスト', 'HTTPリクエスト',
      'リロード検証', 'ステータスコード', 'レスポンス',
    ];
    const foundKeywords = apiVerificationKeywords.filter(kw => reportContent.includes(kw));

    if (foundKeywords.length > 0) {
      console.log(`✓ API検証関連キーワード存在: ${foundKeywords.join(', ')}`);
    } else {
      // v12: H-16/BYPASS-31 — WARNING→FAIL昇格（CUD API検証は必須）
      console.log('❌ CUD操作テストのAPI検証結果が記載されていません（FAIL）');
      passed = false;
      errors.push('テスト結果報告書にCUD操作のAPI検証結果（ステータスコード・レスポンス等）を記載してください。');
    }
  } else {
    console.log('⚠ テスト結果報告書が見つからないためスキップ');
  }

  // Check 9: tool-usage-log.json 検証（テスト実行証跡の機械的確認）
  console.log('\n--- tool-usage-log.json 検証 ---');
  const toolUsageLogResult = checkToolUsageLog(projectPath);
  if (!toolUsageLogResult.passed) {
    passed = false;
    errors.push(...toolUsageLogResult.errors);
  }

  return { passed, errors, warning: false };
}

/**
 * tool-usage-log.json の検証
 * NickQ-dev の test-executor が生成する実行証跡を機械的に確認する。
 * - specifiedTool と actualTool の一致チェック
 * - Playwright MCP コマンドの記録確認
 */
function checkToolUsageLog(projectPath) {
  const errors = [];
  let passed = true;

  // tool-usage-log.json を探す
  const findToolUsageLog = (dir, depth = 0) => {
    if (depth > 5) return null;
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        const fullPath = join(dir, entry.name);
        if (entry.isFile() && entry.name === 'tool-usage-log.json') return fullPath;
        if (entry.isDirectory()) {
          const found = findToolUsageLog(fullPath, depth + 1);
          if (found) return found;
        }
      }
    } catch (e) {}
    return null;
  };

  const candidatePaths = [
    join(projectPath, 'evidence', 'tool-usage-log.json'),
    join(projectPath, 'system-tests', 'evidence', 'tool-usage-log.json'),
    join(projectPath, '3_システムテスト', 'evidence', 'tool-usage-log.json'),
    join(projectPath, 'テスト結果', 'システムテスト', 'evidence', 'tool-usage-log.json'),
  ];
  let logPath = candidatePaths.find(p => existsSync(p));
  if (!logPath) logPath = findToolUsageLog(projectPath);

  if (!logPath || !existsSync(logPath)) {
    console.log('❌ tool-usage-log.json が見つかりません');
    console.log('   NickQ-dev の test-executor が evidence/tool-usage-log.json を生成する必要があります');
    console.log('   ツール使用検証にはこのファイルが必須です（v4: A-01修正）');
    return { passed: false, errors: ['tool-usage-log.json が存在しません。test-executor がテスト実行時に evidence/tool-usage-log.json を生成する必要があります。'] };
  }

  console.log(`✓ tool-usage-log.json 存在: ${logPath}`);

  let toolLog;
  try {
    toolLog = JSON.parse(readFileSync(logPath, 'utf-8'));
  } catch (e) {
    console.log('❌ tool-usage-log.json の JSON 解析に失敗しました');
    return { passed: false, errors: ['tool-usage-log.json の JSON 形式が不正です。ファイルを再生成してください。'] };
  }

  if (!toolLog.testCases || !Array.isArray(toolLog.testCases) || toolLog.testCases.length === 0) {
    console.log('❌ tool-usage-log.json の testCases が空または未定義です');
    return { passed: false, errors: ['tool-usage-log.json の testCases が空です。テスト実行証跡を記録してください。'] };
  }

  // specifiedTool vs actualTool の不一致チェック
  const mismatches = toolLog.testCases.filter(tc => tc.specifiedTool && tc.actualTool && tc.specifiedTool !== tc.actualTool);
  if (mismatches.length > 0) {
    const displayItems = mismatches.slice(0, 3);
    console.log(`❌ ツール不一致: ${mismatches.length}件`);
    displayItems.forEach(m => console.log(`    ${m.id}: 仕様=${m.specifiedTool}, 実際=${m.actualTool}`));
    if (mismatches.length > 3) console.log(`    ... 他 ${mismatches.length - 3}件`);
    passed = false;
    errors.push(`tool-usage-log.json で ${mismatches.length}件のツール不一致。テスト仕様書で指定されたツールを使用してください。`);
  } else {
    console.log(`✓ 全テストケースでツール一致（${toolLog.testCases.length}件）`);
  }

  // Playwright MCP コマンドの記録確認
  const playwrightEntries = toolLog.testCases.filter(tc =>
    tc.commands && Array.isArray(tc.commands) && tc.commands.some(cmd => /^(browser_|mcp__playwright)/.test(cmd))
  );
  if (playwrightEntries.length >= 1) {
    console.log(`✓ Playwright MCPコマンド記録あり（${playwrightEntries.length}件のテストケース）`);
  } else {
    console.log('❌ tool-usage-log.json に Playwright MCPコマンドの記録がありません');
    passed = false;
    errors.push('tool-usage-log.json に Playwright MCPコマンド（browser_navigate, browser_click等）の記録がありません。');
  }

  // pageUrl の記録確認（v4: A-04対応 → v8: H-07でFAIL昇格）
  const entriesWithUrl = toolLog.testCases.filter(tc => tc.pageUrl && /^https?:\/\//.test(tc.pageUrl));
  if (entriesWithUrl.length > 0) {
    console.log(`✓ pageUrl記録あり（${entriesWithUrl.length}/${toolLog.testCases.length}件）`);
    // localhost / 127.0.0.1 以外のURLがないか警告
    const externalUrls = entriesWithUrl.filter(tc => !/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(tc.pageUrl));
    if (externalUrls.length > 0) {
      console.log(`⚠ 外部URLのテストケースがあります: ${externalUrls.slice(0, 3).map(tc => `${tc.id}:${tc.pageUrl}`).join(', ')}`);
    }
  } else {
    console.log('❌ pageUrl未記録: tool-usage-log.json の各テストケースに pageUrl（テスト対象URL）を記録してください');
    passed = false;
    errors.push('tool-usage-log.json に pageUrl が記録されていません。各テストケースにテスト対象のURLを記録してください。');
  }

  // ========================================
  // v12: G-09/BYPASS-13 — evidencePaths 検証（各テストケースのエビデンスファイル実在確認）
  // ========================================
  console.log('\n--- evidencePaths 検証 ---');
  const casesWithEvidencePaths = toolLog.testCases.filter(tc => tc.evidencePaths && Array.isArray(tc.evidencePaths) && tc.evidencePaths.length > 0);

  if (casesWithEvidencePaths.length === 0) {
    console.log('⚠ evidencePaths が全テストケースで未記録です（WARNING — 将来FAIL昇格予定）');
  } else {
    let missingEvidenceCount = 0;
    const missingDetails = [];
    for (const tc of casesWithEvidencePaths) {
      for (const ep of tc.evidencePaths) {
        // 相対パスならprojectPathを基準に解決
        const resolvedPath = ep.startsWith('/') || /^[A-Za-z]:/.test(ep) ? ep : join(projectPath, ep);
        if (!existsSync(resolvedPath)) {
          missingEvidenceCount++;
          if (missingDetails.length < 5) {
            missingDetails.push(`${tc.id || 'unknown'}: ${ep}`);
          }
        }
      }
    }

    if (missingEvidenceCount === 0) {
      console.log(`✓ evidencePaths 全パス実在確認OK（${casesWithEvidencePaths.length}ケース）`);
    } else {
      console.log(`⚠ evidencePaths に存在しないファイルが${missingEvidenceCount}件あります（WARNING — 将来FAIL昇格予定）`);
      missingDetails.forEach(d => console.log(`    ${d}`));
      // v12: WARNING段階 — 将来FAIL昇格予定
    }
  }

  // ========================================
  // audit-log クロスチェック（v12: F-01/BYPASS-01対応）
  // tool-usage-log.json の自己申告をPostToolUse Hookの監査ログで独立検証
  // ========================================
  const auditLogPath = join(dirname(dirname(projectPath.includes('projects') ? projectPath : join(projectPath, '..'))), '.claude', 'mcp-audit-log.jsonl');
  const auditLogCandidates = [
    auditLogPath,
    join(projectPath, '..', '..', '.claude', 'mcp-audit-log.jsonl'),
    join(projectPath, '..', '.claude', 'mcp-audit-log.jsonl'),
  ];

  let auditEntries = [];
  for (const candidate of auditLogCandidates) {
    try {
      if (existsSync(candidate)) {
        const lines = readFileSync(candidate, 'utf-8').split('\n').filter(l => l.trim());
        auditEntries = lines.map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
        console.log(`\n--- audit-log クロスチェック ---`);
        console.log(`✓ mcp-audit-log.jsonl 存在: ${candidate}（${auditEntries.length}エントリ）`);
        break;
      }
    } catch {}
  }

  if (auditEntries.length > 0) {
    // Playwright navigate コマンドがaudit-logに存在するか
    const navigateEntries = auditEntries.filter(e => e.tool === 'browser_navigate');
    const screenshotEntries = auditEntries.filter(e => e.tool === 'browser_take_screenshot');
    const clickEntries = auditEntries.filter(e => e.tool === 'browser_click');

    if (navigateEntries.length === 0) {
      console.log('❌ audit-log: browser_navigate の記録がありません（Playwright MCPが実際に使用されていない可能性）');
      passed = false;
      errors.push('mcp-audit-log.jsonl に browser_navigate の記録がありません。Playwright MCP が実際に使用されたことを確認してください。');
    } else {
      console.log(`✓ audit-log: browser_navigate ${navigateEntries.length}回, browser_click ${clickEntries.length}回, browser_take_screenshot ${screenshotEntries.length}回`);
    }

    // F-02: URL連鎖検証 — SSに対応するnavigation URLをチェック
    if (navigateEntries.length > 0 && screenshotEntries.length > 0) {
      const urls = navigateEntries.map(e => e.url).filter(Boolean);
      const hasAppUrl = urls.some(u => /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(u));
      if (!hasAppUrl) {
        console.log('⚠ audit-log: browser_navigate のURLにlocalhost系が含まれていません（アプリケーション以外をテストしている可能性）');
      } else {
        console.log(`✓ audit-log URL検証: アプリケーションURL確認済み（${urls.filter(u => /localhost|127\.0\.0\.1/.test(u)).length}/${urls.length}件）`);
      }

      // root/login/after-login に対応するURL検証
      const rootUrls = urls.filter(u => /https?:\/\/[^/]+(\/|\/index\.html?)?$/.test(u));
      const loginUrls = urls.filter(u => /login|signin/i.test(u));
      if (rootUrls.length === 0) {
        console.log('⚠ audit-log URL検証: ルートページ（/）へのナビゲーション記録なし');
      }
      if (loginUrls.length === 0) {
        console.log('⚠ audit-log URL検証: ログインページへのナビゲーション記録なし');
      }
    }
  } else {
    console.log('\n⚠ audit-log クロスチェック: mcp-audit-log.jsonl が見つかりません（PostToolUse Hook未設定の可能性）');
    console.log('  → .claude/settings.json に PostToolUse Hook を設定してください');
  }

  return { passed, errors };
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
        // v12: H-06/BYPASS-20 — テストファイル拡張子を全パターンに拡張（.js含む）
        } else if (entry.isFile() && (/\.(test|spec)\.(ts|tsx|js|jsx)$/.test(entry.name))) {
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
  console.log('\n--- Gate 5C: モック禁止チェック ---');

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
  console.log('\n--- Gate 5D: エンドポイント完全性チェック ---');

  let passed = true;
  const errors = [];

  // v12: G-06/BYPASS-10 — メトリクスファイルを信頼せず、独自スキャンで検証
  // Step 1: バックエンドルート定義からCUDエンドポイントを検出
  console.log('\n  --- 独立スキャン: バックエンドCUDエンドポイント検出 ---');
  const backendCudEndpoints = scanBackendCudEndpoints(projectPath);

  // Step 2: フロントエンドAPI呼び出しからURLを抽出
  console.log('\n  --- 独立スキャン: フロントエンドAPI呼び出し検出 ---');
  const frontendApiCalls = scanFrontendApiCalls(projectPath);

  // Step 3: 突合
  if (backendCudEndpoints.length === 0) {
    console.log('  ⚠ バックエンドCUDエンドポイントが検出されませんでした（スキャン対象なし）');
  } else {
    console.log(`  バックエンドCUDエンドポイント: ${backendCudEndpoints.length}件`);
    backendCudEndpoints.forEach(ep => console.log(`    ${ep.method} ${ep.path} (${ep.file})`));

    if (frontendApiCalls.length === 0) {
      console.log('  ⚠ フロントエンドからのAPI呼び出しが検出されませんでした');
      console.log('    → バックエンドに定義されたCUDエンドポイントがフロントエンドから呼ばれていない可能性があります');
      // v12: WARNING段階導入 — 将来FAIL昇格予定
    } else {
      console.log(`  フロントエンドAPI呼び出し: ${frontendApiCalls.length}件`);

      // 各バックエンドCUDエンドポイントがフロントエンドから参照されているか突合
      const unreferencedEndpoints = [];
      for (const ep of backendCudEndpoints) {
        const pathSegment = ep.path.replace(/^\//, '').replace(/:[^/]+/g, '').replace(/\/+$/, '');
        const isReferenced = frontendApiCalls.some(call =>
          call.url.includes(pathSegment) || call.url.includes(ep.path)
        );
        if (!isReferenced) {
          unreferencedEndpoints.push(ep);
        }
      }

      if (unreferencedEndpoints.length === 0) {
        console.log(`  ✓ 全CUDエンドポイントがフロントエンドから参照されています`);
      } else {
        console.log(`  ⚠ フロントエンド未参照のCUDエンドポイント: ${unreferencedEndpoints.length}件（WARNING）`);
        unreferencedEndpoints.forEach(ep => console.log(`    未参照: ${ep.method} ${ep.path}`));
        // v12: WARNING段階 — 将来FAIL昇格予定
      }
    }
  }

  // .test-quality-metrics.json のチェック結果も補助的に確認
  const metricsFile = join(projectPath, '.test-quality-metrics.json');
  if (existsSync(metricsFile)) {
    try {
      const metrics = JSON.parse(readFileSync(metricsFile, 'utf-8'));
      if (metrics.metrics?.endpointCoverage === 'complete') {
        console.log('  ✓ メトリクスファイル: endpointCoverage=complete（補助確認）');
      } else if (metrics.metrics?.endpointCoverage) {
        console.log(`  ⚠ メトリクスファイル: endpointCoverage=${metrics.metrics.endpointCoverage}（独立スキャンと併せて確認）`);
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
  if (!specExists && backendCudEndpoints.length === 0) {
    console.log('  ⚠ endpoint-spec.json もバックエンドCUDエンドポイントも見つかりません（スキップ）');
    return { passed: true, errors: [], skipped: true };
  }

  return { passed, errors };
}

// v12: G-06/BYPASS-10 — バックエンドルート定義からCUDエンドポイントをスキャン
function scanBackendCudEndpoints(projectPath) {
  const endpoints = [];
  const srcDir = join(projectPath, 'src');
  if (!existsSync(srcDir)) return endpoints;

  const allFiles = findSourceFiles(srcDir);
  // ルーターファイル候補: route, router, controller, api, handler を含むファイル
  const routerFiles = allFiles.filter(f => {
    const name = f.toLowerCase();
    return /(?:route|router|controller|api|handler|endpoint)/i.test(name) &&
           !/\.(test|spec)\./i.test(name);
  });

  // ルーターファイルがなければ全ソースからスキャン
  const scanTargets = routerFiles.length > 0 ? routerFiles : allFiles.filter(f => !/\.(test|spec)\./i.test(f));

  const cudMethodPattern = /\.(post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/gi;
  const appMethodPattern = /(?:app|router|server)\s*\.\s*(post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/gi;

  for (const file of scanTargets) {
    try {
      const content = readFileSync(file, 'utf-8');
      const relativePath = file.replace(projectPath, '').replace(/\\/g, '/');

      // Express/Fastify/Hono style: app.post('/path', ...) / router.delete('/path', ...)
      let match;
      const patterns = [cudMethodPattern, appMethodPattern];
      for (const pat of patterns) {
        pat.lastIndex = 0;
        while ((match = pat.exec(content)) !== null) {
          endpoints.push({
            method: match[1].toUpperCase(),
            path: match[2],
            file: relativePath,
          });
        }
      }
    } catch {}
  }

  // 重複除去
  const unique = [];
  const seen = new Set();
  for (const ep of endpoints) {
    const key = `${ep.method}:${ep.path}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(ep);
    }
  }
  return unique;
}

// v12: G-06/BYPASS-10 — フロントエンドAPI呼び出しをスキャン
function scanFrontendApiCalls(projectPath) {
  const apiCalls = [];
  const frontendDirs = findFrontendDirs(projectPath);
  if (frontendDirs.length === 0) return apiCalls;

  let frontendFiles = [];
  for (const dir of frontendDirs) {
    frontendFiles.push(...findFrontendFiles(dir));
  }

  // fetch/axios のPOST/PUT/DELETE/PATCH呼び出しからURLを抽出
  const fetchPattern = /fetch\s*\(\s*[`'"]([^`'"]+)[`'"]/g;
  const axiosMethodPattern = /axios\s*\.\s*(?:post|put|delete|patch)\s*\(\s*[`'"]([^`'"]+)[`'"]/gi;
  const fetchMethodPattern = /fetch\s*\(\s*[`'"]([^`'"]+)[`'"]\s*,\s*\{[^}]*method\s*:\s*['"](?:POST|PUT|DELETE|PATCH)['"]/gi;
  const genericApiPattern = /(?:api|API|Api)\s*\.\s*(?:post|put|delete|patch|request)\s*\(\s*[`'"]([^`'"]+)[`'"]/gi;

  for (const file of frontendFiles) {
    try {
      const content = readFileSync(file, 'utf-8');
      const patterns = [fetchPattern, axiosMethodPattern, fetchMethodPattern, genericApiPattern];
      for (const pat of patterns) {
        pat.lastIndex = 0;
        let match;
        while ((match = pat.exec(content)) !== null) {
          apiCalls.push({ url: match[1], file: file.replace(projectPath, '').replace(/\\/g, '/') });
        }
      }
    } catch {}
  }

  // 重複除去
  const unique = [];
  const seen = new Set();
  for (const call of apiCalls) {
    const key = call.url;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(call);
    }
  }
  return unique;
}

// v12: H-02/BYPASS-15 — FEディレクトリ動的検出
// package.jsonの依存関係（react, vue, svelte等）からFEディレクトリを推定
function findFrontendDirs(projectPath) {
  const candidates = [
    join(projectPath, 'public', 'js'),
    join(projectPath, 'src', 'frontend'),
    join(projectPath, 'src', 'components'),
    join(projectPath, 'src', 'pages'),
    join(projectPath, 'src', 'app'),
  ];

  // v12: H-02/BYPASS-15 — package.jsonからFEフレームワーク検出して追加候補を生成
  const pkgJsonPath = join(projectPath, 'package.json');
  if (existsSync(pkgJsonPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf-8'));
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      const feFrameworks = ['react', 'vue', 'svelte', 'next', 'nuxt', 'solid-js', 'angular', '@angular/core'];
      const hasFE = feFrameworks.some(fw => allDeps[fw]);

      if (hasFE) {
        // FEフレームワーク検出時の追加候補
        const dynamicCandidates = [
          join(projectPath, 'src'),
          join(projectPath, 'src', 'views'),
          join(projectPath, 'src', 'routes'),
          join(projectPath, 'src', 'screens'),
          join(projectPath, 'src', 'features'),
          join(projectPath, 'src', 'modules'),
          join(projectPath, 'client'),
          join(projectPath, 'client', 'src'),
          join(projectPath, 'frontend'),
          join(projectPath, 'frontend', 'src'),
          join(projectPath, 'web'),
          join(projectPath, 'web', 'src'),
        ];
        for (const dc of dynamicCandidates) {
          if (!candidates.includes(dc)) {
            candidates.push(dc);
          }
        }
      }
    } catch (e) {
      // package.json パース失敗は無視
    }
  }

  // monorepo対応: apps/*/src, packages/*/src も探索
  for (const mono of ['apps', 'packages']) {
    const monoDir = join(projectPath, mono);
    if (existsSync(monoDir)) {
      try {
        const entries = readdirSync(monoDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const srcDir = join(monoDir, entry.name, 'src');
            if (existsSync(srcDir) && !candidates.includes(srcDir)) {
              candidates.push(srcDir);
            }
          }
        }
      } catch (e) {}
    }
  }

  return candidates.filter(d => existsSync(d));
}

function findFrontendFiles(dir) {
  const extensions = ['.js', '.ts', '.jsx', '.tsx'];
  const files = [];
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== 'dist') {
        files.push(...findFrontendFiles(fullPath));
      } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
        // テストファイルを除外
        if (!/\.(test|spec)\.(js|ts|jsx|tsx)$/.test(entry.name)) {
          files.push(fullPath);
        }
      }
    }
  } catch (e) {
    // ディレクトリが存在しない場合は空配列
  }
  return files;
}

function extractFunctionBodies(content) {
  // CUD系関数名パターン
  const cudPatterns = /\b(save|create|update|delete|remove|submit)\w*/i;
  const results = [];

  // 関数定義パターン: function xxx(...) { ... }, const xxx = (...) => { ... }, async function xxx, etc.
  const funcPatterns = [
    // function declaration: function saveTodo(...) {
    /(?:async\s+)?function\s+((?:save|create|update|delete|remove|submit)\w*)\s*\([^)]*\)\s*\{/gi,
    // arrow / expression: const saveTodo = (...) => {  or  const saveTodo = async (...) => {
    /(?:const|let|var)\s+((?:save|create|update|delete|remove|submit)\w*)\s*=\s*(?:async\s+)?\(?[^)]*\)?\s*=>\s*\{?/gi,
    // method shorthand: saveTodo(...) {   (inside object/class)
    /^\s+(?:async\s+)?((?:save|create|update|delete|remove|submit)\w*)\s*\([^)]*\)\s*\{/gim,
  ];

  for (const pattern of funcPatterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const funcName = match[1];
      const startIndex = match.index;

      // 関数本体を波括弧のネストで追跡して抽出
      let braceCount = 0;
      let bodyStart = -1;
      let bodyEnd = -1;
      let inString = false;
      let stringChar = '';

      for (let i = startIndex; i < content.length; i++) {
        const ch = content[i];

        // 文字列リテラル内のスキップ
        if (inString) {
          if (ch === stringChar && content[i - 1] !== '\\') {
            inString = false;
          }
          continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          inString = true;
          stringChar = ch;
          continue;
        }

        if (ch === '{') {
          if (bodyStart === -1) bodyStart = i;
          braceCount++;
        } else if (ch === '}') {
          braceCount--;
          if (braceCount === 0 && bodyStart !== -1) {
            bodyEnd = i;
            break;
          }
        }
      }

      if (bodyStart !== -1 && bodyEnd !== -1) {
        const body = content.substring(bodyStart, bodyEnd + 1);
        results.push({ funcName, body, startIndex });
      }
    }
  }

  // 重複除去（同じ関数名・位置のものを除く）
  const unique = [];
  const seen = new Set();
  for (const r of results) {
    const key = `${r.funcName}:${r.startIndex}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(r);
    }
  }

  return unique;
}

function checkGate5E(projectPath) {
  console.log('\n--- Gate 5E: 実装完全性チェック ---');

  const frontendDirs = findFrontendDirs(projectPath);
  if (frontendDirs.length === 0) {
    console.log('⚠ フロントエンドディレクトリが見つかりません（Gate 5Eスキップ）');
    console.log('  ※ FEが存在するプロジェクトでこのメッセージが出る場合、ディレクトリ構造を確認してください');
    return { passed: true, errors: [], skipped: true };
  }

  let allFiles = [];
  for (const dir of frontendDirs) {
    allFiles = allFiles.concat(findFrontendFiles(dir));
  }

  if (allFiles.length === 0) {
    console.log('⚠ フロントエンドソースファイルが見つかりません（Gate 5Eスキップ）');
    console.log('  ※ ソースコードが存在するのにスキップされた場合、拡張子やディレクトリ名を確認してください');
    return { passed: true, errors: [], skipped: true };
  }

  console.log(`  スキャン対象: ${allFiles.length} ファイル`);

  const apiCallPatterns = /fetch\s*\(|api\.|axios\.|\.ajax\s*\(|XMLHttpRequest|useMutation|useSWRMutation/;
  const localStorageSetPattern = /localStorage\.setItem/;

  const violations = []; // API呼び出しなしのCUD関数
  const warnings = [];   // localStorageのみで完結の可能性

  for (const filePath of allFiles) {
    try {
      const content = readFileSync(filePath, 'utf-8');
      const functions = extractFunctionBodies(content);

      for (const func of functions) {
        const hasApiCall = apiCallPatterns.test(func.body);
        const hasLocalStorageSet = localStorageSetPattern.test(func.body);

        if (hasLocalStorageSet && !hasApiCall) {
          // localStorageのみでAPI呼び出しなし → 違反
          violations.push({
            file: filePath,
            funcName: func.funcName,
            reason: 'localStorage.setItem のみでAPI呼び出しなし',
          });
        }
      }
    } catch (e) {
      // ファイル読み込み失敗は無視
    }
  }

  // プロトタイプコード残存チェック
  console.log('\n  --- プロトタイプコード残存チェック ---');
  let prototypeWarnings = 0;

  for (const filePath of allFiles) {
    try {
      const content = readFileSync(filePath, 'utf-8');
      const functions = extractFunctionBodies(content);

      for (const func of functions) {
        const hasLocalStorageSet = localStorageSetPattern.test(func.body);
        const hasApiCall = /fetch|api\.|axios/.test(func.body);

        if (hasLocalStorageSet && !hasApiCall) {
          prototypeWarnings++;
          warnings.push({
            file: filePath,
            funcName: func.funcName,
          });
        }
      }
    } catch (e) {
      // ファイル読み込み失敗は無視
    }
  }

  // 結果表示
  let passed = true;
  const errors = [];

  if (violations.length > 0) {
    console.log(`\n  ❌ API呼び出しなしのCUD関数: ${violations.length}件`);
    for (const v of violations.slice(0, 10)) {
      console.log(`    ${v.funcName}() — ${v.file}`);
      console.log(`      理由: ${v.reason}`);
    }
    if (violations.length > 10) {
      console.log(`    ... 他 ${violations.length - 10}件`);
    }
    passed = false;
    errors.push(`API呼び出しなしのCUD関数が ${violations.length}件検出されました。localStorage.setItem のみではなく、API呼び出しを実装してください。`);
  } else {
    console.log('  ✓ CUD関数のAPI呼び出し確認OK');
  }

  // v12: H-14/BYPASS-29 — プロト残存閾値を >= 3 から >= 1 に変更（1件でもFAIL）
  if (prototypeWarnings >= 1) {
    console.log(`\n  ❌ プロトタイプコード残存: ${prototypeWarnings}件（1件以上で FAIL）`);
    for (const w of warnings.slice(0, 10)) {
      console.log(`    ${w.funcName}() — ${w.file}`);
    }
    if (warnings.length > 10) {
      console.log(`    ... 他 ${warnings.length - 10}件`);
    }
    passed = false;
    errors.push(`プロトタイプコードが ${prototypeWarnings}件残存しています（1件以上で FAIL）。API呼び出しを実装してください。`);
  } else {
    console.log('  ✓ プロトタイプコード残存なし');
  }

  return { passed, errors };
}

/**
 * テスト結果報告書からBLOCKED件数を独自集計する（v4: A-03対応）
 * inspectorの自己申告ではなく、テーブル行をパースして機械的にカウント。
 */
function countBlockedFromReports(projectPath) {
  let totalBlocked = 0;
  const reportPaths = [
    findTestResultReport(projectPath),   // システムテスト
    findITResultReport(projectPath),     // 結合テスト
  ].filter(p => p && existsSync(p));

  for (const rp of reportPaths) {
    try {
      const content = readFileSync(rp, 'utf-8');
      const lines = content.split('\n').filter(l => l.includes('|') && !l.match(/^\s*\|[-:]+/));
      for (const line of lines) {
        const cells = line.split('|').map(c => c.trim()).filter(c => c.length > 0);
        const hasTestId = cells.some(c => /^(IT|ST|UT)-/.test(c));
        if (!hasTestId) continue;
        if (cells.some(c => /BLOCKED|未実行|スキップ|実行不可|延期|保留|見送り|対象外|スコープ外|後日|pending|deferred|code.?review.?only|手動確認.?必要|手動.?実施|時間.?不足|環境.?未.?構築|incomplete|not.?executed|skipped/i.test(c))) {
          totalBlocked++;
        }
      }
    } catch (e) {}
  }
  return totalBlocked;
}

/**
 * テスト結果報告書から「コードベース検証のみ」のテストケースを独自検出する（v4: A-03対応）
 * 禁止フレーズがPASS判定の根拠として使われていないかチェック。
 */
function countCodeReviewOnlyFromReports(projectPath) {
  let count = 0;
  const forbiddenPhrases = [
    /コードレビューの結果.*(?:PASS|正しい|問題な)/i,
    /ソースコードを確認.*(?:PASS|正しい|問題な)/i,
    /コードを読んで.*(?:PASS|正しい|確認)/i,
    /実装を確認.*(?:通り|正しい|問題な)/i,
    /コードベース検証.*(?:PASS|合格)/i,
    /静的解析で.*(?:PASS|正しい|問題な|確認)/i,
    /レビューにより.*(?:PASS|正しい|問題な|確認)/i,
    /推定.*(?:PASS|正しい|問題な)/i,
  ];

  const reportPaths = [
    findTestResultReport(projectPath),
    findITResultReport(projectPath),
  ].filter(p => p && existsSync(p));

  for (const rp of reportPaths) {
    try {
      const content = readFileSync(rp, 'utf-8');
      for (const phrase of forbiddenPhrases) {
        const matches = content.match(new RegExp(phrase.source, 'gi'));
        if (matches) count += matches.length;
      }
    } catch (e) {}
  }
  return count;
}

function checkGate5F(projectPath) {
  console.log('\n--- Gate 5F: テスト品質メトリクス検証 ---');

  const metricsFile = join(projectPath, '.test-quality-metrics.json');
  if (!existsSync(metricsFile)) {
    console.log('❌ .test-quality-metrics.json が見つかりません');
    console.log('   NickQ-dev の inspector エージェントがメトリクスファイルを生成する必要があります');
    return {
      passed: false,
      errors: ['.test-quality-metrics.json が存在しません。NickQ-dev の inspector エージェントでメトリクスを生成してください。'],
    };
  }

  let metrics;
  try {
    metrics = JSON.parse(readFileSync(metricsFile, 'utf-8'));
  } catch (e) {
    console.log('❌ .test-quality-metrics.json の読み込みに失敗しました（JSON不正）');
    return {
      passed: false,
      errors: ['.test-quality-metrics.json の JSON が不正です。ファイルを再生成してください。'],
    };
  }

  let passed = true;
  const errors = [];

  // blocked: 独自集計 + inspector申告のクロスチェック（v4: A-03対応）
  console.log('\n  --- BLOCKED独自集計（v4: A-03） ---');
  const independentBlocked = countBlockedFromReports(projectPath);
  const inspectorBlocked = metrics.blocked ?? 0;
  const effectiveBlocked = Math.max(independentBlocked, inspectorBlocked);

  console.log(`  独自集計BLOCKED: ${independentBlocked}件, inspector申告: ${inspectorBlocked}件`);

  if (effectiveBlocked > 0) {
    console.log(`❌ blocked テスト: ${effectiveBlocked}件（0件であること）`);
    passed = false;
    errors.push(`blocked テストが ${effectiveBlocked}件あります（独自集計:${independentBlocked}, inspector:${inspectorBlocked}）。全て解消してください。`);
  } else {
    console.log('✓ blocked テスト: 0件（独自集計+inspector申告一致）');
  }

  // codeReviewOnlyTests: 独自検出 + inspector申告のクロスチェック（v4: A-03対応）
  console.log('\n  --- コードベース検証禁止の独自検出（v4: A-03） ---');
  const independentCodeReview = countCodeReviewOnlyFromReports(projectPath);
  const inspectorCodeReview = metrics.codeReviewOnlyTests ?? 0;
  const effectiveCodeReview = Math.max(independentCodeReview, inspectorCodeReview);

  console.log(`  独自検出: ${independentCodeReview}件, inspector申告: ${inspectorCodeReview}件`);

  if (effectiveCodeReview > 0) {
    console.log(`❌ codeReviewOnlyTests: ${effectiveCodeReview}件（コードベース検証禁止）`);
    passed = false;
    errors.push(`codeReviewOnlyTests が ${effectiveCodeReview}件あります（独自検出:${independentCodeReview}, inspector:${inspectorCodeReview}）。実際のテスト実行に変更してください。`);
  } else {
    console.log('✓ codeReviewOnlyTests: 0件（独自検出+inspector申告一致）');
  }

  // v12: G-01/BYPASS-05 — Vitest結果ファイルとのテスト件数クロスチェック
  console.log('\n  --- Vitest結果ファイルとのクロスチェック（v12: G-01/BYPASS-05） ---');
  const vitestResultCandidates = [
    join(projectPath, 'vitest-results.json'),
    join(projectPath, 'test-results.json'),
    join(projectPath, '.vitest', 'results.json'),
  ];
  const vitestResultPath = vitestResultCandidates.find(p => existsSync(p));
  if (vitestResultPath) {
    try {
      const vitestData = JSON.parse(readFileSync(vitestResultPath, 'utf-8'));
      const vitestPassed = vitestData.numPassedTests ?? null;
      const vitestFailed = vitestData.numFailedTests ?? null;
      const vitestTotal = vitestData.numTotalTests ?? null;
      const metricsTestCount = metrics.testCount ?? metrics.totalTests ?? null;

      console.log(`  Vitest結果: passed=${vitestPassed}, failed=${vitestFailed}, total=${vitestTotal}`);
      console.log(`  メトリクス申告: testCount=${metricsTestCount}`);

      if (vitestTotal !== null && metricsTestCount !== null) {
        if (vitestTotal !== metricsTestCount) {
          console.log(`  ⚠ テスト件数不一致: Vitest=${vitestTotal}, メトリクス=${metricsTestCount}（WARNING）`);
        } else {
          console.log(`  ✓ テスト件数一致: ${vitestTotal}件`);
        }
      } else {
        console.log('  ⚠ テスト件数の突合に必要なフィールドが不足（スキップ）');
      }

      if (vitestFailed !== null && vitestFailed > 0) {
        console.log(`  ⚠ Vitest結果にfailedテストあり: ${vitestFailed}件`);
      }
    } catch (e) {
      console.log(`  ⚠ Vitest結果ファイルのパースに失敗: ${e.message}`);
    }
  } else {
    console.log('  Vitest結果ファイルなし（クロスチェックスキップ）');
  }

  // cudOperationsWithApiVerification === false → FAIL
  if (metrics.cudOperationsWithApiVerification === false) {
    console.log('❌ cudOperationsWithApiVerification: false（CUD操作のAPI検証が必要）');
    passed = false;
    errors.push('CUD操作のAPI検証が実施されていません。API呼び出しを検証するテストを追加してください。');
  } else {
    console.log('✓ cudOperationsWithApiVerification: OK');
  }

  // cudOperationsWithReloadVerification === false → FAIL
  if (metrics.cudOperationsWithReloadVerification === false) {
    console.log('❌ cudOperationsWithReloadVerification: false（CUD操作のリロード検証が必要）');
    passed = false;
    errors.push('CUD操作のリロード検証が実施されていません。リロード後のデータ永続化を検証するテストを追加してください。');
  } else {
    console.log('✓ cudOperationsWithReloadVerification: OK');
  }

  // destructiveTestsExecuted < 1 → FAIL
  if (metrics.destructiveTestsExecuted !== undefined && metrics.destructiveTestsExecuted < 1) {
    console.log(`❌ destructiveTestsExecuted: ${metrics.destructiveTestsExecuted}件（最低1件必要）`);
    passed = false;
    errors.push('破壊テストが実施されていません。最低1件の破壊テストを実行してください。');
  } else {
    console.log(`✓ destructiveTestsExecuted: ${metrics.destructiveTestsExecuted ?? 'N/A'}件`);
  }

  return { passed, errors };
}

function findTestResultReport(projectPath) {
  const possiblePaths = [
    // NickQ-system 標準パス
    join(projectPath, 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'プロジェクト', 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
    // NickQ-dev 互換パス（A-5 成果物コピー後の配置先）
    join(projectPath, '3_システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'system-tests', 'システムテスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', '3_システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_承認済み成果物', '3_システムテスト', 'システムテスト結果報告書.md'),
  ];

  for (const p of possiblePaths) {
    if (existsSync(p)) return p;
  }

  const findReport = (dir, depth = 0) => {
    if (depth > 5) return null;
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        const fullPath = join(dir, entry.name);
        if (entry.isFile() && entry.name.includes('システムテスト結果報告書')) return fullPath;
        if (entry.isDirectory()) {
          const found = findReport(fullPath, depth + 1);
          if (found) return found;
        }
      }
    } catch (e) {}
    return null;
  };
  return findReport(projectPath);
}

function findSpecFiles(projectPath) {
  const specFiles = [];
  const search = (dir, depth = 0) => {
    if (depth > 5) return;
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        const fullPath = join(dir, entry.name);
        if (entry.isDirectory()) {
          search(fullPath, depth + 1);
        } else if (entry.isFile()) {
          if (/テスト仕様/i.test(entry.name) || /-spec\.md$/i.test(entry.name) || /test.*spec/i.test(entry.name)) {
            specFiles.push(fullPath);
          }
        }
      }
    } catch (e) {}
  };
  search(projectPath);
  return specFiles;
}

function findITResultReport(projectPath) {
  const possiblePaths = [
    // NickQ-system 標準パス
    join(projectPath, 'テスト結果', '結合テスト', '結合テスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', 'テスト結果', '結合テスト', '結合テスト結果報告書.md'),
    join(projectPath, 'プロジェクト', 'phase5-開発テスト', '3_Work in progress', 'テスト結果', '結合テスト', '結合テスト結果報告書.md'),
    // NickQ-dev 互換パス（A-5 成果物コピー後の配置先）
    join(projectPath, '2_結合テスト', '結合テスト結果報告書.md'),
    join(projectPath, 'integration-tests', '結合テスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', '2_結合テスト', '結合テスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_承認済み成果物', '2_結合テスト', '結合テスト結果報告書.md'),
  ];

  for (const p of possiblePaths) {
    if (existsSync(p)) return p;
  }

  const findReport = (dir, depth = 0) => {
    if (depth > 5) return null;
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        const fullPath = join(dir, entry.name);
        if (entry.isFile() && entry.name.includes('結合テスト結果報告書')) return fullPath;
        if (entry.isDirectory()) {
          const found = findReport(fullPath, depth + 1);
          if (found) return found;
        }
      }
    } catch (e) {}
    return null;
  };
  return findReport(projectPath);
}

function checkGate5G(projectPath) {
  console.log('\n--- Gate 5G: テストケースID突合検証 ---');

  const specFiles = findSpecFiles(projectPath);
  if (specFiles.length === 0) {
    // v12: G-07/BYPASS-11 — テスト結果報告書が存在するのにspec不在はFAIL
    const stReport = findTestResultReport(projectPath);
    const itReport = findITResultReport(projectPath);
    const hasAnyReport = (stReport && existsSync(stReport)) || (itReport && existsSync(itReport));

    if (hasAnyReport) {
      console.log('❌ テスト結果報告書が存在するのにテスト仕様書が見つかりません');
      console.log('  テスト仕様書なしにテスト結果を報告することはできません。テスト仕様書を作成してください。');
      return {
        passed: false,
        errors: ['テスト結果報告書が存在するのにテスト仕様書が見つかりません。テスト仕様書を作成し、ファイル名に「仕様書」「spec」を含めてください。'],
      };
    }

    console.log('⚠ テスト仕様書が見つかりません（Gate 5Gスキップ）');
    console.log('  ※ テスト仕様書が存在するのにスキップされた場合、ファイル名に「仕様書」「spec」が含まれているか確認してください');
    return { passed: true, errors: [], skipped: true };
  }

  const testCaseIdPattern = /(IT|ST)-[A-Z]+-\d+/g;

  // テスト仕様書からIDを抽出し、IT/STで分離
  const stSpecIds = new Set();
  const itSpecIds = new Set();
  for (const specFile of specFiles) {
    try {
      const content = readFileSync(specFile, 'utf-8');
      const matches = content.match(testCaseIdPattern);
      if (matches) {
        matches.forEach(id => {
          if (id.startsWith('ST-')) stSpecIds.add(id);
          else if (id.startsWith('IT-')) itSpecIds.add(id);
        });
      }
    } catch (e) {}
  }

  if (stSpecIds.size === 0 && itSpecIds.size === 0) {
    console.log('⚠ テスト仕様書にテストケースID（IT-XXX-YYY, ST-XXX-YYY）がありません（Gate 5Gスキップ）');
    console.log('  ※ 仕様書のIDフォーマットが IT-[A-Z]+-[0-9]+ / ST-[A-Z]+-[0-9]+ に準拠しているか確認してください');
    return { passed: true, errors: [], skipped: true };
  }

  let passed = true;
  const errors = [];

  // ST ID の突合（システムテスト結果報告書）
  if (stSpecIds.size > 0) {
    console.log('\n  --- ST ID 突合（システムテスト） ---');
    const stReportPath = findTestResultReport(projectPath);
    if (!stReportPath || !existsSync(stReportPath)) {
      console.log(`  ⚠ システムテスト結果報告書が見つかりません（ST ${stSpecIds.size}件のID突合スキップ）`);
      console.log('    ※ 仕様書にST-IDが存在するのに報告書がない場合、テスト未実行の可能性があります');
    } else {
      const stReportContent = readFileSync(stReportPath, 'utf-8');
      const stResultIds = new Set();
      const stResultMatches = stReportContent.match(testCaseIdPattern);
      if (stResultMatches) stResultMatches.forEach(id => { if (id.startsWith('ST-')) stResultIds.add(id); });

      const stMissing = [];
      for (const id of stSpecIds) {
        if (!stResultIds.has(id)) stMissing.push(id);
      }

      console.log(`  テスト仕様書のST-ID数: ${stSpecIds.size}件`);
      console.log(`  結果報告書のST-ID数: ${stResultIds.size}件`);

      if (stMissing.length === 0) {
        console.log(`  ✓ ST ID突合OK（全${stSpecIds.size}件が結果報告書に存在）`);
      } else {
        const displayIds = stMissing.slice(0, 5);
        console.log(`  ❌ ST ID不足: ${stMissing.length}件`);
        displayIds.forEach(id => console.log(`      未実行: ${id}`));
        if (stMissing.length > 5) console.log(`      ... 他 ${stMissing.length - 5}件`);
        passed = false;
        errors.push(`ST ID不足: ${stMissing.length}件（${displayIds.join(', ')}${stMissing.length > 5 ? ' ...' : ''}）が未実行です。`);
      }

      // E-07: ST ID-結果紐づけ検証（IDがある行にPASS/FAILが同一行に存在するか）
      const stResultLines = stReportContent.split('\n');
      const stIdsWithoutVerdict = [];
      const stIdsInResult = [...stSpecIds].filter(id => stResultIds.has(id));
      for (const id of stIdsInResult) {
        const idLine = stResultLines.find(l => l.includes(id) && l.includes('|'));
        if (idLine && !/PASS|FAIL/i.test(idLine)) {
          stIdsWithoutVerdict.push(id);
        }
      }
      if (stIdsWithoutVerdict.length > 0) {
        console.log(`  ❌ ST ID-結果紐づけ不備: ${stIdsWithoutVerdict.length}件のIDにPASS/FAIL判定なし（${stIdsWithoutVerdict.slice(0, 5).join(', ')}）`);
        passed = false;
        errors.push(`ST ID-結果紐づけ不備: ${stIdsWithoutVerdict.length}件のIDにPASS/FAIL判定がありません（${stIdsWithoutVerdict.slice(0, 5).join(', ')}${stIdsWithoutVerdict.length > 5 ? ' ...' : ''}）。各テストケースIDの行にPASS/FAIL判定を記載してください。`);
      }
    }
  }

  // IT ID の突合（結合テスト結果報告書）
  if (itSpecIds.size > 0) {
    console.log('\n  --- IT ID 突合（結合テスト） ---');
    const itReportPath = findITResultReport(projectPath);
    if (!itReportPath || !existsSync(itReportPath)) {
      console.log(`  ⚠ 結合テスト結果報告書が見つかりません（IT ${itSpecIds.size}件のID突合スキップ）`);
      console.log('    ※ 仕様書にIT-IDが存在するのに報告書がない場合、テスト未実行の可能性があります');
    } else {
      const itReportContent = readFileSync(itReportPath, 'utf-8');
      const itResultIds = new Set();
      const itResultMatches = itReportContent.match(testCaseIdPattern);
      if (itResultMatches) itResultMatches.forEach(id => { if (id.startsWith('IT-')) itResultIds.add(id); });

      const itMissing = [];
      for (const id of itSpecIds) {
        if (!itResultIds.has(id)) itMissing.push(id);
      }

      console.log(`  テスト仕様書のIT-ID数: ${itSpecIds.size}件`);
      console.log(`  結果報告書のIT-ID数: ${itResultIds.size}件`);

      if (itMissing.length === 0) {
        console.log(`  ✓ IT ID突合OK（全${itSpecIds.size}件が結果報告書に存在）`);
      } else {
        const displayIds = itMissing.slice(0, 5);
        console.log(`  ❌ IT ID不足: ${itMissing.length}件`);
        displayIds.forEach(id => console.log(`      未実行: ${id}`));
        if (itMissing.length > 5) console.log(`      ... 他 ${itMissing.length - 5}件`);
        passed = false;
        errors.push(`IT ID不足: ${itMissing.length}件（${displayIds.join(', ')}${itMissing.length > 5 ? ' ...' : ''}）が未実行です。`);
      }

      // E-07: IT ID-結果紐づけ検証（IDがある行にPASS/FAILが同一行に存在するか）
      const itResultLines = itReportContent.split('\n');
      const itIdsWithoutVerdict = [];
      const itIdsInResult = [...itSpecIds].filter(id => itResultIds.has(id));
      for (const id of itIdsInResult) {
        const idLine = itResultLines.find(l => l.includes(id) && l.includes('|'));
        if (idLine && !/PASS|FAIL/i.test(idLine)) {
          itIdsWithoutVerdict.push(id);
        }
      }
      if (itIdsWithoutVerdict.length > 0) {
        console.log(`  ❌ IT ID-結果紐づけ不備: ${itIdsWithoutVerdict.length}件のIDにPASS/FAIL判定なし（${itIdsWithoutVerdict.slice(0, 5).join(', ')}）`);
        passed = false;
        errors.push(`IT ID-結果紐づけ不備: ${itIdsWithoutVerdict.length}件のIDにPASS/FAIL判定がありません（${itIdsWithoutVerdict.slice(0, 5).join(', ')}${itIdsWithoutVerdict.length > 5 ? ' ...' : ''}）。各テストケースIDの行にPASS/FAIL判定を記載してください。`);
      }
    }
  }

  return { passed, errors };
}

function findITEvidenceDir(projectPath) {
  const possiblePaths = [
    // NickQ-dev 直接構造（v15: R-2追加）
    join(projectPath, 'integration-tests', 'evidence'),
    // NickQ-system Step A-5 コピー先構造
    join(projectPath, '2_結合テスト', 'evidence'),
    // レガシー構造
    join(projectPath, 'テスト結果', '結合テスト', 'evidence'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', 'テスト結果', '結合テスト', 'evidence'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', '2_結合テスト', 'evidence'),
  ];
  for (const p of possiblePaths) {
    if (existsSync(p)) return p;
  }
  // 再帰探索
  const findDir = (dir, depth = 0) => {
    if (depth > 5) return null;
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        const fullPath = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === 'evidence') {
            // 結合テスト配下のevidenceかどうか確認
            if (dir.includes('結合テスト') || dir.includes('IT') || dir.includes('integration')) {
              return fullPath;
            }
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

/**
 * Gate 5H: IT実行証跡の独立検証（v4: A-02対応）
 *
 * ITテストが実際に実行されたことを、報告書のテキストだけでなく
 * エビデンスファイルの実在とHTTPステータスコードの存在で検証する。
 */
function checkGate5H(projectPath) {
  console.log('\n--- Gate 5H: IT実行証跡の独立検証 ---');

  // IT結果報告書の存在確認
  const itReportPath = findITResultReport(projectPath);
  if (!itReportPath || !existsSync(itReportPath)) {
    // v12: G-08/BYPASS-12 — IT仕様書にIT-IDが存在するのにIT報告書がない場合はFAIL
    const specFiles = findSpecFiles(projectPath);
    const testCaseIdPattern = /(IT)-[A-Z]+-\d+/g;
    let itSpecIdCount = 0;
    for (const specFile of specFiles) {
      try {
        const specContent = readFileSync(specFile, 'utf-8');
        const matches = specContent.match(testCaseIdPattern);
        if (matches) itSpecIdCount += matches.length;
      } catch {}
    }

    if (itSpecIdCount > 0) {
      console.log(`❌ テスト仕様書にIT-IDが${itSpecIdCount}件存在するのに結合テスト結果報告書が見つかりません`);
      console.log('  ITテストケースが定義されている場合、結合テストを実行し結果報告書を作成してください。');
      return {
        passed: false,
        errors: [`テスト仕様書にIT-ID（${itSpecIdCount}件）が存在するのに結合テスト結果報告書が見つかりません。結合テストを実行し結果報告書を作成してください。`],
      };
    }

    console.log('⚠ 結合テスト結果報告書が見つかりません（スキップ）');
    return { passed: true, errors: [], skipped: true };
  }

  const content = readFileSync(itReportPath, 'utf-8');
  let passed = true;
  const errors = [];

  // Check 1: HTTPステータスコードの存在（実際のAPI呼び出しの証跡）
  console.log('\n  --- HTTPステータスコード証跡確認 ---');
  const httpStatusPattern = /(?:ステータスコード|status(?:\s*code)?|HTTP)\s*[:：]?\s*(?:200|201|204|400|401|403|404|409|500)/i;
  const httpStatusInTable = /\|\s*(?:200|201|204|400|401|403|404|409|500)\s*\|/;
  const hasHttpStatus = httpStatusPattern.test(content) || httpStatusInTable.test(content);

  if (hasHttpStatus) {
    console.log('  ✓ HTTPステータスコード証跡あり');
  } else {
    console.log('  ❌ HTTPステータスコード記載なし');
    console.log('    結合テスト結果にHTTPステータスコード（200, 201, 400等）が必要です');
    passed = false;
    errors.push('結合テスト結果報告書にHTTPステータスコードの記載がありません。実際のAPI呼び出し証跡を記録してください。');
  }

  // Check 2: ITエビデンスディレクトリの実在と中身
  console.log('\n  --- ITエビデンスディレクトリ確認 ---');
  const itEvidenceDir = findITEvidenceDir(projectPath);

  if (itEvidenceDir && existsSync(itEvidenceDir)) {
    // エビデンスファイルをスキャン
    let evidenceFileCount = 0;
    const scanEvidence = (dir, depth = 0) => {
      if (depth > 3) return;
      try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = join(dir, entry.name);
          if (entry.isDirectory()) {
            scanEvidence(fullPath, depth + 1);
          } else if (entry.isFile()) {
            const ext = entry.name.toLowerCase();
            if (ext.endsWith('.json') || ext.endsWith('.txt') || ext.endsWith('.log') || ext.endsWith('.png')) {
              try {
                const s = statSync(fullPath);
                if (s.size > 0) evidenceFileCount++;
              } catch (e) {}
            }
          }
        }
      } catch (e) {}
    };
    scanEvidence(itEvidenceDir);

    if (evidenceFileCount > 0) {
      console.log(`  ✓ ITエビデンスファイル存在: ${evidenceFileCount}件`);
    } else {
      console.log('  ❌ ITエビデンスディレクトリにファイルがありません');
      passed = false;
      errors.push('ITエビデンスディレクトリにファイルがありません。テスト実行ログやレスポンスJSONを保存してください。');
    }
  } else {
    console.log('  ❌ ITエビデンスディレクトリが見つかりません');
    passed = false;
    errors.push('ITエビデンスディレクトリが存在しません。結合テストのエビデンスを保存してください。');
  }

  // Check 3: テスト環境情報の存在
  console.log('\n  --- テスト環境情報確認 ---');
  const envInfoPattern = /(?:テスト環境|実行環境|エンドポイント|base\s*url|localhost|127\.0\.0\.1|http:\/\/|https:\/\/)/i;
  if (envInfoPattern.test(content)) {
    console.log('  ✓ テスト環境情報の記載あり');
  } else {
    console.log('  ⚠ テスト環境情報の記載がありません（WARNING）');
    // WARNING のみ（段階的導入）
  }

  return { passed, errors };
}

/**
 * Gate 5I: 仕様カバレッジ率チェック（v13: 抜本改革対応）
 *
 * spec-summary.json の全仕様ID vs ソースコード内の全IDを機械的に突合。
 * NickQ-dev G5-2-C15（spec-verification.json, 90%）とは独立した二重チェック。
 * 閾値: 80%未満で FAIL。
 */
function checkGate5I(projectPath) {
  console.log('\n--- Gate 5I: 仕様カバレッジ率チェック（v13） ---');
  const errors = [];
  let passed = true;
  let skipped = false;

  // spec-summary.json の検索
  const specSummaryPaths = [
    join(projectPath, 'specs', 'spec-summary.json'),
    join(projectPath, '..', 'specs', 'spec-summary.json'),
  ];

  // フォールバック: プロジェクトルートからも探す
  const projectRoot = findProjectRoot(projectPath);
  if (projectRoot) {
    specSummaryPaths.push(
      join(projectRoot, 'phase3-基本設計', '3_承認済み成果物', 'development-handoff.json'),
    );
  }

  let specSummary = null;
  for (const p of specSummaryPaths) {
    if (existsSync(p)) {
      try {
        const data = JSON.parse(readFileSync(p, 'utf-8'));
        // spec-summary.json 形式
        if (data.allIds) {
          specSummary = data;
          console.log(`✓ spec-summary.json 読み込み: ${p}`);
          break;
        }
        // development-handoff.json のspecSummary形式
        if (data.specSummary && data.specSummary.counts) {
          specSummary = {
            screens: data.specSummary.screens,
            apis: data.specSummary.apis,
            tables: data.specSummary.tables,
            allIds: [
              ...(data.specSummary.screens?.ids || []),
              ...(data.specSummary.apis?.ids || []),
              ...(data.specSummary.tables?.ids || []),
            ],
            totalSpecItems: data.specSummary.counts.total,
          };
          console.log(`✓ development-handoff.json からspecSummary読み込み: ${p}`);
          break;
        }
      } catch (e) { /* try next */ }
    }
  }

  if (!specSummary || !specSummary.allIds || specSummary.allIds.length === 0) {
    console.log('⚠ spec-summary.json が見つからないか、仕様IDが0件です（Gate 5I スキップ）');
    console.log('  NickQ-system の invoke-external-framework.js Step 6.6 で自動生成されます');
    return { passed: true, errors: [], skipped: true };
  }

  const allSpecIds = specSummary.allIds;
  console.log(`  仕様ID総数: ${allSpecIds.length}件（SCR: ${specSummary.screens?.total || 0}, API: ${specSummary.apis?.total || 0}, TBL: ${specSummary.tables?.total || 0}）`);

  // ソースコードから仕様IDを抽出
  const srcDirs = [
    join(projectPath, 'src'),
    join(projectPath, 'apps'),
  ];

  const foundIds = new Set();
  for (const srcDir of srcDirs) {
    if (!existsSync(srcDir)) continue;
    const srcFiles = findSourceFiles(srcDir, ['.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte', '.html', '.css']);
    for (const file of srcFiles) {
      try {
        const content = readFileSync(file, 'utf-8');
        for (const specId of allSpecIds) {
          if (content.includes(specId)) {
            foundIds.add(specId);
          }
        }
      } catch (e) { /* skip unreadable files */ }
    }
  }

  // テストコードからも検索（テスト仕様書にIDが含まれている場合）
  const testDirs = [
    join(projectPath, 'integration-tests'),
    join(projectPath, 'system-tests'),
    join(projectPath, 'tests'),
  ];
  for (const testDir of testDirs) {
    if (!existsSync(testDir)) continue;
    const testFiles = findSourceFiles(testDir, ['.ts', '.tsx', '.js', '.jsx', '.md']);
    for (const file of testFiles) {
      try {
        const content = readFileSync(file, 'utf-8');
        for (const specId of allSpecIds) {
          if (content.includes(specId)) {
            foundIds.add(specId);
          }
        }
      } catch (e) { /* skip */ }
    }
  }

  const coverageRate = allSpecIds.length > 0
    ? Math.round((foundIds.size / allSpecIds.length) * 100)
    : 0;

  const THRESHOLD = 80;
  console.log(`  ソースコード/テスト内で参照されている仕様ID: ${foundIds.size}/${allSpecIds.length}件`);
  console.log(`  仕様カバレッジ率: ${coverageRate}%（閾値: ${THRESHOLD}%）`);

  if (coverageRate >= THRESHOLD) {
    console.log(`✓ Gate 5I PASSED: 仕様カバレッジ率 ${coverageRate}% ≥ ${THRESHOLD}%`);
  } else {
    console.log(`❌ Gate 5I FAILED: 仕様カバレッジ率 ${coverageRate}% < ${THRESHOLD}%`);
    const missingIds = allSpecIds.filter(id => !foundIds.has(id));
    console.log(`  未カバー仕様ID（${missingIds.length}件）:`);
    missingIds.slice(0, 20).forEach(id => console.log(`    - ${id}`));
    if (missingIds.length > 20) {
      console.log(`    ... 他 ${missingIds.length - 20}件`);
    }
    passed = false;
    errors.push(`仕様カバレッジ率 ${coverageRate}% が閾値 ${THRESHOLD}% を下回っています（未カバー: ${missingIds.length}件）`);
  }

  return { passed, errors, skipped };
}

/**
 * Gate 5J: プロダクションコード スタブ/TODO スキャン（v18追加）
 *
 * NickQ-dev G5-2-C08 とは独立した二重チェック（原則3: 独立検証）。
 * プロダクションコード（テストファイル除外）に残存するスタブ/TODO/NotImplemented/
 * hardcoded response パターンを検出し、1件でも検出されれば FAIL。
 */
function checkGate5J(projectPath) {
  console.log('\n--- Gate 5J: プロダクションコード スタブ/TODO スキャン（v18） ---');
  const errors = [];
  let passed = true;

  // プロダクションコードのディレクトリ候補
  const srcDirs = [
    join(projectPath, 'src'),
    join(projectPath, 'backend'),
    join(projectPath, 'frontend'),
    join(projectPath, 'app'),
  ];

  const existingSrcDirs = srcDirs.filter(d => existsSync(d));
  if (existingSrcDirs.length === 0) {
    console.log('⚠ ソースディレクトリが見つかりません（src/, backend/, frontend/, app/）');
    console.log('  Gate 5J スキップ');
    return { passed: true, errors: [], skipped: true };
  }

  // 言語自動判定
  const allFiles = [];
  for (const dir of existingSrcDirs) {
    allFiles.push(...findSourceFiles(dir, ['.ts', '.tsx', '.js', '.jsx', '.py']));
  }

  const hasPython = allFiles.some(f => f.endsWith('.py'));
  const hasTS = allFiles.some(f => /\.(ts|tsx|js|jsx)$/.test(f));
  console.log(`  検出言語: ${[hasTS ? 'TypeScript/JavaScript' : '', hasPython ? 'Python' : ''].filter(Boolean).join(', ')}`);

  // テストファイル除外パターン
  const testFilePatterns = [
    /\.test\.(ts|tsx|js|jsx)$/,
    /\.spec\.(ts|tsx|js|jsx)$/,
    /test_.*\.py$/,
    /.*_test\.py$/,
    /conftest\.py$/,
    /__tests__/,
    /__mocks__/,
    /\.d\.ts$/,
  ];

  function isTestFile(filePath) {
    const normalized = filePath.replace(/\\/g, '/');
    return testFilePatterns.some(p => p.test(normalized));
  }

  // universal patterns（全言語共通）
  const universalPatterns = [
    { regex: /\bTODO(?!\(E-)/, label: 'TODO' },
    { regex: /\bFIXME\b/, label: 'FIXME' },
    { regex: /\bHACK\b/, label: 'HACK' },
    { regex: /\bXXX\b/, label: 'XXX' },
    { regex: /\bSTUB\b/, label: 'STUB' },
  ];

  // TypeScript/JavaScript固有パターン
  const tsPatterns = [
    { regex: /throw new Error\(['"]Not implemented['"]\)/, label: 'throw NotImplemented' },
    { regex: /throw new Error\(['"].*not initialized['"]\)/, label: 'throw not initialized' },
    { regex: /throw new Error\(`.*not implemented`\)/, label: 'throw not implemented (template)' },
    { regex: /\bnotImplemented\b/, label: 'notImplemented' },
    { regex: /return\s+null\s*;?\s*$/, label: 'return null' },
    { regex: /return\s+undefined\s*;?\s*$/, label: 'return undefined' },
    { regex: /return\s*\{\}\s*;?\s*$/, label: 'return {}' },
    { regex: /return\s*\[\]\s*;?\s*$/, label: 'return []' },
  ];

  // Python固有パターン
  const pyPatterns = [
    { regex: /raise NotImplementedError/, label: 'raise NotImplementedError' },
    { regex: /return\s+None\s*$/, label: 'return None' },
    { regex: /return\s*\{\}\s*$/, label: 'return {}' },
    { regex: /return\s*\[\]\s*$/, label: 'return []' },
    { regex: /^\s*pass\s*$/, label: 'pass (empty body)' },
  ];

  // hardcoded patterns
  const hardcodedPatterns = [
    { regex: /compliant.*(?:True|true)/, label: 'hardcoded compliant' },
    { regex: /return\s*(?:Response|JsonResponse|jsonify)\s*\(\s*\{\s*\}\s*\)/, label: 'empty response' },
  ];

  const violations = [];

  for (const file of allFiles) {
    if (isTestFile(file)) continue;

    const isPython = file.endsWith('.py');
    const isTS = /\.(ts|tsx|js|jsx)$/.test(file);

    // 適用パターン決定
    const applicable = [...universalPatterns, ...hardcodedPatterns];
    if (isTS) applicable.push(...tsPatterns);
    if (isPython) applicable.push(...pyPatterns);

    try {
      const content = readFileSync(file, 'utf-8');
      const lines = content.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const pat of applicable) {
          if (pat.regex.test(line)) {
            const relPath = file.replace(projectPath, '').replace(/\\/g, '/').replace(/^\//, '');
            violations.push({
              file: relPath,
              line: i + 1,
              pattern: pat.label,
              snippet: line.trim().substring(0, 80),
            });
            break; // 同一行で複数マッチしても1件
          }
        }
      }
    } catch (e) {
      // ファイル読み込みエラーは無視
    }
  }

  if (violations.length === 0) {
    console.log('✓ プロダクションコードにスタブ/TODO残存なし');
  } else {
    console.log(`❌ スタブ/TODO ${violations.length}件検出:`);
    for (const v of violations.slice(0, 15)) {
      console.log(`   ${v.file}:${v.line} [${v.pattern}] ${v.snippet}`);
    }
    if (violations.length > 15) {
      console.log(`   ... 他 ${violations.length - 15}件`);
    }
    passed = false;
    errors.push(`プロダクションコードにスタブ/TODO が ${violations.length}件残存しています。全件除去してください。`);
  }

  return { passed, errors };
}

function checkGate5(projectPath) {
  let passed = true;
  const errors = [];

  console.log(`\n========================================`);
  console.log(`  Gate 5: 品質ゲート (Phase 5)`);
  console.log(`========================================`);
  console.log(`  - Gate 5A: 基本品質チェック`);
  console.log(`  - Gate 5B: ブラウザテスト検証`);
  console.log(`  - Gate 5C: モック禁止チェック`);
  console.log(`  - Gate 5D: エンドポイント完全性チェック`);
  console.log(`  - Gate 5E: 実装完全性チェック`);
  console.log(`  - Gate 5F: テスト品質メトリクス検証`);
  console.log(`  - Gate 5G: テストケースID突合検証`);
  console.log(`  - Gate 5H: IT実行証跡の独立検証`);
  console.log(`  - Gate 5I: 仕様カバレッジ率チェック`);
  console.log(`  - Gate 5J: スタブ/TODOスキャン`);
  console.log(`========================================\n`);

  // H-24/BYPASS-09補足: Gate 4.5 結果ファイルの存在を前提条件としてチェック
  console.log('--- 前提条件: Gate 4.5 結果ファイル検証 ---');
  const gate45ResultPath = join(projectPath, '.gate4-5-result.json');
  if (existsSync(gate45ResultPath)) {
    try {
      const gate45Result = JSON.parse(readFileSync(gate45ResultPath, 'utf-8'));
      if (gate45Result.passed) {
        console.log(`✓ Gate 4.5 結果ファイル存在・PASSED（${gate45Result.timestamp}）`);
      } else {
        console.log(`❌ Gate 4.5 結果ファイルは存在するが FAILED です`);
        console.log('  Gate 4.5 を再実行してPASSさせてください');
        passed = false;
        errors.push('Gate 4.5 が FAILED の状態です。テスト環境を修正し、Gate 4.5 を再実行してください。');
      }
    } catch (e) {
      console.log(`❌ Gate 4.5 結果ファイルの読み込みに失敗: ${e.message}`);
      passed = false;
      errors.push('Gate 4.5 結果ファイルが不正です。gate4-5-test-environment.js を再実行してください。');
    }
  } else {
    console.log('❌ Gate 4.5 結果ファイル（.gate4-5-result.json）が存在しません');
    console.log('  Gate 5 の実行前に Gate 4.5（テスト環境チェック）を実行してください：');
    console.log('  node .claude/scripts/gate4-5-test-environment.js <project-path>');
    passed = false;
    errors.push('Gate 4.5 が未実行です。gate4-5-test-environment.js を実行してテスト環境を検証してください。');
  }

  console.log('\n--- Gate 5A: 基本品質チェック ---');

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

  // Check 2: package.jsonが存在するか
  const packageJsonPath = join(projectPath, 'package.json');
  if (existsSync(packageJsonPath)) {
    console.log('✓ package.json存在');
  } else {
    console.log('❌ package.jsonが存在しません');
    passed = false;
    errors.push('プロジェクトを初期化してください');
  }

  // Check 3: ビルドが成功するか
  if (existsSync(packageJsonPath)) {
    console.log('\n--- ビルドチェック ---');
    try {
      execSync('npm run build', { cwd: projectPath, stdio: 'pipe', env: getCleanEnv() });
      console.log('✓ ビルド成功');
    } catch (e) {
      console.log('❌ ビルド失敗');
      passed = false;
      errors.push('ビルドエラーを修正してください');
    }
  }

  // Check 4: テストが通るか + テスト件数検証
  if (existsSync(packageJsonPath)) {
    console.log('\n--- テストチェック ---');
    try {
      execSync('npm test', { cwd: projectPath, stdio: 'pipe', env: getCleanEnv() });
      console.log('✓ テスト成功');
    } catch (e) {
      console.log('❌ テスト失敗');
      passed = false;
      errors.push('テストエラーを修正してください');
    }

    // テスト件数検証: numTotalTests >= 1 を必須化
    console.log('\n--- テスト件数検証 ---');
    let testCount = null;

    // 1. .test-results.json（NickQ-dev が生成）を確認
    const testResultsPath = join(projectPath, '.test-results.json');
    const evidenceResultsPath = join(projectPath, 'evidence', 'test-results.json');

    for (const resultPath of [testResultsPath, evidenceResultsPath]) {
      if (existsSync(resultPath)) {
        try {
          const results = JSON.parse(readFileSync(resultPath, 'utf-8'));
          if (results.numTotalTests !== undefined) {
            testCount = results.numTotalTests;
            console.log(`  テスト結果ファイル検出: ${resultPath}`);
            break;
          }
        } catch (e) {
          // JSON パース失敗は無視
        }
      }
    }

    // 2. JSONレポーターで結果を取得（Vitest → Jest フォールバック）
    if (testCount === null) {
      const jsonOutputPath = join(projectPath, '.test-results.json');
      // Vitest
      try {
        execSync(`npx vitest run --reporter=json --outputFile=${JSON.stringify(jsonOutputPath)}`, {
          cwd: projectPath, stdio: 'pipe', timeout: 120000, env: getCleanEnv(),
        });
        if (existsSync(jsonOutputPath)) {
          const results = JSON.parse(readFileSync(jsonOutputPath, 'utf-8'));
          testCount = results.numTotalTests ?? 0;
          console.log(`  Vitest JSON レポーターでテスト件数取得`);
        }
      } catch (e) {
        // Vitest がない場合は Jest を試す
        try {
          execSync(`npx jest --json --outputFile=${JSON.stringify(jsonOutputPath)}`, {
            cwd: projectPath, stdio: 'pipe', timeout: 120000, env: getCleanEnv(),
          });
          if (existsSync(jsonOutputPath)) {
            const results = JSON.parse(readFileSync(jsonOutputPath, 'utf-8'));
            testCount = results.numTotalTests ?? 0;
            console.log(`  Jest JSON レポーターでテスト件数取得`);
          }
        } catch (e2) {
          // Jest も失敗 → stdout パースにフォールバック
        }
      }
    }

    // stdout パースは偽造可能なため廃止（B-6）。JSON レポーター結果のみを信頼する。

    // テスト件数の判定
    if (testCount !== null) {
      if (testCount >= 1) {
        console.log(`✓ テスト件数: ${testCount}件（最低1件: OK）`);
      } else {
        console.log(`❌ テスト件数: ${testCount}件（最低1件必要）`);
        passed = false;
        errors.push('テストが0件です。最低1件のテストを作成してください。');
      }
    } else {
      console.log('❌ テスト件数の取得に失敗しました');
      passed = false;
      errors.push('テスト結果が取得できません。.test-results.json を生成するか、Vitest/Jest を使用してください。');
    }
  }

  // v12: H-04/BYPASS-18 — カバレッジ閾値チェック（coverage-summary.json が存在する場合）
  console.log('\n--- カバレッジ閾値チェック ---');
  const coveragePaths = [
    join(projectPath, 'coverage', 'coverage-summary.json'),
    join(projectPath, 'coverage', 'coverage-final.json'),
  ];
  let coverageChecked = false;
  for (const covPath of coveragePaths) {
    if (existsSync(covPath) && covPath.endsWith('coverage-summary.json')) {
      try {
        const covData = JSON.parse(readFileSync(covPath, 'utf-8'));
        const totalLines = covData.total?.lines?.pct;
        if (totalLines !== undefined && totalLines !== null) {
          coverageChecked = true;
          const COV_THRESHOLD = 50; // v12: H-04/BYPASS-18 最低50%
          if (totalLines >= COV_THRESHOLD) {
            console.log(`✓ ラインカバレッジ: ${totalLines}%（閾値${COV_THRESHOLD}%以上）`);
          } else {
            console.log(`⚠ ラインカバレッジ: ${totalLines}%（閾値${COV_THRESHOLD}%未満 — WARNING）`);
            console.log(`  テストを追加してカバレッジを向上させてください`);
          }
        }
      } catch (e) {
        // JSON パース失敗は無視
      }
      break;
    }
  }
  if (!coverageChecked) {
    console.log('⚠ coverage-summary.json が見つかりません（カバレッジチェックスキップ）');
    console.log('  Vitest: npx vitest run --coverage で生成可能');
  }

  // Gate 5B: ブラウザテスト検証
  const browserResult = checkGate5Browser(projectPath);
  if (!browserResult.passed) {
    passed = false;
    errors.push(...browserResult.errors);
  }

  // Gate 5C: モック禁止チェック
  const mockResult = checkGate5C(projectPath);
  if (!mockResult.passed) {
    passed = false;
    errors.push(...mockResult.errors);
  }

  // Gate 5D: エンドポイント完全性チェック（Gate 5C が FAIL なら SKIP）
  if (mockResult.passed) {
    const endpointResult = checkGate5D(projectPath);
    if (!endpointResult.passed) {
      passed = false;
      errors.push(...endpointResult.errors);
    }
  } else {
    console.log('\n--- Gate 5D: エンドポイント完全性チェック ---');
    console.log('⚠ Gate 5C が FAIL のためスキップ（モック修正後に再実行してください）');
  }

  // Gate 5E: 実装完全性チェック
  const implResult = checkGate5E(projectPath);
  if (!implResult.passed) {
    passed = false;
    errors.push(...implResult.errors);
  }

  // Gate 5F: テスト品質メトリクス検証
  const metricsResult = checkGate5F(projectPath);
  if (!metricsResult.passed) {
    passed = false;
    errors.push(...metricsResult.errors);
  }

  // Gate 5G: テストケースID突合検証
  const idMatchResult = checkGate5G(projectPath);
  if (!idMatchResult.passed) {
    passed = false;
    errors.push(...idMatchResult.errors);
  }

  // Gate 5H: IT実行証跡の独立検証（v4: A-02対応）
  const itEvidenceResult = checkGate5H(projectPath);
  if (!itEvidenceResult.passed) {
    passed = false;
    errors.push(...itEvidenceResult.errors);
  }

  // Gate 5I: 仕様カバレッジ率チェック（v13: 抜本改革対応）
  const specCovResult = checkGate5I(projectPath);
  if (!specCovResult.passed) {
    passed = false;
    errors.push(...specCovResult.errors);
  }

  // Gate 5J: プロダクションコード スタブ/TODOスキャン（v18追加）
  const stubScanResult = checkGate5J(projectPath);
  if (!stubScanResult.passed) {
    passed = false;
    errors.push(...stubScanResult.errors);
  }

  // スキップ集計（v4: A-07/A-08対応）
  const skipResults = [
    { name: '5E', result: implResult },
    { name: '5G', result: idMatchResult },
    { name: '5H', result: itEvidenceResult },
    { name: '5I', result: specCovResult },
    { name: '5J', result: stubScanResult },
  ];
  const skippedGates = skipResults.filter(s => s.result.skipped);
  if (skippedGates.length >= 2) {
    console.log(`\n⚠ 複数のサブゲートがスキップされています（${skippedGates.map(s => 'Gate ' + s.name).join(', ')}）`);
    console.log('  プロジェクト構造やテスト仕様書が正しく配置されているか確認してください');
    console.log('  全サブゲートがスキップされた場合、品質検証が実質的に行われていない可能性があります');
  }

  // 結果
  console.log('\n========================================');
  if (passed) {
    console.log('✅ Gate 5 PASSED');
    if (skippedGates.length > 0) {
      console.log(`   ※ ${skippedGates.length}件のサブゲートがスキップされました（${skippedGates.map(s => s.name).join(', ')}）`);
    }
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
