/**
 * Plan Management
 *
 * 全体 Plan と Phase Plan を Markdown ファイルで管理。
 * エージェントが仕様書から Plan を生成し、進捗を管理する。
 *
 * ファイル構造:
 *   .mesh/plan.md                    - 全体 Plan（Phase 一覧）
 *   .mesh/phases/<name>/plan.md      - Phase Plan（Task 一覧）
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ensureMeshDir, ensurePhaseDir } from './state.js';

// ============================================================
// Constants
// ============================================================

const MESH_DIR = '.mesh';
const PLAN_FILE = 'plan.md';
const PHASES_DIR = 'phases';

// ============================================================
// File Paths
// ============================================================

function getMeshDir(cwd: string = process.cwd()): string {
  return join(cwd, MESH_DIR);
}

function getPlanPath(cwd: string = process.cwd()): string {
  return join(getMeshDir(cwd), PLAN_FILE);
}

function getPhasePlanPath(phaseName: string, cwd: string = process.cwd()): string {
  return join(getMeshDir(cwd), PHASES_DIR, phaseName, PLAN_FILE);
}

// ============================================================
// Plan CRUD
// ============================================================

/**
 * 全体 Plan を読み込み
 */
export function loadPlan(cwd: string = process.cwd()): string | null {
  const path = getPlanPath(cwd);
  if (!existsSync(path)) {
    return null;
  }
  return readFileSync(path, 'utf-8');
}

/**
 * 全体 Plan を保存
 */
export function savePlan(content: string, cwd: string = process.cwd()): void {
  ensureMeshDir(cwd);
  writeFileSync(getPlanPath(cwd), content);
}

/**
 * Phase Plan を読み込み
 */
export function loadPhasePlan(phaseName: string, cwd: string = process.cwd()): string | null {
  const path = getPhasePlanPath(phaseName, cwd);
  if (!existsSync(path)) {
    return null;
  }
  return readFileSync(path, 'utf-8');
}

/**
 * Phase Plan を保存
 */
export function savePhasePlan(phaseName: string, content: string, cwd: string = process.cwd()): void {
  ensurePhaseDir(phaseName, cwd);
  writeFileSync(getPhasePlanPath(phaseName, cwd), content);
}

// ============================================================
// Plan Templates
// ============================================================

export interface PlanPhaseInfo {
  name: string;
  description: string;
  reviewer: string;
  reviewPoint: string;
}

export interface PlanTaskInfo {
  name: string;
  description: string;
  dependencies?: string[];
  tests?: string[];
}

/**
 * 全体 Plan テンプレートを生成
 */
export function generatePlanTemplate(phases: PlanPhaseInfo[]): string {
  const phaseRows = phases
    .map((p) => `| ${p.name} | ${p.description} | ${p.reviewer} | ${p.reviewPoint} | pending |`)
    .join('\n');

  return `# Project Plan

## Overview

このプロジェクトの全体計画。

## Phases

| Phase | 説明 | 確認者 | 確認観点 | 状態 |
|-------|------|--------|----------|------|
${phaseRows}

## Notes

- Phase は順番に実行する
- 各 Phase 完了時に回帰テストを実行
- foundation → 機能フェーズ → production の順
`;
}

/**
 * Phase Plan テンプレートを生成
 */
export function generatePhasePlanTemplate(
  phaseName: string,
  description: string,
  tasks: PlanTaskInfo[]
): string {
  const taskRows = tasks
    .map((t) => {
      const deps = t.dependencies?.join(', ') || '-';
      const tests = t.tests?.join(', ') || '-';
      return `| ${t.name} | ${t.description} | ${tests} | ${deps} | pending |`;
    })
    .join('\n');

  return `# Phase: ${phaseName}

## 目的

${description}

## Tasks

| Task | 説明 | テスト | 依存 | 状態 |
|------|------|--------|------|------|
${taskRows}

## 完了条件

- 全 Task が done
- 回帰テストが通る（過去 Phase のテストも含む）
`;
}

// ============================================================
// Plan Parsing (簡易版)
// ============================================================

export interface ParsedPhase {
  name: string;
  description: string;
  reviewer: string;
  reviewPoint: string;
  status: string;
}

export interface ParsedTask {
  name: string;
  description: string;
  dependencies: string[];
  tests: string[];
  status: string;
}

