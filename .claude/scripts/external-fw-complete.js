#!/usr/bin/env node
/**
 * 外部フレームワーク連携完了確認スクリプト
 *
 * 外部FWの開発証跡を確認し、検証済みステータスに更新する。
 *
 * Usage:
 *   node .claude/scripts/external-fw-complete.js <task-id>
 *
 * Example:
 *   node .claude/scripts/external-fw-complete.js Task-DEV-001
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, unlinkSync, openSync, closeSync, constants } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// v18: 成果物自動コピー用
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { copyArtifacts } = require('./copy-utils.js');

const STATE_FILE = join(__dirname, '..', 'external-fw-state.json');

// v12: H-21/BYPASS-40 — 排他制御（O_EXCL アトミックロック）
function acquireLock(stateFilePath) {
  const lockPath = stateFilePath + '.lock';

  // 古いロック（60秒超）を自動除去
  if (existsSync(lockPath)) {
    try {
      const lockAge = Date.now() - statSync(lockPath).mtimeMs;
      if (lockAge < 60000) {
        throw new Error(`external-fw-state.json はロック中です（${Math.round(lockAge / 1000)}秒前に取得）`);
      }
      unlinkSync(lockPath);
    } catch (e) {
      if (e.message.includes('ロック中')) throw e;
      // stat/unlink失敗は無視して再取得を試みる
    }
  }

  // O_EXCL でアトミックにロックファイルを作成（TOCTOU防止）
  try {
    const fd = openSync(lockPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL);
    writeFileSync(fd, JSON.stringify({ pid: process.pid, time: new Date().toISOString() }));
    closeSync(fd);
  } catch (e) {
    if (e.code === 'EEXIST') {
      throw new Error('external-fw-state.json はロック中です（他のプロセスが取得済み）');
    }
    throw e;
  }

  return () => { try { unlinkSync(lockPath); } catch { /* ignore */ } };
}

function loadState() {
  if (!existsSync(STATE_FILE)) {
    return { activeLinks: [], completedLinks: [] };
  }
  return JSON.parse(readFileSync(STATE_FILE, 'utf-8'));
}

