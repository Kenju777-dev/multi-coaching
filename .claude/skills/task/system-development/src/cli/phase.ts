/**
 * mesh phase - Phase 管理（本来の意味）
 *
 * Usage:
 *   mesh phase                        # 現在の Phase 表示
 *   mesh phase --list                 # Phase 一覧
 *   mesh phase --start <name>         # Phase 開始
 *   mesh phase --done                 # Phase 完了（回帰テスト実行）
 *   mesh phase --add <name>           # Phase 追加
 */

import { Command } from 'commander';
import { glob } from 'glob';
import {
  loadState,
  saveState,
  getCurrentPhase,
  addPhase,
  startPhase,
  completePhase,
  resetPhase,
  getCompletedPhasesTestPatterns,
} from '../core/state.js';
import {
  savePhasePlan,
  generatePhasePlanTemplate,
} from '../core/plan.js';
import { runTests } from '../core/test-runner.js';
import { assertCanStartPhase } from '../core/spec.js';
import { listSkippedTests, listNeedsUpdateTests, listDeferredTests, getDeferredTestsForPhase } from '../core/test-todos.js';

export function createPhaseCommand(): Command {
  const command = new Command('phase')
    .description('Phase management')
    .option('--list', 'List all phases')
    .option('--start <name>', 'Start a phase')
    .option('--done', 'Complete current phase (runs regression tests)')
    .option('--skip-code-review', 'Skip code review check (not recommended)')
    .option('--complete-code-review', 'Mark code review as passed')
    .option('--allow-skipped', 'Allow skipped tests during phase completion')
    .option('--allow-needs-update', 'Allow tests needing update during phase completion')
    .option('--allow-test-todos', 'Allow skipped/needs-update tests during phase completion')
    .option('--allow-missing-plan', 'Allow starting phase without a synced phase plan')
    .option('--add <name>', 'Add a new phase')
    .option('--reset <name>', 'Reset a phase (all tasks to pending)')
    .option('-d, --description <desc>', 'Phase description (for --add)')
    .option('--json', 'Output as JSON')
    .action(async (options) => {
      try {
        if (options.list) {
          handleList(options);
        } else if (options.reset) {
          handleReset(options.reset, options);
        } else if (options.start) {
          handleStart(options.start, options);
        } else if (options.completeCodeReview) {
          handleCompleteCodeReview(options);
        } else if (options.done) {
          await handleDone(options);
        } else if (options.add) {
          handleAdd(options.add, options);
        } else {
          handleShow(options);
        }
      } catch (error) {
        console.error('❌', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  return command;
}

/**
 * Phase 追加
 */
function handleAdd(name: string, options: { description?: string; json?: boolean }): void {
  const description = options.description ?? '';
  const phase = addPhase(name, description);

  // Phase Plan テンプレート生成
  const planTemplate = generatePhasePlanTemplate(name, description, []);
  savePhasePlan(name, planTemplate);

  if (options.json) {
    console.log(JSON.stringify({ status: 'added', phase }, null, 2));
  } else {
    console.log(`✓ Phase "${name}" added.`);
    console.log(`  Plan: .mesh/phases/${name}/plan.md`);
  }
}

/**
 * Phase 開始
 */
function handleStart(name: string, options: { allowMissingPlan?: boolean; json?: boolean }): void {
  // ブロック条件: 該当フェーズの関連仕様書が reviewed でないと開始不可
  assertCanStartPhase(name);

  const state = loadState();
  const phaseRecord = state?.phases.find((p) => p.name === name);
  if (
    phaseRecord?.planStatus &&
    phaseRecord.planStatus !== 'synced' &&
    phaseRecord.planStatus !== 'reviewed' &&
    !options.allowMissingPlan
  ) {
    console.error(`❌ Phase "${name}" plan is not ready (status: ${phaseRecord.planStatus}).`);
    console.error('   Run: mesh plan --sync');
    console.error('   Or bypass with: mesh phase --start <name> --allow-missing-plan');
    process.exit(1);
  }

  const phase = startPhase(name);

  // このフェーズでGREENにすべきdeferredテストをチェック
  const deferredForThisPhase = getDeferredTestsForPhase(name);

  if (options.json) {
    console.log(JSON.stringify({ status: 'started', phase, deferredTests: deferredForThisPhase }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  Phase: ${phase.name} - Started`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');

    // deferred テストの警告
    if (deferredForThisPhase.length > 0) {
      console.log('  ⚠️  DEFERRED TESTS - Must be GREEN in this phase:');
      console.log('');
      for (const t of deferredForThisPhase) {
        console.log(`     ${t.file}`);
        console.log(`       "${t.test}"`);
        console.log(`       Reason: ${t.reason}`);
        console.log('');
      }
      console.log('  Run: mesh test undefer <file> <test> when GREEN');
      console.log('');
      console.log('───────────────────────────────────────────────────────────');
      console.log('');
    }

    if (phase.description) {
      console.log(`  ${phase.description}`);
      console.log('');
    }
    console.log(`  Started: ${phase.startedAt}`);
    console.log('');

    // Task 一覧
    if (phase.tasks.length > 0) {
      console.log('  Tasks:');
      for (const task of phase.tasks) {
        const icon = task.status === 'done' ? '✓' : '○';
        console.log(`    ${icon} ${task.name}`);
      }
      console.log('');
    } else {
      console.log('  No tasks yet.');
      console.log('  Start work with: mesh work --tests "tests/..."');
      console.log('');
    }

    console.log('───────────────────────────────────────────────────────────');
    console.log('  Next: mesh work --tests "tests/..."');
    console.log('  Complete: mesh phase --done');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * Phase 完了（回帰テスト実行）
 */
async function handleDone(options: {
  skipCodeReview?: boolean;
  allowSkipped?: boolean;
  allowNeedsUpdate?: boolean;
  allowTestTodos?: boolean;
  json?: boolean;
}): Promise<void> {
  const state = loadState();
  if (!state?.currentPhase) {
    console.error('❌ No active phase.');
    process.exit(1);
  }

  const currentPhase = getCurrentPhase();
  if (!currentPhase) {
    console.error('❌ Current phase not found.');
    process.exit(1);
  }

  // 未完了 Task チェック
  const incompleteTasks = currentPhase.tasks.filter((t) => t.status !== 'done');
  if (incompleteTasks.length > 0) {
    console.error('❌ Cannot complete phase. Incomplete tasks:');
    for (const task of incompleteTasks) {
      console.error(`   - ${task.name}`);
    }
    process.exit(1);
  }

  // Code Review チェック（v2）
  if (!options.skipCodeReview) {
    if (!currentPhase.codeReview || currentPhase.codeReview.status !== 'passed') {
      const phaseIndex = state.phases.findIndex((p) => p.name === currentPhase.name);
      if (phaseIndex >= 0) {
        state.phases[phaseIndex] = {
          ...currentPhase,
          workflowStatus: 'review_required',
        };
        state.updatedAt = new Date().toISOString();
        saveState(state);
      }
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('              Code Review Required                          ');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
      console.log('  All tasks are complete. Code review is required before');
      console.log('  completing this phase.');
      console.log('');
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Instructions:');
      console.log('    1. Use Task (code-reviewer) to review the code');
      console.log('    2. If FAIL → Fix issues → Re-review');
      console.log('    3. If PASS → mesh phase --complete-code-review');
      console.log('    4. Then → mesh phase --done');
      console.log('');
      console.log('  Or skip code review (not recommended):');
      console.log('    mesh phase --done --skip-code-review');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
      return;
    }
  }

  // Test TODO チェック（スキップ/要修正）
  const allowSkipped = options.allowSkipped || options.allowTestTodos;
  const allowNeedsUpdate = options.allowNeedsUpdate || options.allowTestTodos;
  const skippedTests = listSkippedTests();
  const needsUpdateTests = listNeedsUpdateTests();

  if (skippedTests.length > 0 && !allowSkipped) {
    console.error('❌ Skipped tests exist. Resolve or allow before completing phase.');
    for (const t of skippedTests) {
      console.error(`   - ${t.file}: "${t.test}" (${t.reason})`);
    }
    console.error('   Allow with: mesh phase --done --allow-skipped');
    process.exit(1);
  }

  if (needsUpdateTests.length > 0 && !allowNeedsUpdate) {
    console.error('❌ Tests needing update exist. Resolve or allow before completing phase.');
    for (const t of needsUpdateTests) {
      console.error(`   - ${t.file}: "${t.test}" (${t.reason})`);
    }
    console.error('   Allow with: mesh phase --done --allow-needs-update');
    process.exit(1);
  }

  if (skippedTests.length > 0 && allowSkipped) {
    console.log('⚠️  Skipped tests (allowed):');
    for (const t of skippedTests) {
      console.log(`   - ${t.file}: "${t.test}" (${t.reason})`);
    }
    console.log('');
  }

  if (needsUpdateTests.length > 0 && allowNeedsUpdate) {
    console.log('⚠️  Tests needing update (allowed):');
    for (const t of needsUpdateTests) {
      console.log(`   - ${t.file}: "${t.test}" (${t.reason})`);
    }
    console.log('');
  }

  // Deferred テストの警告（ブロックしない）
  const deferredTests = listDeferredTests();
  if (deferredTests.length > 0) {
    console.log('⏳ Deferred tests (will be GREEN in later phases):');
    for (const t of deferredTests) {
      console.log(`   - ${t.file}: "${t.test}" → Phase: ${t.untilPhase}`);
    }
    console.log('');
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`  Phase: ${currentPhase.name} - Completing...`);
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  // 回帰テスト実行
  // 1. 現在 Phase の全テスト
  // 2. 過去の完了済み Phase の全テスト
  console.log('  Running regression tests...');
  console.log('');

  const currentPhaseTestPatterns: string[] = [];
  for (const task of currentPhase.tasks) {
    if (task.tests) {
      currentPhaseTestPatterns.push(...task.tests);
    }
  }

  const pastPhaseTestPatterns = getCompletedPhasesTestPatterns();
  const allTestPatterns = [...new Set([...currentPhaseTestPatterns, ...pastPhaseTestPatterns])];

  let testResults = { passed: 0, failed: 0, skipped: 0 };

  if (allTestPatterns.length === 0) {
    // テストファイルを glob で検索
    const testFiles = await glob(['tests/**/*.test.ts', 'tests/**/*.test.tsx', '**/*.spec.ts']);

    if (testFiles.length === 0) {
      console.log('  (No test files found)');
    } else {
      console.log(`  Running ${testFiles.length} test file(s)...`);
      console.log('');

      const result = runTests(testFiles);
      console.log(result.output);

      // 結果をパース（簡易版）
      testResults = {
        passed: result.passed,
        failed: result.failed,
        skipped: result.skipped,
      };

      if (!result.success) {
        console.error('');
        console.error('❌ Regression tests failed. Cannot complete phase.');
        process.exit(1);
      }
    }
  } else {
    console.log(`  Test patterns: ${allTestPatterns.length}`);
    console.log('');

    const result = runTests(allTestPatterns);
    console.log(result.output);

    testResults = {
      passed: result.passed,
      failed: result.failed,
      skipped: result.skipped,
    };

    if (!result.success) {
      console.error('');
      console.error('❌ Regression tests failed. Cannot complete phase.');
      process.exit(1);
    }
  }

  // Phase 完了
  const completed = completePhase(testResults);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'completed',
      phase: completed,
      testResults,
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`  ✓ Phase: ${completed.name} - Complete`);
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Completed: ${completed.completedAt}`);
  console.log(`  Tasks: ${completed.tasks.length} done`);
  console.log('');

  // 次の Phase を案内
  const stateAfter = loadState();
  const pendingPhases = stateAfter?.phases.filter((p) => p.status === 'pending') ?? [];

  if (pendingPhases.length > 0 && pendingPhases[0]) {
    console.log('───────────────────────────────────────────────────────────');
    console.log(`  Next: mesh phase --start ${pendingPhases[0].name}`);
  } else {
    console.log('───────────────────────────────────────────────────────────');
    console.log('  All phases complete! 🎉');
  }
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

/**
 * Phase 一覧表示
 */
function handleList(options: { json?: boolean }): void {
  const state = loadState();

  if (!state || state.phases.length === 0) {
    if (options.json) {
      console.log(JSON.stringify({ status: 'no_phases', phases: [] }, null, 2));
    } else {
      console.log('No phases defined.');
      console.log('');
      console.log('Initialize with:');
      console.log('  mesh plan --init');
    }
    return;
  }

  if (options.json) {
    console.log(JSON.stringify({
      status: 'ok',
      phases: state.phases,
      currentPhase: state.currentPhase,
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                        Phases                              ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  for (const phase of state.phases) {
    let icon = '○';
    if (phase.status === 'done') icon = '✓';
    if (phase.status === 'in_progress') icon = '▶';

    console.log(`  ${icon} ${phase.name}`);
    if (phase.description) {
      console.log(`    ${phase.description}`);
    }
    console.log(`    Status: ${phase.status}`);
    console.log(`    Tasks: ${phase.tasks.length} (${phase.tasks.filter((t) => t.status === 'done').length} done)`);
    console.log('');
  }

  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

/**
 * 現在の Phase 表示
 */
function handleShow(options: { json?: boolean }): void {
  const phase = getCurrentPhase();

  if (!phase) {
    if (options.json) {
      console.log(JSON.stringify({ status: 'no_active_phase' }, null, 2));
    } else {
      console.log('No active phase.');
      console.log('');
      console.log('Start with:');
      console.log('  mesh phase --start <name>');
      console.log('');
      console.log('Or list phases:');
      console.log('  mesh phase --list');
    }
    return;
  }

  if (options.json) {
    console.log(JSON.stringify({ status: 'active', phase }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`  Phase: ${phase.name}`);
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  if (phase.description) {
    console.log(`  ${phase.description}`);
    console.log('');
  }
  console.log(`  Started: ${phase.startedAt}`);
  console.log(`  Status: ${phase.status}`);
  console.log('');

  // Task 一覧
  const doneTasks = phase.tasks.filter((t) => t.status === 'done').length;
  const totalTasks = phase.tasks.length;

  console.log(`  Tasks: ${doneTasks}/${totalTasks} complete`);
  console.log('');

  for (const task of phase.tasks) {
    let icon = '○';
    if (task.status === 'done') icon = '✓';
    if (task.status === 'in_progress') icon = '▶';

    console.log(`    ${icon} ${task.name}`);
  }

  console.log('');
  console.log('───────────────────────────────────────────────────────────');
  console.log('  Next: mesh work --tests "tests/..."');
  console.log('  Complete phase: mesh phase --done');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

/**
 * Code Review 完了マーク（v2）
 */
function handleCompleteCodeReview(options: { json?: boolean }): void {
  const state = loadState();
  if (!state?.currentPhase) {
    console.error('❌ No active phase.');
    process.exit(1);
  }

  const currentPhase = getCurrentPhase();
  if (!currentPhase) {
    console.error('❌ Current phase not found.');
    process.exit(1);
  }

  // Code Review 状態を更新
  currentPhase.codeReview = {
    type: 'code',
    target: currentPhase.name,
    iteration: (currentPhase.codeReview?.iteration || 0) + 1,
    history: currentPhase.codeReview?.history || [],
    status: 'passed',
  };

  // 履歴に追加
  currentPhase.codeReview.history.push({
    number: currentPhase.codeReview.iteration,
    timestamp: new Date().toISOString(),
    criticalIssues: 0,
    warnings: 0,
    reviewer: 'code-reviewer',
    result: 'pass',
  });

  // 状態を保存
  const phaseIndex = state.phases.findIndex((p) => p.name === currentPhase.name);
  if (phaseIndex >= 0) {
    state.phases[phaseIndex] = currentPhase;
    state.updatedAt = new Date().toISOString();
  }

  saveState(state);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'code_review_passed',
      phase: currentPhase.name,
      codeReview: currentPhase.codeReview,
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('            Code Review Passed ✅                           ');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Phase: ${currentPhase.name}`);
    console.log(`  Iteration: ${currentPhase.codeReview.iteration}`);
    console.log('');
    console.log('───────────────────────────────────────────────────────────');
    console.log('  Next: mesh phase --done');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * Phase リセット（全タスクを pending に戻す）
 */
function handleReset(name: string, options: { json?: boolean }): void {
  const phase = resetPhase(name);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'reset',
      phase: phase.name,
      tasksReset: phase.tasks.length,
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  ✓ Phase Reset: ${phase.name}`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Status: pending`);
    console.log(`  Tasks reset: ${phase.tasks.length}`);
    console.log('');

    if (phase.tasks.length > 0) {
      console.log('  Tasks (all pending):');
      for (const task of phase.tasks) {
        console.log(`    ○ ${task.name}`);
      }
      console.log('');
    }

    console.log('───────────────────────────────────────────────────────────');
    console.log(`  Restart with: mesh phase --start ${phase.name}`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}
