/**
 * clean-env.js
 *
 * Claude Code v2.1.44+ で導入された CLAUDECODE 環境変数を
 * 子プロセスに継承させないための共通ユーティリティ。
 *
 * Claude Code はネスト起動防止のため CLAUDECODE=1 をチェックする。
 * 外部フレームワーク連携やビルド/テスト実行時に子プロセスへ
 * この変数が伝搬すると起動拒否されるため、クリアした env を返す。
 *
 * Usage (CommonJS):
 *   const { getCleanEnv } = require('./clean-env');
 *
 * Usage (ESM):
 *   import { createRequire } from 'node:module';
 *   const require = createRequire(import.meta.url);
 *   const { getCleanEnv } = require('./clean-env.js');
 */

function getCleanEnv() {
  const env = { ...process.env };
  delete env.CLAUDECODE;
  delete env.CLAUDE_CODE_ENTRYPOINT;
  return env;
}

module.exports = { getCleanEnv };
