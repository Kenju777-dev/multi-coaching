/**
 * expand-env.js
 *
 * 文字列中の $VAR / ${VAR} を process.env で展開するヘルパー
 * + 必須環境変数の事前チェック機能
 */

const path = require('path');

/**
 * 文字列中の $VAR / ${VAR} を process.env で展開する
 */
function expandEnv(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/\$\{(\w+)\}|\$(\w+)/g, (match, braced, bare) => {
    const key = braced || bare;
    const value = process.env[key];
    if (value === undefined) return match; // 未定義の変数はそのまま残す
    return value;
  });
}

/**
 * NickQ-system で必須の環境変数が設定されているか検証する
 * 未設定の場合、推奨値とともに設定方法を表示して false を返す
 */
function checkRequiredEnvVars() {
  const missing = [];

  if (!process.env.NICKQ_PROJECTS_DIR) {
    // 推奨値: NickQ-system の親ディレクトリ
    const nickqSystemRoot = path.resolve(__dirname, '..', '..');
    const recommended = path.dirname(nickqSystemRoot);

    missing.push({
      name: 'NICKQ_PROJECTS_DIR',
      description: '外部フレームワーク（NickQ-prototype, NickQ-dev）の親ディレクトリ',
      recommended: recommended,
    });
  }

  if (missing.length === 0) {
    return true;
  }

  // ガイダンス表示
  console.error('');
  console.error('════════════════════════════════════════════════════════════');
  console.error('  NickQ-system: 環境変数が未設定です');
  console.error('════════════════════════════════════════════════════════════');
  console.error('');
  console.error('  以下の環境変数を設定してください:');
  console.error('');

  for (const v of missing) {
    console.error(`  変数名:   ${v.name}`);
    console.error(`  用途:     ${v.description}`);
    console.error(`  推奨値:   ${v.recommended}`);
    console.error('');
  }

  console.error('────────────────────────────────────────────────────────────');
  console.error('  設定方法（~/.bashrc に追記）:');
  console.error('');
  for (const v of missing) {
    console.error(`    export ${v.name}="${v.recommended}"`);
  }
  console.error('');
  console.error('  追記後、反映するには:');
  console.error('');
  console.error('    source ~/.bashrc');
  console.error('');
  console.error('════════════════════════════════════════════════════════════');
  console.error('');

  return false;
}

module.exports = { expandEnv, checkRequiredEnvVars };
