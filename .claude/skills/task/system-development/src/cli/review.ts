/**
 * mesh review - レビュー結果記録
 *
 * Usage:
 *   mesh review test --pass --required 0 --recommended 2
 *   mesh review test --fail --required 1 --recommended 0
 *   mesh review test                # 現在のレビュー状態表示
 */

import { Command } from 'commander';
import { loadState, getCurrentTask } from '../core/state.js';
import {
  recordReviewResult,
  formatReviewStatus,
  getCurrentReview,
  saveReviewHistory,
} from '../core/review.js';

export function createReviewCommand(): Command {
  const command = new Command('review')
    .description('Record review results');

  command
    .command('test')
    .description('Record test review result for current task')
    .option('--pass', 'Mark review as passed')
    .option('--fail', 'Mark review as failed')
    .option('--required <count>', 'Required issues count', (v) => Number.parseInt(v, 10), 0)
    .option('--recommended <count>', 'Recommended issues count', (v) => Number.parseInt(v, 10), 0)
    .option('--reviewer <name>', 'Reviewer name (test-reviewer, plan-reviewer, code-reviewer)', 'test-reviewer')
    .option('--json', 'Output as JSON')
    .action((options) => {
      const task = getCurrentTask();
      if (!task) {
        console.error('❌ No active task. Start with: mesh work --tests "tests/..."');
        process.exit(1);
      }

      const hasDecision = Boolean(options.pass || options.fail);
      if (options.pass && options.fail) {
        console.error('❌ Choose either --pass or --fail (not both).');
        process.exit(1);
      }

      if (!hasDecision) {
        const review = getCurrentReview('test');
        if (!review) {
          console.log('No test review started. Use: mesh work --with-review');
          return;
        }
        if (options.json) {
          console.log(JSON.stringify({ status: 'in_progress', review }, null, 2));
        } else {
          console.log('');
          console.log('═══════════════════════════════════════════════════════════');
          console.log('                     Test Review                            ');
          console.log('═══════════════════════════════════════════════════════════');
          console.log('');
          console.log(formatReviewStatus(review));
          console.log('');
        }
        return;
      }

      const target = task.tests?.join(', ') || task.name;
      const review = recordReviewResult(
        'test',
        target,
        Boolean(options.pass),
        { required: options.required, recommended: options.recommended },
        options.reviewer,
      );

      const state = loadState();
      const phaseName = state?.currentPhase;
      saveReviewHistory('test', target, review, phaseName);

      if (options.json) {
        console.log(JSON.stringify({
          status: options.pass ? 'passed' : 'failed',
          review,
        }, null, 2));
      } else {
        console.log('');
        console.log('═══════════════════════════════════════════════════════════');
        console.log(options.pass ? '               Test Review Passed ✅                         ' : '               Test Review Failed 🔴                         ');
        console.log('═══════════════════════════════════════════════════════════');
        console.log('');
        console.log(formatReviewStatus(review));
        console.log('');
        console.log('───────────────────────────────────────────────────────────');
        if (options.pass) {
          console.log('  Next: mesh tdd --step implement');
        } else {
          console.log('  Fix tests and re-run review: mesh review test --pass');
        }
        console.log('═══════════════════════════════════════════════════════════');
        console.log('');
      }
    });

  return command;
}
