/**
 * Azure App Service デプロイ
 *
 * App Service へのデプロイ操作
 */

import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { MeshConfig } from '../../types/config.js';
import { runAzCommand } from './index.js';

// ============================================================
// Types
// ============================================================

export interface DeployResult {
  success: boolean;
  url?: string;
  error?: string;
}

export interface BuildResult {
  success: boolean;
  output: string;
  error: string;
}

export type DeployTarget = 'web' | 'api' | 'all';

// ============================================================
// Build Functions
// ============================================================

/**
 * プロジェクトをビルド
 */
export function buildProject(cwd: string): BuildResult {
  // turbo があれば turbo run build, なければ npm run build
  const hasTurbo = fs.existsSync(path.join(cwd, 'turbo.json'));

  const command = hasTurbo ? 'npx' : 'npm';
  const args = hasTurbo ? ['turbo', 'run', 'build'] : ['run', 'build'];

  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf-8',
    shell: true,
    stdio: 'inherit', // 出力をリアルタイムで表示
  });

  return {
    success: result.status === 0,
    output: result.stdout ?? '',
    error: result.stderr ?? '',
  };
}

/**
 * 特定のアプリをビルド
 */
export function buildApp(cwd: string, appPath: string): BuildResult {
  const fullPath = path.join(cwd, appPath);

  const result = spawnSync('npm', ['run', 'build'], {
    cwd: fullPath,
    encoding: 'utf-8',
    shell: true,
    stdio: 'inherit',
  });

  return {
    success: result.status === 0,
    output: result.stdout ?? '',
    error: result.stderr ?? '',
  };
}

// ============================================================
// Deploy Functions
// ============================================================

/**
 * App Service にデプロイ（zip deploy）
 */
export function deployToAppService(
  resourceGroup: string,
  appName: string,
  sourcePath: string,
): DeployResult {
  // zip ファイルを作成
  const zipPath = `/tmp/${appName}-deploy.zip`;

  // zip コマンドでアーカイブ作成
  const zipResult = spawnSync(
    'zip',
    ['-r', zipPath, '.', '-x', 'node_modules/*', '-x', '.git/*'],
    {
      cwd: sourcePath,
      encoding: 'utf-8',
      shell: true,
    },
  );

  if (zipResult.status !== 0) {
    return {
      success: false,
      error: `Failed to create zip: ${zipResult.stderr}`,
    };
  }

  // az webapp deployment source config-zip
  const result = runAzCommand([
    'webapp',
    'deployment',
    'source',
    'config-zip',
    '--resource-group',
    resourceGroup,
    '--name',
    appName,
    '--src',
    zipPath,
  ]);

  // 一時ファイル削除
  try {
    fs.unlinkSync(zipPath);
  } catch {
    // ignore
  }

  if (!result.success) {
    return {
      success: false,
      error: result.error || 'Deployment failed',
    };
  }

  return {
    success: true,
    url: `https://${appName}.azurewebsites.net`,
  };
}

/**
 * MeshConfig を使ってデプロイ
 */
export function deploy(
  config: MeshConfig,
  target: DeployTarget,
  cwd: string,
): DeployResult[] {
  if (!config.azure) {
    return [{ success: false, error: 'Azure configuration is required' }];
  }

  const results: DeployResult[] = [];
  const { resourceGroup, api, web } = config.azure;

  // API デプロイ
  if (target === 'api' || target === 'all') {
    const apiPath = path.join(cwd, config.paths.apps.api);
    console.log(`\nDeploying API to ${api.name}...`);

    const result = deployToAppService(resourceGroup, api.name, apiPath);
    results.push(result);

    if (result.success) {
      console.log(`✅ API deployed: ${result.url}`);
    } else {
      console.log(`❌ API deployment failed: ${result.error}`);
    }
  }

  // Web デプロイ
  if (target === 'web' || target === 'all') {
    const webPath = path.join(cwd, config.paths.apps.web);
    console.log(`\nDeploying Web to ${web.name}...`);

    const result = deployToAppService(resourceGroup, web.name, webPath);
    results.push(result);

    if (result.success) {
      console.log(`✅ Web deployed: ${result.url}`);
    } else {
      console.log(`❌ Web deployment failed: ${result.error}`);
    }
  }

  return results;
}

// ============================================================
// Status Functions
// ============================================================

/**
 * App Service の状態を確認
 */
export function getAppServiceStatus(
  resourceGroup: string,
  appName: string,
): { running: boolean; url: string } | null {
  const result = runAzCommand([
    'webapp',
    'show',
    '--resource-group',
    resourceGroup,
    '--name',
    appName,
    '--query',
    '{state: state, url: defaultHostName}',
    '-o',
    'json',
  ]);

  if (!result.success) {
    return null;
  }

  try {
    const data = JSON.parse(result.output) as { state?: string; url?: string };
    return {
      running: data.state === 'Running',
      url: `https://${data.url}`,
    };
  } catch {
    return null;
  }
}

/**
 * デプロイ履歴を取得
 */
