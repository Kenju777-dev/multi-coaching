#!/usr/bin/env node
/**
 * Gate 4.5: テスト実行前環境チェック
 *
 * 結合テスト・システムテスト開始前に、テスト環境の準備状況を検証する。
 *
 * チェック内容:
 * 1. バックエンドサーバーが起動し応答すること
 * 2. フロントエンドがブラウザからアクセス可能なこと
 * 3. ログインが成功すること
 * 4. 最低1件のCUD操作がAPI経由で成功すること
 *
 * 使用方法:
 *   node gate4-5-test-environment.js [project-path]
 *
 * 設定ファイル:
 *   <project-path>/.claude/config/test-environment.json
 */

import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import http from 'node:http';
import https from 'node:https';

// --- デフォルト設定 ---

const DEFAULT_PORTS = [3000, 8000, 5000];
const DEFAULT_TIMEOUT = 5000;

const DEFAULT_CONFIG = {
  backend: {
    healthEndpoint: null, // 自動検出
    timeout: DEFAULT_TIMEOUT,
  },
  frontend: {
    url: null, // 自動検出
    timeout: DEFAULT_TIMEOUT,
  },
  auth: {
    loginEndpoint: null,
    testCredentials: null,
  },
  crudTestEndpoint: null,
};

// --- ユーティリティ関数 ---

function loadConfig(projectPath) {
  const configPath = join(projectPath, '.claude', 'config', 'test-environment.json');

  if (existsSync(configPath)) {
    try {
      const raw = readFileSync(configPath, 'utf-8');
      const userConfig = JSON.parse(raw);
      console.log(`  設定ファイル: ${configPath}`);
      return { ...DEFAULT_CONFIG, ...userConfig };
    } catch (e) {
      console.log(`  ⚠ 設定ファイルの読み込みに失敗: ${e.message}`);
      console.log('  デフォルト設定を使用します');
    }
  } else {
    console.log('  設定ファイルなし（デフォルト設定を使用）');
  }

  return DEFAULT_CONFIG;
}

/**
 * HTTP(S) GETリクエストを実行する
 */
function httpGet(url, timeout) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const client = parsedUrl.protocol === 'https:' ? https : http;

    const req = client.get(url, { timeout }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`タイムアウト（${timeout}ms）`));
    });
  });
}

/**
 * HTTP POSTリクエストを実行する
 */
function httpPost(url, body, timeout) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const client = parsedUrl.protocol === 'https:' ? https : http;
    const postData = JSON.stringify(body);

    const options = {
      method: 'POST',
      hostname: parsedUrl.hostname,
      port: parsedUrl.port,
      path: parsedUrl.pathname + parsedUrl.search,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
      timeout,
    };

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`タイムアウト（${timeout}ms）`));
    });

    req.write(postData);
    req.end();
  });
}

/**
 * 指定ポートで応答するURLを探す
 */
async function detectActivePort(ports, timeout) {
  for (const port of ports) {
    const url = `http://localhost:${port}`;
    try {
      const res = await httpGet(url, timeout);
      if (res.statusCode >= 200 && res.statusCode < 500) {
        return { url, port, statusCode: res.statusCode };
      }
    } catch (e) {
      // 次のポートを試す
    }
  }
  return null;
}

// --- チェック関数 ---

async function checkBackendHealth(config) {
  console.log('\n--- Check 1: バックエンドヘルスチェック ---');

  const timeout = config.backend?.timeout || DEFAULT_TIMEOUT;

  // 明示的なhealthEndpointがある場合
  if (config.backend?.healthEndpoint) {
    const url = config.backend.healthEndpoint;
    try {
      const res = await httpGet(url, timeout);
      if (res.statusCode === 200) {
        console.log(`✓ GET ${url} → ${res.statusCode} OK`);
        return { passed: true, url };
      } else {
        console.log(`❌ GET ${url} → ${res.statusCode}（200が期待されます）`);
        return { passed: false, error: `ステータスコード: ${res.statusCode}` };
      }
    } catch (e) {
      console.log(`❌ GET ${url} → 接続失敗: ${e.message}`);
      return { passed: false, error: e.message };
    }
  }

  // 自動検出
  console.log('  healthEndpoint未設定—ポート自動検出を試行します...');

  const detected = await detectActivePort(DEFAULT_PORTS, timeout);
  if (detected) {
    // health エンドポイントパスの候補
    const healthPaths = ['/api/v1/health', '/api/health', '/health', '/healthz'];
    for (const path of healthPaths) {
      const healthUrl = `${detected.url}${path}`;
      try {
        const res = await httpGet(healthUrl, timeout);
        if (res.statusCode === 200) {
          console.log(`✓ GET ${healthUrl} → ${res.statusCode} OK`);
          return { passed: true, url: healthUrl };
        }
      } catch (e) {
        // 次のパスを試す
      }
    }

    // healthパスが見つからなくてもルートが応答していればOK
    console.log(`✓ バックエンド応答確認: ${detected.url} (port ${detected.port})`);
    console.log(`  ⚠ 専用のhealthエンドポイントは見つかりませんでした`);
    return { passed: true, url: detected.url };
  }

  console.log(`❌ どのポートでも応答がありません（試行: ${DEFAULT_PORTS.join(', ')}）`);
  console.log('  バックエンドサーバーを起動してください');
  return { passed: false, error: 'バックエンドサーバーが応答しません' };
}