/**
 * 全体 Plan から Phase 一覧をパース
 */
export function parsePlanPhases(planContent: string): ParsedPhase[] {
  const phases: ParsedPhase[] = [];

  // Markdown テーブルをパース（簡易版）
  const lines = planContent.split('\n');
  let inTable = false;
  let headerPassed = false;

  for (const line of lines) {
    if (line.includes('| Phase |')) {
      inTable = true;
      continue;
    }

    if (inTable && line.startsWith('|---')) {
      headerPassed = true;
      continue;
    }

    if (inTable && headerPassed && line.startsWith('|')) {
      // 空セルを保持するためfilterせずsliceで先頭・末尾の空要素を除去
      const rawCells = line.split('|').map((c) => c.trim());
      const cells = rawCells.slice(1, -1); // 先頭と末尾の空要素を除去

      if (cells.length >= 5) {
        phases.push({
          name: cells[0] ?? '',
          description: cells[1] ?? '',
          reviewer: cells[2] ?? '',
          reviewPoint: cells[3] ?? '',
          status: cells[4] ?? '',
        });
      }
    }

    if (inTable && !line.startsWith('|') && line.trim() !== '') {
      inTable = false;
    }
  }

  return phases;
}

/**
 * Phase Plan から Task 一覧をパース
 *
 * ヘッダー行を解析して列位置を動的に判断する。
 * 必須列: Task, 説明
 * オプション列: Tests, 依存, Status（位置は動的）
 */
export function parsePhaseTasks(phasePlanContent: string): ParsedTask[] {
  const tasks: ParsedTask[] = [];

  const lines = phasePlanContent.split('\n');
  let inTable = false;
  let headerPassed = false;

  // 列インデックス（ヘッダーから動的に取得）
  let colTask = 0;
  let colDesc = 1;
  let colTests = -1;
  let colDeps = -1;
  let colStatus = -1;

  for (const line of lines) {
    // ヘッダー行を検出して列インデックスを取得
    if (line.includes('| Task |')) {
      inTable = true;
      const headers = line
        .split('|')
        .map((c) => c.trim().toLowerCase())
        .filter((c) => c.length > 0);

      headers.forEach((h, i) => {
        if (h === 'task') colTask = i;
        else if (h === '説明' || h === 'description') colDesc = i;
        else if (h === 'tests' || h === 'test') colTests = i;
        else if (h === '依存' || h === 'dependencies' || h === 'deps') colDeps = i;
        else if (h === 'status' || h === '状態') colStatus = i;
      });
      continue;
    }

    if (inTable && line.startsWith('|---')) {
      headerPassed = true;
      continue;
    }

    if (inTable && headerPassed && line.startsWith('|')) {
      // 空セルを保持するためfilterせずsliceで先頭・末尾の空要素を除去
      const rawCells = line.split('|').map((c) => c.trim());
      const cells = rawCells.slice(1, -1); // 先頭と末尾の空要素を除去

      if (cells.length >= 2) {
        const taskName = cells[colTask] ?? '';
        const description = cells[colDesc] ?? '';
        const testsCell = (colTests >= 0 ? cells[colTests] : undefined) ?? '-';
        const depsCell = (colDeps >= 0 ? cells[colDeps] : undefined) ?? '-';
        const statusCell = (colStatus >= 0 ? cells[colStatus] : undefined) ?? '';

        // 空文字列も '-' と同様に空配列として扱う
        const tests = testsCell === '-' || testsCell === '' ? [] : testsCell.split(',').map((t) => t.trim());
        const deps = depsCell === '-' || depsCell === '' ? [] : depsCell.split(',').map((d) => d.trim());

        tasks.push({
          name: taskName,
          description,
          dependencies: deps,
          tests,
          status: statusCell,
        });
      }
    }

    if (inTable && !line.startsWith('|') && line.trim() !== '') {
      inTable = false;
    }
  }

  return tasks;
}

/**
 * Plan が存在するかチェック
 */
export function planExists(cwd: string = process.cwd()): boolean {
  return existsSync(getPlanPath(cwd));
}

/**
 * Phase Plan が存在するかチェック
 */
export function phasePlanExists(phaseName: string, cwd: string = process.cwd()): boolean {
  return existsSync(getPhasePlanPath(phaseName, cwd));
}