function saveState(state) {
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

/**
 * NickQ-dev の開発証跡を確認
 */
function verifyNickqDevEvidence(outputPath) {
  // NickQ-dev の証跡を検証する
  // 優先順位: 1) result.json（complete-task.js出力）→ 2) .gates/ + .test-quality-metrics.json

  // --- 方法1: result.json ベース（NickQ-dev complete-task.js の出力）---
  let resultJson = null;
  const tasksDirs = [outputPath, join(outputPath, '.tasks')];
  for (const dir of tasksDirs) {
    if (!existsSync(dir)) continue;
    try {
      const entries = readdirSync(dir);
      for (const entry of entries) {
        const rPath = join(dir, entry, 'result.json');
        if (existsSync(rPath)) {
          try {
            resultJson = JSON.parse(readFileSync(rPath, 'utf-8'));
            console.log(`  ✓ result.json 検出: ${rPath}`);
            break;
          } catch { /* skip */ }
        }
      }
      if (resultJson) break;
    } catch { /* skip */ }
  }

  // result.json ベースの検証
  if (resultJson) {
    if (resultJson.status === 'failed' || resultJson.status === 'error') {
      return {
        success: false,
        error: `NickQ-dev タスクが ${resultJson.status}: ${(resultJson.errors || []).join(', ')}`,
        resultJson,
      };
    }
    const tr = resultJson.testExecution || resultJson.testResults || {};
    if (tr.failed > 0) {
      return {
        success: false,
        error: `テストが失敗しています (${tr.failed} failed)`,
        resultJson,
        testResults: tr,
      };
    }
  }

  // --- 方法2: .gates/ ベース（gate-runner.js の出力）---
  let passedTests = 0;
  let failedTests = 0;
  let skippedTests = 0;

  // .test-quality-metrics.json の検証（品質ゲート結果）
  let qualityGate = null;
  const metricsFile = join(outputPath, '.test-quality-metrics.json');
  if (existsSync(metricsFile)) {
    try {
      const metrics = JSON.parse(readFileSync(metricsFile, 'utf-8'));
      qualityGate = {
        passed: metrics.passed,
        metrics: metrics.metrics || {},
        errors: metrics.errors || [],
        warnings: metrics.warnings || [],
        checkedAt: metrics.timestamp || null,
      };

      if (!metrics.passed) {
        const qErrors = (metrics.errors || []).join(', ');
        return {
          success: false,
          error: `品質ゲートが FAIL です: ${qErrors}`,
          qualityGate,
        };
      }
    } catch (e) {
      console.log(`  ⚠ .test-quality-metrics.json の読み込みに失敗: ${e.message}`);
    }
  }

  // v12: G-15/BYPASS-38 — NickQ-dev Gate 5-8 結果ファイルの検証
  const gatesDir = join(outputPath, '.gates');
  const gate58File = join(gatesDir, 'gate-5-8.json');
  if (existsSync(gate58File)) {
    try {
      const gate58 = JSON.parse(readFileSync(gate58File, 'utf-8'));
      if (gate58.passed === true) {
        console.log('  ✓ NickQ-dev Gate 5-8: PASSED');
      } else {
        const gateErrors = (gate58.errors || []).join(', ');
        return {
          success: false,
          error: `NickQ-dev Gate 5-8 が FAIL です: ${gateErrors}`,
          gate58Result: gate58,
        };
      }
    } catch (e) {
      console.log(`  ⚠ NickQ-dev Gate 5-8 結果ファイルの解析に失敗: ${e.message}`);
    }
  } else if (existsSync(gatesDir)) {
    // .gates/ は存在するがgate-5-8.jsonがない → 最終ゲート未実行
    console.log('  ⚠ NickQ-dev Gate 5-8 結果ファイルが見つかりません（最終品質ゲート未実行の可能性）');
  }

  // .gates/ ベースのゲート完了状況チェック（警告のみ）
  const expectedGates = ['gate-5-1', 'gate-5-2', 'gate-5-3', 'gate-5-4', 'gate-5-5', 'gate-5-6', 'gate-5-7', 'gate-5-8'];
  let completedGates = 0;
  if (existsSync(gatesDir)) {
    for (const g of expectedGates) {
      if (existsSync(join(gatesDir, `${g}.json`))) completedGates++;
    }
    if (completedGates < expectedGates.length) {
      const missing = expectedGates.filter(g => !existsSync(join(gatesDir, `${g}.json`)));
      console.log(`  ⚠ 未完了ゲート: ${missing.join(', ')}`);
    }
  }

  // mandatory-screenshots の存在確認（警告のみ）
  const possibleScreenshotDirs = [
    join(outputPath, 'mandatory-screenshots'),
    join(outputPath, 'system-tests', 'evidence', 'mandatory-screenshots'),
    join(outputPath, '3_システムテスト', 'evidence', 'mandatory-screenshots'),
    join(outputPath, 'テスト結果', 'システムテスト', 'evidence', 'mandatory-screenshots'),
  ];

  let screenshotCount = 0;
  for (const dir of possibleScreenshotDirs) {
    if (existsSync(dir)) {
      const files = readdirSync(dir).filter(f => /\.(png|jpg|jpeg)$/i.test(f));
      screenshotCount = files.length;
      if (screenshotCount >= 3) {
        console.log(`  ✓ mandatory-screenshots: ${screenshotCount} 枚確認 (${dir})`);
        break;
      }
    }
  }

  if (screenshotCount === 0) {
    console.log('  ⚠ mandatory-screenshots が見つかりません（Playwright テスト未実行の可能性）');
  } else if (screenshotCount < 3) {
    console.log(`  ⚠ mandatory-screenshots が不足（${screenshotCount}/3 枚）`);
  }

  return {
    success: true,
    completedGates,
    totalGates: expectedGates.length,
    allGatesComplete: completedGates === expectedGates.length,
    testsPassed: passedTests,
    testsFailed: failedTests,
    testsSkipped: skippedTests,
    qualityGate,
    resultJson: resultJson || null,
  };
}

/**
 * NickQ-prototype の成果物証跡を確認
 */
function verifyNickqPrototype(outputPath, taskId) {
  const results = {
    specsCheck: { passed: false, details: {} },
    templatesCheck: { passed: false, details: {} },
    resultJsonCheck: { passed: false, details: {} },
  };

  // 1. specs/ ディレクトリの確認
  const specsDir = join(outputPath, 'specs');
  if (existsSync(specsDir)) {
    const screenListFile = join(specsDir, '画面一覧.json');
    if (existsSync(screenListFile)) {
      try {
        const screenList = JSON.parse(readFileSync(screenListFile, 'utf-8'));
        const screens = Array.isArray(screenList) ? screenList :
                       (screenList.screens || screenList.画面一覧 || []);
        results.specsCheck = {
          passed: screens.length > 0,
          details: { screenCount: screens.length, file: screenListFile }
        };
      } catch (e) {
        results.specsCheck = { passed: false, details: { error: '画面一覧.json の解析に失敗' } };
      }
    } else {
      results.specsCheck = { passed: false, details: { error: '画面一覧.json が見つかりません' } };
    }
  } else {
    results.specsCheck = { passed: false, details: { error: 'specs/ ディレクトリが見つかりません' } };
  }

  // 2. src/templates/ ディレクトリの確認
  const templatesDir = join(outputPath, 'src', 'templates');
  if (existsSync(templatesDir)) {
    const templateFiles = [];
    function scanTemplates(dir) {
      const entries = require('fs').readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          scanTemplates(join(dir, entry.name));
        } else if (entry.name.endsWith('Template.tsx') || entry.name.endsWith('Template.jsx')) {
          templateFiles.push(entry.name);
        }
      }
    }
    try {
      scanTemplates(templatesDir);
      results.templatesCheck = {
        passed: templateFiles.length > 0,
        details: { templateCount: templateFiles.length, templates: templateFiles.slice(0, 10) }
      };
    } catch (e) {
      results.templatesCheck = { passed: false, details: { error: 'Templates スキャンに失敗' } };
    }
  } else {
    results.templatesCheck = { passed: false, details: { error: 'src/templates/ ディレクトリが見つかりません' } };
  }

  // 3. 結果JSONの確認（新方式を先に試し、なければレガシー方式にフォールバック）
  const newResultFile = join(outputPath, '.tasks', taskId, 'result.json');
  const legacyResultFile = join(outputPath, '.task-results', `${taskId}.json`);
  const resultFile = existsSync(newResultFile) ? newResultFile : legacyResultFile;
  if (existsSync(resultFile)) {
    try {
      const result = JSON.parse(readFileSync(resultFile, 'utf-8'));
      results.resultJsonCheck = {
        passed: result.status === 'completed',
        details: {
          status: result.status,
          artifactCount: (result.artifacts || []).length,
          missingCount: (result.missingArtifacts || []).length,
          errors: result.errors || [],
          verification: result.verification || null
        }
      };
    } catch (e) {
      results.resultJsonCheck = { passed: false, details: { error: '結果JSON の解析に失敗' } };
    }
  } else {
    results.resultJsonCheck = { passed: false, details: { error: `${resultFile} が見つかりません` } };
  }

  // 総合判定
  const allPassed = results.specsCheck.passed &&
                   results.templatesCheck.passed &&
                   results.resultJsonCheck.passed;

  if (!allPassed) {
    const errors = [];
    if (!results.specsCheck.passed) errors.push(`specs: ${results.specsCheck.details.error || 'NG'}`);
    if (!results.templatesCheck.passed) errors.push(`templates: ${results.templatesCheck.details.error || 'NG'}`);
    if (!results.resultJsonCheck.passed) errors.push(`result: ${results.resultJsonCheck.details.error || results.resultJsonCheck.details.status}`);

    return {
      success: false,
      error: errors.join('; '),
      details: results
    };
  }

  // 画面数とTemplate数の一致確認
  const screenCount = results.specsCheck.details.screenCount;
  const templateCount = results.templatesCheck.details.templateCount;
  const countMatch = screenCount === templateCount;

  return {
    success: true,
    screenCount,
    templateCount,
    countMatch,
    artifactCount: results.resultJsonCheck.details.artifactCount,
    status: results.resultJsonCheck.details.status,
    details: results
  };
}