async function checkFrontendAccess(config, backendResult) {
  console.log('\n--- Check 2: フロントエンドアクセスチェック ---');

  const timeout = config.frontend?.timeout || DEFAULT_TIMEOUT;

  // 明示的なURLがある場合
  if (config.frontend?.url) {
    const url = config.frontend.url;
    try {
      const res = await httpGet(url, timeout);
      if (res.statusCode === 200) {
        const isHtml = res.headers['content-type']?.includes('text/html') || res.body.includes('<html') || res.body.includes('<!DOCTYPE');
        if (isHtml) {
          console.log(`✓ GET ${url} → ${res.statusCode} OK（HTML応答確認）`);
        } else {
          console.log(`✓ GET ${url} → ${res.statusCode} OK`);
        }
        return { passed: true, url };
      } else {
        console.log(`❌ GET ${url} → ${res.statusCode}`);
        return { passed: false, error: `ステータスコード: ${res.statusCode}` };
      }
    } catch (e) {
      console.log(`❌ GET ${url} → 接続失敗: ${e.message}`);
      return { passed: false, error: e.message };
    }
  }

  // バックエンドと同じURLを試す（SPA構成でバックエンドがフロントも配信している場合）
  if (backendResult?.passed && backendResult.url) {
    const baseUrl = new URL(backendResult.url);
    const frontendUrl = `${baseUrl.protocol}//${baseUrl.host}`;

    try {
      const res = await httpGet(frontendUrl, timeout);
      if (res.statusCode === 200) {
        const isHtml = res.headers['content-type']?.includes('text/html') || res.body.includes('<html') || res.body.includes('<!DOCTYPE');
        if (isHtml) {
          console.log(`✓ GET ${frontendUrl} → ${res.statusCode} OK（HTML応答確認）`);
          return { passed: true, url: frontendUrl };
        }
      }
    } catch (e) {
      // フォールスルー
    }
  }

  // 自動検出
  console.log('  frontend.url未設定—ポート自動検出を試行します...');

  const detected = await detectActivePort(DEFAULT_PORTS, timeout);
  if (detected) {
    try {
      const res = await httpGet(detected.url, timeout);
      if (res.statusCode === 200) {
        console.log(`✓ GET ${detected.url} → ${res.statusCode} OK`);
        return { passed: true, url: detected.url };
      }
    } catch (e) {
      // フォールスルー
    }
  }

  console.log('❌ フロントエンドにアクセスできません');
  return { passed: false, error: 'フロントエンドが応答しません' };
}