export function getDeploymentHistory(
  resourceGroup: string,
  appName: string,
  count: number = 5,
): Array<{ id: string; status: string; time: string }> {
  const result = runAzCommand([
    'webapp',
    'deployment',
    'list',
    '--resource-group',
    resourceGroup,
    '--name',
    appName,
    '--query',
    `[0:${count}].{id: id, status: status, time: receivedTime}`,
    '-o',
    'json',
  ]);

  if (!result.success) {
    return [];
  }

  try {
    return JSON.parse(result.output) as Array<{ id: string; status: string; time: string }>;
  } catch {
    return [];
  }
}

// ============================================================
// Demo Environment Config
// ============================================================

const DEMO_RESOURCE_GROUP = 'wishbox-demo-rg';
const DEMO_APP_SERVICE_PLAN = 'wishbox-demo-plan';
const DEMO_RUNTIME = 'NODE|20-lts';

// ============================================================
// App Service Check & Create
// ============================================================

export interface AppServiceCheckResult {
  exists: boolean;
  name: string;
  url?: string;
}

export interface AppServiceCreateResult {
  success: boolean;
  name: string;
  url?: string;
  error?: string;
}

/**
 * App Service の存在確認
 */
export function checkAppService(
  name: string,
  resourceGroup: string = DEMO_RESOURCE_GROUP,
): AppServiceCheckResult {
  const result = runAzCommand([
    'webapp',
    'show',
    '--name',
    name,
    '--resource-group',
    resourceGroup,
    '--output',
    'json',
  ]);

  if (!result.success) {
    return { exists: false, name };
  }

  try {
    const webapp = JSON.parse(result.output) as {
      defaultHostName?: string;
    };
    return {
      exists: true,
      name,
      url: `https://${webapp.defaultHostName}`,
    };
  } catch {
    return { exists: false, name };
  }
}

/**
 * Demo 環境用 App Service を作成
 */
export function createDemoAppService(
  name: string,
  resourceGroup: string = DEMO_RESOURCE_GROUP,
  plan: string = DEMO_APP_SERVICE_PLAN,
): AppServiceCreateResult {
  // App Service 作成
  const createResult = runAzCommand([
    'webapp',
    'create',
    '--name',
    name,
    '--resource-group',
    resourceGroup,
    '--plan',
    plan,
    '--runtime',
    DEMO_RUNTIME,
    '--output',
    'json',
  ]);

  if (!createResult.success) {
    return {
      success: false,
      name,
      error: createResult.error || 'Failed to create App Service',
    };
  }

  // HTTP/2 有効化
  runAzCommand([
    'webapp',
    'config',
    'set',
    '--name',
    name,
    '--resource-group',
    resourceGroup,
    '--http20-enabled',
    'true',
  ]);

  try {
    const webapp = JSON.parse(createResult.output) as {
      defaultHostName?: string;
    };
    return {
      success: true,
      name,
      url: `https://${webapp.defaultHostName}`,
    };
  } catch {
    return {
      success: true,
      name,
      url: `https://${name}.azurewebsites.net`,
    };
  }
}

/**
 * プロジェクト用 Demo App Service を確認・作成
 */
export function ensureDemoAppServices(
  projectName: string,
): {
  api: AppServiceCheckResult;
  web: AppServiceCheckResult;
  created: boolean;
} {
  const apiName = `${projectName}-demo-api`;
  const webName = `${projectName}-demo-web`;

  let created = false;

  // API App Service
  let apiResult = checkAppService(apiName);
  if (!apiResult.exists) {
    console.log(`  Creating App Service: ${apiName}...`);
    const createApiResult = createDemoAppService(apiName);
    apiResult = {
      exists: createApiResult.success,
      name: createApiResult.name,
      url: createApiResult.url,
    };
    if (createApiResult.success) {
      console.log(`  ✅ Created: ${createApiResult.url}`);
      created = true;
    } else {
      console.log(`  ❌ Failed: ${createApiResult.error}`);
    }
  }

  // Web App Service
  let webResult = checkAppService(webName);
  if (!webResult.exists) {
    console.log(`  Creating App Service: ${webName}...`);
    const createWebResult = createDemoAppService(webName);
    webResult = {
      exists: createWebResult.success,
      name: createWebResult.name,
      url: createWebResult.url,
    };
    if (createWebResult.success) {
      console.log(`  ✅ Created: ${createWebResult.url}`);
      created = true;
    } else {
      console.log(`  ❌ Failed: ${createWebResult.error}`);
    }
  }

  return {
    api: apiResult,
    web: webResult,
    created,
  };
}

/**
 * プロジェクト用 App Service 名を生成
 */
export function getDemoAppServiceNames(projectName: string): {
  api: string;
  web: string;
} {
  return {
    api: `${projectName}-demo-api`,
    web: `${projectName}-demo-web`,
  };
}

/**
 * App Service に環境変数を設定
 */
export function setAppServiceSettings(
  name: string,
  settings: Record<string, string>,
  resourceGroup: string = DEMO_RESOURCE_GROUP,
): { success: boolean; error?: string } {
  const settingsArgs = Object.entries(settings)
    .map(([key, value]) => `${key}=${value}`)
    .join(' ');

  const result = runAzCommand([
    'webapp',
    'config',
    'appsettings',
    'set',
    '--name',
    name,
    '--resource-group',
    resourceGroup,
    '--settings',
    settingsArgs,
  ]);

  return {
    success: result.success,
    error: result.error,
  };
}
