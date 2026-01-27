/**
 * Azure Key Vault 連携
 *
 * シークレットの取得
 */

import { runAzCommand, printAzureAccessDeniedError } from './index.js';

// ============================================================
// Types
// ============================================================

export interface KeyVaultResult {
  success: boolean;
  value?: string;
  error?: string;
}

// ============================================================
// Functions
// ============================================================

/**
 * Key Vault からシークレットを取得
 */
export function getSecret(vaultName: string, secretName: string): KeyVaultResult {
  const result = runAzCommand([
    'keyvault',
    'secret',
    'show',
    '--vault-name',
    vaultName,
    '--name',
    secretName,
    '--query',
    'value',
    '-o',
    'tsv',
  ]);

  if (!result.success) {
    printAzureAccessDeniedError(vaultName, secretName);
    return {
      success: false,
      error: result.error || 'Failed to get secret',
    };
  }

  return {
    success: true,
    value: result.output.trim(),
  };
}

/**
 * Key Vault にシークレットを設定
 */
export function setSecret(
  vaultName: string,
  secretName: string,
  value: string,
): KeyVaultResult {
  const result = runAzCommand([
    'keyvault',
    'secret',
    'set',
    '--vault-name',
    vaultName,
    '--name',
    secretName,
    '--value',
    value,
  ]);

  if (!result.success) {
    return {
      success: false,
      error: result.error || 'Failed to set secret',
    };
  }

  return { success: true };
}

/**
 * Key Vault のシークレット一覧を取得
 */
export function listSecrets(vaultName: string): string[] {
  const result = runAzCommand([
    'keyvault',
    'secret',
    'list',
    '--vault-name',
    vaultName,
    '--query',
    '[].name',
    '-o',
    'tsv',
  ]);

  if (!result.success) {
    return [];
  }

  return result.output
    .trim()
    .split('\n')
    .filter((s) => s.length > 0);
}
