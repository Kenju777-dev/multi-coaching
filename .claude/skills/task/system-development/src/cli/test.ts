/**
 * mesh test - テストTODO管理
 *
 * Usage:
 *   mesh test skip <file> <test> --reason "理由"
 *   mesh test update-needed <file> <test> --reason "理由"
 *   mesh test unskip <file> <test>
 *   mesh test list --skipped
 *   mesh test list --needs-update
 *   mesh test list --all
 */

import { Command } from 'commander';
import {
  addSkippedTest,
  addNeedsUpdateTest,
  addDeferredTest,
  removeSkippedTest,
  removeNeedsUpdateTest,
  removeDeferredTest,
  listSkippedTests,
  listNeedsUpdateTests,
  listDeferredTests,
  getDeferredTestsForPhase,
  listAllTestTodos,
  getTestTodoCounts,
} from '../core/test-todos.js';
import {
  getCurrentTask,
  loadState,
  getPhaseTasksByTddStep,
  setTaskTddStepDirect,
  setTaskReviewDirect,
  type TddSubStep,
} from '../core/state.js';

export function createTestCommand(): Command {
  const command = new Command('test')
    .description('Test TODO management');

  // skip サブコマンド
  command
    .command('skip <file> <testName>')
    .description('Mark a test as skipped (to implement later)')
    .requiredOption('-r, --reason <reason>', 'Reason for skipping')
    .option('--json', 'Output as JSON')
    .action((file, testName, options) => {
      const task = getCurrentTask();
      const tddStep = task?.tddStep;

      const entry = addSkippedTest(file, testName, options.reason, tddStep);

      if (options.json) {
        console.log(JSON.stringify({ status: 'added', entry }, null, 2));
      } else {
        console.log('');
        console.log('✓ Test marked as skipped');
        console.log('');
        console.log(`  File: ${entry.file}`);
        console.log(`  Test: "${entry.test}"`);
        console.log(`  Reason: ${entry.reason}`);
        if (entry.tddStep) {
          console.log(`  TDD Step: ${entry.tddStep}`);
        }
        console.log('');
        console.log('  Remember to add it.skip() in the test file:');
        console.log(`  it.skip('${testName}', () => { ... });`);
        console.log('');
      }
    });

  // update-needed サブコマンド
  command
    .command('update-needed <file> <testName>')
    .description('Mark a test as needing update (spec changed)')
    .requiredOption('-r, --reason <reason>', 'Reason for needing update')
    .option('--json', 'Output as JSON')
    .action((file, testName, options) => {
      const task = getCurrentTask();
      const tddStep = task?.tddStep;

      const entry = addNeedsUpdateTest(file, testName, options.reason, tddStep);

      if (options.json) {
        console.log(JSON.stringify({ status: 'added', entry }, null, 2));
      } else {
        console.log('');
        console.log('✓ Test marked as needing update');
        console.log('');
        console.log(`  File: ${entry.file}`);
        console.log(`  Test: "${entry.test}"`);
        console.log(`  Reason: ${entry.reason}`);
        if (entry.tddStep) {
          console.log(`  TDD Step: ${entry.tddStep}`);
        }
        console.log('');
      }
    });

  // unskip サブコマンド
  command
    .command('unskip <file> <testName>')
    .description('Remove test from skipped list')
    .option('--json', 'Output as JSON')
    .action((file, testName, options) => {
      const removed = removeSkippedTest(file, testName);

      if (options.json) {
        console.log(JSON.stringify({ status: removed ? 'removed' : 'not_found' }, null, 2));
      } else {
        if (removed) {
          console.log('✓ Test removed from skipped list');
          console.log('');
          console.log('  Remember to remove it.skip() from the test file');
        } else {
          console.log('❌ Test not found in skipped list');
        }
      }
    });

  // defer サブコマンド（後のフェーズでGREENにする）
  command
    .command('defer <file> <testName>')
    .description('Defer test to be GREEN in a later phase')
    .requiredOption('-u, --until <phase>', 'Phase name when this test should be GREEN')
    .requiredOption('-r, --reason <reason>', 'Reason for deferring')
    .option('--json', 'Output as JSON')
    .action((file, testName, options) => {
      const task = getCurrentTask();
      const tddStep = task?.tddStep;

      const entry = addDeferredTest(file, testName, options.until, options.reason, tddStep);

      if (options.json) {
        console.log(JSON.stringify({ status: 'added', entry }, null, 2));
      } else {
        console.log('');
        console.log('✓ Test deferred');
        console.log('');
        console.log(`  File: ${entry.file}`);
        console.log(`  Test: "${entry.test}"`);
        console.log(`  Until Phase: ${entry.untilPhase}`);
        console.log(`  Reason: ${entry.reason}`);
        if (entry.tddStep) {
          console.log(`  TDD Step: ${entry.tddStep}`);
        }
        console.log('');
        console.log(`  ⚠️  This test MUST be GREEN when phase "${entry.untilPhase}" starts.`);
        console.log('');
      }
    });

  // undefer サブコマンド
  command
    .command('undefer <file> <testName>')
    .description('Remove test from deferred list (test is now GREEN)')
    .option('--json', 'Output as JSON')
    .action((file, testName, options) => {
      const removed = removeDeferredTest(file, testName);

      if (options.json) {
        console.log(JSON.stringify({ status: removed ? 'removed' : 'not_found' }, null, 2));
      } else {
        if (removed) {
          console.log('✓ Test removed from deferred list');
          console.log('');
          console.log('  The test should now be GREEN and running.');
        } else {
          console.log('❌ Test not found in deferred list');
        }
      }
    });

  // mark-updated サブコマンド (needs-update解除)
  command
    .command('mark-updated <file> <testName>')
    .description('Remove test from needs-update list')
    .option('--json', 'Output as JSON')
    .action((file, testName, options) => {
      const removed = removeNeedsUpdateTest(file, testName);

      if (options.json) {
        console.log(JSON.stringify({ status: removed ? 'removed' : 'not_found' }, null, 2));
      } else {
        if (removed) {
          console.log('✓ Test removed from needs-update list');
        } else {
          console.log('❌ Test not found in needs-update list');
        }
      }
    });

  // list サブコマンド
  command
    .command('list')
    .description('List test TODOs')
    .option('--skipped', 'Show only skipped tests')
    .option('--needs-update', 'Show only tests needing update')
    .option('--deferred', 'Show only deferred tests')
    .option('--phase <name>', 'Show deferred tests for specific phase')
    .option('-a, --all', 'Show all test TODOs')
    .option('--json', 'Output as JSON')
    .action((options) => {
      if (options.json) {
        if (options.skipped) {
          console.log(JSON.stringify(listSkippedTests(), null, 2));
        } else if (options.needsUpdate) {
          console.log(JSON.stringify(listNeedsUpdateTests(), null, 2));
        } else if (options.deferred) {
          if (options.phase) {
            console.log(JSON.stringify(getDeferredTestsForPhase(options.phase), null, 2));
          } else {
            console.log(JSON.stringify(listDeferredTests(), null, 2));
          }
        } else {
          console.log(JSON.stringify(listAllTestTodos(), null, 2));
        }
        return;
      }

      const counts = getTestTodoCounts();

      if (counts.total === 0) {
        console.log('');
        console.log('No test TODOs. All tests are tracked! 🎉');
        console.log('');
        return;
      }

      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('                      Test TODOs                            ');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');

      const showAll = !options.skipped && !options.needsUpdate && !options.deferred;

      // Skipped tests
      if (options.skipped || showAll) {
        const skipped = listSkippedTests();
        if (skipped.length > 0) {
          console.log(`  ⏭️  Skipped tests (${skipped.length}):`);
          console.log('');
          for (const t of skipped) {
            console.log(`     ${t.file}`);
            console.log(`       "${t.test}"`);
            console.log(`       Reason: ${t.reason}`);
            console.log(`       Added: ${t.addedAt}${t.tddStep ? ` (TDD: ${t.tddStep})` : ''}`);
            console.log('');
          }
        } else if (showAll) {
          console.log('  ⏭️  Skipped tests: 0');
          console.log('');
        }
      }

      // Deferred tests
      if (options.deferred || showAll) {
        const deferred = options.phase
          ? getDeferredTestsForPhase(options.phase)
          : listDeferredTests();
        if (deferred.length > 0) {
          const label = options.phase
            ? `Deferred tests for phase "${options.phase}"`
            : 'Deferred tests';
          console.log(`  ⏳ ${label} (${deferred.length}):`);
          console.log('');
          for (const t of deferred) {
            console.log(`     ${t.file}`);
            console.log(`       "${t.test}"`);
            console.log(`       Until Phase: ${t.untilPhase}`);
            console.log(`       Reason: ${t.reason}`);
            console.log(`       Added: ${t.addedAt}${t.tddStep ? ` (TDD: ${t.tddStep})` : ''}`);
            console.log('');
          }
        } else if (showAll) {
          console.log('  ⏳ Deferred tests: 0');
          console.log('');
        }
      }

      // Needs update tests
      if (options.needsUpdate || showAll) {
        const needsUpdate = listNeedsUpdateTests();
        if (needsUpdate.length > 0) {
          console.log(`  ⚠️  Tests needing update (${needsUpdate.length}):`);
          console.log('');
          for (const t of needsUpdate) {
            console.log(`     ${t.file}`);
            console.log(`       "${t.test}"`);
            console.log(`       Reason: ${t.reason}`);
            console.log(`       Added: ${t.addedAt}${t.tddStep ? ` (TDD: ${t.tddStep})` : ''}`);
            console.log('');
          }
        } else if (showAll) {
          console.log('  ⚠️  Tests needing update: 0');
          console.log('');
        }
      }

      console.log('───────────────────────────────────────────────────────────');
      console.log(`  Total: ${counts.total} (${counts.skipped} skipped, ${counts.deferred} deferred, ${counts.needsUpdate} needs update)`);
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    });

  // ============================================================
  // batch サブコマンドグループ（並列テスト作成用）
  // ============================================================

  const batchCommand = command
    .command('batch')
    .description('Batch test operations for parallel processing');

  // batch write - テスト作成対象一覧
  batchCommand
    .command('write')
    .description('List tasks ready for test writing (parallel)')
    .requiredOption('--phase <name>', 'Phase name')
    .option('--json', 'Output as JSON')
    .action((options) => {
      handleBatchWrite(options.phase, options);
    });

  // batch review - レビュー対象一覧
  batchCommand
    .command('review')
    .description('List tasks ready for test review (parallel)')
    .requiredOption('--phase <name>', 'Phase name')
    .option('--json', 'Output as JSON')
    .action((options) => {
      handleBatchReview(options.phase, options);
    });

  // batch mark-step - TDDステップ更新
  batchCommand
    .command('mark-step')
    .description('Update task TDD step directly (batch mode)')
    .requiredOption('--phase <name>', 'Phase name')
    .requiredOption('--task <name>', 'Task name')
    .requiredOption('--step <step>', 'TDD substep (e.g., test.reviewing)')
    .option('--json', 'Output as JSON')
    .action((options) => {
      handleBatchMarkStep(options.phase, options.task, options.step, options);
    });

  // batch mark-reviewed - レビュー結果記録
  batchCommand
    .command('mark-reviewed')
    .description('Record test review result (batch mode)')
    .requiredOption('--phase <name>', 'Phase name')
    .requiredOption('--task <name>', 'Task name')
    .option('--pass', 'Mark as passed')
    .option('--fail', 'Mark as failed')
    .option('--json', 'Output as JSON')
    .action((options) => {
      if (!options.pass && !options.fail) {
        console.error('❌ Specify either --pass or --fail');
        process.exit(1);
      }
      handleBatchMarkReviewed(options.phase, options.task, !!options.pass, options);
    });

  return command;
}

