#!/usr/bin/env node
/**
 * Auto-Deploy Orchestrator
 *
 * Phase 7: 本番移行の自動化スクリプト
 * - GitHub リポジトリ作成 + コラボレーター招待
 * - ソースコード同期（.deployignore ベース）
 * - Azure インフラ構築（nickq infra create-prod）
 * - OIDC 設定（App Registration + Federated Credentials + RBAC）
 * - GitHub Secrets/Variables 設定
 * - develop / production ブランチ push
 * - CI 実行確認
 *
 * Usage:
 *   node .claude/scripts/auto-deploy.mjs --customer <name> [options]
 *
 * Options:
 *   --customer        Customer name (lowercase alphanumeric + hyphens) [required]
 *   --owner           GitHub repo owner (default: auto-detect from gh auth)
 *   --repo-name       GitHub repository name (defaults to customer name)
 *   --gh-pat-secret   Key Vault secret name for GitHub PAT (default: github-deploy-pat)
 *   --dry-run         Print execution plan without making changes
 *
 * CI 実行時:
 *   Azure OIDC ログイン済みの状態で実行する。
 *   GitHub PAT は Key Vault から取得し GH_TOKEN に自動設定する。
 *   --owner は必須（gh api user が bot を返すため）。
 *
 * ローカル実行時:
 *   gh auth login 済みなら --owner 省略可（gh api user で自動取得）。
 *   GH_TOKEN 環境変数が既にセットされていれば Key Vault 取得をスキップ。
 */

import { spawnSync, execSync } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { join, resolve } from 'node:path';

// ──────────────────────────────────────────────
// Org-level defaults (like mesh's AZURE_DEMO_CONFIG)
// ──────────────────────────────────────────────

const ORG_DEFAULTS = {
  keyVault: 'wishbox-kv',
  sharedResourceGroup: 'wishbox-shared-rg',
  demoResourceGroup: 'wishbox-demo-rg',
  demoAppServicePlan: 'wishbox-demo-plan',
  demoPostgresHost: 'wishbox-demo-pg.postgres.database.azure.com',
  demoDatabase: 'wishbox',
  demoPostgresSecret: 'wishbox-demo-postgres-password',
};

// ──────────────────────────────────────────────
// Argument parsing
// ──────────────────────────────────────────────

const args = process.argv.slice(2);

function getArg(name) {
  const idx = args.indexOf(`--${name}`);
  if (idx === -1 || idx + 1 >= args.length) return null;
  return args[idx + 1];
}

const customer = getArg('customer');
const repoName = getArg('repo-name') || customer;
const ownerArg = getArg('owner');
const ghPatSecret = getArg('gh-pat-secret') || 'github-deploy-pat';
const dryRun = args.includes('--dry-run');

// ──────────────────────────────────────────────
// Validation
// ──────────────────────────────────────────────

function usage() {
  console.log(`
Usage:
  node .claude/scripts/auto-deploy.mjs --customer <name> [options]

Options:
  --customer          Customer name (lowercase alphanumeric + hyphens) [required]
  --owner             GitHub repo owner (CI では必須, ローカルでは省略可)
  --repo-name         GitHub repository name (defaults to customer name)
  --gh-pat-secret     Key Vault secret name for GitHub PAT (default: github-deploy-pat)
  --dry-run           Print execution plan without making changes

Examples:
  # ローカル実行（gh auth login 済み）
  node .claude/scripts/auto-deploy.mjs --customer <customer-name> --dry-run

  # CI 実行（Azure OIDC ログイン済み）
  node .claude/scripts/auto-deploy.mjs --customer <customer-name> --owner <github-org>
`);
}

if (!customer) {
  console.error('[ERROR] --customer is required');
  usage();
  process.exit(1);
}

if (!/^[a-z0-9-]+$/.test(customer)) {
  console.error(`[ERROR] Customer name must be lowercase alphanumeric + hyphens: "${customer}"`);
  process.exit(1);
}

// ──────────────────────────────────────────────
// Config loading + Azure context
// ──────────────────────────────────────────────

const PROJECT_ROOT = resolve(process.cwd());

