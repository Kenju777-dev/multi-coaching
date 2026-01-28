#!/usr/bin/env node
/**
 * The Mesh CLI Entry Point
 *
 * 初回実行時に自動でビルドを行い、mesh コマンドを使用可能にする。
 */

import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distPath = join(__dirname, '../dist/cli/index.js');
const rootPath = join(__dirname, '..');

// dist/ が存在しなければ自動ビルド
if (!existsSync(distPath)) {
  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('              The Mesh - First Run Setup                    ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('  Building mesh CLI...');
  console.log('');

  try {
    // pnpm が利用可能か確認、なければ corepack で有効化
    try {
      execSync('pnpm --version', { stdio: 'ignore' });
    } catch {
      console.log('  Enabling pnpm via corepack...');
      execSync('corepack enable', { stdio: 'inherit' });
    }

    // 依存関係インストール
    console.log('  Installing dependencies...');
    execSync('pnpm install --silent', {
      cwd: rootPath,
      stdio: 'inherit',
    });

    // ビルド
    console.log('  Compiling TypeScript...');
    execSync('pnpm run build', {
      cwd: rootPath,
      stdio: 'inherit',
    });

    console.log('');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('                    Setup Complete!                         ');
    console.log('═══════════════════════════════════════════════════════════');
    console.log('');
  } catch (error) {
    console.error('');
    console.error('❌ Build failed.');
    console.error('');
    console.error('  Please run manually:');
    console.error(`    cd ${rootPath}`);
    console.error('    pnpm install');
    console.error('    pnpm run build');
    console.error('');
    process.exit(1);
  }
}

// メインモジュールを実行
await import('../dist/cli/index.js');
