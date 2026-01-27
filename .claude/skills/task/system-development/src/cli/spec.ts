/**
 * mesh spec - 仕様書管理
 *
 * Usage:
 *   mesh spec register <spec-file>  # 仕様書をワークフローに登録
 *   mesh spec refine <spec-file>    # AskUserQuestionループで精査開始
 *   mesh spec review <spec-file>    # spec-reviewerでレビュー完了
 *   mesh spec list                  # 仕様書一覧と状態表示
 */

import { Command } from 'commander';
import {
  registerSpec,
  startRefineSpec,
  completeRefineSpec,
  completeReviewSpec,
  listSpecs,
  getUnrefinedSpecs,
} from '../core/spec.js';

export function createSpecCommand(): Command {
  const command = new Command('spec')
    .description('Spec management (register, refine, review)')
    .action(() => {
      // サブコマンドなしで実行された場合
      handleList({ json: false });
    });

  // mesh spec register <spec-file>
  command
    .command('register <spec-file>')
    .description('Register a spec file to the workflow')
    .option('--json', 'Output as JSON')
    .action((specFile: string, options: { json?: boolean }) => {
      handleRegister(specFile, options);
    });

  // mesh spec refine <spec-file>
  command
    .command('refine <spec-file>')
    .description('Start or complete refining a spec (AskUserQuestion loop)')
    .option('--complete', 'Mark spec as refined (after AskUserQuestion loop)')
    .option('--json', 'Output as JSON')
    .action((specFile: string, options: { complete?: boolean; json?: boolean }) => {
      if (options.complete) {
        handleCompleteRefine(specFile, options);
      } else {
        handleStartRefine(specFile, options);
      }
    });

  // mesh spec review <spec-file>
  command
    .command('review <spec-file>')
    .description('Mark spec as reviewed (after spec-reviewer pass)')
    .option('--json', 'Output as JSON')
    .action((specFile: string, options: { json?: boolean }) => {
      handleReview(specFile, options);
    });

  // mesh spec list
  command
    .command('list')
    .description('List all registered specs and their status')
    .option('--json', 'Output as JSON')
    .action((options: { json?: boolean }) => {
      handleList(options);
    });

  return command;
}

/**
 * 仕様書登録
 */
function handleRegister(specFile: string, options: { json?: boolean }): void {
  try {
    const spec = registerSpec(specFile);

    if (options.json) {
      console.log(JSON.stringify({ status: 'registered', spec }, null, 2));
    } else {
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('  Spec Registered');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
      console.log(`  Path: ${spec.path}`);
      console.log(`  Status: ${spec.status}`);
      console.log('');
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Next: mesh spec refine ' + spec.path);
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * 仕様書精査開始
 */
function handleStartRefine(specFile: string, options: { json?: boolean }): void {
  try {
    const spec = startRefineSpec(specFile);

    if (options.json) {
      console.log(JSON.stringify({ status: 'refining', spec }, null, 2));
    } else {
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('  Spec Refining Started');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
      console.log(`  Path: ${spec.path}`);
      console.log(`  Status: ${spec.status}`);
      console.log('');
      console.log('───────────────────────────────────────────────────────────');
      console.log('  Instructions:');
      console.log('    1. Read the spec file and identify unclear points');
      console.log('    2. Use AskUserQuestion to clarify each point');
      console.log('    3. Update the spec file with clarified details');
      console.log('    4. Repeat until all ambiguities are resolved');
      console.log('');
      console.log('  When done: mesh spec refine ' + spec.path + ' --complete');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * 仕様書精査完了
 */
function handleCompleteRefine(specFile: string, options: { json?: boolean }): void {
  try {
    const spec = completeRefineSpec(specFile);

    if (options.json) {
      console.log(JSON.stringify({ status: 'refined', spec }, null, 2));
    } else {
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('  Spec Refined ✓');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
      console.log(`  Path: ${spec.path}`);
      console.log(`  Status: ${spec.status}`);
      console.log('');

      // 未精査の仕様書があるか確認
      const unrefined = getUnrefinedSpecs();
      if (unrefined.length > 0) {
        console.log('───────────────────────────────────────────────────────────');
        console.log('  Remaining specs to refine:');
        for (const s of unrefined) {
          console.log(`    - ${s.path} [${s.status}]`);
        }
        console.log('');
        console.log('  Next: mesh spec refine ' + unrefined[0]!.path);
      } else {
        console.log('───────────────────────────────────────────────────────────');
        console.log('  All specs refined! ✓');
        console.log('');
        console.log('  Next steps:');
        console.log('    1. mesh spec review <spec-file>  (run spec-reviewer)');
        console.log('    2. mesh plan create              (create plan from specs)');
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
 * 仕様書レビュー完了
 */
function handleReview(specFile: string, options: { json?: boolean }): void {
  try {
    const spec = completeReviewSpec(specFile);

    if (options.json) {
      console.log(JSON.stringify({ status: 'reviewed', spec }, null, 2));
    } else {
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('  Spec Reviewed ✅');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
      console.log(`  Path: ${spec.path}`);
      console.log(`  Status: ${spec.status}`);
      console.log('');
      console.log('───────────────────────────────────────────────────────────');
      console.log('  This spec is now ready for plan creation.');
      console.log('  Next: mesh plan create');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
    }
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

/**
 * 仕様書一覧表示
 */
function handleList(options: { json?: boolean }): void {
  try {
    const specs = listSpecs();

    if (options.json) {
      console.log(JSON.stringify({ specs }, null, 2));
      return;
    }

    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('                     Registered Specs                       ');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');

    if (specs.length === 0) {
      console.log('  No specs registered.');
      console.log('');
      console.log('  Register a spec with:');
      console.log('    mesh spec register docs/<spec>.md');
      console.log('');
      console.log('═══════════════════════════════════════════════════════════');
      console.log('');
      return;
    }

    for (const spec of specs) {
      const statusIcon = {
        registered: '○',
        refining: '🔄',
        refined: '✓',
        reviewed: '✅',
      }[spec.status];

      console.log(`  ${statusIcon} ${spec.path}`);
      console.log(`      Status: ${spec.status}`);
      if (spec.refinedAt) {
        console.log(`      Refined: ${new Date(spec.refinedAt).toLocaleString()}`);
      }
      if (spec.reviewedAt) {
        console.log(`      Reviewed: ${new Date(spec.reviewedAt).toLocaleString()}`);
      }
      console.log('');
    }

    // 次のアクション
    const unrefined = specs.filter(
      (s) => s.status !== 'refined' && s.status !== 'reviewed'
    );
    const unreviewed = specs.filter((s) => s.status === 'refined');

    console.log('───────────────────────────────────────────────────────────');
    if (unrefined.length > 0) {
      console.log('  Next: mesh spec refine ' + unrefined[0]!.path);
    } else if (unreviewed.length > 0) {
      console.log('  Next: mesh spec review ' + unreviewed[0]!.path);
    } else {
      console.log('  All specs reviewed! Ready for: mesh plan create');
    }
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  } catch (error) {
    console.error('❌', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