const settingsPath = join(PROJECT_ROOT, '.claude/config/deploy-settings.json');
if (!existsSync(settingsPath)) {
  console.error(`[ERROR] deploy-settings.json not found at: ${settingsPath}`);
  process.exit(1);
}

const deployIgnorePath = join(PROJECT_ROOT, '.claude/templates/deploy/.deployignore');

// Get Azure subscription/tenant from az account show (OIDC context)
let azureSubscriptionId;
let azureTenantId;
let azureSubscriptionName;
try {
  const azOutput = execSync('az account show --output json', { encoding: 'utf-8' });
  const azAccount = JSON.parse(azOutput);
  azureSubscriptionId = azAccount.id;
  azureTenantId = azAccount.tenantId;
  azureSubscriptionName = azAccount.name;
} catch (e) {
  console.error('[ERROR] Failed to get Azure account info. Is `az` CLI logged in?');
  console.error('  Run: az login  (ローカル) or azure/login action (CI)');
  process.exit(1);
}

// GitHub PAT の解決（GH_TOKEN 環境変数 → Key Vault から取得）
if (!process.env.GH_TOKEN && !process.env.GITHUB_TOKEN) {
  console.log(`Fetching GitHub PAT from Key Vault (secret: ${ghPatSecret})...`);
  try {
    const pat = execSync(
      `az keyvault secret show --vault-name ${ORG_DEFAULTS.keyVault} --name ${ghPatSecret} --query value -o tsv`,
      { encoding: 'utf-8' }
    ).trim();
    if (pat) {
      process.env.GH_TOKEN = pat;
      console.log('  GitHub PAT loaded from Key Vault');
    } else {
      console.error(`[ERROR] Key Vault secret "${ghPatSecret}" is empty`);
      process.exit(1);
    }
  } catch (e) {
    console.error(`[ERROR] Failed to fetch GitHub PAT from Key Vault (secret: ${ghPatSecret})`);
    console.error('  Ensure the secret exists: az keyvault secret set --vault-name ' + ORG_DEFAULTS.keyVault + ' --name ' + ghPatSecret + ' --value <your-pat>');
    process.exit(1);
  }
} else {
  console.log('  GitHub token found in environment (GH_TOKEN or GITHUB_TOKEN)');
}

// GitHub owner の解決（--owner 引数 → gh api user フォールバック）
let ghUser;
if (ownerArg) {
  ghUser = ownerArg;
} else {
  try {
    ghUser = execSync('gh api user --jq .login', { encoding: 'utf-8' }).trim();
  } catch (e) {
    console.error('[ERROR] Failed to detect GitHub user. In CI, use --owner <username>');
    process.exit(1);
  }
}

const fullRepoName = `${ghUser}/${repoName}`;

// ──────────────────────────────────────────────
// Template variable resolution
// ──────────────────────────────────────────────

const templateVars = {
  customer,
  project: customer,
  schema: customer.replace(/-/g, '_'),
  owner: ghUser,
  repo: repoName,
  keyVault: ORG_DEFAULTS.keyVault,
  demoResourceGroup: ORG_DEFAULTS.demoResourceGroup,
  demoAppServicePlan: ORG_DEFAULTS.demoAppServicePlan,
  demoPostgresHost: ORG_DEFAULTS.demoPostgresHost,
  demoDatabase: ORG_DEFAULTS.demoDatabase,
  demoPostgresSecret: ORG_DEFAULTS.demoPostgresSecret,
};

function replaceTemplateVars(str) {
  let result = str;
  for (const [key, value] of Object.entries(templateVars)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
  }
  return result;
}

/**
 * テンプレート JSON を読み込み、全プレースホルダを展開して返す
 */
function loadAndResolveConfig() {
  const raw = readFileSync(settingsPath, 'utf-8');
  const resolved = replaceTemplateVars(raw);
  return JSON.parse(resolved);
}

const config = loadAndResolveConfig();

// ──────────────────────────────────────────────
// Helper: run command
// ──────────────────────────────────────────────

function maskSecrets(str) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
  if (token && str.includes(token)) {
    return str.replace(new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '***');
  }
  return str;
}

