/**
 * Review State Management
 *
 * レビュー状態の追跡と管理。
 * test-writer-fe/be → reviewer, plan-writer/reviewer, code-reviewer の
 * 反復ループを管理する。
 */

import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  loadState,
  saveState,
  getCurrentTask,
  type ReviewState,
  type ReviewIteration,
} from './state.js';

// ============================================================
// Constants
// ============================================================

const MESH_DIR = '.mesh';
const REVIEWS_DIR = 'reviews';

function getMeshDir(cwd: string = process.cwd()): string {
  return join(cwd, MESH_DIR);
}

// ============================================================
// Directory Management
// ============================================================

/**
 * レビュー履歴ディレクトリを作成
 */
export function ensureReviewsDir(
  type: 'spec' | 'plan' | 'test' | 'code',
  phaseName?: string,
  cwd: string = process.cwd()
): string {
  let dir: string;
  if ((type === 'test' || type === 'code') && phaseName) {
    dir = join(getMeshDir(cwd), 'phases', phaseName, 'reviews');
  } else {
    dir = join(getMeshDir(cwd), REVIEWS_DIR, `${type}-reviews`);
  }

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  return dir;
}

// ============================================================
// Review State Operations
// ============================================================

/**
 * レビューを開始
 */
export function startReview(
  type: 'test' | 'plan' | 'spec' | 'code',
  target: string,
  cwd: string = process.cwd()
): ReviewState {
  const state = loadState(cwd);
  if (!state) {
    throw new Error('No state found. Run: mesh init');
  }

  const review: ReviewState = {
    type,
    target,
    iteration: 1,
    history: [],
    status: 'in_progress',
  };

  // タスクに関連付ける場合
  if (type === 'test') {
    const task = getCurrentTask(cwd);
    if (task) {
      task.review = review;
      saveState(state, cwd);
    }
  }

  return review;
}

/**
 * レビュー結果を記録
 */
export function recordReviewResult(
  type: 'test' | 'plan' | 'spec' | 'code',
  target: string,
  passed: boolean,
  issues: { required: number; recommended: number },
  reviewer: string,
  cwd: string = process.cwd()
): ReviewState {
  const state = loadState(cwd);
  if (!state) {
    throw new Error('No state found.');
  }

  // タスクのレビュー状態を取得または作成
  let review: ReviewState | undefined;

  if (type === 'test') {
    const task = getCurrentTask(cwd);
    if (task) {
      review = task.review;
    }
  }

  if (!review) {
    review = {
      type,
      target,
      iteration: 1,
      history: [],
      status: 'in_progress',
    };
  }

  // 結果を履歴に追加（state.ts の ReviewIteration 形式に合わせる）
  const result: 'pass' | 'fail' | 'need_user_input' = passed ? 'pass' : 'fail';
  const iteration: ReviewIteration = {
    number: review.iteration,
    timestamp: new Date().toISOString(),
    criticalIssues: issues.required,
    warnings: issues.recommended,
    reviewer,
    result,
  };

  review.history.push(iteration);

  if (passed) {
    review.status = 'passed';
  } else {
    review.iteration += 1;
  }

  // タスクに保存
  if (type === 'test') {
    const task = getCurrentTask(cwd);
    if (task) {
      task.review = review;
      saveState(state, cwd);
    }
  }

  return review;
}

/**
 * レビューがパスしたかチェック
 */
export function isReviewPassed(
  type: 'test' | 'plan' | 'spec' | 'code',
  cwd: string = process.cwd()
): boolean {
  if (type === 'test') {
    const task = getCurrentTask(cwd);
    return task?.review?.status === 'passed';
  }

  // 他のタイプは state から直接チェック（将来拡張）
  return false;
}

/**
 * 現在のレビュー状態を取得
 */
export function getCurrentReview(
  type: 'test' | 'plan' | 'spec' | 'code',
  cwd: string = process.cwd()
): ReviewState | null {
  if (type === 'test') {
    const task = getCurrentTask(cwd);
    return task?.review ?? null;
  }

  return null;
}

// ============================================================
// Review History Persistence
// ============================================================

/**
 * レビュー履歴をファイルに保存
 */
export function saveReviewHistory(
  type: 'test' | 'plan' | 'spec' | 'code',
  target: string,
  review: ReviewState,
  phaseName?: string,
  cwd: string = process.cwd()
): string {
  const dir = ensureReviewsDir(type, phaseName, cwd);
  const filename = `${type}-review-${Date.now()}.json`;
  const filepath = join(dir, filename);

  const data = {
    type,
    target,
    review,
    savedAt: new Date().toISOString(),
  };

  writeFileSync(filepath, JSON.stringify(data, null, 2));
  return filepath;
}

/**
 * レビュー履歴を読み込み
 */
export function loadReviewHistory(
  filepath: string
): { type: string; target: string; review: ReviewState } | null {
  if (!existsSync(filepath)) return null;

  try {
    const data = JSON.parse(readFileSync(filepath, 'utf-8'));
    return data;
  } catch {
    return null;
  }
}

// ============================================================
// Review Loop Control
// ============================================================

/**
 * レビューループの状態を表示用にフォーマット
 */
export function formatReviewStatus(review: ReviewState): string {
  const statusIcon = review.status === 'passed' ? '✅' : '🔄';
  const lastResult = review.history[review.history.length - 1];

  let result = `${statusIcon} ${review.type} review`;
  result += `\n  Target: ${review.target}`;
  result += `\n  Iteration: ${review.iteration}`;
  result += `\n  Status: ${review.status}`;

  if (lastResult) {
    result += `\n  Last Review: ${lastResult.result === 'pass' ? 'PASS' : 'FAIL'}`;
    result += `\n    Critical Issues: ${lastResult.criticalIssues}`;
    result += `\n    Warnings: ${lastResult.warnings}`;
  }

  return result;
}

/**
 * レビューが必要かどうかチェック
 *
 * PASS 条件: 必須修正 = 0件
 */
export function needsReview(review: ReviewState): boolean {
  return review.status !== 'passed';
}

/**
 * レビュー最大イテレーション数の警告
 */
export function checkReviewIterationWarning(
  review: ReviewState,
  maxIterations: number = 5
): string | null {
  if (review.iteration >= maxIterations) {
    return `Warning: Review has reached ${review.iteration} iterations. Consider reviewing the approach.`;
  }
  return null;
}
