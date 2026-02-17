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
 *
 * appType によって zip 内容が異なる:
 *   - api: dist/index.js + package.json（esbuild バンドル済み、node_modules 不要）
 *   - web: .next/standalone/ + .next/static/ + public/（Next.js standalone）
 */
export function deployToAppService(
  resourceGroup: string,
  appName: string,
  sourcePath: string,
  appType: 'api' | 'web' = 'api',
): DeployResult {
  const zipPath = `/tmp/${appName}-deploy.zip`;

  let zipResult;
  if (appType === 'api') {
    // API: esbuild バンドル済み単一ファイル + package.json
    zipResult = spawnSync(
      'zip',
      ['-r', zipPath, 'dist', 'package.json', 'drizzle'],
      { cwd: sourcePath, encoding: 'utf-8' },
    );
  } else {
    // Web: Next.js standalone output
    // .next/standalone/ には server.js + minimal node_modules が含まれる
    // monorepo の場合: standalone/ ルートに server.js, apps/web/.next/ にアプリ
    const standalonePath = path.join(sourcePath, '.next', 'standalone');
    if (fs.existsSync(standalonePath)) {
      const prepDir = `/tmp/${appName}-prepare`;
      spawnSync('rm', ['-rf', prepDir], { encoding: 'utf-8' });
      // -L: symlink をデリファレンス（pnpm の symlink が Azure zip deploy で復元されないため）
      spawnSync('cp', ['-rL', standalonePath, prepDir], { encoding: 'utf-8' });

      // pnpm ホイスティング: .pnpm/*/node_modules/* を root node_modules/ にコピー
      // pnpm は symlink で依存解決するが、cp -rL / zip で symlink が壊れるため、
      // Node.js の標準モジュール解決パス（親ディレクトリ遡り）で見つかるようにする
      const pnpmDir = path.join(prepDir, 'node_modules', '.pnpm');
      if (fs.existsSync(pnpmDir)) {
        const rootNodeModules = path.join(prepDir, 'node_modules');
        const hoistScript = `
          cd "${rootNodeModules}"
          for store_dir in .pnpm/*/node_modules; do
            [ -d "$store_dir" ] || continue
            for pkg in "$store_dir"/*; do
              [ -d "$pkg" ] || continue
              name=$(basename "$pkg")
              [ "$name" = ".pnpm" ] && continue
              if [[ "$name" == @* ]]; then
                mkdir -p "$name"
                for sub in "$pkg"/*; do
                  [ -d "$sub" ] || continue
                  sub_name=$(basename "$sub")
                  [ -e "$name/$sub_name" ] || cp -r "$sub" "$name/$sub_name"
                done
              else
                [ -e "$name" ] || cp -r "$pkg" "$name"
              fi
            done
          done
        `;
        const hoistResult = spawnSync('bash', ['-c', hoistScript], { encoding: 'utf-8' });
        if (hoistResult.status !== 0) {
          console.log(`  Warning: pnpm hoist failed: ${hoistResult.stderr?.slice(0, 200)}`);
        }
      }

      // monorepo: static/public を正しいパスにコピー
      // standalone/apps/web/.next/static/ と standalone/apps/web/public/
      const monoAppDir = path.join(prepDir, 'apps', 'web');
      const staticTarget = fs.existsSync(monoAppDir)
        ? path.join(monoAppDir, '.next', 'static')
        : path.join(prepDir, '.next', 'static');
      const publicTarget = fs.existsSync(monoAppDir)
        ? path.join(monoAppDir, 'public')
        : path.join(prepDir, 'public');

      const staticSrc = path.join(sourcePath, '.next', 'static');
      if (fs.existsSync(staticSrc)) {
        spawnSync('mkdir', ['-p', staticTarget], { encoding: 'utf-8' });
        spawnSync('cp', ['-r', `${staticSrc}/.`, staticTarget], { encoding: 'utf-8' });
      }

      const publicSrc = path.join(sourcePath, 'public');
      if (fs.existsSync(publicSrc)) {
        spawnSync('cp', ['-r', publicSrc, publicTarget], { encoding: 'utf-8' });
      }

      // standalone ルートから zip（server.js がルートにある）
      zipResult = spawnSync(
        'zip',
        ['-r', '-q', zipPath, '.'],
        { cwd: prepDir, encoding: 'utf-8' },
      );

      spawnSync('rm', ['-rf', prepDir], { encoding: 'utf-8' });
    } else {
      // standalone なし: 従来の方式（フォールバック）
      zipResult = spawnSync(
        'zip',
        ['-r', zipPath, '.', '-x', 'node_modules/*', '.git/*', '.next/cache/*'],
        { cwd: sourcePath, encoding: 'utf-8' },
      );
    }
  }

  if (zipResult.status !== 0) {
    return {
      success: false,
      error: `Failed to create zip: ${zipResult.stderr || zipResult.stdout}`,
    };
  }

  // az webapp deploy（config-zip は非推奨）
  // Web: --async true（デプロイメントヘルスチェックが Next.js の / で非200を返し
  //   タイムアウトするため、zip アップロードのみ行い起動確認は別途行う）
  // API: --async false（通常通り起動完了まで待機）
  const deployArgs = [
    'webapp',
    'deploy',
    '--resource-group',
    resourceGroup,
    '--name',
    appName,
    '--src-path',
    zipPath,
    '--type',
    'zip',
    '--async',
    appType === 'web' ? 'true' : 'false',
  ];
  const result = runAzCommand(deployArgs);

  // 一時ファイル削除
  try {
    fs.unlinkSync(zipPath);
  } catch {
    // ignore
  }

  if (!result.success) {
    // WARNING のみの場合は成功として扱う
    const hasRealError = result.error
      .split('\n')
      .some((line: string) => line.trim() && !line.startsWith('WARNING:'));
    if (hasRealError) {
      return {
        success: false,
        error: result.error || 'Deployment failed',
      };
    }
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
 * App Service の環境変数を取得
 */
export function getAppServiceSettings(
  name: string,
  resourceGroup: string = DEMO_RESOURCE_GROUP,
): Record<string, string> | null {
  const result = runAzCommand([
    'webapp',
    'config',
    'appsettings',
    'list',
    '--name',
    name,
    '--resource-group',
    resourceGroup,
    '--output',
    'json',
  ]);

  if (!result.success) {
    return null;
  }

  try {
    const items = JSON.parse(result.output) as Array<{ name: string; value: string }>;
    const settings: Record<string, string> = {};
    for (const item of items) {
      settings[item.name] = item.value;
    }
    return settings;
  } catch {
    return null;
  }
}

/**
 * App Service に環境変数を設定
 *
 * DATABASE_URL 等に含まれる特殊文字（@, ?, : 等）がシェル解釈されないよう、
 * runAzCommand（shell: true）ではなく spawnSync を直接使用する。
 */
export function setAppServiceSettings(
  name: string,
  settings: Record<string, string>,
  resourceGroup: string = DEMO_RESOURCE_GROUP,
): { success: boolean; error?: string } {
  // 各 KEY=VALUE を個別の引数として渡す（シェル経由しない）
  const settingsArgs = Object.entries(settings)
    .map(([key, value]) => `${key}=${value}`);

  const result = spawnSync('az', [
    'webapp', 'config', 'appsettings', 'set',
    '--name', name,
    '--resource-group', resourceGroup,
    '--settings', ...settingsArgs,
  ], {
    encoding: 'utf-8',
  });

  return {
    success: result.status === 0,
    error: result.stderr ?? '',
  };
}