function run(cmd, opts = {}) {
  const { cwd, silent, ignoreError } = opts;
  console.log(`  $ ${maskSecrets(cmd)}`);
  const result = spawnSync('bash', ['-c', cmd], {
    cwd: cwd || PROJECT_ROOT,
    stdio: silent ? 'pipe' : 'inherit',
    encoding: 'utf-8',
  });
  if (result.status !== 0 && !ignoreError) {
    const stderr = result.stderr ? result.stderr.trim() : '';
    console.error(`[ERROR] Command failed (exit ${result.status}): ${cmd}`);
    if (stderr) console.error(`  stderr: ${stderr}`);
    process.exit(1);
  }
  return result;
}

function runCapture(cmd, opts = {}) {
  const { cwd, ignoreError } = opts;
  console.log(`  $ ${maskSecrets(cmd)}`);
  const result = spawnSync('bash', ['-c', cmd], {
    cwd: cwd || PROJECT_ROOT,
    stdio: 'pipe',
    encoding: 'utf-8',
  });
  if (result.status !== 0 && !ignoreError) {
    const stderr = result.stderr ? result.stderr.trim() : '';
    console.error(`[ERROR] Command failed (exit ${result.status}): ${cmd}`);
    if (stderr) console.error(`  stderr: ${stderr}`);
    process.exit(1);
  }
  return (result.stdout || '').trim();
}

// ──────────────────────────────────────────────
// Dry run plan
// ──────────────────────────────────────────────

function printDryRunPlan() {
  console.log('\n========================================');
  console.log('  Auto-Deploy DRY RUN Plan');
  console.log('========================================\n');
  console.log(`Customer:     ${customer}`);
  console.log(`Repo:         ${fullRepoName}`);
  console.log(`Owner:        ${ghUser}${ownerArg ? ' (--owner)' : ' (auto-detected)'}`);
  console.log(`GitHub PAT:   Key Vault "${ghPatSecret}" → GH_TOKEN`);
  console.log(`Project:      ${config.project.name}`);
  console.log(`Subscription: ${azureSubscriptionName} (${azureSubscriptionId})`);
  console.log(`Tenant:       ${azureTenantId}`);
  console.log(`Location:     ${config.azure.location}`);
  console.log(`Key Vault:    ${config.azure.keyVault}`);
  console.log('');

  console.log('[1/8] Create GitHub private repo');
  console.log(`  gh repo create ${fullRepoName} --private`);
  if (config.github?.collaborators?.length) {
    for (const collab of config.github.collaborators) {
      console.log(`  gh api repos/${fullRepoName}/collaborators/${collab.username} -X PUT -f permission=${collab.permission}`);
    }
  }

  console.log('\n[2/8] Sync source code to temp dir');
  console.log(`  rsync from ${PROJECT_ROOT} using .deployignore`);
  console.log('  Copy nickq CLI + deploy-settings.json (template) + GitHub Actions');

  console.log('\n[3/8] Create production infrastructure');
  console.log(`  node .claude/skills/task/system-development/bin/nickq.js infra create-prod`);

  const appName = `${customer}${config.oidc.appRegistrationSuffix}`;
  console.log('\n[4/8] OIDC setup');
  console.log(`  az ad app create --display-name ${appName}`);
  console.log(`  az ad sp create --id <appId>`);
  for (const cred of config.oidc.federatedCredentials) {
    console.log(`  az ad app federated-credential create (${cred.name}: ${cred.subject})`);
  }
  for (const role of config.rbac.roles) {
    console.log(`  az role assignment create --role ${role.role} --scope /subscriptions/${azureSubscriptionId}/resourceGroups/${role.scope}`);
  }
  console.log(`  az keyvault set-policy --name ${config.rbac.keyVaultPolicies.vault} --secret-permissions ${config.rbac.keyVaultPolicies.permissions.join(' ')}`);

  console.log('\n[5/8] GitHub secrets & environment variables');
  console.log('  Secrets: AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_SUBSCRIPTION_ID');
  for (const [envName, envConfig] of Object.entries(config.github.environments)) {
    console.log(`  Environment: ${envName}`);
    for (const [varName, varValue] of Object.entries(envConfig.variables)) {
      console.log(`    ${varName} = ${varValue}`);
    }
  }

  console.log('\n[6/8] Git push develop branch');
  console.log(`  git init + add + commit + push to ${fullRepoName} (develop)`);

  console.log('\n[7/8] Git push production branch');
  console.log(`  git push to ${fullRepoName} (production)`);

  console.log('\n[8/8] Verify CI runs');
  console.log(`  gh run list -R ${fullRepoName} --limit 5`);

  console.log('\n========================================');
  console.log('  DRY RUN complete - no changes made');
  console.log('========================================\n');
}