// ============================================================
// Batch Handlers
// ============================================================

interface BatchTaskInfo {
  name: string;
  tests: string[];
  spec?: string;
  tddStep?: string;
  tddSubStep?: string;
  status: string;
}

/**
 * テスト作成対象一覧を出力
 */
function handleBatchWrite(phaseName: string, options: { json?: boolean }): void {
  try {
    const state = loadState();
    if (!state) {
      throw new Error('No state found. Run: mesh init');
    }

    const phase = state.phases.find((p) => p.name === phaseName);
    if (!phase) {
      throw new Error(`Phase "${phaseName}" not found.`);
    }

    // pending または design ステップのタスクを取得
    const tasks = phase.tasks.filter(
      (t) => t.status === 'pending' || (t.status === 'in_progress' && (!t.tddStep || t.tddStep === 'design'))
    );

    // 仕様書情報を取得
    const specs = state.specs ?? [];
    const phaseSpecs = phase.specs ?? [];

    const taskInfos: BatchTaskInfo[] = tasks.map((t) => {
      // タスクに関連する仕様書を推測
      const relatedSpec = phaseSpecs[0] ?? specs.find((s) => s.status === 'reviewed')?.path;

      return {
        name: t.name,
        tests: t.tests ?? [],
        spec: relatedSpec,
        tddStep: t.tddStep,
        tddSubStep: t.tddSubStep,
        status: t.status,
      };
    });

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            phase: phaseName,
            action: 'write',
            tasks: taskInfos,
            instruction:
              'Use Task agents (test-writer-fe for FE, test-writer-be for BE) to create tests in parallel. After completion, run: mesh test batch mark-step --phase <phase> --task <task> --step test.reviewing',
          },
          null,
          2
        )
      );
    } else {
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log(`              Batch Test Write - Phase: ${phaseName}`);
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');

      if (taskInfos.length === 0) {
        console.log('  No tasks ready for test writing.');
        console.log('');
      } else {
        console.log(`  Tasks ready for test writing (${taskInfos.length}):`);
        console.log('');

        taskInfos.forEach((t, i) => {
          console.log(`  ${i + 1}. ${t.name}`);
          if (t.tests.length > 0) {
            console.log(`     Tests: ${t.tests.join(', ')}`);
          }
          if (t.spec) {
            console.log(`     Spec:  ${t.spec}`);
          }
          console.log('');
        });

        console.log('───────────────────────────────────────────────────────────');
        console.log('  Instructions:');
        console.log('    Use Task (test-writer-fe/be) for each task in parallel.');
        console.log('');
        console.log('  After completion:');
        console.log(`    mesh test batch mark-step --phase ${phaseName} --task <name> --step test.reviewing`);
        console.log(`    mesh test batch review --phase ${phaseName}`);
      }
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * レビュー対象一覧を出力
 */
function handleBatchReview(phaseName: string, options: { json?: boolean }): void {
  try {
    const tasks = getPhaseTasksByTddStep(phaseName, 'test');

    // test.reviewing または test.writing のタスクを取得
    const reviewTasks = tasks.filter(
      (t) => t.tddSubStep === 'test.reviewing' || t.tddSubStep === 'test.writing'
    );

    const taskInfos: BatchTaskInfo[] = reviewTasks.map((t) => ({
      name: t.name,
      tests: t.tests ?? [],
      tddStep: t.tddStep,
      tddSubStep: t.tddSubStep,
      status: t.status,
    }));

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            phase: phaseName,
            action: 'review',
            tasks: taskInfos,
            instruction:
              'Use Task agents (test-reviewer-fe for FE, test-reviewer-be for BE) to review tests. After completion, run: mesh test batch mark-reviewed --phase <phase> --task <task> --pass/--fail',
          },
          null,
          2
        )
      );
    } else {
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log(`              Batch Test Review - Phase: ${phaseName}`);
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');

      if (taskInfos.length === 0) {
        console.log('  No tasks ready for test review.');
        console.log('');
      } else {
        console.log(`  Tasks ready for test review (${taskInfos.length}):`);
        console.log('');

        taskInfos.forEach((t, i) => {
          const stepIcon = t.tddSubStep === 'test.reviewing' ? '👀' : '✏️';
          console.log(`  ${i + 1}. ${t.name} ${stepIcon}`);
          if (t.tests.length > 0) {
            console.log(`     Tests: ${t.tests.join(', ')}`);
          }
          console.log(`     Step: ${t.tddSubStep}`);
          console.log('');
        });

        console.log('───────────────────────────────────────────────────────────');
        console.log('  Instructions:');
        console.log('    Use Task (test-reviewer-fe/be) for each task.');
        console.log('');
        console.log('  After completion:');
        console.log(`    mesh test batch mark-reviewed --phase ${phaseName} --task <name> --pass`);
        console.log(`    mesh test batch mark-reviewed --phase ${phaseName} --task <name> --fail`);
      }
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * TDDステップを直接更新
 */
function handleBatchMarkStep(
  phaseName: string,
  taskName: string,
  step: string,
  options: { json?: boolean }
): void {
  try {
    // stepの形式をバリデーション (例: test.reviewing)
    const validSubSteps: TddSubStep[] = [
      'design.drafting',
      'design.reviewing',
      'design.revised',
      'test.writing',
      'test.reviewing',
      'test.red_verified',
      'implement.coding',
      'implement.green_verified',
      'refactor.cleaning',
      'refactor.verified',
    ];

    if (!validSubSteps.includes(step as TddSubStep)) {
      throw new Error(
        `Invalid step "${step}". Valid steps: ${validSubSteps.join(', ')}`
      );
    }

    const mainStep = step.split('.')[0] as 'design' | 'test' | 'implement' | 'refactor';
    const task = setTaskTddStepDirect(phaseName, taskName, mainStep, step as TddSubStep);

    if (options.json) {
      console.log(JSON.stringify({ status: 'updated', task }, null, 2));
    } else {
      console.log('');
      console.log(`✓ Task "${taskName}" updated to step: ${step}`);
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * レビュー結果を記録
 */
function handleBatchMarkReviewed(
  phaseName: string,
  taskName: string,
  passed: boolean,
  options: { json?: boolean }
): void {
  try {
    const task = setTaskReviewDirect(phaseName, taskName, passed);

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            status: passed ? 'passed' : 'failed',
            task: {
              name: task.name,
              tddSubStep: task.tddSubStep,
              review: task.review,
            },
          },
          null,
          2
        )
      );
    } else {
      console.log('');
      if (passed) {
        console.log(`✓ Task "${taskName}" test review PASSED`);
        console.log('  Ready for implementation: mesh tdd --step implement');
      } else {
        console.log(`⚠️  Task "${taskName}" test review FAILED`);
        console.log('  Fix tests and re-run: mesh test batch review');
      }
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
