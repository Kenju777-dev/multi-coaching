/**
 * mesh work - 簡易タスク管理（SKILL.md 互換）
 *
 * Usage:
 *   mesh work                        # 現在の作業状態表示
 *   mesh work --tests "tests/..."    # 作業開始（テストパターン指定）
 *   mesh work --tests "..." --with-review  # レビュー付き作業（v2）
 *   mesh work --done                 # 作業完了
 *   mesh work --done --allow-red     # RED でも完了（テストフェーズ用）
 *   mesh work --abort                # 作業中止
 *   mesh work --status               # 進捗履歴
 */

import { Command } from 'commander';
import {
  loadState,
  getCurrentPhase,
  getCurrentTask,
  addTask,
  startTask,
  completeTask,
  abortTask,
  resetTask,
  getTddStepDisplayName,
} from '../core/state.js';
import { runTests, formatTestResult } from '../core/test-runner.js';
import {
  startReview,
  formatReviewStatus,
} from '../core/review.js';

export function createWorkCommand(): Command {
  const command = new Command('work')
    .description('Quick task management (simplified)')
    .option('--tests <patterns...>', 'Start work with test patterns')
    .option('--task <name>', 'Start work for an existing task (from plan)')
    .option('--ad-hoc', 'Allow creating ad-hoc task even if plan tasks exist')
    .option('--with-review', 'Enable test-writer-fe/be → reviewer loop (v2)')
    .option('--done', 'Complete current work (runs tests)')
    .option('--abort', 'Abort current work')
    .option('--reset <task>', 'Reset a task to pending state')
    .option('--status', 'Show work history')
    .option('--allow-red', 'Allow failing tests (for test phase)')
    .option('--json', 'Output as JSON')
    .action(async (options) => {
      try {
        if (options.reset) {
          handleReset(options.reset, options);
        } else if ((options.tests && options.tests.length > 0) || options.task) {
          handleStart(options.tests, options);
        } else if (options.done) {
          handleDone(options);
        } else if (options.abort) {
          handleAbort(options);
        } else if (options.status) {
          handleStatus(options);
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
 * 作業開始
 */
function handleStart(
  testPatterns: string[] | undefined,
  options: { task?: string; adHoc?: boolean; withReview?: boolean; json?: boolean }
): void {
  const state = loadState();
  if (!state?.currentPhase) {
    console.error('❌ No active phase. Start a phase first with: mesh phase --start <name>');
    process.exit(1);
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  const phaseTasks = phase?.tasks ?? [];
  const hasPlannedTasks = phaseTasks.length > 0;

  let taskName = options.task ?? '';
  let existingTask = options.task
    ? phaseTasks.find((t) => t.name === options.task)
    : undefined;

  if (!taskName) {
    if (hasPlannedTasks && !options.adHoc) {
      console.error('❌ Planned tasks exist. Use --task <name> or allow ad-hoc with --ad-hoc.');
      process.exit(1);
    }
    // テストパターンからタスク名を生成
    taskName = generateTaskName(testPatterns ?? []);
  } else if (!existingTask && hasPlannedTasks && !options.adHoc) {
    console.error(`❌ Task "${taskName}" not found in plan.`);
    console.error('   Use an existing task name or allow ad-hoc with --ad-hoc.');
    process.exit(1);
  }

  let task;
  if (existingTask) {
    const tests = testPatterns && testPatterns.length > 0 ? testPatterns : existingTask.tests;
    if (!tests || tests.length === 0) {
      console.error(`❌ No tests defined for task "${taskName}".`);
      console.error('   Provide tests with: mesh work --task "<name>" --tests "tests/..."');
      process.exit(1);
    }
    task = startTask(taskName, { tests });
  } else {
    if (!testPatterns || testPatterns.length === 0) {
      console.error('❌ No tests provided for new task.');
      console.error('   Start work with: mesh work --tests "tests/..."');
      process.exit(1);
    }
    // タスクを追加して開始
    addTask(state.currentPhase, taskName);
    const tests = testPatterns ?? [];
    task = startTask(taskName, {
      tests,
    });
  }

  // --with-review オプションがあればレビュー状態を初期化
  const testsList = task.tests ?? [];

  if (options.withReview && !task.review) {
    const review = startReview('test', testsList.join(', '));
    task.review = review;
  }

  if (options.json) {
    console.log(JSON.stringify({
      status: 'started',
      task,
      withReview: options.withReview || false,
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  Work Started: ${task.name}`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Phase: ${state.currentPhase}`);
    console.log(`  TDD Step: ${getTddStepDisplayName(task.tddStep!)}`);

    if (options.withReview) {
      console.log('  Review Mode: Enabled (test-writer-fe/be → reviewer loop)');
    }

    console.log('');
    console.log('  🧪 Tests:');
    for (const t of testsList) {
      console.log(`     - ${t}`);
    }
    console.log('');
    console.log('───────────────────────────────────────────────────────────');

    if (options.withReview) {
      console.log('  Workflow:');
      console.log('    1. Task (test-writer-fe) creates FE tests (tests/web/)');
      console.log('    2. Task (test-writer-be) creates BE tests (tests/api/)');
      console.log('    3. Task (test-reviewer-fe/be) reviews');
      console.log('    4. If FAIL → fix → re-review');
      console.log('    5. If PASS → mesh review test --pass');
      console.log('    6. Then → mesh tdd --step implement');
      console.log('');
    }

    console.log('  Complete: mesh work --done');
    console.log('  Abort: mesh work --abort');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * タスク名を生成
 */
function generateTaskName(testPatterns: string[]): string {
  // テストパターンからタスク名を推測
  const pattern = testPatterns[0];

  if (!pattern) {
    return `work-${Date.now()}`;
  }

  // tests/api/users.test.ts → users-api
  // tests/web/components/Button.test.tsx → Button-component
  const match = pattern.match(/tests\/([^/]+)\/(.+?)\.test\.[tj]sx?$/);
  if (match) {
    const type = match[1];
    const name = match[2];
    if (type && name) {
      const baseName = name.split('/').pop() || name;
      return `${baseName}-${type}`;
    }
  }

  // フォールバック: タイムスタンプ
  return `work-${Date.now()}`;
}

/**
 * 作業完了
 */
function handleDone(options: { allowRed?: boolean; json?: boolean }): void {
  const task = getCurrentTask();
  if (!task) {
    console.error('❌ No active work. Start with: mesh work --tests "tests/..."');
    process.exit(1);
  }

  if (task.review && task.review.status !== 'passed') {
    console.error('❌ Test review not passed. Complete review before finishing work.');
    console.error('   Run: mesh review test --pass');
    process.exit(1);
  }

  // テストが定義されていない場合は完了を拒否
  if (!task.tests || task.tests.length === 0) {
    console.error('❌ No tests defined for this work.');
    console.error('   TDD requires tests. Start work with:');
    console.error('   mesh work --tests "tests/..."');
    process.exit(1);
  }

  // テスト実行
  console.log('🧪 Running tests...\n');

  const result = runTests(task.tests);
  const testResult = formatTestResult(result);

  if (!result.success) {
    console.log(result.output);
    console.log('');

    if (!options.allowRed) {
      console.error('❌ Tests failed. Cannot complete work.');
      console.error('   Fix failing tests, or use --allow-red for test phase.');
      process.exit(1);
    } else {
      console.warn('⚠️  Tests failed (RED) - allowed with --allow-red');
    }
  }

  // 完了時のサブステップを決定
  const completedSubStep = task.tddStep === 'refactor' ? 'refactor.verified' as const : 'implement.green_verified' as const;
  const completed = completeTask(testResult, completedSubStep);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'completed',
      task: completed,
      testResult,
      completedSubStep,
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  ✓ Work Complete: ${completed.name}`);
    console.log(`    Tests: ${testResult}`);
    console.log(`    Status: ${completedSubStep}`);
    if (completedSubStep === 'implement.green_verified') {
      console.log('');
      console.log('  Optional: Refactor with');
      console.log(`    mesh refactor --task "${completed.name}"`);
    }
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * 作業中止
 */
function handleAbort(options: { json?: boolean }): void {
  const task = getCurrentTask();
  if (!task) {
    console.error('❌ No active work to abort.');
    process.exit(1);
  }

  abortTask();

  if (options.json) {
    console.log(JSON.stringify({ status: 'aborted', task: task.name }, null, 2));
  } else {
    console.log(`✓ Work aborted: ${task.name}`);
  }
}

/**
 * タスクリセット
 */
function handleReset(taskName: string, options: { json?: boolean }): void {
  const state = loadState();
  if (!state?.currentPhase) {
    console.error('❌ No active phase. Start a phase first with: mesh phase --start <name>');
    process.exit(1);
  }

  const task = resetTask(state.currentPhase, taskName);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'reset',
      phase: state.currentPhase,
      task: task.name,
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  ✓ Task Reset: ${task.name}`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Phase: ${state.currentPhase}`);
    console.log('  Status: pending');
    console.log('  TDD Step: (cleared)');
    console.log('  Review: (cleared)');
    console.log('');
    console.log('  Restart with:');
    console.log(`    mesh work --task "${task.name}"`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * 進捗履歴表示
 */
function handleStatus(options: { json?: boolean }): void {
  const state = loadState();

  if (!state) {
    console.log('No state found.');
    return;
  }

  if (options.json) {
    console.log(JSON.stringify({
      currentPhase: state.currentPhase,
      currentTask: state.currentTask,
      phases: state.phases.map((p) => ({
        name: p.name,
        status: p.status,
        tasks: p.tasks.map((t) => ({
          name: t.name,
          status: t.status,
          testResult: t.testResult,
        })),
      })),
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                    Work History                            ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  for (const phase of state.phases) {
    const phaseIcon = phase.status === 'done' ? '✓' : phase.status === 'in_progress' ? '●' : '○';
    console.log(`  ${phaseIcon} Phase: ${phase.name}`);

    if (phase.tasks.length > 0) {
      for (const task of phase.tasks) {
        const taskIcon = task.status === 'done' ? '✓' : task.status === 'in_progress' ? '▶' : '○';
        const result = task.testResult ? ` (${task.testResult})` : '';
        console.log(`      ${taskIcon} ${task.name}${result}`);
      }
    }
    console.log('');
  }

  if (state.currentPhase) {
    console.log('───────────────────────────────────────────────────────────');
    console.log(`  Current Phase: ${state.currentPhase}`);
    if (state.currentTask) {
      console.log(`  Current Work: ${state.currentTask}`);
    }
  }

  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

/**
 * 現在の作業状態表示
 */
function handleShow(options: { json?: boolean }): void {
  const task = getCurrentTask();
  const phase = getCurrentPhase();

  if (!task) {
    if (options.json) {
      console.log(JSON.stringify({
        status: 'no_active_work',
        phase: phase?.name,
      }, null, 2));
    } else {
      console.log('');
      if (phase) {
        console.log(`Phase: ${phase.name}`);
        console.log('No active work.');
        console.log('');
        console.log('Start with:');
        console.log('  mesh work --tests "tests/..."');
      } else {
        console.log('No active phase or work.');
        console.log('');
        console.log('Start with:');
        console.log('  mesh phase --start <name>');
      }
      console.log('');
    }
    return;
  }

  if (options.json) {
    console.log(JSON.stringify({
      status: 'active',
      phase: phase?.name,
      task,
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`  Current Work: ${task.name}`);
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Phase: ${phase?.name}`);
  console.log(`  Status: ${task.status}`);
  if (task.tddStep) {
    console.log(`  TDD Step: ${getTddStepDisplayName(task.tddStep)}`);
  }
  console.log('');

  if (task.tests && task.tests.length > 0) {
    console.log('  🧪 Tests:');
    for (const t of task.tests) {
      console.log(`     - ${t}`);
    }
    console.log('');
  }

  // レビュー状態を表示
  if (task.review) {
    console.log('  📋 Review:');
    console.log(formatReviewStatus(task.review).split('\n').map(line => `     ${line}`).join('\n'));
    console.log('');
  }

  console.log('───────────────────────────────────────────────────────────');
  console.log('  Complete: mesh work --done');
  console.log('  Abort: mesh work --abort');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}