// ──────────────────────────────────────────────
// Main execution
// ──────────────────────────────────────────────

if (dryRun) {
  printDryRunPlan();
  process.exit(0);
}

console.log('\n========================================');
console.log('  Auto-Deploy');
console.log('========================================\n');
console.log(`Customer:     ${customer}`);
console.log(`Repo:         ${fullRepoName}`);
console.log(`Owner:        ${ghUser}${ownerArg ? ' (--owner)' : ' (auto-detected)'}`);
console.log(`Subscription: ${azureSubscriptionName}`);
console.log('');

// ──────────────────────────────────────────────
// Step 1: Create GitHub private repo + collaborators
// ──────────────────────────────────────────────

console.log('[1/8] Creating GitHub private repo...');
run(`gh repo create ${fullRepoName} --private -y`, { ignoreError: true });

if (config.github?.collaborators?.length) {
  for (const collab of config.github.collaborators) {
    // オーナー自身を collaborator に追加しようとすると 422 エラーになるのでスキップ
    if (collab.username === ghUser) {
      console.log(`  Skipping collaborator: ${collab.username} (repo owner)`);
      continue;
    }
    console.log(`  Inviting collaborator: ${collab.username} (${collab.permission})`);
    run(
      `gh api repos/${fullRepoName}/collaborators/${collab.username} -X PUT -f permission=${collab.permission}`,
      { ignoreError: true }
    );
  }
}

// ──────────────────────────────────────────────
// Step 2: rsync source code to temp dir
// ──────────────────────────────────────────────

console.log('\n[2/8] Syncing source code...');
const tmpDir = join(PROJECT_ROOT, '.claude/tmp_work_deploy', repoName);
if (existsSync(tmpDir)) {
  rmSync(tmpDir, { recursive: true, force: true });
}
mkdirSync(tmpDir, { recursive: true });

// Build rsync exclude args from .deployignore
let excludeArgs = '';
if (existsSync(deployIgnorePath)) {
  const lines = readFileSync(deployIgnorePath, 'utf-8')
    .split('\n')
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#') && !l.startsWith('!'));
  excludeArgs = lines.map(l => `--exclude='${l}'`).join(' ');
}

run(`rsync -a ${excludeArgs} ${PROJECT_ROOT}/ ${tmpDir}/`);

// Copy nickq CLI to the synced directory
const nickqCliSrc = join(PROJECT_ROOT, '.claude/skills/task/system-development');
const nickqCliDst = join(tmpDir, '.claude/skills/task/system-development');
mkdirSync(join(nickqCliDst, 'bin'), { recursive: true });
mkdirSync(join(nickqCliDst, 'src'), { recursive: true });
cpSync(join(nickqCliSrc, 'bin'), join(nickqCliDst, 'bin'), { recursive: true });
cpSync(join(nickqCliSrc, 'src'), join(nickqCliDst, 'src'), { recursive: true });
cpSync(join(nickqCliSrc, 'package.json'), join(nickqCliDst, 'package.json'));
if (existsSync(join(nickqCliSrc, 'tsconfig.json'))) {
  cpSync(join(nickqCliSrc, 'tsconfig.json'), join(nickqCliDst, 'tsconfig.json'));
}
console.log('  Copied nickq CLI');

// Copy deploy-settings.json as template (CI resolves placeholders via env vars)
const configDst = join(tmpDir, '.claude/config');
mkdirSync(configDst, { recursive: true });
const rawTemplate = readFileSync(settingsPath, 'utf-8');
writeFileSync(join(configDst, 'deploy-settings.json'), rawTemplate);
console.log('  Copied deploy-settings.json (template - resolved by CI)');

