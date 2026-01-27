#!/usr/bin/env node
/**
 * The Mesh CLI
 *
 * TDDワークフロー管理 + Azure 開発支援。
 *
 * 階層構造:
 *   Spec → Plan → Phase → Work → TDD (design → test → implement → refactor)
 *
 * コマンド:
 *   mesh spec      仕様書管理（register, refine, review, list）
 *   mesh plan      全体計画管理
 *   mesh phase     Phase管理（基盤、MVP、運用準備など）
 *   mesh work      作業管理（TDDサイクル開始/完了）
 *   mesh tdd       TDDサイクル管理
 *   mesh status    状態表示
 *
 *   mesh test      テストTODO管理
 *   mesh db        DB操作（Azure）
 *   mesh deploy    デプロイ（Azure）
 */

import { Command } from 'commander';
import { createInitCommand } from './init.js';
import { createSpecCommand } from './spec.js';
import { createPlanCommand } from './plan.js';
import { createPhaseCommand } from './phase.js';
import { createWorkCommand } from './work.js';
import { createTddCommand } from './tdd.js';
import { createStatusCommand } from './status.js';
import { createTestCommand } from './test.js';
import { createReviewCommand } from './review.js';
import { createDesignCommand } from './design.js';
import { createRefactorCommand } from './refactor.js';
import { createDbCommand } from './db.js';
import { createDeployCommand } from './deploy.js';
import { createInfraCommand } from './infra.js';
import { createSetupCommand } from './setup.js';

const program = new Command();

program
  .name('mesh')
  .description('TDD workflow management tool')
  .version('2.0.0');

// プロジェクト初期化
program.addCommand(createInitCommand());

// 仕様書管理（plan作成前に必須）
program.addCommand(createSpecCommand());

// 階層構造のコマンド
program.addCommand(createPlanCommand());
program.addCommand(createPhaseCommand());
program.addCommand(createWorkCommand());
program.addCommand(createTddCommand());
program.addCommand(createStatusCommand());
program.addCommand(createReviewCommand());
program.addCommand(createDesignCommand());
program.addCommand(createRefactorCommand());

// 既存コマンド
program.addCommand(createTestCommand());

// Azure/project commands
program.addCommand(createDbCommand());
program.addCommand(createDeployCommand());
program.addCommand(createInfraCommand());
program.addCommand(createSetupCommand());

program.parse();
