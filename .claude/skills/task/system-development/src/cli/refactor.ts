/**
 * mesh refactor - リファクタリング管理
 *
 * Usage:
 *   mesh refactor --task <name>     # 完了済みタスクのリファクタリング開始
 *   mesh refactor --done            # リファクタリング完了（GREEN維持確認）
 *   mesh refactor                   # 現在のリファクタリング状態表示
 */

import { Command } from 'commander';
import {
  getCurrentTask,
  getCurrentPhase,
  reopenTaskForRefactor,
  completeTask,
  getTddStepDisplayName,
} from '../core/state.js';
import { runTests, formatTestResult } from '../core/test-runner.js';

export function createRefactorCommand(): Command {
  const command = new Command('refactor')
    .description('Refactoring management (optional after GREEN)')
    .option('--task <name>', 'Start refactoring a completed task')
    .option('--done', 'Complete refactoring (verify GREEN is maintained)')
    .option('--json', 'Output as JSON')
    .action((options) => {
      try {
        if (options.task) {
          handleStart(options.task, options);
        } else if (options.done) {
          handleDone(options);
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
 * リファクタリング開始
 */
function handleStart(taskName: string, options: { json?: boolean }): void {
  const task = reopenTaskForRefactor(taskName);
  const phase = getCurrentPhase();

  if (options.json) {
    console.log(JSON.stringify({
      status: 'started',
      task,
      phase: phase?.name,
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  Refactoring Started: ${task.name}`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Phase: ${phase?.name}`);
    console.log(`  TDD Step: ${getTddStepDisplayName(task.tddStep!)}`);
    console.log('');
    console.log('  🔧 Refactoring Guidelines:');
    console.log('     - Keep tests GREEN');
    console.log('     - Improve code structure without changing behavior');
    console.log('     - Run tests frequently during refactoring');
    console.log('');
    console.log('───────────────────────────────────────────────────────────');
    console.log('  Complete: mesh refactor --done');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * リファクタリング完了
 */
function handleDone(options: { json?: boolean }): void {
  const task = getCurrentTask();
  if (!task) {
    console.error('❌ No active refactoring. Start with: mesh refactor --task <name>');
    process.exit(1);
  }

  if (task.tddStep !== 'refactor') {
    console.error('❌ Not in refactoring phase. Current step:', task.tddStep);
    process.exit(1);
  }

  // テストが定義されていない場合は完了を拒否
  if (!task.tests || task.tests.length === 0) {
    console.error('❌ No tests defined for this task.');
    console.error('   Cannot verify GREEN is maintained without tests.');
    process.exit(1);
  }

  // テスト実行
  console.log('🧪 Verifying GREEN is maintained...\n');

  const result = runTests(task.tests);
  const testResult = formatTestResult(result);

  if (!result.success) {
    console.log(result.output);
    console.log('');
    console.error('❌ Tests failed. Refactoring broke the code!');
    console.error('   Fix the failing tests before completing refactoring.');
    process.exit(1);
  }

  const completed = completeTask(testResult, 'refactor.verified');

  if (options.json) {
    console.log(JSON.stringify({
      status: 'completed',
      task: completed,
      testResult,
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  ✓ Refactoring Complete: ${completed.name}`);
    console.log(`    Tests: ${testResult}`);
    console.log(`    Status: refactor.verified`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * 現在の状態表示
 */
function handleShow(options: { json?: boolean }): void {
  const task = getCurrentTask();
  const phase = getCurrentPhase();

  // リファクタ可能なタスクを探す
  const refactorableTasks = phase?.tasks.filter(
    (t) => t.status === 'done' && t.completedSubStep === 'implement.green_verified'
  ) ?? [];

  if (options.json) {
    console.log(JSON.stringify({
      currentRefactoring: task?.tddStep === 'refactor' ? task : null,
      refactorableTasks: refactorableTasks.map((t) => t.name),
      phase: phase?.name,
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                    Refactoring Status                      ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  if (task?.tddStep === 'refactor') {
    console.log(`  Active Refactoring: ${task.name}`);
    console.log('');
    console.log('  Complete: mesh refactor --done');
  } else if (refactorableTasks.length > 0) {
    console.log('  Tasks available for refactoring:');
    console.log('');
    refactorableTasks.forEach((t, i) => {
      console.log(`    ${i + 1}. ${t.name}`);
    });
    console.log('');
    console.log('  Start refactoring:');
    console.log(`    mesh refactor --task "${refactorableTasks[0]?.name}"`);
  } else {
    console.log('  No tasks available for refactoring.');
    console.log('  (Tasks must be completed with implement.green_verified)');
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}