// Copy GitHub Actions workflows
const workflowSrc = join(PROJECT_ROOT, '.github/workflows');
const workflowDst = join(tmpDir, '.github/workflows');
if (existsSync(workflowSrc)) {
  mkdirSync(workflowDst, { recursive: true });
  run(`cp ${workflowSrc}/deploy-*.yml ${workflowDst}/`, { ignoreError: true });
  console.log('  Copied GitHub Actions workflows');
}

// ──────────────────────────────────────────────
// Step 3: Create production infrastructure
// ──────────────────────────────────────────────

console.log('\n[3/8] Creating production infrastructure...');
const nickqBin = join(PROJECT_ROOT, '.claude/skills/task/system-development/bin/nickq.js');
// Set env vars for nickq CLI template resolution
const nickqEnv = `CUSTOMER_NAME=${customer} AZURE_KEYVAULT_NAME=${ORG_DEFAULTS.keyVault} AZURE_RESOURCE_GROUP=${ORG_DEFAULTS.demoResourceGroup}`;
run(`${nickqEnv} node ${nickqBin} infra create-prod`);

// ──────────────────────────────────────────────
// Step 4: OIDC setup
// ──────────────────────────────────────────────

console.log('\n[4/8] Setting up OIDC authentication...');

const appDisplayName = `${customer}${config.oidc.appRegistrationSuffix}`;
let appId;

if (process.env.SKIP_OIDC === 'true') {
  // OIDC が事前セットアップ済みの場合、OIDC_APP_ID 環境変数から appId を取得
  console.log('  SKIP_OIDC=true: Skipping OIDC creation...');
  appId = process.env.OIDC_APP_ID;
  if (!appId) {
    console.error('  ERROR: SKIP_OIDC=true requires OIDC_APP_ID environment variable.');
    console.error('  Set the App Registration appId in GitHub Secrets or workflow env.');
    process.exit(1);
  }
  console.log(`  Using existing App Registration: ${appDisplayName} (appId: ${appId})`);
} else {
  // Create App Registration
  const appCreateResult = runCapture(
    `az ad app create --display-name "${appDisplayName}" --query appId -o tsv`
  );
  appId = appCreateResult;
  console.log(`  App Registration created: ${appDisplayName} (appId: ${appId})`);

  // Create Service Principal
  runCapture(`az ad sp create --id ${appId} --query id -o tsv`);
  console.log('  Service Principal created');

  // Get SP object ID for RBAC
  const spObjectId = runCapture(`az ad sp show --id ${appId} --query id -o tsv`);

  // Create Federated Credentials
  for (const cred of config.oidc.federatedCredentials) {
    const credJson = JSON.stringify({
      name: cred.name,
      issuer: 'https://token.actions.githubusercontent.com',
      subject: cred.subject,
      audiences: ['api://AzureADTokenExchange'],
    });
    run(
      `az ad app federated-credential create --id ${appId} --parameters '${credJson}'`,
      { ignoreError: true }
    );
    console.log(`  Federated credential: ${cred.name} -> ${cred.subject}`);
  }

  // RBAC role assignments
  for (const role of config.rbac.roles) {
    const scope = `/subscriptions/${azureSubscriptionId}/resourceGroups/${role.scope}`;
    run(
      `az role assignment create --assignee-object-id ${spObjectId} --assignee-principal-type ServicePrincipal --role "${role.role}" --scope "${scope}"`,
      { ignoreError: true }
    );
    console.log(`  RBAC: ${role.role} on ${role.scope}`);
  }

  // Key Vault RBAC（RBAC 認可モードの KV には set-policy は使えない）
  const kvPolicies = config.rbac.keyVaultPolicies;
  const kvScope = `/subscriptions/${azureSubscriptionId}/resourceGroups/${ORG_DEFAULTS.sharedResourceGroup || 'wishbox-shared-rg'}/providers/Microsoft.KeyVault/vaults/${kvPolicies.vault}`;
  run(
    `az role assignment create --assignee-object-id ${spObjectId} --assignee-principal-type ServicePrincipal --role "Key Vault Secrets User" --scope "${kvScope}"`,
    { ignoreError: true }
  );
  console.log(`  Key Vault RBAC: Key Vault Secrets User on ${kvPolicies.vault}`);
}

