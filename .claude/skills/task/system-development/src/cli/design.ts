/**
 * mesh design - 設計フェーズ管理
 *
 * Usage:
 *   mesh design batch review --phase <name>     # 設計レビュー対象一覧
 *   mesh design batch mark-reviewed --phase <name> --task <task> --pass/--fail
 */

import { Command } from 'commander';
import {
  loadState,
  setTaskTddStepDirect,
  type TddSubStep,
} from '../core/state.js';

export function createDesignCommand(): Command {
  const command = new Command('design')
    .description('Design phase management');

  // ============================================================
  // batch サブコマンドグループ（並列設計レビュー用）
  // ============================================================

  const batchCommand = command
    .command('batch')
    .description('Batch design operations for parallel processing');

  // batch review - 設計レビュー対象一覧
  batchCommand
    .command('review')
    .description('List tasks ready for design review (parallel)')
    .requiredOption('--phase <name>', 'Phase name')
    .option('--json', 'Output as JSON')
    .action((options) => {
      handleBatchReview(options.phase, options);
    });

  // batch mark-step - TDDステップ更新
  batchCommand
    .command('mark-step')
    .description('Update task design step directly (batch mode)')
    .requiredOption('--phase <name>', 'Phase name')
    .requiredOption('--task <name>', 'Task name')
    .requiredOption('--step <step>', 'Design substep (design.drafting, design.reviewing, design.revised)')
    .option('--json', 'Output as JSON')
    .action((options) => {
      handleBatchMarkStep(options.phase, options.task, options.step, options);
    });

  // batch mark-reviewed - レビュー結果記録
  batchCommand
    .command('mark-reviewed')
    .description('Record design review result (batch mode)')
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
  tddStep?: string;
  tddSubStep?: string;
  status: string;
}

/**
 * 設計レビュー対象一覧を出力
 */
function handleBatchReview(phaseName: string, options: { json?: boolean }): void {
  try {
    const state = loadState();
    if (!state) {
      throw new Error('No state found. Run: mesh init');
    }

    const phase = state.phases.find((p) => p.name === phaseName);
    if (!phase) {
      throw new Error(`Phase "${phaseName}" not found.`);
    }

    // design ステップのタスクを取得
    const tasks = phase.tasks.filter(
      (t) => t.tddStep === 'design' &&
        (t.tddSubStep === 'design.drafting' || t.tddSubStep === 'design.reviewing')
    );

    const taskInfos: BatchTaskInfo[] = tasks.map((t) => ({
      name: t.name,
      tddStep: t.tddStep,
      tddSubStep: t.tddSubStep,
      status: t.status,
    }));

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            phase: phaseName,
            action: 'design_review',
            tasks: taskInfos,
            instruction:
              'Use Task agents (design-reviewer) to review design artifacts for each task in parallel. After completion, run: mesh design batch mark-reviewed --phase <phase> --task <task> --pass/--fail',
          },
          null,
          2
        )
      );
    } else {
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log(`             Batch Design Review - Phase: ${phaseName}`);
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');

      if (taskInfos.length === 0) {
        console.log('  No tasks ready for design review.');
        console.log('');
      } else {
        console.log(`  Tasks ready for design review (${taskInfos.length}):`);
        console.log('');

        taskInfos.forEach((t, i) => {
          const stepIcon = t.tddSubStep === 'design.reviewing' ? '👀' : '✏️';
          console.log(`  ${i + 1}. ${t.name} ${stepIcon}`);
          console.log(`     Step: ${t.tddSubStep}`);
          console.log('');
        });

        console.log('───────────────────────────────────────────────────────────');
        console.log('  Instructions:');
        console.log('    Use Task (design-reviewer) for each task in parallel.');
        console.log('');
        console.log('  After completion:');
        console.log(`    mesh design batch mark-reviewed --phase ${phaseName} --task <name> --pass`);
        console.log(`    mesh design batch mark-reviewed --phase ${phaseName} --task <name> --fail`);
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
 * 設計ステップを直接更新
 */
function handleBatchMarkStep(
  phaseName: string,
  taskName: string,
  step: string,
  options: { json?: boolean }
): void {
  try {
    const validDesignSteps: TddSubStep[] = [
      'design.drafting',
      'design.reviewing',
      'design.revised',
    ];

    if (!validDesignSteps.includes(step as TddSubStep)) {
      throw new Error(
        `Invalid design step "${step}". Valid steps: ${validDesignSteps.join(', ')}`
      );
    }

    const task = setTaskTddStepDirect(phaseName, taskName, 'design', step as TddSubStep);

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
 * 設計レビュー結果を記録
 */
function handleBatchMarkReviewed(
  phaseName: string,
  taskName: string,
  passed: boolean,
  options: { json?: boolean }
): void {
  try {
    let task;
    if (passed) {
      // PASS: design.revised → test.writing への自動遷移
      // まず design.revised に設定
      setTaskTddStepDirect(phaseName, taskName, 'design', 'design.revised');
      // 次に test.writing に自動遷移
      task = setTaskTddStepDirect(phaseName, taskName, 'test', 'test.writing');
    } else {
      // FAIL: design.drafting に戻す
      task = setTaskTddStepDirect(phaseName, taskName, 'design', 'design.drafting');
    }

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            status: passed ? 'passed' : 'failed',
            task: {
              name: task.name,
              tddStep: task.tddStep,
              tddSubStep: task.tddSubStep,
            },
          },
          null,
          2
        )
      );
    } else {
      console.log('');
      if (passed) {
        console.log(`✓ Task "${taskName}" design review PASSED`);
        console.log(`  → Auto-transitioned to test.writing`);
        console.log('  Ready for test writing: mesh test batch write');
      } else {
        console.log(`⚠️  Task "${taskName}" design review FAILED`);
        console.log('  Fix design artifacts and re-run: mesh design batch review');
      }
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
