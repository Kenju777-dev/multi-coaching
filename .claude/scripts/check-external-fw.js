#!/usr/bin/env node
/**
 * check-external-fw.js
 *
 * 外部フレームワーク使用判定スクリプト
 * Phase 3（プロトタイプ）/ Phase 5（開発）で外部FWを使うか従来Skillsを使うかを判定
 *
 * 使用例:
 *   node check-external-fw.js --type prototype
 *   node check-external-fw.js --type development
 *   node check-external-fw.js --type prototype --json
 */

const fs = require('fs');
const path = require('path');
const { expandEnv, checkRequiredEnvVars } = require('./expand-env');

const CONFIG_PATH = path.join(__dirname, '..', 'config', 'external-frameworks.json');

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

function checkExternalFw(taskType) {
  const config = loadConfig();

  if (!config) {
    return {
      useExternalFramework: false,
      reason: '設定ファイルが存在しません',
      fallbackSkill: taskType === 'prototype' ? 'prototype-framework' : 'system-development'
    };
  }

  const settings = config.taskTypeSettings?.[taskType];

  if (!settings) {
    return {
      useExternalFramework: false,
      reason: `タスクタイプ "${taskType}" の設定がありません`,
      fallbackSkill: taskType === 'prototype' ? 'prototype-framework' : 'system-development'
    };
  }

  if (!settings.useExternalFramework) {
    return {
      useExternalFramework: false,
      reason: '外部FW使用が無効化されています',
      fallbackSkill: settings.fallbackSkill
    };
  }

  const framework = config.frameworks?.[settings.framework];

  if (!framework) {
    return {
      useExternalFramework: false,
      reason: `フレームワーク "${settings.framework}" が設定されていません`,
      fallbackSkill: settings.fallbackSkill
    };
  }

  if (!framework.enabled) {
    return {
      useExternalFramework: false,
      reason: `フレームワーク "${settings.framework}" は無効化されています`,
      fallbackSkill: settings.fallbackSkill
    };
  }

  // リポジトリの存在確認（環境変数を展開）
  const localPath = expandEnv(framework.source?.localPath);
  const githubUrl = framework.source?.githubUrl;
  const policy = config.repositoryPolicy?.policy || 'auto';

  let repositoryAvailable = false;
  let repositorySource = '';

  if (localPath && fs.existsSync(localPath)) {
    repositoryAvailable = true;
    repositorySource = 'local';
  } else if (policy !== 'never' && githubUrl) {
    repositoryAvailable = true;
    repositorySource = 'github (will clone)';
  }

  if (!repositoryAvailable) {
    return {
      useExternalFramework: false,
      reason: `リポジトリが利用できません（local: ${localPath}, github: ${githubUrl || 'なし'}）`,
      fallbackSkill: settings.fallbackSkill,
      isError: true  // 設定エラー（意図的なフォールバックではない）
    };
  }

  return {
    useExternalFramework: true,
    framework: settings.framework,
    frameworkPath: localPath,
    githubUrl: githubUrl,
    repositorySource: repositorySource,
    policy: policy,
    timeout: framework.timeout
  };
}

function main() {
  const args = process.argv.slice(2);

  // ヘルプ（環境変数チェックの前に処理）
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
外部フレームワーク使用判定スクリプト

使用方法:
  node check-external-fw.js --type <taskType>

オプション:
  --type, -t    タスクタイプ（prototype / development）
  --json        JSON形式で出力
  --help, -h    このヘルプを表示

例:
  node check-external-fw.js --type prototype
  node check-external-fw.js --type development --json
    `.trim());
    process.exit(0);
  }

  // 環境変数チェック（ハードゲートではなく警告に変更）
  // autoDetectProjectsDir() で自動検出済みのため、通常はここを通過する。
  // 自動検出でも見つからない場合、GitHub clone の可能性があるため続行する。
  const envVarsOk = checkRequiredEnvVars();
  if (!envVarsOk) {
    console.log('[WARN] 環境変数が未設定ですが、GitHub clone 等の可能性があるため判定を続行します');
  }

  // 引数パース
  const getArg = (names) => {
    for (const name of names) {
      const idx = args.indexOf(name);
      if (idx !== -1 && args[idx + 1]) {
        return args[idx + 1];
      }
    }
    return null;
  };

  const taskType = getArg(['--type', '-t']);
  const jsonOutput = args.includes('--json');

  if (!taskType) {
    console.error('エラー: --type オプションは必須です（prototype / development）');
    process.exit(1);
  }

  if (!['prototype', 'development'].includes(taskType)) {
    console.error(`エラー: 無効なタスクタイプ "${taskType}"（prototype / development のいずれかを指定）`);
    process.exit(1);
  }

  const result = checkExternalFw(taskType);

  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log('');
    console.log('════════════════════════════════════════════════════════════');
    console.log('  外部フレームワーク使用判定');
    console.log('════════════════════════════════════════════════════════════');
    console.log('');
    console.log(`  タスクタイプ: ${taskType}`);
    console.log(`  外部FW使用:   ${result.useExternalFramework ? 'YES' : 'NO'}`);
    console.log('');

    if (result.useExternalFramework) {
      console.log(`  フレームワーク:   ${result.framework}`);
      console.log(`  リポジトリ:       ${result.repositorySource}`);
      console.log(`  ローカルパス:     ${result.frameworkPath}`);
      if (result.githubUrl) {
        console.log(`  GitHub URL:       ${result.githubUrl}`);
      }
      console.log(`  ポリシー:         ${result.policy}`);
      console.log('');
      console.log('────────────────────────────────────────────────────────────');
      console.log('  外部フレームワークを使用して実行します。');
    } else {
      console.log(`  理由: ${result.reason}`);
      console.log(`  フォールバック: ${result.fallbackSkill}`);
      console.log('');
      console.log('────────────────────────────────────────────────────────────');
      console.log(`  従来のスキル（${result.fallbackSkill}）を使用します。`);
    }

    console.log('════════════════════════════════════════════════════════════');
    console.log('');
  }

  // 終了コード:
  //   0 = 外部フレームワークを使用する
  //   1 = 意図的にフォールバック（設定で useExternalFramework: false 等）
  //   2 = 設定エラー（環境変数未設定、リポジトリ未検出など）— 修正が必要
  if (result.useExternalFramework) {
    process.exit(0);
  } else if (result.isError) {
    process.exit(2);
  } else {
    process.exit(1);
  }
}

main();