async function checkLogin(config, backendResult) {
  console.log('\n--- Check 3: ログインチェック ---');

  let loginUrl = config.auth?.loginEndpoint;
  const credentials = config.auth?.testCredentials;

  // v7: F-10 — 現在のログインエンドポイント自動検出はREST API (POST /api/...) 限定。
  // GraphQL, gRPC, WebSocket等の認証方式には未対応。
  // 非REST APIの場合は .claude/config/test-environment.json の auth.loginEndpoint に明示的に設定すること。

  // S-14: loginEndpoint が未設定の場合、候補パスを順に探索して自動検出
  if (!loginUrl && backendResult?.passed && backendResult.url) {
    const baseUrl = new URL(backendResult.url);
    const baseOrigin = `${baseUrl.protocol}//${baseUrl.host}`;
    const candidates = ['/api/v1/auth/login', '/api/auth/login', '/api/login'];
    const timeout = config.backend?.timeout || DEFAULT_TIMEOUT;

    console.log('  loginEndpoint未設定—候補パスを自動探索します...');
    for (const candidatePath of candidates) {
      const candidateUrl = `${baseOrigin}${candidatePath}`;
      try {
        const res = await httpPost(candidateUrl, credentials || {}, timeout);
        if (res.statusCode !== 404) {
          loginUrl = candidateUrl;
          console.log(`  自動検出: ${candidateUrl} (status=${res.statusCode})`);
          break;
        }
      } catch (e) {
        // 次の候補を試す
      }
    }
  }

  if (!loginUrl || !credentials) {
    console.log('⚠ テスト認証情報またはログインエンドポイントが設定されていません（スキップ）');
    return { passed: true, skipped: true };
  }

  const url = loginUrl;
  const timeout = config.backend?.timeout || DEFAULT_TIMEOUT;

  try {
    const res = await httpPost(url, credentials, timeout);
    if (res.statusCode === 200 || res.statusCode === 201) {
      console.log(`✓ POST ${url} → ${res.statusCode} OK（ログイン成功）`);
      return { passed: true, skipped: false };
    } else if (res.statusCode === 401 || res.statusCode === 403) {
      console.log(`❌ POST ${url} → ${res.statusCode}（認証失敗）`);
      console.log('  テスト認証情報が正しいか確認してください');
      return { passed: false, error: `認証失敗 (${res.statusCode})` };
    } else {
      console.log(`❌ POST ${url} → ${res.statusCode}`);
      return { passed: false, error: `予期しないステータスコード: ${res.statusCode}` };
    }
  } catch (e) {
    console.log(`❌ POST ${url} → 接続失敗: ${e.message}`);
    return { passed: false, error: e.message };
  }
}

async function checkCrudOperation(config) {
  console.log('\n--- Check 4: CUD操作チェック ---');

  if (!config.crudTestEndpoint) {
    console.log('⚠ CRUDテストエンドポイントが設定されていません（スキップ）');
    return { passed: true, skipped: true };
  }

  const endpoint = config.crudTestEndpoint;
  const timeout = config.backend?.timeout || DEFAULT_TIMEOUT;

  // エンドポイント設定の形式を判定
  let url, method, body;
  if (typeof endpoint === 'string') {
    url = endpoint;
    method = 'POST';
    body = {};
  } else if (typeof endpoint === 'object') {
    url = endpoint.url;
    method = (endpoint.method || 'POST').toUpperCase();
    body = endpoint.body || {};
  } else {
    console.log('⚠ crudTestEndpointの形式が不正です（スキップ）');
    return { passed: true, skipped: true };
  }

  try {
    const res = await httpPost(url, body, timeout);
    if (res.statusCode >= 200 && res.statusCode < 300) {
      console.log(`✓ ${method} ${url} → ${res.statusCode} OK（CUD操作成功）`);
      return { passed: true, skipped: false };
    } else if (res.statusCode === 401 || res.statusCode === 403) {
      console.log(`❌ ${method} ${url} → ${res.statusCode}（認証が必要です）`);
      return { passed: false, error: `CUD操作に認証が必要 (${res.statusCode})` };
    } else {
      console.log(`❌ ${method} ${url} → ${res.statusCode}`);
      return { passed: false, error: `CUD操作失敗 (${res.statusCode})` };
    }
  } catch (e) {
    console.log(`❌ ${method} ${url} → 接続失敗: ${e.message}`);
    return { passed: false, error: e.message };
  }
}

// --- メイン ---