// ──────────────────────────────────────────────
// Step 5: GitHub secrets + environment variables
// ──────────────────────────────────────────────

console.log('\n[5/8] Setting GitHub secrets & environment variables...');

// Repository-level secrets (from Azure context, NOT from config)
run(`gh secret set AZURE_CLIENT_ID -R ${fullRepoName} --body "${appId}"`);
run(`gh secret set AZURE_TENANT_ID -R ${fullRepoName} --body "${azureTenantId}"`);
run(`gh secret set AZURE_SUBSCRIPTION_ID -R ${fullRepoName} --body "${azureSubscriptionId}"`);
console.log('  Secrets: AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_SUBSCRIPTION_ID');

// Environment variables (already resolved from template)
for (const [envName, envConfig] of Object.entries(config.github.environments)) {
  // GitHub environment を先に作成（存在しないと変数設定が 404 になる）
  run(
    `gh api repos/${fullRepoName}/environments/${envName} -X PUT --silent`,
    { ignoreError: true }
  );
  for (const [varName, varValue] of Object.entries(envConfig.variables)) {
    run(
      `gh variable set ${varName} -R ${fullRepoName} --env ${envName} --body "${varValue}"`,
      { ignoreError: true }
    );
  }
  console.log(`  Environment "${envName}" variables configured`);
}

// ──────────────────────────────────────────────
// Step 6: Git push develop branch
// ──────────────────────────────────────────────

console.log('\n[6/8] Pushing develop branch...');
run('git init', { cwd: tmpDir });
// CI 環境の initial commit 用 author（GitHub Actions 公式 bot）
run('git config user.email "41898282+github-actions[bot]@users.noreply.github.com"', { cwd: tmpDir });
run('git config user.name "github-actions[bot]"', { cwd: tmpDir });
run('git add -A', { cwd: tmpDir });
run('git commit -m "Initial commit from auto-deploy"', { cwd: tmpDir });
run('git branch -M develop', { cwd: tmpDir });

// token ベースの URL（CI / ローカル両対応）
const ghToken = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
const remoteUrl = ghToken
  ? `https://x-access-token:${ghToken}@github.com/${fullRepoName}.git`
  : `https://github.com/${fullRepoName}.git`;
run(`git remote add origin ${remoteUrl}`, { cwd: tmpDir });
run('git push -u origin develop', { cwd: tmpDir });
console.log('  develop branch pushed');

// ──────────────────────────────────────────────
// Step 7: Git push production branch
// ──────────────────────────────────────────────

console.log('\n[7/8] Pushing production branch...');
run('git checkout -b production', { cwd: tmpDir });
run('git push -u origin production', { cwd: tmpDir });
console.log('  production branch pushed');

// ──────────────────────────────────────────────
// Step 8: Verify CI runs
// ──────────────────────────────────────────────

console.log('\n[8/8] Checking CI status...');

// Wait briefly for GitHub Actions to register
console.log('  Waiting 10s for GitHub Actions to start...');
spawnSync('sleep', ['10']);

run(`gh run list -R ${fullRepoName} --limit 5`, { ignoreError: true });

// ──────────────────────────────────────────────
// Summary
// ──────────────────────────────────────────────

console.log('\n========================================');
console.log('  Auto-Deploy Complete');
console.log('========================================\n');
console.log(`Repository:  https://github.com/${fullRepoName}`);
console.log(`Demo URL:    https://${config.environments.demo.web.name}.azurewebsites.net`);
console.log(`Prod URL:    https://${customer}-prod-web.azurewebsites.net`);
console.log(`OIDC App:    ${appDisplayName} (${appId})`);
console.log('');
console.log('Next steps:');
console.log('  1. Verify CI runs completed successfully');
console.log('  2. Check demo environment: az webapp browse -n ' + config.environments.demo.web.name);
console.log('  3. Check prod environment: az webapp browse -n ' + customer + '-prod-web');
console.log('  4. Run DB migrations if needed:');
console.log(`     node ${nickqBin} db migrate --demo`);
console.log(`     node ${nickqBin} db migrate --production`);
console.log('');

// Clean up tmp dir
console.log('Cleaning up temporary files...');
rmSync(tmpDir, { recursive: true, force: true });
console.log('Done.\n');
