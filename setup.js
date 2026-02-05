#!/usr/bin/env node
/**
 * setup.js - NickQ-system クロスプラットフォームセットアップ
 *
 * 使用方法:
 *   node setup.js          # clone + env + verify（フルセットアップ）
 *   node setup.js clone    # 関連リポジトリの clone のみ
 *   node setup.js env      # .env ファイルの生成のみ
 *   node setup.js verify   # 環境設定の検証のみ
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = __dirname;
const PARENT_DIR = path.dirname(PROJECT_ROOT);
const REPOS = ['NickQ-prototype', 'NickQ-dev'];
const GITHUB_ORG = 'k-yoshizawa-Quontier';

// ── clone ───────────────────────────────────────────────
function clone() {
  for (const repo of REPOS) {
    const repoDir = path.join(PARENT_DIR, repo);
    if (fs.existsSync(repoDir)) {
      console.log(`[SKIP] ${repo}: already exists`);
    } else {
      console.log(`[CLONE] ${repo}`);
      const url = `git@github.com:${GITHUB_ORG}/${repo}.git`;
      execSync(`git clone ${url} "${repoDir}"`, { stdio: 'inherit' });
    }
  }
}

// ── env ─────────────────────────────────────────────────
function env() {
  const envFile = path.join(PROJECT_ROOT, '.env');
  const exampleFile = path.join(PROJECT_ROOT, '.env.example');

  if (fs.existsSync(envFile)) {
    console.log('[SKIP] .env: already exists');
    return;
  }

  let content = fs.readFileSync(exampleFile, 'utf-8');
  content = content.replace(
    /NICKQ_PROJECTS_DIR=.*/,
    `NICKQ_PROJECTS_DIR=${PARENT_DIR}`
  );
  fs.writeFileSync(envFile, content, 'utf-8');
  console.log(`[OK] .env created (NICKQ_PROJECTS_DIR=${PARENT_DIR})`);
}

// ── verify ──────────────────────────────────────────────
function verify() {
  console.log('--- 検証 ---');
  const script = path.join(PROJECT_ROOT, '.claude', 'scripts', 'check-external-fw.js');
  execSync(`node "${script}" --type development`, { stdio: 'inherit' });
  execSync(`node "${script}" --type prototype`, { stdio: 'inherit' });
  console.log('--- 検証完了 ---');
}

// ── sync ────────────────────────────────────────────────
function sync() {
  console.log('--- 外部リポジトリ同期 ---');
  const script = path.join(PROJECT_ROOT, '.claude', 'scripts', 'sync-external-repos.js');
  execSync(`node "${script}" --force`, { stdio: 'inherit' });
  console.log('--- 同期完了 ---');
}

// ── main ────────────────────────────────────────────────
const subcommand = process.argv[2];

const commands = { clone, env, verify, sync };

if (subcommand === '--help' || subcommand === '-h') {
  console.log('使用方法:');
  console.log('  node setup.js          初回セットアップ（clone + env + verify）');
  console.log('  node setup.js clone    関連リポジトリの clone');
  console.log('  node setup.js env      .env ファイルの生成');
  console.log('  node setup.js verify   環境設定の検証');
  console.log('  node setup.js sync     外部リポジトリを最新化（git pull）');
  process.exit(0);
}

if (subcommand && !commands[subcommand]) {
  console.error(`不明なサブコマンド: ${subcommand}`);
  console.error('使用方法: node setup.js [clone|env|verify]');
  process.exit(1);
}

try {
  if (subcommand) {
    commands[subcommand]();
  } else {
    // フルセットアップ
    clone();
    env();
    verify();
  }
} catch (e) {
  console.error(`セットアップエラー: ${e.message}`);
  process.exit(1);
}
