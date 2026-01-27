/**
 * mesh plan - 全体 Plan 管理
 *
 * Usage:
 *   mesh plan                        # Plan 表示
 *   mesh plan --init                 # 仕様書から Plan 生成（エージェント用）
 *   mesh plan --show                 # Plan 詳細表示
 *   mesh plan create                 # plan-writerでplan作成（v2）
 *   mesh plan review                 # plan-reviewerでレビュー（v2）
 *   mesh plan --sync                 # state.jsonに同期
 */

import { Command } from 'commander';
import {
  loadPlan,
  savePlan,
  planExists,
  loadPhasePlan,
  phasePlanExists,
  parsePlanPhases,
  parsePhaseTasks,
  generatePlanTemplate,
  generatePhasePlanTemplate,
  savePhasePlan,
  type PlanPhaseInfo,
} from '../core/plan.js';
import {
  loadState,
  getOrInitState,
  saveState,
  type ProjectState,
  type PhaseState,
} from '../core/state.js';
import { assertCanCreatePlan } from '../core/spec.js';

export function createPlanCommand(): Command {
  const command = new Command('plan')
    .description('Project plan management')
    .option('--init', 'Initialize plan (generates template if not exists)')
    .option('--sync', 'Sync state.json with plan.md phases')
    .option('--show', 'Show detailed plan')
    .option('--force', 'Force sync without review checks')
    .option('--json', 'Output as JSON')
    .action((options) => {
      try {
        if (options.init) {
          handleInit(options);
        } else if (options.sync) {
          handleSync(options);
        } else {
          handleShow(options);
        }
      } catch (error) {
        console.error('❌', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });

  // mesh plan create
  command
    .command('create')
    .description('Create plan using plan-writer (requires refined specs)')
    .option('--allow-unreviewed', 'Allow plan creation with refined (not reviewed) specs')
    .option('--json', 'Output as JSON')
    .action((options: { allowUnreviewed?: boolean; json?: boolean }) => {
      handleCreate(options);
    });

  // mesh plan review
  command
    .command('review')
    .description('Review plan using plan-reviewer')
    .option('--phase <name>', 'Review specific phase plan')
    .option('--pass', 'Mark plan review as passed')
    .option('--fail', 'Mark plan review as failed')
    .option('--json', 'Output as JSON')
    .action((options: { phase?: string; pass?: boolean; fail?: boolean; json?: boolean }) => {
      handleReview(options);
    });

  return command;
}

/**
 * Plan 初期化
 *
 * 以下を作成:
 *   - .mesh/plan.md                      全体計画テンプレート
 *   - .mesh/phases/foundation/plan.md    フェーズ計画テンプレート
 *   - .mesh/phases/mvp/plan.md           フェーズ計画テンプレート
 *   - .mesh/phases/production/plan.md    フェーズ計画テンプレート
 *
 * AI は init 後に仕様書（docs/）を読んで各 plan.md を記述する。
 */
function handleInit(options: { json?: boolean }): void {
  // ブロック条件: 全仕様書が refined/reviewed でないとplan作成不可
  assertCanCreatePlan();

  if (planExists()) {
    console.log('Plan already exists. Use "mesh plan --show" to view.');
    return;
  }

  // デフォルトの Phase 構成でテンプレート生成
  const defaultPhases: PlanPhaseInfo[] = [
    {
      name: 'foundation',
      description: '技術基盤の構築',
      reviewer: '開発者/アーキテクト',
      reviewPoint: '技術的に正しく構成されているか',
    },
    {
      name: 'mvp',
      description: '最小価値プロダクト',
      reviewer: '顧客/PO',
      reviewPoint: '最小限の価値を提供できるか',
    },
    {
      name: 'production',
      description: '運用準備',
      reviewer: '運用/SRE',
      reviewPoint: '本番で安定稼働するか',
    },
  ];

  // 1. 全体 Plan を保存
  const template = generatePlanTemplate(defaultPhases);
  savePlan(template);

  // 2. 各フェーズの plan.md テンプレートを作成
  for (const phase of defaultPhases) {
    const phasePlanTemplate = generatePhasePlanTemplate(
      phase.name,
      phase.description,
      [], // タスクは空（AI が後で追加）
    );
    savePhasePlan(phase.name, phasePlanTemplate);
  }

  // 3. state を初期化
  const state = getOrInitState();
  state.planStatus = 'drafted';
  state.workflowStatus = 'plan_reviewing';
  saveState(state);

  if (options.json) {
    console.log(JSON.stringify({ status: 'initialized', phases: defaultPhases }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('                    Plan Initialized                        ');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log('  Created:');
    console.log('    .mesh/plan.md                      全体計画');
    console.log('    .mesh/phases/foundation/plan.md   foundation フェーズ計画');
    console.log('    .mesh/phases/mvp/plan.md          mvp フェーズ計画');
    console.log('    .mesh/phases/production/plan.md   production フェーズ計画');
    console.log('');
    console.log('───────────────────────────────────────────────────────────');
    console.log('                      Next Steps                           ');
    console.log('───────────────────────────────────────────────────────────');
    console.log('');
    console.log('  1. AI: 仕様書（docs/）を読んで .mesh/plan.md を記述');
    console.log('  2. Run: mesh plan review');
    console.log('  3. Run: mesh plan review --pass');
    console.log('  4. Run: mesh plan --sync');
    console.log('  5. Run: mesh phase --start foundation');
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * Plan と State を同期
 */
function handleSync(options: { json?: boolean; force?: boolean }): void {
  const plan = loadPlan();

  if (!plan) {
    console.error('No plan.md found. Run "mesh plan --init" first.');
    process.exit(1);
  }

  const planPhases = parsePlanPhases(plan);
  const state = loadState() || getOrInitState();

  if (state.planStatus !== 'reviewed' && !options.force) {
    console.error('❌ Plan must be reviewed before sync.');
    console.error('   Run: mesh plan review --pass');
    console.error('   Or force sync with: mesh plan --sync --force');
    process.exit(1);
  }

  // plan.md の phases を state に同期
  const newPhases: PhaseState[] = planPhases.map((planPhase) => {
    // 既存の state があれば保持
    const existingPhase = state.phases.find((p) => p.name === planPhase.name);

    const phasePlan = loadPhasePlan(planPhase.name);
    const parsedTasks = phasePlan ? parsePhaseTasks(phasePlan) : [];
    const mergedTasks = parsedTasks.map((task) => {
      const existingTask = existingPhase?.tasks.find((t) => t.name === task.name);
      const tests = task.tests.length > 0 ? task.tests : existingTask?.tests;
      return {
        name: task.name,
        status: existingTask?.status ?? 'pending',
        description: task.description,
        dependencies: task.dependencies,
        tests,
        files: existingTask?.files,
        startedAt: existingTask?.startedAt,
        completedAt: existingTask?.completedAt,
        testResult: existingTask?.testResult,
        tddStep: existingTask?.tddStep,
        tddSubStep: existingTask?.tddSubStep,
        review: existingTask?.review,
      };
    });

    const hasPhasePlan = phasePlanExists(planPhase.name);

    if (existingPhase) {
      return {
        ...existingPhase,
        description: planPhase.description,
        planStatus: hasPhasePlan ? 'synced' : (existingPhase.planStatus ?? 'empty'),
        tasks: hasPhasePlan ? mergedTasks : existingPhase.tasks,
      };
    }

    // なければ新規作成
    return {
      name: planPhase.name,
      status: 'pending' as const,
      description: planPhase.description,
      planStatus: hasPhasePlan ? 'synced' : 'empty',
      tasks: hasPhasePlan ? mergedTasks : [],
    };
  });

  const updatedState: ProjectState = {
    ...state,
    phases: newPhases,
    planStatus: 'synced',
    workflowStatus: 'ready',
    updatedAt: new Date().toISOString(),
  };

  saveState(updatedState);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'synced',
      phases: newPhases.map((p) => ({ name: p.name, status: p.status })),
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('                     Plan Synced                            ');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log('  Phases:');
    for (const phase of newPhases) {
      const statusIcon = phase.status === 'done' ? '✓' : phase.status === 'in_progress' ? '●' : '○';
      console.log(`    ${statusIcon} ${phase.name}: ${phase.description || ''}`);
    }
    console.log('');
    console.log('───────────────────────────────────────────────────────────');
    console.log('  Next: mesh phase --start <phase-name>');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * Plan 表示
 */
function handleShow(options: { json?: boolean }): void {
  const plan = loadPlan();
  const state = loadState();

  if (!plan) {
    if (options.json) {
      console.log(JSON.stringify({ status: 'no_plan' }, null, 2));
    } else {
      console.log('No plan found.');
      console.log('');
      console.log('Initialize with:');
      console.log('  mesh plan --init');
    }
    return;
  }

  const phases = parsePlanPhases(plan);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'exists',
      phases,
      currentPhase: state?.currentPhase,
      currentTask: state?.currentTask,
    }, null, 2));
    return;
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                      Project Plan                          ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  // Phase 一覧
  console.log('  Phases:');
  console.log('');

  for (const phase of phases) {
    const statePhase = state?.phases.find((p) => p.name === phase.name);
    let statusIcon = '○';
    if (statePhase?.status === 'done') statusIcon = '✓';
    if (statePhase?.status === 'in_progress') statusIcon = '●';
    if (state?.currentPhase === phase.name) statusIcon = '▶';

    console.log(`    ${statusIcon} ${phase.name}`);
    console.log(`      ${phase.description}`);
    console.log(`      確認: ${phase.reviewer} - ${phase.reviewPoint}`);
    console.log('');
  }

  // 現在の状態
  if (state?.currentPhase) {
    console.log('───────────────────────────────────────────────────────────');
    console.log(`  Current Phase: ${state.currentPhase}`);
    if (state.currentTask) {
      console.log(`  Current Task: ${state.currentTask}`);
    }
  }

  console.log('');
  console.log('───────────────────────────────────────────────────────────');
  console.log('  Commands:');
  console.log('    mesh phase --start <name>   Start a phase');
  console.log('    mesh status                 Show detailed status');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

/**
 * Plan 作成（v2: plan-writer使用）
 *
 * 仕様書が refined/reviewed でない場合はブロック。
 * plan-writer スキルを使用してplanを作成。
 */
function handleCreate(options: { allowUnreviewed?: boolean; json?: boolean }): void {
  // ブロック条件: 全仕様書が refined/reviewed でないとplan作成不可
  assertCanCreatePlan(undefined, { requireReviewed: !options.allowUnreviewed });

  // planStatus を 'drafted' に更新
  const state = getOrInitState();
  state.planStatus = 'drafted';
  state.workflowStatus = 'plan_reviewing';
  saveState(state);

  if (options.json) {
    console.log(JSON.stringify({
      status: 'ready_for_plan_writer',
      planStatus: 'drafted',
      message: 'Use Task (plan-writer) to create plan.md',
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('                   Plan Creation Ready                      ');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    console.log('  Specs are ready. Create plan from reviewed specs.');
    if (options.allowUnreviewed) {
      console.log('  ⚠️  Unreviewed specs allowed (not recommended).');
    }
    console.log('');
    console.log('───────────────────────────────────────────────────────────');
    console.log('  Instructions:');
    console.log('    1. Use Task (plan-writer) to create .mesh/plan.md');
    console.log('    2. plan-writer will read specs and create plan');
    console.log('    3. After creation: mesh plan review');
    console.log('');
    console.log('  Important:');
    console.log('    - plan-writer must NOT add features not in specs');
    console.log('    - Unknown items should be listed as "要確認事項"');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  }
}

/**
 * Plan レビュー（v2: plan-reviewer使用）
 */
function handleReview(options: { phase?: string; pass?: boolean; fail?: boolean; json?: boolean }): void {
  const plan = loadPlan();

  if (!plan) {
    console.error('❌ No plan.md found. Run "mesh plan create" first.');
    process.exit(1);
  }

  // planStatus を更新
  const state = getOrInitState();
  if (options.pass) {
    state.planStatus = 'reviewed';
    state.workflowStatus = 'plan_reviewing';
  } else if (options.fail) {
    state.planStatus = 'drafted';
    state.workflowStatus = 'plan_reviewing';
  } else {
    state.planStatus = 'reviewing';
    state.workflowStatus = 'plan_reviewing';
  }
  saveState(state);

  if (options.json) {
    console.log(JSON.stringify({
      status: options.pass ? 'review_passed' : options.fail ? 'review_failed' : 'ready_for_plan_reviewer',
      planStatus: state.planStatus,
      phase: options.phase || null,
      message: options.pass
        ? 'Plan review marked as passed. Run: mesh plan --sync'
        : options.fail
        ? 'Plan review marked as failed. Fix plan and re-run review.'
        : 'Use Task (plan-reviewer) to review plan.md',
    }, null, 2));
  } else {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    if (options.pass) {
      console.log('                   Plan Review Passed ✅                      ');
    } else if (options.fail) {
      console.log('                   Plan Review Failed 🔴                      ');
    } else {
      console.log('                   Plan Review Ready                        ');
    }
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
    if (!options.pass && !options.fail) {
      if (options.phase) {
        console.log(`  Reviewing phase: ${options.phase}`);
      } else {
        console.log('  Reviewing: .mesh/plan.md (full plan)');
      }
      console.log('');
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Instructions:');
      console.log('    1. Use Task (plan-reviewer) to review plan');
      console.log('    2. Check: spec compliance, completeness, dependencies');
      console.log('    3. If FAIL: plan-writer fixes → re-review');
      console.log('    4. If PASS: mesh plan review --pass');
      console.log('');
      console.log('  Review Focus:');
      console.log('    - Does plan match specs exactly?');
      console.log('    - Are all spec features included?');
      console.log('    - Are dependencies correct?');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    } else if (options.pass) {
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Next: mesh plan --sync');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    } else if (options.fail) {
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Fix plan.md and re-run: mesh plan review');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    }
  }
}
