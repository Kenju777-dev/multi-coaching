/**
 * mesh setup - シェルエイリアス設定 & hooks 設定
 *
 * Usage:
 *   mesh setup              # エイリアスを追加/更新
 *   mesh setup --remove     # エイリアスを削除
 *   mesh setup --show       # 現在の設定を表示
 *   mesh setup --hooks      # カレントディレクトリに hooks を設定
 */

import { Command } from 'commander';
import { existsSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

export function createSetupCommand(): Command {
  return new Command('setup')
    .description('Setup mesh command alias or hooks')
    .option('--remove', 'Remove mesh alias from shell config')
    .option('--show', 'Show current setup info')
    .option('--hooks', 'Install mesh hooks in current directory')
    .action((options: { remove?: boolean; show?: boolean; hooks?: boolean }) => {
      try {
        const __dirname = dirname(fileURLToPath(import.meta.url));
        const meshBin = join(__dirname, 'index.js');

        if (options.hooks) {
          handleHooks();
        } else if (options.show) {
          handleShow(meshBin);
        } else if (options.remove) {
          handleRemove();
        } else {
          handleSetup(meshBin);
        }
      } catch (error) {
        console.error('❌', error instanceof Error ? error.message : String(error));
        process.exit(1);
      }
    });
}

function getShellRc(): string {
  const home = homedir();
  if (existsSync(join(home, '.zshrc'))) {
    return join(home, '.zshrc');
  }
  return join(home, '.bashrc');
}

function handleSetup(meshBin: string): void {
  const shellRc = getShellRc();
  const aliasLine = `alias mesh='node ${meshBin}'`;

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                  The Mesh - Setup                          ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  console.log(`🔗 Adding alias to ${shellRc}...`);

  let content = '';
  if (existsSync(shellRc)) {
    content = readFileSync(shellRc, 'utf-8');
  }

  if (content.includes('alias mesh=')) {
    // 既存のエイリアスを更新
    content = content.replace(/alias mesh=.*/g, aliasLine);
    writeFileSync(shellRc, content);
    console.log('   (updated existing alias)');
  } else {
    // 新規追加
    writeFileSync(shellRc, content + '\n' + aliasLine + '\n');
    console.log('   (added new alias)');
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                    Setup Complete!                         ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('  Run this to activate (or restart your terminal):');
  console.log(`    source ${shellRc}`);
  console.log('');
}

function handleRemove(): void {
  const shellRc = getShellRc();

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                  The Mesh - Remove                         ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  if (!existsSync(shellRc)) {
    console.log('  No shell config found.');
    return;
  }

  let content = readFileSync(shellRc, 'utf-8');

  if (content.includes('alias mesh=')) {
    content = content.replace(/^alias mesh=.*\n?/gm, '');
    writeFileSync(shellRc, content);
    console.log(`🔓 Removed alias from ${shellRc}`);
  } else {
    console.log('  No mesh alias found.');
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                   Remove Complete!                         ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

function handleShow(meshBin: string): void {
  const shellRc = getShellRc();

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                  The Mesh - Info                           ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Binary: ${meshBin}`);
  console.log(`  Shell config: ${shellRc}`);
  console.log('');

  if (existsSync(shellRc)) {
    const content = readFileSync(shellRc, 'utf-8');
    const match = content.match(/alias mesh=.*/);
    if (match) {
      console.log(`  Current alias: ${match[0]}`);
    } else {
      console.log('  Alias: not configured');
    }
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}

// ============================================================
// Hooks Setup
// ============================================================

const HOOK_SCRIPT = `#!/bin/bash
# state.json の直接編集を防ぐ hook
INPUT=$(cat)

FILE_PATH=$(echo "$INPUT" | python3 -c "
import json, sys
try:
    data = json.loads(sys.stdin.read())
    tool_input = data.get('tool_input', {})
    print(tool_input.get('file_path', ''))
except:
    print('')
")

if [[ "$FILE_PATH" == *"state.json"* ]]; then
    echo "state.json を直接編集しないでください。mesh コマンドを使用してください。" >&2
    exit 2
fi
exit 0
`;

const MESH_HOOK_CONFIG = {
  hooks: {
    PreToolUse: [
      {
        matcher: 'Edit|Write',
        hooks: [
          {
            type: 'command',
            command: '.claude/hooks/check-state-edit.sh',
          },
        ],
      },
    ],
  },
};

function handleHooks(): void {
  const cwd = process.cwd();
  const claudeDir = join(cwd, '.claude');
  const hooksDir = join(claudeDir, 'hooks');
  const settingsFile = join(claudeDir, 'settings.json');
  const hookScript = join(hooksDir, 'check-state-edit.sh');

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                  The Mesh - Hooks Setup                    ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log(`  Project: ${cwd}`);
  console.log('');

  // .claude/hooks ディレクトリを作成
  if (!existsSync(hooksDir)) {
    mkdirSync(hooksDir, { recursive: true });
    console.log('📁 Created .claude/hooks/');
  }

  // hook スクリプトを作成
  writeFileSync(hookScript, HOOK_SCRIPT);
  chmodSync(hookScript, 0o755);
  console.log('📝 Created check-state-edit.sh');

  // settings.json を作成またはマージ
  if (existsSync(settingsFile)) {
    const existing = JSON.parse(readFileSync(settingsFile, 'utf-8'));

    // 既に同じ hook があるかチェック
    const hasHook = existing.hooks?.PreToolUse?.some(
      (h: { matcher?: string }) => h.matcher === 'Edit|Write'
    );

    if (hasHook) {
      console.log('✓ Hooks already configured (skipping)');
    } else {
      // マージ
      existing.hooks = existing.hooks || {};
      existing.hooks.PreToolUse = [
        ...(existing.hooks.PreToolUse || []),
        ...MESH_HOOK_CONFIG.hooks.PreToolUse,
      ];
      writeFileSync(settingsFile, JSON.stringify(existing, null, 2));
      console.log('🔗 Merged hooks into settings.json');
    }
  } else {
    writeFileSync(settingsFile, JSON.stringify(MESH_HOOK_CONFIG, null, 2));
    console.log('📝 Created settings.json');
  }

  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('                  Hooks Setup Complete!                     ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('  Installed:');
  console.log(`    ${settingsFile}`);
  console.log(`    ${hookScript}`);
  console.log('');
  console.log('  The hook prevents direct editing of .mesh/state.json');
  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
}
