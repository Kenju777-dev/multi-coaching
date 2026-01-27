/**
 * mesh tdd - TDD サイクル管理
 *
 * Usage:
 *   mesh tdd                         # 現在のステップ表示
 *   mesh tdd --step design           # design ステップへ
 *   mesh tdd --step test             # test ステップへ (RED)
 *   mesh tdd --step implement        # implement ステップへ
 *   mesh tdd --step refactor         # refactor ステップへ
 *   mesh tdd --substep test.writing  # サブステップを設定 (v2)
 *   mesh tdd --done                  # サイクル完了 → Task 完了へ
 */

import { Command } from 'commander';
import {
  getCurrentTask,
  setTddStep,
  setTddSubStep,
  getNextTddStep,
  getTddStepDisplayName,
  getTddSubStepDisplayName,
  type TddStep,
  type TddSubStep,
} from '../core/state.js';

const VALID_STEPS: TddStep[] = ['design', 'test', 'implement', 'refactor'];

const VALID_SUBSTEPS: TddSubStep[] = [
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

export function createTddCommand(): Command {
  const command = new Command('tdd')
    .description('TDD cycle management')
    .option('--step <step>', 'Set TDD step (design, test, implement, refactor)')
    .option('--substep <substep>', 'Set TDD substep (e.g., test.writing, test.red_verified)')
    .option('--next', 'Move to next TDD step')
    .option('--json', 'Output as JSON')
    .action((options) => {
      try {
        if (options.substep) {
          handleSetSubStep(options.substep, options);
        } else if (options.step) {
          handleSetStep(options.step, options);
        } else if (options.next) {
          handleNextStep(options);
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
 * ステップ設定
 */
function handleSetStep(step: string, options: { json?: boolean }): void {
  if (!VALID_STEPS.includes(step as TddStep)) {
    console.error(`❌ Invalid step: ${step}`);
    console.error(`   Valid steps: ${VALID_STEPS.join(', ')}`);
    process.exit(1);
  }

  const task = setTddStep(step as TddStep);

  if (options.json) {
    console.log(JSON.stringify({ status: 'set', task }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  TDD: ${getTddStepDisplayName(task.tddStep!)}`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Task: ${task.name}`);
    console.log('');

    // ステップ別のヒント
    const hints: Record<TddStep, string[]> = {
      design: [
        '1. 仕様を確認/作成',
        '2. 型定義を作成 (packages/spec/types/)',
        '3. Repository インターフェースを定義',
        '4. 次: mesh tdd --step test',
      ],
      test: [
        '1. テストを作成 (tests/web/, tests/api/)',
        '2. test-writer-fe/be subagent を使用',
        '3. テストは RED (失敗) でOK',
        '4. 次: mesh tdd --step implement',
      ],
      implement: [
        '1. 実装を作成',
        '2. テストが GREEN (成功) になるまで実装',
        '3. 最小限の実装でOK',
        '4. 次: mesh tdd --step refactor',
      ],
      refactor: [
        '1. コードを改善',
        '2. テストは GREEN を維持',
        '3. 重複削除、命名改善など',
        '4. 完了: mesh work --done',
      ],
    };

    console.log('  Steps:');
    for (const hint of hints[task.tddStep!]) {
      console.log(`    ${hint}`);
    }
    console.log('');

    const next = getNextTddStep(task.tddStep!);
    if (next) {
      console.log('───────────────────────────────────────────────────────────');
      console.log(`  Next: mesh tdd --step ${next}`);
    } else {
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Complete: mesh work --done');
    }
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * サブステップ設定（v2）
 */
function handleSetSubStep(subStep: string, options: { json?: boolean }): void {
  if (!VALID_SUBSTEPS.includes(subStep as TddSubStep)) {
    console.error(`❌ Invalid substep: ${subStep}`);
    console.error(`   Valid substeps:`);
    for (const step of VALID_STEPS) {
      const subs = VALID_SUBSTEPS.filter((s) => s.startsWith(step));
      console.error(`     ${step}: ${subs.join(', ')}`);
    }
    process.exit(1);
  }

  const task = setTddSubStep(subStep as TddSubStep);

  if (options.json) {
    console.log(JSON.stringify({ status: 'set', task }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`  TDD: ${getTddStepDisplayName(task.tddStep!)}`);
    console.log(`  SubStep: ${getTddSubStepDisplayName(task.tddSubStep!)}`);
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  Task: ${task.name}`);
    console.log('');
  }
}

/**
 * 次のステップへ
 */
function handleNextStep(options: { json?: boolean }): void {
  const task = getCurrentTask();
  if (!task) {
    console.error('❌ No active task.');
    process.exit(1);
  }

  if (!task.tddStep) {
    console.error('❌ No TDD step set. Use: mesh tdd --step design');
    process.exit(1);
  }

  const next = getNextTddStep(task.tddStep);
  if (!next) {
    console.log('Already at last step (refactor).');
    console.log('Complete with: mesh work --done');
    return;
  }

  handleSetStep(next, options);
}

/**
 * 現在のステップ表示
 */
function handleShow(options: { json?: boolean }): void {
  const task = getCurrentTask();

  if (!task) {
    if (options.json) {
      console.log(JSON.stringify({ status: 'no_active_task' }, null, 2));
    } else {
      console.log('No active work.');
      console.log('');
      console.log('Start with:');
      console.log('  mesh work --tests "tests/..."');
    }
    return;
  }

  if (options.json) {
    console.log(JSON.stringify({
      status: 'active',
      task: task.name,
      tddStep: task.tddStep,
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                      TDD Cycle                             ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Task: ${task.name}`);
  console.log('');

  // ステップ表示
  for (const step of VALID_STEPS) {
    const isCurrent = task.tddStep === step;
    const icon = isCurrent ? '▶' : '○';
    const display = getTddStepDisplayName(step);
    console.log(`  ${icon} ${display}`);
  }

  console.log('');
  console.log('───────────────────────────────────────────────────────────');
  console.log('  Change: mesh tdd --step <step>');
  console.log('  Next: mesh tdd --next');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}
