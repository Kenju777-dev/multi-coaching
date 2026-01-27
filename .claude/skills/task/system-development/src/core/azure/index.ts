/**
 * Azure ユーティリティ
 *
 * Azure CLI (az) を使った操作のラッパー
 */

import { spawnSync } from 'node:child_process';

// ============================================================
// Types
// ============================================================

export interface AzureCliResult {
  success: boolean;
  output: string;
  error: string;
}

export interface AzureLoginStatus {
  loggedIn: boolean;
  subscription?: string;
  user?: string;
}

// ============================================================
// Azure CLI Detection
// ============================================================

/**
 * Azure CLI がインストールされているか確認
 */
export function isAzureCliInstalled(): boolean {
  const result = spawnSync('az', ['--version'], {
    encoding: 'utf-8',
    shell: true,
  });
  return result.status === 0;
}

/**
 * Azure CLI のログイン状態を確認
 */
export function getAzureLoginStatus(): AzureLoginStatus {
  const result = spawnSync('az', ['account', 'show', '--output', 'json'], {
    encoding: 'utf-8',
    shell: true,
  });

  if (result.status !== 0) {
    return { loggedIn: false };
  }

  try {
    const account = JSON.parse(result.stdout) as {
      name?: string;
      user?: { name?: string };
    };
    return {
      loggedIn: true,
      subscription: account.name,
      user: account.user?.name,
    };
  } catch {
    return { loggedIn: false };
  }
}

/**
 * Azure CLI コマンドを実行
 */
export function runAzCommand(args: string[]): AzureCliResult {
  const result = spawnSync('az', args, {
    encoding: 'utf-8',
    shell: true,
  });

  return {
    success: result.status === 0,
    output: result.stdout ?? '',
    error: result.stderr ?? '',
  };
}

// ============================================================
// Warning Messages
// ============================================================

export function printAzureCliNotInstalledWarning(): void {
  console.log(`
⚠️  Azure CLI not found

   This command requires Azure CLI (az) for full functionality.
   Azure-related features will be skipped.

   Install:
     macOS:   brew install azure-cli
     Linux:   curl -sL https://aka.ms/InstallAzureCLIDeb | sudo bash
     Windows: winget install Microsoft.AzureCLI

   Docs: https://docs.microsoft.com/cli/azure/install-azure-cli
`);
}

export function printAzureNotLoggedInWarning(): void {
  console.log(`
⚠️  Azure login required

   Run: az login

   Then retry the command.
`);
}

export function printAzureAccessDeniedError(
  vault: string,
  secret: string,
): void {
  console.log(`
❌ Cannot access Key Vault secret

   Vault:  ${vault}
   Secret: ${secret}

   You may need:
   1. Login with correct account: az login
   2. Request access from administrator
`);
}

// ============================================================
// Exports
// ============================================================

export * from './keyvault.js';
export * from './postgres.js';