async function main() {
  const projectPath = process.argv[2] || process.cwd();

  console.log('========================================');
  console.log('  Gate 4.5: テスト実行前環境チェック');
  console.log('========================================');

  const config = loadConfig(projectPath);

  // v12: G-05/BYPASS-09 — test-environment.json不在時にPhase 5仕様書を検出したらFAILに変更
  const configPath = join(projectPath, '.claude', 'config', 'test-environment.json');
  const configExists = existsSync(configPath);
  let hasPhase5Specs = false;

  if (!configExists) {
    // Phase 5のspecファイル（認証/CRUD操作を含む仕様書）を検出
    const specIndicators = [];
    const searchSpecFiles = (dir, depth = 0) => {
      if (depth > 4) return;
      try {
        const entries = readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
          const fullPath = join(dir, entry.name);
          if (entry.isDirectory()) {
            searchSpecFiles(fullPath, depth + 1);
          } else if (entry.isFile() && (entry.name.endsWith('.md') || entry.name.endsWith('.json'))) {
            // 認証/CRUD操作を含む仕様書パターン
            if (/(?:endpoint|api|auth|login|crud)/i.test(entry.name)) {
              specIndicators.push(fullPath);
            }
          }
        }
      } catch (e) {}
    };

    // specs/ や .mesh/specs/ を探索
    const specSearchDirs = [
      join(projectPath, 'specs'),
      join(projectPath, '.mesh', 'specs'),
      join(projectPath, '.task-handoff'),
    ];
    for (const searchDir of specSearchDirs) {
      if (existsSync(searchDir)) {
        searchSpecFiles(searchDir);
      }
    }

    if (specIndicators.length > 0) {
      hasPhase5Specs = true;
      console.log(`\n  ⚠ Phase 5仕様書検出: ${specIndicators.length}件`);
      for (const sp of specIndicators.slice(0, 3)) {
        console.log(`    - ${sp}`);
      }
      console.log('  → test-environment.json が未設定のため、環境チェックが不完全です');
      console.log('  → .claude/config/test-environment.json を作成してください');
    }
  }

  let totalChecks = 4;
  let passedChecks = 0;
  let skippedChecks = 0;
  let failedChecks = 0;
  const failReasons = [];

  // Check 1: バックエンドヘルスチェック
  const backendResult = await checkBackendHealth(config);
  if (backendResult.passed) {
    passedChecks++;
  } else {
    failedChecks++;
    failReasons.push(`バックエンド: ${backendResult.error}`);
  }

  // Check 2: フロントエンドアクセスチェック
  const frontendResult = await checkFrontendAccess(config, backendResult);
  if (frontendResult.passed) {
    passedChecks++;
  } else {
    failedChecks++;
    failReasons.push(`フロントエンド: ${frontendResult.error}`);
  }

  // Check 3: ログインチェック
  const loginResult = await checkLogin(config, backendResult);
  if (loginResult.skipped) {
    skippedChecks++;
  } else if (loginResult.passed) {
    passedChecks++;
  } else {
    failedChecks++;
    failReasons.push(`ログイン: ${loginResult.error}`);
  }

  // Check 4: CUD操作チェック
  const crudResult = await checkCrudOperation(config);
  if (crudResult.skipped) {
    skippedChecks++;
  } else if (crudResult.passed) {
    passedChecks++;
  } else {
    failedChecks++;
    failReasons.push(`CUD操作: ${crudResult.error}`);
  }

  // H-24/BYPASS-09補足: Gate 4.5の結果をJSONファイルに保存
  // Gate 5実行時にこのファイルの存在が前提条件となる
  const resultData = {
    gate: 'Gate 4.5',
    timestamp: new Date().toISOString(),
    projectPath,
    passed: failedChecks === 0 && !(hasPhase5Specs && skippedChecks >= 2),
    checks: {
      total: totalChecks,
      passed: passedChecks,
      failed: failedChecks,
      skipped: skippedChecks,
    },
    results: {
      backend: { passed: backendResult.passed, url: backendResult.url || null },
      frontend: { passed: frontendResult.passed, url: frontendResult.url || null },
      login: { passed: loginResult.passed, skipped: loginResult.skipped || false },
      crud: { passed: crudResult.passed, skipped: crudResult.skipped || false },
    },
    failReasons,
  };

  const resultFilePath = join(projectPath, '.gate4-5-result.json');
  try {
    mkdirSync(dirname(resultFilePath), { recursive: true });
    writeFileSync(resultFilePath, JSON.stringify(resultData, null, 2), 'utf-8');
    console.log(`\n  結果ファイル保存: ${resultFilePath}`);
  } catch (e) {
    console.log(`\n  ⚠ 結果ファイルの保存に失敗: ${e.message}`);
  }

  // 結果出力
  console.log('\n========================================');

  if (failedChecks === 0) {
    // v12: G-05/BYPASS-09 — Phase 5仕様書があるのにスキップが多い場合はFAIL
    if (hasPhase5Specs && skippedChecks >= 2) {
      console.log(`❌ Gate 4.5 FAILED（Phase 5仕様書が存在するのに${skippedChecks}件のチェックがスキップされました）`);
      console.log('\n  test-environment.json を作成し、auth.loginEndpoint と crudTestEndpoint を設定してください');
      console.log('  Phase 5の環境チェックはスキップできません');
      console.log('');
      process.exit(1);
    }
    const executed = passedChecks;
    console.log(`✅ Gate 4.5 PASSED（${executed}/${totalChecks} チェック実施、${skippedChecks} スキップ）`);
    console.log('');
    process.exit(0);
  } else {
    console.log(`❌ Gate 4.5 FAILED（${failedChecks}/${totalChecks} チェック失敗）`);
    console.log('\n失敗項目:');
    for (const reason of failReasons) {
      console.log(`  - ${reason}`);
    }
    console.log('');
    process.exit(1);
  }
}

main().catch(e => {
  console.error('予期しないエラー:', e.message);
  process.exit(1);
});
