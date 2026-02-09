#!/usr/bin/env node
/**
 * Gate 5B: ブラウザテスト検証ゲート（スタンドアロン版・ESM）
 *
 * 注意: gate5-quality.js の checkGate5Browser() に同等のチェックが統合版として存在する（CommonJS）。
 * gate5-quality.js の統合版を正とする。このファイルは単独実行時の互換用。
 * 新しいチェックを追加する際は、gate5-quality.js を先に更新し、このファイルも同時に更新すること。
 *
 * 検証内容:
 * 1. evidence/mandatory-screenshots/ フォルダ存在
 * 2. 必須スクリーンショット存在
 *    - root.png または *root* パターン
 *    - login*.png パターン
 *    - dashboard*.png または after-login*.png パターン
 * 3. 最低3件のスクリーンショット + PNGヘッダー検証 + 多様性チェック
 * 4. テスト結果報告書に「Playwright」キーワード + MCPコマンド名存在
 * 5. リロード検証スクリーンショット（after-reload*.png）— FAIL
 * 6. 破壊テスト実施証跡（destructive-test*.png）— FAIL
 * 7. テスト結果報告書のBLOCKEDチェック
 * 8. CUD操作テストのAPI検証結果記載確認
 * 9. tool-usage-log.json 検証（specifiedTool/actualTool突合、Playwright MCPコマンド記録）
 * 10. テストケースID突合（テスト仕様書 vs 結果報告書）
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

function findFiles(dir, pattern) {
  const files = [];
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isFile() && pattern.test(entry.name)) {
        files.push(fullPath);
      }
    }
  } catch (e) {
    // ディレクトリが存在しない場合は空配列
  }
  return files;
}

function findTestResultReport(projectPath) {
  // テスト結果報告書を探す
  const possiblePaths = [
    join(projectPath, 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
    join(projectPath, 'プロジェクト', 'phase5-開発テスト', '3_Work in progress', 'テスト結果', 'システムテスト', 'システムテスト結果報告書.md'),
  ];

  for (const p of possiblePaths) {
    if (existsSync(p)) {
      return p;
    }
  }

  // 再帰的に探す
  try {
    const findReport = (dir, depth = 0) => {
      if (depth > 5) return null;
      try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
          const fullPath = join(dir, entry.name);
          if (entry.isFile() && entry.name.includes('システムテスト結果報告書')) {
            return fullPath;
          }
          if (entry.isDirectory()) {
            const found = findReport(fullPath, depth + 1);
            if (found) return found;
          }
        }
      } catch (e) {}
      return null;
    };
    return findReport(projectPath);
  } catch (e) {
    return null;
  }
}

function findMandatoryScreenshotsDir(projectPath) {
  // mandatory-screenshots フォルダを探す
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
  try {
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
  } catch (e) {
    return null;
  }
}

function checkGate5Browser(projectPath) {
  let passed = true;
  const errors = [];
  const warnings = [];

  console.log(`\n========================================`);
  console.log(`  Gate 5B: ブラウザテスト検証ゲート`);
  console.log(`========================================\n`);

  // Check 1: mandatory-screenshots フォルダの存在
  const mandatoryDir = findMandatoryScreenshotsDir(projectPath);

  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log(`✓ mandatory-screenshots フォルダ存在: ${mandatoryDir}`);
  } else {
    console.log('❌ mandatory-screenshots フォルダが存在しません');
    passed = false;
    errors.push('mandatory-screenshots フォルダを作成し、必須スクリーンショットを保存してください');
    errors.push('パス例: テスト結果/システムテスト/evidence/mandatory-screenshots/');
  }

  // Check 2: 必須スクリーンショットの存在
  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log('\n--- 必須スクリーンショット確認 ---');

    const allFiles = readdirSync(mandatoryDir);
    const pngFiles = allFiles.filter(f => f.toLowerCase().endsWith('.png'));

    // root スクリーンショット
    const rootPattern = /root/i;
    const hasRoot = pngFiles.some(f => rootPattern.test(f));
    if (hasRoot) {
      console.log('✓ ルート画面スクリーンショット存在');
    } else {
      console.log('❌ ルート画面スクリーンショットが存在しません（root.png または *root*.png）');
      passed = false;
      errors.push('root.png を mandatory-screenshots/ に保存してください');
    }

    // login スクリーンショット
    const loginPattern = /login/i;
    const hasLogin = pngFiles.some(f => loginPattern.test(f));
    if (hasLogin) {
      console.log('✓ ログイン画面スクリーンショット存在');
    } else {
      console.log('❌ ログイン画面スクリーンショットが存在しません（login*.png）');
      passed = false;
      errors.push('login-page.png を mandatory-screenshots/ に保存してください');
    }

    // after-login / dashboard スクリーンショット
    const afterLoginPattern = /(after[-_]?login|dashboard|home)/i;
    const hasAfterLogin = pngFiles.some(f => afterLoginPattern.test(f));
    if (hasAfterLogin) {
      console.log('✓ ログイン後画面スクリーンショット存在');
    } else {
      console.log('❌ ログイン後画面スクリーンショットが存在しません（dashboard*.png または after-login*.png）');
      passed = false;
      errors.push('after-login.png または dashboard.png を mandatory-screenshots/ に保存してください');
    }

    // Check 3: 最低3件のスクリーンショット
    console.log(`\n--- スクリーンショット数確認 ---`);
    if (pngFiles.length >= 3) {
      console.log(`✓ スクリーンショット数: ${pngFiles.length} ファイル（最低3件: OK）`);
    } else {
      console.log(`❌ スクリーンショット数: ${pngFiles.length} ファイル（最低3件必要）`);
      passed = false;
      errors.push(`スクリーンショットが不足しています（現在: ${pngFiles.length}件、必要: 3件以上）`);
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
      console.log(`\n--- スクリーンショットサイズ確認 ---`);
      for (const f of tooSmallFiles) {
        console.log(`❌ "${f.name}" のサイズが ${MIN_SCREENSHOT_SIZE} バイト未満です（${f.size} バイト）`);
        passed = false;
        errors.push(`スクリーンショット "${f.name}" が ${f.size} バイトしかありません（最低 ${MIN_SCREENSHOT_SIZE} バイト必要）`);
      }
    } else if (pngFiles.length > 0) {
      console.log(`\n--- スクリーンショットサイズ確認 ---`);
      console.log(`✓ 全スクリーンショットが ${MIN_SCREENSHOT_SIZE} バイト以上`);
    }

    // PNGヘッダー検証（テキストファイルのリネーム検知）
    console.log(`\n--- PNGヘッダー検証 ---`);
    const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]); // \x89PNG\r\n\x1a\n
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

    // G-20(v7): スクリーンショット作成日時の鮮度チェック（再利用防止）
    console.log(`\n--- スクリーンショット鮮度チェック ---`);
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
      console.log(`❌ 古いSS ${staleSS.length}件: ${staleSS.slice(0, 3).join(', ')}（再利用の疑い）`);
      passed = false;
      errors.push(`スクリーンショット${staleSS.length}件が24時間以上前に作成（再利用の疑い）: ${staleSS.slice(0, 3).join(', ')}`);
    } else if (pngFiles.length > 0) {
      console.log('✓ 全スクリーンショットが24時間以内に作成');
    }

    // スクリーンショットの多様性チェック（同一ファイルのコピー検知）
    if (pngFiles.length >= 3) {
      console.log(`\n--- スクリーンショット多様性チェック ---`);
      const fileSizes = new Set();
      for (const file of pngFiles) {
        const filePath = join(mandatoryDir, file);
        try {
          const stats = statSync(filePath);
          fileSizes.add(stats.size);
        } catch (e) {
          // statSync 失敗は無視
        }
      }

      if (fileSizes.size >= 2) {
        console.log(`✓ スクリーンショットに多様性あり（${fileSizes.size}種類のファイルサイズ）`);
      } else {
        console.log(`❌ 全スクリーンショットが同一サイズです（${fileSizes.size}種類）`);
        console.log('   同じスクリーンショットのコピーの可能性があります。異なる画面のスクリーンショットを撮影してください。');
        passed = false;
        errors.push('全スクリーンショットが同一サイズです。異なる画面のスクリーンショットを撮影してください。');
      }
    }

    // ファイル一覧を表示
    if (pngFiles.length > 0) {
      console.log('\n保存されているスクリーンショット:');
      pngFiles.forEach(f => console.log(`  - ${f}`));
    }
  }

  // Check 4: テスト結果報告書に Playwright キーワード
  console.log('\n--- テスト結果報告書確認 ---');
  const reportPath = findTestResultReport(projectPath);
  let reportContent = null;

  if (reportPath && existsSync(reportPath)) {
    console.log(`✓ テスト結果報告書存在: ${reportPath}`);

    try {
      reportContent = readFileSync(reportPath, 'utf-8');
      const hasPlaywright = /playwright/i.test(reportContent);

      if (hasPlaywright) {
        console.log('✓ Playwright キーワード存在（ブラウザテスト実行の証跡）');
      } else {
        console.log('❌ Playwright キーワードが見つかりません');
        console.log('   テスト結果報告書に Playwright の使用記録が必要です');
        passed = false;
        errors.push('テスト結果報告書に Playwright キーワードがありません。Playwright MCP によるブラウザテストを実行してください。');
      }

      // Playwright MCP コマンド名チェック（「Playwrightで実行しました」だけでは不十分）
      console.log('\n--- Playwright MCPコマンド証跡確認 ---');
      const playwrightCommands = [
        'browser_navigate',
        'browser_click',
        'browser_snapshot',
        'browser_take_screenshot',
        'browser_type',
        'browser_fill_form',
        'browser_select_option',
        'browser_hover',
        'browser_press_key',
        'browser_evaluate',
        'mcp__playwright',
      ];
      const foundCommands = playwrightCommands.filter(cmd => reportContent.includes(cmd));

      if (foundCommands.length >= 1) {
        console.log(`✓ Playwright MCPコマンド証跡存在: ${foundCommands.join(', ')}`);
      } else {
        console.log('❌ Playwright MCPコマンド名が見つかりません');
        console.log('   テスト結果報告書に browser_navigate, browser_click 等のコマンド名が必要です');
        console.log('   Playwright MCP を実際に使用してテストを実行し、証跡を記録してください');
        passed = false;
        errors.push('テスト結果報告書に Playwright MCPコマンド名（browser_navigate, browser_click等）がありません。実際にPlaywright MCPでブラウザテストを実行してください。');
      }
    } catch (e) {
      console.log('⚠ テスト結果報告書の読み込みに失敗');
      warnings.push('テスト結果報告書の読み込みに失敗しました');
    }
  } else {
    console.log('⚠ テスト結果報告書が見つかりません');
    warnings.push('システムテスト結果報告書.md が見つかりません');
  }

  // Check 5: リロード検証スクリーンショット
  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log('\n--- リロード検証スクリーンショット確認 ---');

    const allFilesForReload = readdirSync(mandatoryDir);
    const reloadScreenshots = allFilesForReload.filter(f =>
      f.toLowerCase().endsWith('.png') && /after[-_]?reload/i.test(f)
    );

    if (reloadScreenshots.length >= 1) {
      console.log(`✓ リロード検証スクリーンショット存在: ${reloadScreenshots.length}件`);
      reloadScreenshots.forEach(f => console.log(`    - ${f}`));
    } else {
      console.log('❌ リロード検証スクリーンショットが見つかりません');
      console.log('   mandatory-screenshots/ に after-reload*.png を保存してください');
      console.log('   CUD操作後にページをリロードし、データが永続化されていることを確認するスクリーンショットが必要です');
      passed = false;
      errors.push('リロード検証スクリーンショット（after-reload*.png）がありません。リロード後のデータ永続化を確認してください。');
    }
  }

  // Check 6: 破壊テスト実施証跡
  if (mandatoryDir && existsSync(mandatoryDir)) {
    console.log('\n--- 破壊テスト実施証跡確認 ---');

    const allFilesForDestructive = readdirSync(mandatoryDir);
    const destructiveScreenshots = allFilesForDestructive.filter(f =>
      f.toLowerCase().endsWith('.png') && /destructive[-_]?test/i.test(f)
    );

    if (destructiveScreenshots.length >= 1) {
      console.log(`✓ 破壊テストスクリーンショット存在: ${destructiveScreenshots.length}件`);
      destructiveScreenshots.forEach(f => console.log(`    - ${f}`));
    } else {
      console.log('❌ 破壊テストスクリーンショットが見つかりません');
      console.log('   mandatory-screenshots/ に destructive-test*.png を保存してください');
      console.log('   不正入力・権限外操作等の破壊テスト実施証跡が必要です');
      passed = false;
      errors.push('破壊テストスクリーンショット（destructive-test*.png）がありません。破壊テストを実施してください。');
    }
  }

  // Check 7: テスト結果報告書のBLOCKEDチェック
  console.log('\n--- BLOCKEDテスト確認 ---');
  if (reportContent !== null) {
    const blockedPattern = /BLOCKED/i;
    if (blockedPattern.test(reportContent)) {
      // BLOCKED: 0 や BLOCKEDテスト: 0件 のパターンならOK
      const zeroBlockedPattern = /BLOCKED\s*[:：]\s*0|BLOCKEDテスト\s*[:：]\s*0\s*件/i;
      if (zeroBlockedPattern.test(reportContent)) {
        console.log('✓ BLOCKEDテスト: 0件');
      } else {
        console.log('❌ BLOCKEDテストが存在します');
        console.log('   テスト結果報告書にBLOCKEDステータスのテストがあります。全て解消してください。');
        passed = false;
        errors.push('テスト結果報告書にBLOCKEDテストが存在します。全てのBLOCKEDテストを解消してください。');
      }
    } else {
      console.log('✓ BLOCKEDキーワードなし');
    }
  } else {
    console.log('⚠ テスト結果報告書が見つからないためスキップ');
    warnings.push('BLOCKEDチェック: テスト結果報告書が見つかりません');
  }

  // Check 8: CUD操作テストのAPI検証結果記載
  console.log('\n--- CUD操作テストのAPI検証結果記載確認 ---');
  if (reportContent !== null) {
    const apiVerificationKeywords = [
      'API検証',
      'APIリクエスト',
      'HTTPリクエスト',
      'リロード検証',
      'ステータスコード',
      'レスポンス',
    ];
    const foundKeywords = apiVerificationKeywords.filter(kw => reportContent.includes(kw));

    if (foundKeywords.length > 0) {
      console.log(`✓ API検証関連キーワード存在: ${foundKeywords.join(', ')}`);
    } else {
      console.log('⚠ CUD操作テストのAPI検証結果が記載されていない可能性があります（WARNING）');
      console.log('   テスト結果報告書に API検証, APIリクエスト, リロード検証 等のキーワードを記載してください');
      warnings.push('CUD操作テストのAPI検証結果が記載されていない可能性があります。テスト結果報告書にAPI検証の結果を記載してください。');
    }
  } else {
    console.log('⚠ テスト結果報告書が見つからないためスキップ');
    warnings.push('CUD操作API検証チェック: テスト結果報告書が見つかりません');
  }

  // Check 9: tool-usage-log.json 検証（テスト実行証跡の機械的確認）
  console.log('\n--- tool-usage-log.json 検証 ---');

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

  {
    const candidatePaths = [
      join(projectPath, 'evidence', 'tool-usage-log.json'),
      join(projectPath, 'テスト結果', 'システムテスト', 'evidence', 'tool-usage-log.json'),
    ];
    let logPath = candidatePaths.find(p => existsSync(p));
    if (!logPath) logPath = findToolUsageLog(projectPath);

    if (!logPath || !existsSync(logPath)) {
      console.log('❌ tool-usage-log.json が見つかりません');
      console.log('   NickQ-dev の test-executor が evidence/tool-usage-log.json を生成する必要があります');
      console.log('   ツール使用検証にはこのファイルが必須です（v4: A-01修正）');
      passed = false;
      errors.push('tool-usage-log.json が存在しません。test-executor がテスト実行時に evidence/tool-usage-log.json を生成する必要があります。');
    } else {
      console.log(`✓ tool-usage-log.json 存在: ${logPath}`);

      try {
        const toolLog = JSON.parse(readFileSync(logPath, 'utf-8'));

        if (!toolLog.testCases || !Array.isArray(toolLog.testCases) || toolLog.testCases.length === 0) {
          console.log('❌ tool-usage-log.json の testCases が空または未定義です');
          passed = false;
          errors.push('tool-usage-log.json の testCases が空です。テスト実行証跡を記録してください。');
        } else {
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

          // v8: H-08 pageUrl検証（localhost を含むか確認）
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
        }
      } catch (e) {
        console.log('❌ tool-usage-log.json の JSON 解析に失敗しました');
        passed = false;
        errors.push('tool-usage-log.json の JSON 形式が不正です。ファイルを再生成してください。');
      }
    }
  }

  // Check 10: テストケースID突合（テスト仕様書 vs 結果報告書）
  console.log('\n--- テストケースID突合確認 ---');
  if (reportContent !== null) {
    // テスト仕様書を再帰検索
    const specFiles = [];
    const findSpecFiles = (dir, depth = 0) => {
      if (depth > 5) return;
      try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
          const fullPath = join(dir, entry.name);
          if (entry.isDirectory()) {
            findSpecFiles(fullPath, depth + 1);
          } else if (entry.isFile()) {
            const name = entry.name;
            if (/テスト仕様/i.test(name) || /-spec\.md$/i.test(name) || /test.*spec/i.test(name)) {
              specFiles.push(fullPath);
            }
          }
        }
      } catch (e) {}
    };
    findSpecFiles(projectPath);

    if (specFiles.length === 0) {
      console.log('⚠ テスト仕様書が見つかりません（ID突合スキップ）');
      warnings.push('テスト仕様書が見つからないため、テストケースID突合をスキップしました');
    } else {
      // テスト仕様書からテストケースIDを抽出
      const testCaseIdPattern = /(IT|ST)-[A-Z]+-\d+/g;
      const specIds = new Set();
      for (const specFile of specFiles) {
        try {
          const specContent = readFileSync(specFile, 'utf-8');
          const matches = specContent.match(testCaseIdPattern);
          if (matches) {
            matches.forEach(id => specIds.add(id));
          }
        } catch (e) {}
      }

      if (specIds.size === 0) {
        console.log('⚠ テスト仕様書にテストケースID（IT-XXX-YYY, ST-XXX-YYY）が見つかりません（スキップ）');
      } else {
        // 結果報告書からテストケースIDを抽出
        const resultIds = new Set();
        const resultMatches = reportContent.match(testCaseIdPattern);
        if (resultMatches) {
          resultMatches.forEach(id => resultIds.add(id));
        }

        // 突合: 仕様にあって結果にないIDを検出
        const missingIds = [];
        for (const id of specIds) {
          if (!resultIds.has(id)) {
            missingIds.push(id);
          }
        }

        console.log(`  テスト仕様書のID数: ${specIds.size}件`);
        console.log(`  結果報告書のID数: ${resultIds.size}件`);

        if (missingIds.length === 0) {
          console.log(`✓ テストケースID突合OK（全${specIds.size}件が結果報告書に存在）`);
        } else {
          console.log(`❌ テストケースID不足: ${missingIds.length}件が結果報告書に記載されていません`);
          const displayIds = missingIds.slice(0, 5);
          displayIds.forEach(id => console.log(`    未実行: ${id}`));
          if (missingIds.length > 5) {
            console.log(`    ... 他 ${missingIds.length - 5}件`);
          }
          passed = false;
          errors.push(`テストケースID不足: ${missingIds.length}件（${displayIds.join(', ')}${missingIds.length > 5 ? ' ...' : ''}）が結果報告書に記載されていません。全テストケースを実行してください。`);
        }
      }
    }
  } else {
    console.log('⚠ テスト結果報告書が見つからないためスキップ');
    warnings.push('テストケースID突合: テスト結果報告書が見つかりません');
  }

  // 結果
  console.log('\n----------------------------------------');
  if (passed) {
    console.log('✅ Gate 5B PASSED');
    console.log('   ブラウザテスト検証を通過しました\n');
    if (warnings.length > 0) {
      console.log('警告:');
      warnings.forEach(w => console.log(`  ⚠ ${w}`));
      console.log('');
    }
    process.exit(0);
  } else {
    console.log('❌ Gate 5B FAILED');
    console.log('\n修正が必要な項目:');
    errors.forEach(e => console.log(`  - ${e}`));
    if (warnings.length > 0) {
      console.log('\n警告:');
      warnings.forEach(w => console.log(`  ⚠ ${w}`));
    }
    console.log('\n----------------------------------------');
    console.log('Gate 5B を通過するには:');
    console.log('1. Playwright MCP を使用して画面テストを実行');
    console.log('2. mandatory-screenshots/ フォルダを作成');
    console.log('3. 必須スクリーンショット（root, login, after-login）を保存');
    console.log('4. 最低3件のスクリーンショットを確保');
    console.log('');
    process.exit(1);
  }
}

// Main
const projectPath = process.argv[2] || process.cwd();
checkGate5Browser(projectPath);
