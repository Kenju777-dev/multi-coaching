/**
 * mesh status - 全体状態表示
 *
 * Usage:
 *   mesh status                      # 全体の状態を表示
 *   mesh status --workflow           # ワークフロー状態のみ表示 (v2)
 */

import { Command } from 'commander';
import {
  loadState,
  getCurrentPhase,
  getCurrentTask,
  getCompletedPhases,
  getTddStepDisplayName,
  getTddSubStepDisplayName,
  computeProjectWorkflowStatus,
  computePhaseWorkflowStatus,
  getProjectWorkflowStatusDisplayName,
} from '../core/state.js';

export function createStatusCommand(): Command {
  const command = new Command('status')
    .description('Show project status')
    .option('--workflow', 'Show detailed workflow status (v2)')
    .option('--json', 'Output as JSON')
    .action((options) => {
      try {
        if (options.workflow) {
          handleWorkflowStatus(options);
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
 * 状態表示
 */
function handleShow(options: { json?: boolean }): void {
  const state = loadState();
  const currentPhase = getCurrentPhase();
  const currentTask = getCurrentTask();
  const completedPhases = getCompletedPhases();
  const projectStatus = computeProjectWorkflowStatus();

  if (options.json) {
    console.log(JSON.stringify({
      state,
      currentPhase,
      currentTask,
      completedPhases: completedPhases.length,
      workflowStatus: projectStatus,
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                    Project Status                          ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  // 初期化フェーズの判定
  if (!state) {
    console.log('  No project initialized.');
    console.log('');
    console.log('  Initialize with:');
    console.log('    mesh init <project-name>');
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    return;
  }

  // phases が空でも workflowStatus で適切な案内を表示
  if (state.phases.length === 0) {
    console.log(`  Workflow: ${getProjectWorkflowStatusDisplayName(projectStatus)}`);
    console.log('');
    console.log('───────────────────────────────────────────────────────────');
    console.log('  Next Action:');
    console.log('───────────────────────────────────────────────────────────');
    console.log('');

    switch (projectStatus) {
      case 'initializing':
        console.log('  1. mesh spec register docs/<spec>.md');
        console.log('     (Register your specification document)');
        break;
      case 'spec_required':
        const unrefinedSpec = state.specs?.find((s) => s.status !== 'refined' && s.status !== 'reviewed');
        console.log(`  1. mesh spec refine ${unrefinedSpec?.path || 'docs/<spec>.md'}`);
        console.log('     (Refine and review your specification)');
        break;
      case 'plan_required':
        console.log('  1. mesh plan create');
        console.log('     (Create implementation plan from specs)');
        break;
      case 'plan_reviewing':
        if (state.planStatus === 'reviewed') {
          console.log('  1. mesh plan --sync');
          console.log('     (Sync plan to phases)');
        } else {
          console.log('  1. mesh plan review');
          console.log('  2. mesh plan --sync');
        }
        break;
      default:
        console.log('  1. mesh spec register docs/<spec>.md');
        break;
    }

    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    return;
  }

  // Phase 概要
  const donePhases = state.phases.filter((p) => p.status === 'done').length;
  const totalPhases = state.phases.length;

  console.log(`  Phases: ${donePhases}/${totalPhases} complete`);
  console.log('');

  for (const phase of state.phases) {
    let icon = '○';
    if (phase.status === 'done') icon = '✓';
    if (phase.status === 'in_progress') icon = '▶';

    const tasksDone = phase.tasks.filter((t) => t.status === 'done').length;
    const tasksTotal = phase.tasks.length;

    console.log(`    ${icon} ${phase.name}`);
    if (tasksTotal > 0) {
      console.log(`      Tasks: ${tasksDone}/${tasksTotal}`);
    }
    if (phase.testResults) {
      console.log(`      Tests: ${phase.testResults.passed} passed, ${phase.testResults.failed} failed`);
    }
  }

  console.log('');

  // 現在の状態
  if (currentPhase) {
    console.log('───────────────────────────────────────────────────────────');
    console.log('');
    console.log(`  Current Phase: ${currentPhase.name}`);

    if (currentTask) {
      console.log(`  Current Task: ${currentTask.name}`);
      if (currentTask.tddStep) {
        console.log(`  TDD Step: ${getTddStepDisplayName(currentTask.tddStep)}`);
        if (currentTask.tddSubStep) {
          console.log(`  SubStep: ${getTddSubStepDisplayName(currentTask.tddSubStep)}`);
        }
      }
      // レビュー状態の表示
      if (currentTask.review) {
        console.log(`  Review: Iteration ${currentTask.review.iteration} (${currentTask.review.status})`);
      }
    }
    console.log('');
  }

  // 次のアクション
  console.log('───────────────────────────────────────────────────────────');
  console.log('');
  console.log('  Next Action:');

  if (!currentPhase) {
    const pendingPhase = state.phases.find((p) => p.status === 'pending');
    if (pendingPhase) {
      console.log(`    mesh phase --start ${pendingPhase.name}`);
    } else {
      console.log('    All phases complete! 🎉');
    }
  } else if (!currentTask) {
    if (currentPhase.tasks.every((t) => t.status === 'done')) {
      console.log('    mesh phase --done');
    } else {
      console.log('    mesh work --tests "tests/..."');
    }
  } else {
    if (currentTask.tddStep === 'refactor') {
      console.log('    mesh work --done');
    } else {
      const next = currentTask.tddStep
        ? { design: 'test', test: 'implement', implement: 'refactor' }[currentTask.tddStep]
        : 'design';
      console.log(`    mesh tdd --step ${next}`);
    }
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

/**
 * ワークフロー状態詳細表示 (v2)
 */
function handleWorkflowStatus(options: { json?: boolean }): void {
  const projectStatus = computeProjectWorkflowStatus();
  const state = loadState();

  if (options.json) {
    console.log(JSON.stringify({
      projectStatus,
      specs: state?.specs || [],
      phases: state?.phases.map((phase, idx) => ({
        name: phase.name,
        status: phase.status,
        workflowStatus: computePhaseWorkflowStatus(
          phase,
          idx === 0 || state.phases[idx - 1]?.status === 'done'
        ),
        planStatus: phase.planStatus,
        tasksComplete: phase.tasks.filter((t) => t.status === 'done').length,
        tasksTotal: phase.tasks.length,
      })) || [],
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('               Workflow Status (v2)                         ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  // プロジェクト全体の状態
  console.log(`  Project: ${getProjectWorkflowStatusDisplayName(projectStatus)}`);
  console.log('');

  if (!state) {
    console.log('  No state file. Run: mesh init');
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    return;
  }

  // 仕様書の状態
  if (state.specs && state.specs.length > 0) {
    console.log('───────────────────────────────────────────────────────────');
    console.log('  Specs');
    console.log('───────────────────────────────────────────────────────────');
    for (const spec of state.specs) {
      const statusIcon = {
        registered: '○',
        refining: '🔄',
        refined: '✓',
        reviewed: '✅',
      }[spec.status];
      console.log(`    ${statusIcon} ${spec.path} [${spec.status}]`);
    }
    console.log('');
  }

  // Phase の状態
  console.log('───────────────────────────────────────────────────────────');
  console.log('  Phases');
  console.log('───────────────────────────────────────────────────────────');

  for (let i = 0; i < state.phases.length; i++) {
    const phase = state.phases[i]!;
    const prevPhase = i > 0 ? state.phases[i - 1] : undefined;
    const previousDone = i === 0 || prevPhase?.status === 'done';
    const workflowStatus = computePhaseWorkflowStatus(phase, previousDone);

    let icon = '○';
    if (phase.status === 'done') icon = '✓';
    if (phase.status === 'in_progress') icon = '▶';

    console.log('');
    console.log(`  ${icon} ${phase.name} [${workflowStatus}]`);
    console.log(`    │ Plan: ${phase.planStatus || 'unknown'}`);

    const tasksDone = phase.tasks.filter((t) => t.status === 'done').length;
    console.log(`    │ Tasks: ${tasksDone}/${phase.tasks.length} complete`);

    // アクティブなタスクの詳細
    const activeTask = phase.tasks.find((t) => t.status === 'in_progress');
    if (activeTask) {
      console.log(`    │`);
      console.log(`    └─ ▶ ${activeTask.name}`);
      if (activeTask.tddStep) {
        const subStepDisplay = activeTask.tddSubStep
          ? getTddSubStepDisplayName(activeTask.tddSubStep)
          : '';
        console.log(`         TDD: ${activeTask.tddStep} → ${subStepDisplay}`);
      }
      if (activeTask.review) {
        console.log(`         Review: Iter ${activeTask.review.iteration} (${activeTask.review.status})`);
      }
    }

    // コードレビュー状態
    if (phase.codeReview) {
      console.log(`    │`);
      console.log(`    └─ Code Review: Iter ${phase.codeReview.iteration} (${phase.codeReview.status})`);
    }
  }

  console.log('');

  // 次のアクション
  console.log('───────────────────────────────────────────────────────────');
  console.log('  Next Action');
  console.log('───────────────────────────────────────────────────────────');

  switch (projectStatus) {
    case 'not_initialized':
      console.log('  1. mesh init');
      break;
    case 'initializing':
      console.log('  1. mesh spec register docs/<spec>.md');
      break;
    case 'spec_required':
      const unrefinedSpec = state.specs?.find((s) => s.status !== 'refined' && s.status !== 'reviewed');
      console.log(`  1. mesh spec refine ${unrefinedSpec?.path || 'docs/<spec>.md'}`);
      break;
    case 'plan_required':
      console.log('  1. mesh plan create');
      break;
    case 'plan_reviewing':
      if (state?.planStatus === 'reviewed') {
        console.log('  1. mesh plan --sync');
      } else {
        console.log('  1. mesh plan review');
        console.log('  2. mesh plan --sync');
      }
      break;
    case 'ready':
      const pendingPhase = state.phases.find((p) => p.status === 'pending');
      if (pendingPhase) {
        console.log(`  1. mesh phase --start ${pendingPhase.name}`);
      } else {
        console.log('  All phases complete! 🎉');
      }
      break;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}
