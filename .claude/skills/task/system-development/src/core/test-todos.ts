/**
 * Test TODO Management
 *
 * スキップ中のテストと要修正テストを管理。
 * .mesh/test-todos.json に保存。
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { TddStep } from './state.js';

export interface TestTodoEntry {
  file: string;
  test: string;
  reason: string;
  addedAt: string;
  tddStep?: TddStep;
}

export interface DeferredTestEntry extends TestTodoEntry {
  /** このテストをGREENにすべきフェーズ名 */
  untilPhase: string;
}

export interface TestTodos {
  skipped: TestTodoEntry[];
  needsUpdate: TestTodoEntry[];
  deferred: DeferredTestEntry[];
}

const MESH_DIR = '.mesh';
const TEST_TODOS_FILE = 'test-todos.json';

function getMeshDir(cwd: string = process.cwd()): string {
  return join(cwd, MESH_DIR);
}

function getTestTodosPath(cwd: string = process.cwd()): string {
  return join(getMeshDir(cwd), TEST_TODOS_FILE);
}

function ensureMeshDir(cwd: string = process.cwd()): void {
  const dir = getMeshDir(cwd);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

/**
 * テストTODOを読み込み
 */
export function loadTestTodos(cwd: string = process.cwd()): TestTodos {
  const path = getTestTodosPath(cwd);
  if (!existsSync(path)) {
    return { skipped: [], needsUpdate: [], deferred: [] };
  }
  try {
    const content = readFileSync(path, 'utf-8');
    return JSON.parse(content) as TestTodos;
  } catch {
    return { skipped: [], needsUpdate: [], deferred: [] };
  }
}

/**
 * テストTODOを保存
 */
function saveTestTodos(todos: TestTodos, cwd: string = process.cwd()): void {
  ensureMeshDir(cwd);
  writeFileSync(getTestTodosPath(cwd), JSON.stringify(todos, null, 2));
}

/**
 * テストをスキップ登録
 */
export function addSkippedTest(
  file: string,
  test: string,
  reason: string,
  tddStep?: TddStep,
  cwd: string = process.cwd()
): TestTodoEntry {
  const todos = loadTestTodos(cwd);

  // 既に存在する場合は更新
  const existing = todos.skipped.findIndex(t => t.file === file && t.test === test);
  const entry: TestTodoEntry = {
    file,
    test,
    reason,
    addedAt: new Date().toISOString(),
    tddStep,
  };

  if (existing >= 0) {
    todos.skipped[existing] = entry;
  } else {
    todos.skipped.push(entry);
  }

  saveTestTodos(todos, cwd);
  return entry;
}

/**
 * 要修正テストを登録
 */
export function addNeedsUpdateTest(
  file: string,
  test: string,
  reason: string,
  tddStep?: TddStep,
  cwd: string = process.cwd()
): TestTodoEntry {
  const todos = loadTestTodos(cwd);

  // 既に存在する場合は更新
  const existing = todos.needsUpdate.findIndex(t => t.file === file && t.test === test);
  const entry: TestTodoEntry = {
    file,
    test,
    reason,
    addedAt: new Date().toISOString(),
    tddStep,
  };

  if (existing >= 0) {
    todos.needsUpdate[existing] = entry;
  } else {
    todos.needsUpdate.push(entry);
  }

  saveTestTodos(todos, cwd);
  return entry;
}

/**
 * スキップを解除
 */
export function removeSkippedTest(
  file: string,
  test: string,
  cwd: string = process.cwd()
): boolean {
  const todos = loadTestTodos(cwd);
  const idx = todos.skipped.findIndex(t => t.file === file && t.test === test);

  if (idx < 0) {
    return false;
  }

  todos.skipped.splice(idx, 1);
  saveTestTodos(todos, cwd);
  return true;
}

/**
 * 要修正を解除
 */
export function removeNeedsUpdateTest(
  file: string,
  test: string,
  cwd: string = process.cwd()
): boolean {
  const todos = loadTestTodos(cwd);
  const idx = todos.needsUpdate.findIndex(t => t.file === file && t.test === test);

  if (idx < 0) {
    return false;
  }

  todos.needsUpdate.splice(idx, 1);
  saveTestTodos(todos, cwd);
  return true;
}

/**
 * スキップ中のテスト一覧
 */
export function listSkippedTests(cwd: string = process.cwd()): TestTodoEntry[] {
  const todos = loadTestTodos(cwd);
  return todos.skipped;
}

/**
 * 要修正テスト一覧
 */
export function listNeedsUpdateTests(cwd: string = process.cwd()): TestTodoEntry[] {
  const todos = loadTestTodos(cwd);
  return todos.needsUpdate;
}

/**
 * 全TODO一覧
 */
export function listAllTestTodos(cwd: string = process.cwd()): TestTodos {
  return loadTestTodos(cwd);
}

/**
 * TODO件数を取得
 */
export function getTestTodoCounts(cwd: string = process.cwd()): { skipped: number; needsUpdate: number; deferred: number; total: number } {
  const todos = loadTestTodos(cwd);
  return {
    skipped: todos.skipped.length,
    needsUpdate: todos.needsUpdate.length,
    deferred: todos.deferred.length,
    total: todos.skipped.length + todos.needsUpdate.length + todos.deferred.length,
  };
}

// ============================================================
// Deferred Tests (後でGREENにすべきテスト)
// ============================================================

/**
 * テストをdeferred登録（後のフェーズでGREENにする）
 */
export function addDeferredTest(
  file: string,
  test: string,
  untilPhase: string,
  reason: string,
  tddStep?: TddStep,
  cwd: string = process.cwd()
): DeferredTestEntry {
  const todos = loadTestTodos(cwd);

  // 既に存在する場合は更新
  const existing = todos.deferred.findIndex(t => t.file === file && t.test === test);
  const entry: DeferredTestEntry = {
    file,
    test,
    reason,
    untilPhase,
    addedAt: new Date().toISOString(),
    tddStep,
  };

  if (existing >= 0) {
    todos.deferred[existing] = entry;
  } else {
    todos.deferred.push(entry);
  }

  saveTestTodos(todos, cwd);
  return entry;
}

/**
 * deferredを解除
 */
export function removeDeferredTest(
  file: string,
  test: string,
  cwd: string = process.cwd()
): boolean {
  const todos = loadTestTodos(cwd);
  const idx = todos.deferred.findIndex(t => t.file === file && t.test === test);

  if (idx < 0) {
    return false;
  }

  todos.deferred.splice(idx, 1);
  saveTestTodos(todos, cwd);
  return true;
}

/**
 * deferred テスト一覧
 */
export function listDeferredTests(cwd: string = process.cwd()): DeferredTestEntry[] {
  const todos = loadTestTodos(cwd);
  return todos.deferred;
}

/**
 * 指定フェーズでGREENにすべきdeferredテスト一覧
 */
export function getDeferredTestsForPhase(
  phaseName: string,
  cwd: string = process.cwd()
): DeferredTestEntry[] {
  const todos = loadTestTodos(cwd);
  return todos.deferred.filter(t => t.untilPhase === phaseName);
}
