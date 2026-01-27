/**
 * Spec Management
 *
 * 仕様書の登録・精査・レビュー状態を管理。
 * specs/index.json で仕様書一覧と状態を追跡する。
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  ensureSpecsDir,
  loadState,
  saveState,
  getOrInitState,
  type SpecState,
} from './state.js';

// ============================================================
// Constants
// ============================================================

const MESH_DIR = '.mesh';
const SPECS_DIR = 'specs';
const SPECS_INDEX_FILE = 'index.json';

function getMeshDir(cwd: string = process.cwd()): string {
  return join(cwd, MESH_DIR);
}

function getSpecsIndexPath(cwd: string = process.cwd()): string {
  return join(getMeshDir(cwd), SPECS_DIR, SPECS_INDEX_FILE);
}

function normalizeSpecPath(specPath: string, cwd: string = process.cwd()): string {
  return relative(cwd, join(cwd, specPath));
}

// ============================================================
// Spec Operations
// ============================================================

/**
 * 仕様書を登録
 */
export function registerSpec(
  specPath: string,
  cwd: string = process.cwd()
): SpecState {
  const state = getOrInitState(cwd);
  ensureSpecsDir(cwd);

  // パスを正規化（相対パス）
  const normalizedPath = normalizeSpecPath(specPath, cwd);

  // 既存チェック
  if (!state.specs) {
    state.specs = [];
  }

  const existing = state.specs.find((s) => s.path === normalizedPath);
  if (existing) {
    throw new Error(`Spec "${normalizedPath}" is already registered.`);
  }

  // ファイル存在チェック
  const fullPath = join(cwd, normalizedPath);
  if (!existsSync(fullPath)) {
    throw new Error(`Spec file not found: ${normalizedPath}`);
  }

  const spec: SpecState = {
    path: normalizedPath,
    status: 'registered',
    registeredAt: new Date().toISOString(),
  };

  state.specs.push(spec);

  // workflowStatus を更新
  if (state.workflowStatus === 'initializing') {
    state.workflowStatus = 'spec_required';
  }

  saveState(state, cwd);
  saveSpecsIndex(state.specs, cwd);

  return spec;
}

/**
 * 仕様書の精査を開始
 */
export function startRefineSpec(
  specPath: string,
  cwd: string = process.cwd()
): SpecState {
  const state = getOrInitState(cwd);

  if (!state.specs) {
    throw new Error('No specs registered. Run: mesh spec register <file>');
  }

  const normalizedPath = normalizeSpecPath(specPath, cwd);
  const spec = state.specs.find((s) => s.path === normalizedPath);
  if (!spec) {
    throw new Error(`Spec "${normalizedPath}" not found. Run: mesh spec register ${normalizedPath}`);
  }

  if (spec.status !== 'registered') {
    throw new Error(`Spec "${specPath}" is already ${spec.status}.`);
  }

  spec.status = 'refining';
  saveState(state, cwd);
  saveSpecsIndex(state.specs, cwd);

  return spec;
}

/**
 * 仕様書の精査を完了
 */
export function completeRefineSpec(
  specPath: string,
  cwd: string = process.cwd()
): SpecState {
  const state = getOrInitState(cwd);

  if (!state.specs) {
    throw new Error('No specs registered.');
  }

  const normalizedPath = normalizeSpecPath(specPath, cwd);
  const spec = state.specs.find((s) => s.path === normalizedPath);
  if (!spec) {
    throw new Error(`Spec "${normalizedPath}" not found.`);
  }

  spec.status = 'refined';
  spec.refinedAt = new Date().toISOString();

  // 全仕様書が精査済みか確認
  const allRefined = state.specs.every(
    (s) => s.status === 'refined' || s.status === 'reviewed'
  );
  if (allRefined && state.workflowStatus === 'spec_required') {
    state.workflowStatus = 'plan_required';
  }

  saveState(state, cwd);
  saveSpecsIndex(state.specs, cwd);

  return spec;
}

/**
 * 仕様書のレビューを完了
 */
export function completeReviewSpec(
  specPath: string,
  cwd: string = process.cwd()
): SpecState {
  const state = getOrInitState(cwd);

  if (!state.specs) {
    throw new Error('No specs registered.');
  }

  const normalizedPath = normalizeSpecPath(specPath, cwd);
  const spec = state.specs.find((s) => s.path === normalizedPath);
  if (!spec) {
    throw new Error(`Spec "${normalizedPath}" not found.`);
  }

  if (spec.status !== 'refined') {
    throw new Error(
      `Spec "${specPath}" must be refined first. Current status: ${spec.status}`
    );
  }

  spec.status = 'reviewed';
  spec.reviewedAt = new Date().toISOString();

  saveState(state, cwd);
  saveSpecsIndex(state.specs, cwd);

  return spec;
}

