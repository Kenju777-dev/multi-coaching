/**
 * State Management
 *
 * プロジェクト全体の状態を .mesh/state.json で管理。
 * Plan → Phase → Task → TDD の階層構造を統合的に管理する。
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// ============================================================
// Types - v2 Workflow Status
// ============================================================

/** プロジェクト全体のワークフロー状態 */
export type ProjectWorkflowStatus =
  | 'not_initialized'   // 未初期化
  | 'initializing'      // 初期化中（.mesh/あるがstate.jsonなし）
  | 'spec_required'     // 仕様書登録・精査が必要
  | 'plan_required'     // 全体Plan未作成
  | 'plan_reviewing'    // 全体Planレビュー中
  | 'ready';            // 開始可能

/** フェーズのワークフロー状態 */
export type PhaseWorkflowStatus =
  | 'pending'           // 未開始（前Phaseが先）
  | 'plan_required'     // PhaseのPlan未作成
  | 'plan_reviewing'    // PhasePlanレビュー中
  | 'ready'             // 開始可能
  | 'in_progress'       // 実行中
  | 'review_required'   // コードレビュー必要
  | 'reviewing'         // レビュー中
  | 'done';             // 完了

/** TDDサブステップ（詳細な進捗追跡） */
export type TddSubStep =
  | 'design.drafting'
  | 'design.reviewing'
  | 'design.revised'
  | 'test.writing'
  | 'test.reviewing'
  | 'test.red_verified'
  | 'implement.coding'
  | 'implement.green_verified'
  | 'refactor.cleaning'
  | 'refactor.verified';

/** 仕様書の状態 */
export type SpecStatus =
  | 'registered'   // 登録済み
  | 'refining'     // 精査中（AskUserQuestionループ中）
  | 'refined'      // 精査完了
  | 'reviewed';    // spec-reviewerでレビュー済み

/** Plan の状態 */
export type PlanStatus =
  | 'empty'        // 未作成
  | 'drafted'      // 作成済み（未レビュー）
  | 'reviewing'    // レビュー中
  | 'reviewed'     // レビュー済み
  | 'synced';      // state.jsonに同期済み

/** レビュー結果 */
export type ReviewResult = 'pass' | 'fail' | 'need_user_input';

// ============================================================
// Types - v2 State Structures
// ============================================================

/** 仕様書の状態 */
export interface SpecState {
  path: string;           // 仕様書ファイルパス
  status: SpecStatus;
  registeredAt: string;
  refinedAt?: string;
  reviewedAt?: string;
}

/** レビューイテレーションの履歴 */
export interface ReviewIteration {
  number: number;
  timestamp: string;
  criticalIssues: number;   // 🔴必須修正の数
  warnings: number;         // 🟡推奨修正の数
  reviewer: string;         // 'test-reviewer-fe' | 'test-reviewer-be' | 'plan-reviewer' | 'spec-reviewer' | 'code-reviewer'
  result: ReviewResult;
}

/** レビュー状態 */
export interface ReviewState {
  type: 'test' | 'plan' | 'spec' | 'code';
  target: string;           // ファイルパス or タスク名
  iteration: number;        // 現在のイテレーション回数
  history: ReviewIteration[];
  status: 'in_progress' | 'passed';
}

// ============================================================
// Types - Core (v1 compatible, v2 extended)
// ============================================================

export type TddStep = 'design' | 'test' | 'implement' | 'refactor';

export type PhaseStatus = 'pending' | 'in_progress' | 'done';
export type TaskStatus = 'pending' | 'in_progress' | 'done';

export interface TaskState {
  name: string;
  status: TaskStatus;
  description?: string;
  dependencies?: string[];
  tddStep?: TddStep;
  tddSubStep?: TddSubStep;  // v2: 詳細なTDDサブステップ
  files?: string[];         // 編集可能なファイルパターン
  tests?: string[];         // 実行するテストパターン
  startedAt?: string;
  completedAt?: string;
  testResult?: string;
  completedSubStep?: TddSubStep;  // v2: 完了時のsubstep (implement.green_verified or refactor.verified)
  review?: ReviewState;     // v2: レビュー状態
}

export interface PhaseState {
  name: string;
  status: PhaseStatus;
  workflowStatus?: PhaseWorkflowStatus;  // v2: 詳細なワークフロー状態
  planStatus?: PlanStatus;                // v2: フェーズPlanの状態
  description?: string;
  specs?: string[];                       // v2: このフェーズに関連する仕様書パス
  tasks: TaskState[];
  startedAt?: string;
  completedAt?: string;
  reviewStartedAt?: string;               // v2: コードレビュー開始時刻
  reviewCompletedAt?: string;             // v2: コードレビュー完了時刻
  codeReview?: ReviewState;               // v2: コードレビュー状態
  testResults?: {
    passed: number;
    failed: number;
    skipped: number;
  };
}

