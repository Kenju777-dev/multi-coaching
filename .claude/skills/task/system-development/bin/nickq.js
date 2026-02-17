#!/usr/bin/env node
/**
 * nickq CLI entry point
 *
 * Auto-builds TypeScript sources if dist/cli/nickq.js is missing.
 * Then dynamically imports the compiled CLI.
 */

import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, '..');
const distEntry = join(rootDir, 'dist', 'cli', 'nickq.js');

if (!existsSync(distEntry)) {
  console.log('[nickq] dist not found, building...');

  // Detect pnpm
  let hasPnpm = false;
  try {
    execSync('pnpm --version', { stdio: 'ignore' });
    hasPnpm = true;
  } catch {
    // pnpm not found, try corepack
    try {
      execSync('corepack enable', { stdio: 'inherit', cwd: rootDir });
      execSync('pnpm --version', { stdio: 'ignore' });
      hasPnpm = true;
    } catch {
      // corepack also failed
    }
  }

  const pm = hasPnpm ? 'pnpm' : 'npm';

  try {
    execSync(`${pm} install --silent`, { stdio: 'inherit', cwd: rootDir });
    execSync(`${pm} run build`, { stdio: 'inherit', cwd: rootDir });
  } catch (err) {
    console.error('[nickq] Build failed:', err.message);
    process.exit(1);
  }

  if (!existsSync(distEntry)) {
    console.error('[nickq] Build succeeded but dist/cli/nickq.js not found');
    process.exit(1);
  }

  console.log('[nickq] Build complete.\n');
}

await import(distEntry);