/**
 * 仕様書一覧を取得
 */
export function listSpecs(cwd: string = process.cwd()): SpecState[] {
  const state = loadState(cwd);
  return state?.specs || [];
}

/**
 * 仕様書を取得
 */
export function getSpec(
  specPath: string,
  cwd: string = process.cwd()
): SpecState | null {
  const state = loadState(cwd);
  const normalizedPath = normalizeSpecPath(specPath, cwd);
  return state?.specs?.find((s) => s.path === normalizedPath) ?? null;
}

/**
 * 未精査の仕様書を取得
 */
export function getUnrefinedSpecs(cwd: string = process.cwd()): SpecState[] {
  const state = loadState(cwd);
  if (!state?.specs) return [];
  return state.specs.filter(
    (s) => s.status !== 'refined' && s.status !== 'reviewed'
  );
}

/**
 * 全仕様書が精査/レビュー済みかチェック
 */
export function areAllSpecsRefined(cwd: string = process.cwd()): boolean {
  const state = loadState(cwd);
  if (!state?.specs || state.specs.length === 0) return true;
  return state.specs.every(
    (s) => s.status === 'refined' || s.status === 'reviewed'
  );
}

/**
 * 全仕様書がレビュー済みかチェック
 */
export function areAllSpecsReviewed(cwd: string = process.cwd()): boolean {
  const state = loadState(cwd);
  if (!state?.specs || state.specs.length === 0) return true;
  return state.specs.every((s) => s.status === 'reviewed');
}

// ============================================================
// Specs Index File Operations
// ============================================================

/**
 * specs/index.json を保存
 */
function saveSpecsIndex(specs: SpecState[], cwd: string = process.cwd()): void {
  ensureSpecsDir(cwd);
  const indexPath = getSpecsIndexPath(cwd);
  writeFileSync(indexPath, JSON.stringify({ specs }, null, 2));
}

/**
 * specs/index.json を読み込み
 */
export function loadSpecsIndex(
  cwd: string = process.cwd()
): { specs: SpecState[] } | null {
  const indexPath = getSpecsIndexPath(cwd);
  if (!existsSync(indexPath)) return null;
  try {
    return JSON.parse(readFileSync(indexPath, 'utf-8'));
  } catch {
    return null;
  }
}

// ============================================================
// Blocking Conditions
// ============================================================

/**
 * Plan作成のブロック条件をチェック
 * 全仕様書が refined/reviewed でない場合はエラー
 */
export function assertCanCreatePlan(
  cwd: string = process.cwd(),
  options: { requireReviewed?: boolean } = {}
): void {
  const state = loadState(cwd);

  if (!state?.specs || state.specs.length === 0) {
    // 仕様書が登録されていない場合はOK（レガシー互換）
    return;
  }

  const requireReviewed = options.requireReviewed ?? true;
  const invalidSpecs = requireReviewed
    ? state.specs.filter((s) => s.status !== 'reviewed')
    : state.specs.filter((s) => s.status !== 'refined' && s.status !== 'reviewed');

  if (invalidSpecs.length > 0) {
    const specList = invalidSpecs.map((s) => `  - ${s.path} [${s.status}]`).join('\n');
    const requirement = requireReviewed ? 'reviewed' : 'refined/reviewed';
    throw new Error(
      `Cannot create plan. The following specs must be ${requirement} first:\n${specList}\n\n` +
        `Run: mesh spec refine <spec-file> and mesh spec review <spec-file>`
    );
  }
}

/**
 * Phase開始のブロック条件をチェック
 * 関連仕様書が reviewed でない場合はエラー
 */
export function assertCanStartPhase(
  phaseName: string,
  cwd: string = process.cwd()
): void {
  const state = loadState(cwd);
  if (!state) return;

  const phase = state.phases.find((p) => p.name === phaseName);
  if (!phase?.specs || phase.specs.length === 0) {
    // このフェーズに関連する仕様書がない場合はOK
    return;
  }

  const unreviewed = phase.specs.filter((specPath) => {
    const spec = state.specs?.find((s) => s.path === specPath);
    return spec && spec.status !== 'reviewed';
  });

  if (unreviewed.length > 0) {
    throw new Error(
      `Cannot start phase "${phaseName}". The following specs need to be reviewed:\n` +
        unreviewed.map((s) => `  - ${s}`).join('\n') +
        `\n\nRun: mesh spec review <spec-file>`
    );
  }
}