export interface ProjectState {
  version: number;
  workflowStatus?: ProjectWorkflowStatus;  // v2: プロジェクト全体のワークフロー状態
  planStatus?: PlanStatus;                  // v2: 全体Planの状態
  specs?: SpecState[];                      // v2: 仕様書の状態一覧
  currentPhase?: string;
  currentTask?: string;
  phases: PhaseState[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// Constants
// ============================================================

const MESH_DIR = '.mesh';
const STATE_FILE = 'state.json';
const STATE_VERSION = 2;  // v2: 詳細なワークフロー状態をサポート

// ============================================================
// File Operations
// ============================================================

function getMeshDir(cwd: string = process.cwd()): string {
  return join(cwd, MESH_DIR);
}

function getStatePath(cwd: string = process.cwd()): string {
  return join(getMeshDir(cwd), STATE_FILE);
}

export function ensureMeshDir(cwd: string = process.cwd()): void {
  const dir = getMeshDir(cwd);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

export function ensurePhaseDir(phaseName: string, cwd: string = process.cwd()): void {
  const dir = join(getMeshDir(cwd), 'phases', phaseName);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

export function ensureSpecsDir(cwd: string = process.cwd()): void {
  const dir = join(getMeshDir(cwd), 'specs');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

export function ensureReviewsDir(
  type: 'spec' | 'plan' | 'test' | 'code',
  phaseName?: string,
  cwd: string = process.cwd()
): void {
  let dir: string;
  if ((type === 'test' || type === 'code') && phaseName) {
    dir = join(getMeshDir(cwd), 'phases', phaseName, 'reviews');
  } else {
    dir = join(getMeshDir(cwd), 'reviews', `${type}-reviews`);
  }
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

// ============================================================
// Migration
// ============================================================

/**
 * v1 → v2 マイグレーション
 * 新しいワークフロー状態フィールドを追加
 */
export function migrateStateV1ToV2(state: ProjectState): ProjectState {
  if (state.version >= 2) {
    return state;
  }

  // プロジェクトワークフロー状態を推論
  const workflowStatus: ProjectWorkflowStatus =
    state.phases.length > 0 ? 'ready' : 'plan_required';

  // Plan状態を推論
  const planStatus: PlanStatus =
    state.phases.length > 0 ? 'synced' : 'empty';

  // 各フェーズを変換
  const migratedPhases: PhaseState[] = state.phases.map((phase) => {
    // PhaseWorkflowStatusを推論
    let phaseWorkflowStatus: PhaseWorkflowStatus;
    if (phase.status === 'done') {
      phaseWorkflowStatus = 'done';
    } else if (phase.status === 'in_progress') {
      phaseWorkflowStatus = 'in_progress';
    } else {
      phaseWorkflowStatus = 'pending';
    }

    // 各タスクを変換
    const migratedTasks: TaskState[] = phase.tasks.map((task) => ({
      ...task,
      // TddSubStepを推論（既存のtddStepから）
      tddSubStep: task.tddStep
        ? (`${task.tddStep}.drafting` as TddSubStep)
        : undefined,
    }));

    return {
      ...phase,
      workflowStatus: phaseWorkflowStatus,
      planStatus: 'synced' as PlanStatus, // 既存のPhaseはすべてsynced扱い
      tasks: migratedTasks,
    };
  });

  return {
    ...state,
    version: 2,
    workflowStatus,
    planStatus,
    specs: [], // 既存プロジェクトは仕様書なし
    phases: migratedPhases,
  };
}

// ============================================================
// State CRUD
// ============================================================

/**
 * 状態を読み込み
 * v1形式の場合は自動的にv2にマイグレーション
 */
export function loadState(cwd: string = process.cwd()): ProjectState | null {
  const path = getStatePath(cwd);
  if (!existsSync(path)) {
    return null;
  }
  try {
    const content = readFileSync(path, 'utf-8');
    let state = JSON.parse(content) as ProjectState;

    // v1 → v2 マイグレーション
    if (state.version < 2) {
      state = migrateStateV1ToV2(state);
      saveState(state, cwd);
    }

    return state;
  } catch {
    return null;
  }
}

/**
 * 状態を保存
 */
export function saveState(state: ProjectState, cwd: string = process.cwd()): void {
  ensureMeshDir(cwd);
  state.updatedAt = new Date().toISOString();
  writeFileSync(getStatePath(cwd), JSON.stringify(state, null, 2));
}

/**
 * 初期状態を作成
 */
export function initState(cwd: string = process.cwd()): ProjectState {
  const state: ProjectState = {
    version: STATE_VERSION,
    workflowStatus: 'initializing',  // v2: 初期状態
    planStatus: 'empty',              // v2: Plan未作成
    specs: [],                        // v2: 仕様書なし
    phases: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  saveState(state, cwd);
  return state;
}

/**
 * 状態を取得（なければ初期化）
 */
export function getOrInitState(cwd: string = process.cwd()): ProjectState {
  return loadState(cwd) ?? initState(cwd);
}

// ============================================================
// Phase Operations
// ============================================================

/**
 * Phaseを追加
 */
export function addPhase(
  name: string,
  description?: string,
  cwd: string = process.cwd()
): PhaseState {
  const state = getOrInitState(cwd);

  // 既存チェック
  if (state.phases.find((p) => p.name === name)) {
    throw new Error(`Phase "${name}" already exists.`);
  }

  const phase: PhaseState = {
    name,
    status: 'pending',
    workflowStatus: 'plan_required',  // v2: Plan未作成
    planStatus: 'empty',               // v2: Plan未作成
    description,
    specs: [],                         // v2: 関連仕様書なし
    tasks: [],
  };

  state.phases.push(phase);
  saveState(state, cwd);
  ensurePhaseDir(name, cwd);

  return phase;
}

/**
 * Phaseを開始
 */
export function startPhase(name: string, cwd: string = process.cwd()): PhaseState {
  const state = getOrInitState(cwd);

  const phase = state.phases.find((p) => p.name === name);
  if (!phase) {
    throw new Error(`Phase "${name}" not found.`);
  }

  // 他のPhaseがin_progressの場合はエラー
  const activePhase = state.phases.find((p) => p.status === 'in_progress');
  if (activePhase && activePhase.name !== name) {
    throw new Error(
      `Phase "${activePhase.name}" is in progress. Complete it first with: mesh phase --done`
    );
  }

  phase.status = 'in_progress';
  phase.workflowStatus = 'in_progress';  // v2: ワークフロー状態も更新
  phase.startedAt = new Date().toISOString();
  state.currentPhase = name;
  state.currentTask = undefined;

  saveState(state, cwd);
  return phase;
}

/**
 * Phaseを完了
 */
export function completePhase(
  testResults: { passed: number; failed: number; skipped: number },
  cwd: string = process.cwd()
): PhaseState {
  const state = getOrInitState(cwd);

  if (!state.currentPhase) {
    throw new Error('No active phase.');
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) {
    throw new Error(`Phase "${state.currentPhase}" not found.`);
  }

  // 全Taskが完了しているかチェック
  const incompleteTasks = phase.tasks.filter((t) => t.status !== 'done');
  if (incompleteTasks.length > 0) {
    throw new Error(
      `Cannot complete phase. ${incompleteTasks.length} task(s) remaining:\n` +
        incompleteTasks.map((t) => `  - ${t.name}`).join('\n')
    );
  }

  phase.status = 'done';
  phase.workflowStatus = 'done';  // v2: ワークフロー状態も更新
  phase.completedAt = new Date().toISOString();
  phase.testResults = testResults;
  state.currentPhase = undefined;
  state.currentTask = undefined;

  saveState(state, cwd);
  return phase;
}

/**
 * 現在のPhaseを取得
 */
export function getCurrentPhase(cwd: string = process.cwd()): PhaseState | null {
  const state = loadState(cwd);
  if (!state?.currentPhase) return null;
  return state.phases.find((p) => p.name === state.currentPhase) ?? null;
}

/**
 * 完了済みPhaseを取得
 */
export function getCompletedPhases(cwd: string = process.cwd()): PhaseState[] {
  const state = loadState(cwd);
  if (!state) return [];
  return state.phases.filter((p) => p.status === 'done');
}

// ============================================================
// Task Operations
// ============================================================

/**
 * Taskを追加
 */
export function addTask(
  phaseName: string,
  taskName: string,
  cwd: string = process.cwd()
): TaskState {
  const state = getOrInitState(cwd);

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase) {
    throw new Error(`Phase "${phaseName}" not found.`);
  }

  // 既存チェック
  if (phase.tasks.find((t) => t.name === taskName)) {
    throw new Error(`Task "${taskName}" already exists in phase "${phaseName}".`);
  }

  const task: TaskState = {
    name: taskName,
    status: 'pending',
  };

  phase.tasks.push(task);
  saveState(state, cwd);

  return task;
}

/**
 * Taskを開始
 */
export function startTask(
  taskName: string,
  options: { files?: string[]; tests?: string[] } = {},
  cwd: string = process.cwd()
): TaskState {
  const state = getOrInitState(cwd);

  if (!state.currentPhase) {
    throw new Error('No active phase. Start a phase first with: mesh phase --start <name>');
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) {
    throw new Error(`Phase "${state.currentPhase}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === taskName);
  if (!task) {
    throw new Error(`Task "${taskName}" not found in phase "${state.currentPhase}".`);
  }

  // 依存関係チェック
  if (task.dependencies && task.dependencies.length > 0) {
    const unmet = task.dependencies.filter((dep) => {
      const depTask = phase.tasks.find((t) => t.name === dep);
      return !depTask || depTask.status !== 'done';
    });
    if (unmet.length > 0) {
      throw new Error(
        `Cannot start task "${taskName}". Dependencies not complete:\n` +
          unmet.map((d) => `  - ${d}`).join('\n')
      );
    }
  }

  // 他のTaskがin_progressの場合はエラー
  if (state.currentTask && state.currentTask !== taskName) {
    throw new Error(
      `Task "${state.currentTask}" is in progress. Complete it first with: mesh work --done`
    );
  }

  task.status = 'in_progress';
  task.startedAt = new Date().toISOString();

  // バッチモードで既にtddStepが設定されている場合の処理
  if (!task.tddStep) {
    // 未設定の場合はdesignから開始
    task.tddStep = 'design';
    task.tddSubStep = 'design.drafting';
  } else if (task.tddSubStep === 'test.red_verified') {
    // テストレビュー完了済み → 実装フェーズに自動遷移
    task.tddStep = 'implement';
    task.tddSubStep = 'implement.coding';
  }

  if (options.files) task.files = options.files;
  if (options.tests) task.tests = options.tests;
  state.currentTask = taskName;

  saveState(state, cwd);
  return task;
}

/**
 * Taskを完了
 */
export function completeTask(
  testResult: string,
  completedSubStep?: TddSubStep,
  cwd: string = process.cwd()
): TaskState {
  const state = getOrInitState(cwd);

  if (!state.currentPhase || !state.currentTask) {
    throw new Error('No active task.');
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) {
    throw new Error(`Phase "${state.currentPhase}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === state.currentTask);
  if (!task) {
    throw new Error(`Task "${state.currentTask}" not found.`);
  }

  task.status = 'done';
  task.completedAt = new Date().toISOString();
  task.testResult = testResult;
  // v2: 完了時のサブステップを記録（どのフェーズで完了したか追跡用）
  task.completedSubStep = completedSubStep ??
    (task.tddStep === 'refactor' ? 'refactor.verified' : 'implement.green_verified');
  task.tddStep = undefined;
  task.tddSubStep = undefined;
  state.currentTask = undefined;

  saveState(state, cwd);
  return task;
}

/**
 * 現在のTaskを取得
 */
export function getCurrentTask(cwd: string = process.cwd()): TaskState | null {
  const state = loadState(cwd);
  if (!state?.currentPhase || !state?.currentTask) return null;

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) return null;

  return phase.tasks.find((t) => t.name === state.currentTask) ?? null;
}

/**
 * Taskを中止
 */
export function abortTask(cwd: string = process.cwd()): TaskState {
  const state = getOrInitState(cwd);

  if (!state.currentPhase || !state.currentTask) {
    throw new Error('No active task to abort.');
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) {
    throw new Error(`Phase "${state.currentPhase}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === state.currentTask);
  if (!task) {
    throw new Error(`Task "${state.currentTask}" not found.`);
  }

  // タスクをpendingに戻す
  task.status = 'pending';
  task.tddStep = undefined;
  task.tddSubStep = undefined;
  task.startedAt = undefined;
  state.currentTask = undefined;

  saveState(state, cwd);
  return task;
}

// ============================================================
// TDD Step Operations
// ============================================================

const TDD_ORDER: TddStep[] = ['design', 'test', 'implement', 'refactor'];

/** TddSubStepからTddStepを抽出 */
function getTddStepFromSubStep(subStep: TddSubStep): TddStep {
  return subStep.split('.')[0] as TddStep;
}

/** TddStepのデフォルトサブステップ */
const DEFAULT_SUB_STEPS: Record<TddStep, TddSubStep> = {
  design: 'design.drafting',
  test: 'test.writing',
  implement: 'implement.coding',
  refactor: 'refactor.cleaning',
};

/**
 * TDDステップを進める
 */
export function setTddStep(step: TddStep, cwd: string = process.cwd()): TaskState {
  const state = getOrInitState(cwd);

  if (!state.currentPhase || !state.currentTask) {
    throw new Error('No active work. Start with: mesh work --tests "tests/..."');
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) {
    throw new Error(`Phase "${state.currentPhase}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === state.currentTask);
  if (!task) {
    throw new Error(`Task "${state.currentTask}" not found.`);
  }

  // ブロック条件: design.revised 完了前に test へ進めない
  if (step === 'test' && task.tddSubStep !== 'design.revised') {
    throw new Error(
      'Design review is not complete. Complete design review first:\n' +
      '  1. mesh design batch review --phase <name>\n' +
      '  2. mesh design batch mark-reviewed --phase <name> --task <task> --pass'
    );
  }

  // ブロック条件: test review 完了前に implement へ進めない
  if (step === 'implement' && task.review && task.review.status !== 'passed') {
    throw new Error(
      'Test review is not passed. Complete test review first:\n' +
      '  1. mesh test batch review --phase <name>\n' +
      '  2. mesh test batch mark-reviewed --phase <name> --task <task> --pass'
    );
  }

  // ブロック条件: implement.green_verified 完了前に refactor へ進めない
  if (step === 'refactor' && task.tddSubStep !== 'implement.green_verified') {
    throw new Error(
      'Implementation is not GREEN verified. Complete implementation first:\n' +
      '  1. Run tests and verify all pass\n' +
      '  2. mesh work --done'
    );
  }

  task.tddStep = step;
  task.tddSubStep = DEFAULT_SUB_STEPS[step];  // v2: デフォルトサブステップを設定
  saveState(state, cwd);

  return task;
}

/**
 * TDDサブステップを設定（v2）
 */
export function setTddSubStep(subStep: TddSubStep, cwd: string = process.cwd()): TaskState {
  const state = getOrInitState(cwd);

  if (!state.currentPhase || !state.currentTask) {
    throw new Error('No active work. Start with: mesh work --tests "tests/..."');
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) {
    throw new Error(`Phase "${state.currentPhase}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === state.currentTask);
  if (!task) {
    throw new Error(`Task "${state.currentTask}" not found.`);
  }

  // サブステップからメインステップを抽出して整合性チェック
  const mainStep = getTddStepFromSubStep(subStep);
  if (task.tddStep !== mainStep) {
    throw new Error(
      `SubStep "${subStep}" does not match current step "${task.tddStep}". ` +
      `Set the main step first with: mesh tdd --step ${mainStep}`
    );
  }

  // バリデーション: GREEN 確認済みサブステップへの直接設定は禁止
  // これらは mesh work --done や mesh refactor --done でのみ設定可能
  if (subStep === 'implement.green_verified') {
    throw new Error(
      'Cannot set implement.green_verified directly.\n' +
      'Use "mesh work --done" after tests pass to verify GREEN status.'
    );
  }
  if (subStep === 'refactor.verified') {
    throw new Error(
      'Cannot set refactor.verified directly.\n' +
      'Use "mesh refactor --done" after tests pass to verify GREEN status.'
    );
  }

  task.tddSubStep = subStep;
  saveState(state, cwd);

  return task;
}

/**
 * 次のTDDステップを取得
 */
export function getNextTddStep(current: TddStep): TddStep | null {
  const idx = TDD_ORDER.indexOf(current);
  if (idx >= 0 && idx < TDD_ORDER.length - 1) {
    return TDD_ORDER[idx + 1] as TddStep;
  }
  return null;
}

/**
 * TDDステップの表示名
 */
export function getTddStepDisplayName(step: TddStep): string {
  const names: Record<TddStep, string> = {
    design: 'DESIGN (設計)',
    test: 'TEST (RED)',
    implement: 'IMPLEMENT (GREEN)',
    refactor: 'REFACTOR',
  };
  return names[step];
}

/**
 * TDDサブステップの表示名（v2）
 */
export function getTddSubStepDisplayName(subStep: TddSubStep): string {
  const names: Record<TddSubStep, string> = {
    'design.drafting': '設計ドラフト作成中',
    'design.reviewing': '設計レビュー中',
    'design.revised': '設計レビュー反映済み',
    'test.writing': 'テスト作成中',
    'test.reviewing': 'テストレビュー中',
    'test.red_verified': 'RED確認済み（失敗テストあり）',
    'implement.coding': '実装中',
    'implement.green_verified': 'GREEN確認済み（テスト通過）',
    'refactor.cleaning': 'リファクタリング中',
    'refactor.verified': 'リファクタ後もGREEN確認済み',
  };
  return names[subStep] || subStep;
}

// ============================================================
// Workflow Status Computation (v2)
// ============================================================

/**
 * プロジェクトのワークフロー状態を計算
 */
export function computeProjectWorkflowStatus(cwd: string = process.cwd()): ProjectWorkflowStatus {
  const meshDir = getMeshDir(cwd);

  // .mesh/ がない
  if (!existsSync(meshDir)) {
    return 'not_initialized';
  }

  // state.json がない
  const state = loadState(cwd);
  if (!state) {
    return 'initializing';
  }

  // 仕様書が登録されていない or 精査されていない
  if (state.specs && state.specs.length > 0) {
    const unrefinedSpecs = state.specs.filter(
      (s) => s.status !== 'refined' && s.status !== 'reviewed'
    );
    if (unrefinedSpecs.length > 0) {
      return 'spec_required';
    }
  }

  // plan.md がない or 空テンプレート
  if (state.planStatus === 'empty') {
    return 'plan_required';
  }

  // plan.md はあるが state.phases が空または未sync
  if (state.planStatus !== 'synced') {
    return 'plan_reviewing';
  }

  return 'ready';
}

/**
 * Phaseのワークフロー状態を計算
 */
export function computePhaseWorkflowStatus(
  phase: PhaseState,
  previousPhaseDone: boolean
): PhaseWorkflowStatus {
  // 前Phaseが未完了
  if (!previousPhaseDone && phase.status === 'pending') {
    return 'pending';
  }

  // Phase Plan が空
  if (phase.planStatus === 'empty') {
    return 'plan_required';
  }

  // Plan作成済みだが確定前
  if (phase.planStatus && phase.planStatus !== 'synced' && phase.planStatus !== 'reviewed') {
    return 'plan_reviewing';
  }

  // 確定済みだが未開始
  if (phase.status === 'pending') {
    return 'ready';
  }

  // 実行中
  if (phase.status === 'in_progress') {
    const allTasksDone = phase.tasks.every((t) => t.status === 'done');
    if (allTasksDone && phase.tasks.length > 0) {
      // コードレビュー状態
      if (phase.codeReview?.status === 'passed') {
        return 'reviewing'; // レビュー済み、回帰テスト待ち
      }
      return 'review_required';
    }
    return 'in_progress';
  }

  return 'done';
}

/**
 * プロジェクトワークフロー状態の表示名
 */
export function getProjectWorkflowStatusDisplayName(status: ProjectWorkflowStatus): string {
  const names: Record<ProjectWorkflowStatus, string> = {
    not_initialized: '❌ 未初期化 (mesh init を実行)',
    initializing: '⚙️  初期化中...',
    spec_required: '📝 仕様書の精査が必要 (mesh spec refine)',
    plan_required: '📋 全体Planが必要 (mesh plan create)',
    plan_reviewing: '👀 Plan レビュー中 (mesh plan --sync)',
    ready: '✅ 開始可能',
  };
  return names[status];
}

/**
 * Phaseワークフロー状態の表示名
 */
export function getPhaseWorkflowStatusDisplayName(status: PhaseWorkflowStatus): string {
  const names: Record<PhaseWorkflowStatus, string> = {
    pending: '⏳ 待機中（前Phaseの完了待ち）',
    plan_required: '📋 Phase Plan が必要',
    plan_reviewing: '👀 Phase Plan レビュー中',
    ready: '✅ 開始可能',
    in_progress: '🔄 実行中',
    review_required: '🔍 コードレビューが必要',
    reviewing: '👀 レビュー中',
    done: '✓ 完了',
  };
  return names[status];
}

// ============================================================
// Utility
// ============================================================

/**
 * 全テストファイルのパターンを取得（回帰テスト用）
 */
export function getAllTestPatterns(cwd: string = process.cwd()): string[] {
  const state = loadState(cwd);
  if (!state) return [];

  const patterns = new Set<string>();

  for (const phase of state.phases) {
    for (const task of phase.tasks) {
      if (task.tests) {
        task.tests.forEach((t) => patterns.add(t));
      }
    }
  }

  return Array.from(patterns);
}

/**
 * 完了済みPhaseのテストパターンを取得（回帰テスト用）
 */
export function getCompletedPhasesTestPatterns(cwd: string = process.cwd()): string[] {
  const state = loadState(cwd);
  if (!state) return [];

  const patterns = new Set<string>();

  for (const phase of state.phases) {
    if (phase.status === 'done') {
      for (const task of phase.tasks) {
        if (task.tests) {
          task.tests.forEach((t) => patterns.add(t));
        }
      }
    }
  }

  return Array.from(patterns);
}

// ============================================================
// Batch Operations (currentTask を使わない並列処理用)
// ============================================================

/**
 * 完了済みタスクをリファクタ用に再開
 */
export function reopenTaskForRefactor(
  taskName: string,
  cwd: string = process.cwd()
): TaskState {
  const state = getOrInitState(cwd);

  if (!state.currentPhase) {
    throw new Error('No active phase. Start a phase first with: mesh phase --start <name>');
  }

  const phase = state.phases.find((p) => p.name === state.currentPhase);
  if (!phase) {
    throw new Error(`Phase "${state.currentPhase}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === taskName);
  if (!task) {
    throw new Error(`Task "${taskName}" not found in phase "${state.currentPhase}".`);
  }

  if (task.status !== 'done') {
    throw new Error(`Task "${taskName}" is not completed. Only completed tasks can be refactored.`);
  }

  if (task.completedSubStep === 'refactor.verified') {
    throw new Error(`Task "${taskName}" has already been refactored.`);
  }

  // 他のTaskがin_progressの場合はエラー
  if (state.currentTask) {
    throw new Error(
      `Task "${state.currentTask}" is in progress. Complete it first with: mesh work --done`
    );
  }

  // リファクタ用に再開
  task.status = 'in_progress';
  task.tddStep = 'refactor';
  task.tddSubStep = 'refactor.cleaning';
  task.completedSubStep = undefined;  // 一旦リセット
  state.currentTask = taskName;

  saveState(state, cwd);
  return task;
}

/**
 * タスクのTDDステップを直接更新（currentTaskを経由しない）
 * バッチモード用: 複数タスクを並列で処理する際に使用
 */
export function setTaskTddStepDirect(
  phaseName: string,
  taskName: string,
  step: TddStep,
  subStep?: TddSubStep,
  cwd: string = process.cwd()
): TaskState {
  const state = getOrInitState(cwd);

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase) {
    throw new Error(`Phase "${phaseName}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === taskName);
  if (!task) {
    throw new Error(`Task "${taskName}" not found in phase "${phaseName}".`);
  }

  // ブロック条件: design.revised 完了前に test へ進めない
  if (step === 'test' && task.tddSubStep !== 'design.revised') {
    throw new Error(
      `Task "${taskName}": Design review is not complete.\n` +
      '  Complete design review first:\n' +
      `  1. mesh design batch review --phase ${phaseName}\n` +
      `  2. mesh design batch mark-reviewed --phase ${phaseName} --task "${taskName}" --pass`
    );
  }

  // ブロック条件: test review 完了前に implement へ進めない
  if (step === 'implement' && task.review?.status !== 'passed') {
    throw new Error(
      `Task "${taskName}": Test review is not passed.\n` +
      '  Complete test review first:\n' +
      `  1. mesh test batch review --phase ${phaseName}\n` +
      `  2. mesh test batch mark-reviewed --phase ${phaseName} --task "${taskName}" --pass`
    );
  }

  // ブロック条件: implement.green_verified 完了前に refactor へ進めない
  if (step === 'refactor' && task.tddSubStep !== 'implement.green_verified') {
    throw new Error(
      `Task "${taskName}": Implementation is not GREEN verified.\n` +
      '  Complete implementation first:\n' +
      '  1. Run tests and verify all pass\n' +
      '  2. mesh work --done'
    );
  }

  // バリデーション: GREEN 確認済みサブステップへの直接設定は禁止
  if (subStep === 'implement.green_verified') {
    throw new Error(
      `Task "${taskName}": Cannot set implement.green_verified directly.\n` +
      'Use "mesh work --done" after tests pass to verify GREEN status.'
    );
  }
  if (subStep === 'refactor.verified') {
    throw new Error(
      `Task "${taskName}": Cannot set refactor.verified directly.\n` +
      'Use "mesh refactor --done" after tests pass to verify GREEN status.'
    );
  }

  task.tddStep = step;
  task.tddSubStep = subStep ?? DEFAULT_SUB_STEPS[step];

  // currentTask は設定しない（バッチモードの特徴）

  saveState(state, cwd);
  return task;
}

/**
 * Phase内の指定ステータスのタスク一覧を取得
 */
export function getPhaseTasksByStatus(
  phaseName: string,
  status: TaskStatus | TaskStatus[],
  cwd: string = process.cwd()
): TaskState[] {
  const state = loadState(cwd);
  if (!state) return [];

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase) {
    throw new Error(`Phase "${phaseName}" not found.`);
  }

  const statuses = Array.isArray(status) ? status : [status];
  return phase.tasks.filter((t) => statuses.includes(t.status));
}

/**
 * Phase内の指定TDDステップのタスク一覧を取得
 */
export function getPhaseTasksByTddStep(
  phaseName: string,
  step: TddStep | TddStep[],
  cwd: string = process.cwd()
): TaskState[] {
  const state = loadState(cwd);
  if (!state) return [];

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase) {
    throw new Error(`Phase "${phaseName}" not found.`);
  }

  const steps = Array.isArray(step) ? step : [step];
  return phase.tasks.filter((t) => t.tddStep && steps.includes(t.tddStep));
}

/**
 * タスクのレビュー状態を直接更新（バッチモード用）
 */
export function setTaskReviewDirect(
  phaseName: string,
  taskName: string,
  passed: boolean,
  cwd: string = process.cwd()
): TaskState {
  const state = getOrInitState(cwd);

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase) {
    throw new Error(`Phase "${phaseName}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === taskName);
  if (!task) {
    throw new Error(`Task "${taskName}" not found in phase "${phaseName}".`);
  }

  if (!task.review) {
    task.review = {
      type: 'test',
      target: task.tests?.join(', ') ?? taskName,
      iteration: 1,
      history: [],
      status: 'in_progress',
    };
  }

  if (passed) {
    task.review.status = 'passed';
    task.tddSubStep = 'test.red_verified';
    // 自動遷移: test review PASS → implement.coding
    task.tddStep = 'implement';
    task.tddSubStep = 'implement.coding';
  } else {
    task.review.iteration += 1;
    // FAILの場合はtest.writingに戻す
    task.tddSubStep = 'test.writing';
  }

  task.review.history.push({
    number: task.review.iteration,
    timestamp: new Date().toISOString(),
    criticalIssues: passed ? 0 : 1,
    warnings: 0,
    reviewer: 'test-reviewer-fe',  // デフォルト。BE は手動で記録
    result: passed ? 'pass' : 'fail',
  });

  saveState(state, cwd);
  return task;
}

// ============================================================
// Reset Operations
// ============================================================

/**
 * タスクをリセット（pendingに戻す）
 */
export function resetTask(
  phaseName: string,
  taskName: string,
  cwd: string = process.cwd()
): TaskState {
  const state = getOrInitState(cwd);

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase) {
    throw new Error(`Phase "${phaseName}" not found.`);
  }

  const task = phase.tasks.find((t) => t.name === taskName);
  if (!task) {
    throw new Error(`Task "${taskName}" not found in phase "${phaseName}".`);
  }

  // currentTask がこのタスクならクリア
  if (state.currentTask === taskName) {
    state.currentTask = undefined;
  }

  // タスクをリセット
  task.status = 'pending';
  task.tddStep = undefined;
  task.tddSubStep = undefined;
  task.startedAt = undefined;
  task.completedAt = undefined;
  task.testResult = undefined;
  task.completedSubStep = undefined;
  task.review = undefined;

  saveState(state, cwd);
  return task;
}

/**
 * フェーズをリセット（全タスクをpendingに戻す）
 */
export function resetPhase(
  phaseName: string,
  cwd: string = process.cwd()
): PhaseState {
  const state = getOrInitState(cwd);

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase) {
    throw new Error(`Phase "${phaseName}" not found.`);
  }

  // currentPhase / currentTask がこのフェーズならクリア
  if (state.currentPhase === phaseName) {
    state.currentPhase = undefined;
    state.currentTask = undefined;
  }

  // フェーズをリセット
  phase.status = 'pending';
  phase.workflowStatus = 'ready';
  phase.startedAt = undefined;
  phase.completedAt = undefined;
  phase.reviewStartedAt = undefined;
  phase.reviewCompletedAt = undefined;
  phase.codeReview = undefined;
  phase.testResults = undefined;

  // 全タスクをリセット
  for (const task of phase.tasks) {
    task.status = 'pending';
    task.tddStep = undefined;
    task.tddSubStep = undefined;
    task.startedAt = undefined;
    task.completedAt = undefined;
    task.testResult = undefined;
    task.completedSubStep = undefined;
    task.review = undefined;
  }

  saveState(state, cwd);
  return phase;
}