/**
 * フレームワーク別の開発証跡確認
 */
function verifyDevEvidence(framework, outputPath, taskId) {
  const fw = framework.toLowerCase();
  switch (fw) {
    case 'nickq-dev':
      return verifyNickqDevEvidence(outputPath);
    case 'nickq-prototype':
      return verifyNickqPrototype(outputPath, taskId);
    default:
      return {
        success: false,
        error: `未対応のフレームワーク: ${framework}`,
      };
  }
}

function main() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error('');
    console.error('Usage: node external-fw-complete.js <task-id>');
    console.error('');
    console.error('Example:');
    console.error('  node external-fw-complete.js Task-DEV-001');
    console.error('');
    process.exit(1);
  }

  const noCopy = args.includes('--no-copy');
  const filteredArgs = args.filter(a => a !== '--no-copy');
  const [taskId] = filteredArgs;

  // v7: E-17 — ロック取得
  const releaseLock = acquireLock(STATE_FILE);
  let state;
  try {
    state = loadState();
  } catch (e) {
    releaseLock();
    throw e;
  }

  // アクティブな連携を検索
  const linkIndex = state.activeLinks.findIndex(l => l.taskId === taskId);
  if (linkIndex === -1) {
    console.error('');
    console.error(`❌ Task ${taskId} のアクティブな外部FW連携が見つかりません`);
    console.error('');
    console.error('   アクティブな連携:');
    if (state.activeLinks.length === 0) {
      console.error('     (なし)');
    } else {
      for (const link of state.activeLinks) {
        console.error(`     - ${link.taskId} (${link.framework})`);
      }
    }
    console.error('');
    process.exit(1);
  }

  const link = state.activeLinks[linkIndex];

  console.log('');
  console.log('════════════════════════════════════════════════════════════');
  console.log('  外部フレームワーク 開発証跡を確認中...');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Task ID:    ${link.taskId}`);
  console.log(`  Framework:  ${link.framework}`);
  console.log(`  Output:     ${link.outputPath}`);
  if (link.frameworkProjectPath) {
    console.log(`  NickQ-dev:  ${link.frameworkProjectPath}`);
  }
  console.log('');

  // 開発証跡を確認
  // v18: frameworkProjectPath が存在する場合はそちらで検証（パス不一致修正）
  const verificationPath = link.frameworkProjectPath || link.outputPath;
  const verification = verifyDevEvidence(link.framework, verificationPath, link.taskId);

  if (!verification.success) {
    console.error('────────────────────────────────────────────────────────────');
    console.error('  ❌ 開発証跡の確認に失敗しました');
    console.error('────────────────────────────────────────────────────────────');
    console.error('');
    console.error(`  エラー: ${verification.error}`);
    if (verification.resultJson) {
      console.error(`  Result JSON status: ${verification.resultJson.status}`);
    }
    if (verification.gate58Result) {
      console.error('  Gate 5-8:', JSON.stringify(verification.gate58Result));
    }
    if (verification.testResults) {
      console.error('  Test Results:', JSON.stringify(verification.testResults));
    }
    console.error('');
    console.error('  外部FWで開発を完了させてから再実行してください。');
    console.error('════════════════════════════════════════════════════════════');
    console.error('');
    process.exit(1);
  }

  // v18: 成果物自動コピー
  let artifactCopy = null;
  if (!noCopy && link.frameworkProjectPath) {
    console.log('');
    console.log('────────────────────────────────────────────────────────────');
    console.log('  成果物を自動コピー中...');
    console.log('────────────────────────────────────────────────────────────');
    console.log('');

    if (!existsSync(link.frameworkProjectPath)) {
      console.error(`  ⚠ NickQ-dev プロジェクトパスが存在しません: ${link.frameworkProjectPath}`);
      console.error('  手動コピーが必要です。SKILL.md Step 5-4 の手順を参照してください。');
    } else {
      try {
        const copySummary = copyArtifacts(link.frameworkProjectPath, link.outputPath);
        artifactCopy = {
          totalFiles: copySummary.totalFiles,
          errors: copySummary.errors,
          copiedAt: new Date().toISOString(),
        };

        console.log(`  コピー完了: ${copySummary.totalFiles} ファイル`);
        for (const m of copySummary.mappings) {
          if (m.skipped) {
            console.log(`    - ${m.src} → (スキップ: 存在しない)`);
          } else if (m.error) {
            console.log(`    ✗ ${m.src} → ${m.dest}: ${m.error}`);
          } else {
            console.log(`    ✓ ${m.src} → ${m.dest}: ${m.files} ファイル`);
          }
        }

        if (copySummary.errors.length > 0) {
          console.log('');
          console.error(`  ⚠ コピーエラー: ${copySummary.errors.length} 件`);
          copySummary.errors.forEach(e => console.error(`    - ${e}`));
        }
      } catch (e) {
        console.error(`  ✗ 成果物コピーに失敗: ${e.message}`);
        console.error('  手動コピーが必要です。SKILL.md Step 5-4 の手順を参照してください。');
        artifactCopy = {
          totalFiles: 0,
          errors: [e.message],
          copiedAt: new Date().toISOString(),
        };
      }
    }
    console.log('');
  } else if (!noCopy && !link.frameworkProjectPath) {
    console.log('');
    console.log('  ⚠ frameworkProjectPath が state にありません（旧バージョンで起動された連携）');
    console.log('  自動コピーはスキップされます。手動コピーが必要です。');
    console.log('  SKILL.md Step 5-4 の手順を参照してください。');
    console.log('');
  } else if (noCopy) {
    console.log('');
    console.log('  --no-copy: 成果物コピーをスキップしました。');
    console.log('');
  }

  // 連携を完了状態に更新
  link.status = 'verified';
  link.completedAt = new Date().toISOString();
  link.devVerification = {
    allGatesComplete: verification.allGatesComplete || false,
    completedGates: verification.completedGates,
    totalGates: verification.totalGates,
    testsPassed: verification.testsPassed,
    testsFailed: verification.testsFailed,
    testsSkipped: verification.testsSkipped,
    qualityGate: verification.qualityGate || null,
    // NickQ-prototype 用
    screenCount: verification.screenCount,
    templateCount: verification.templateCount,
    artifactCount: verification.artifactCount,
    verifiedAt: new Date().toISOString(),
  };

  // v18: コピー結果を記録
  if (artifactCopy) {
    link.artifactCopy = artifactCopy;
  }

  // activeLinks から completedLinks に移動
  state.activeLinks.splice(linkIndex, 1);
  state.completedLinks.push(link);

  saveState(state);
  releaseLock(); // v7: E-17 — ロック解放

  console.log('────────────────────────────────────────────────────────────');
  console.log('  ✓ 証跡を確認しました');
  console.log('────────────────────────────────────────────────────────────');
  console.log('');

  // フレームワーク別の表示
  const fwLower = link.framework.toLowerCase();
  if (fwLower === 'nickq-dev') {
    console.log(`  Gates:   ${verification.completedGates}/${verification.totalGates} completed`);
    console.log(`  Tests:   ${verification.testsPassed} passed, ${verification.testsSkipped} skipped`);
    if (verification.qualityGate) {
      const qg = verification.qualityGate;
      console.log(`  Quality: ${qg.passed ? '✓ PASSED' : '❌ FAILED'}`);
      if (qg.metrics?.coverage) {
        console.log(`  Coverage: lines=${qg.metrics.coverage.lines}%, branches=${qg.metrics.coverage.branches}%`);
      }
      if (qg.metrics?.mockViolations != null) {
        console.log(`  Mocks:   ${qg.metrics.mockViolations} violations`);
      }
    }
  } else if (fwLower === 'nickq-prototype') {
    console.log(`  Screens:    ${verification.screenCount} defined`);
    console.log(`  Templates:  ${verification.templateCount} created`);
    console.log(`  Match:      ${verification.countMatch ? '✓' : '✗'} (screen count = template count)`);
    console.log(`  Artifacts:  ${verification.artifactCount} files`);
    console.log(`  Status:     ${verification.status}`);
  }

  console.log('');
  console.log('  Status: verified');
  console.log('');
  console.log('────────────────────────────────────────────────────────────');
  if (artifactCopy && artifactCopy.totalFiles > 0) {
    console.log(`  成果物が自動コピーされました（${artifactCopy.totalFiles} ファイル）。`);
  } else if (noCopy) {
    console.log('  成果物コピーはスキップされました（--no-copy）。');
    console.log('  手動コピーが必要です。SKILL.md Step 5-4 の手順を参照してください。');
  } else {
    console.log('  deliverables/ への成果物コピーが許可されました。');
    console.log('  手動コピーが必要です。SKILL.md Step 5-4 の手順を参照してください。');
  }
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
}

main();
