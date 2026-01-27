/**
 * The Mesh
 *
 * TDDワークフロー管理ツール + Azure 開発支援。
 * 階層構造: Plan → Phase → Task → TDD (design → test → implement → refactor)
 */

// State management (Plan, Phase, Task, TDD)
export * from './core/state.js';
export * from './core/plan.js';

// Test utilities
export * from './core/test-runner.js';
export * from './core/test-todos.js';

// Configuration
export * from './core/config.js';
export * from './types/config.js';

// Azure integration (named exports to avoid conflicts)
export {
  isAzureCliInstalled,
  getAzureLoginStatus,
  runAzCommand,
  printAzureCliNotInstalledWarning,
  printAzureNotLoggedInWarning,
  printAzureAccessDeniedError,
  type AzureCliResult,
  type AzureLoginStatus,
} from './core/azure/index.js';

export {
  getSecret,
  setSecret,
  listSecrets,
  type KeyVaultResult,
} from './core/azure/keyvault.js';

export {
  testConnection,
  checkSchema,
  buildDatabaseUrl as buildDatabaseUrlFromParts,
  buildDatabaseUrlFromConfig,
  runDrizzleGenerate,
  runDrizzleMigrate,
  runDrizzlePush,
  runDrizzleStudio,
  type ConnectionTestResult,
  type SchemaInfo,
  type DrizzleResult,
} from './core/azure/postgres.js';

export {
  buildProject,
  buildApp,
  deployToAppService,
  deploy,
  getAppServiceStatus,
  getDeploymentHistory,
  type DeployResult,
  type BuildResult,
  type DeployTarget,
} from './core/azure/appservice.js';

// Templates
export * from './templates/index.js';
