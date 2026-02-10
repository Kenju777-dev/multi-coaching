#!/usr/bin/env node
/**
 * Playwright MCP 使用監査ログ（PostToolUse Hook）
 *
 * Claude Code Hooks (PostToolUse) から呼び出され、
 * Playwright MCP ツールの使用を .claude/mcp-audit-log.jsonl に追記する。
 *
 * 目的: test-executor が自己申告する tool-usage-log.json とは独立した
 *       外部検証用の監査ログを提供する（v12: F-01/BYPASS-01対応）。
 *
 * 入力: stdin (JSON) — PostToolUse hook payload
 * 出力: なし（append-only で JSONL に追記）
 */

import { appendFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const AUDIT_LOG_PATH = join(__dirname, '..', 'mcp-audit-log.jsonl');

async function main() {
  let input = '';
  for await (const chunk of process.stdin) {
    input += chunk;
  }

  let data;
  try {
    data = JSON.parse(input);
  } catch {
    // JSON 解析失敗は無視（ログのために処理を止めない）
    process.exit(0);
  }

  const toolName = data.tool_name || '';

  // Playwright MCP ツールのみ記録
  if (!toolName.startsWith('mcp__playwright__')) {
    process.exit(0);
  }

  // 短縮ツール名（mcp__playwright__browser_navigate → browser_navigate）
  const shortName = toolName.replace('mcp__playwright__', '');

  // 監査ログエントリ
  const entry = {
    timestamp: new Date().toISOString(),
    tool: shortName,
    fullToolName: toolName,
  };

  // ツール固有の情報を抽出
  const toolInput = data.tool_input || {};

  if (shortName === 'browser_navigate') {
    entry.url = toolInput.url || null;
  } else if (shortName === 'browser_take_screenshot') {
    entry.filename = toolInput.filename || null;
    entry.element = toolInput.element || null;
  } else if (shortName === 'browser_click') {
    entry.element = toolInput.element || null;
    entry.ref = toolInput.ref || null;
  } else if (shortName === 'browser_type') {
    entry.ref = toolInput.ref || null;
    // text は機密の可能性があるため記録しない
  } else if (shortName === 'browser_fill_form') {
    entry.fieldCount = (toolInput.fields || []).length;
  } else if (shortName === 'browser_snapshot') {
    entry.filename = toolInput.filename || null;
  }

  // JSONL に追記（append-only）
  try {
    mkdirSync(dirname(AUDIT_LOG_PATH), { recursive: true });
    appendFileSync(AUDIT_LOG_PATH, JSON.stringify(entry) + '\n', 'utf-8');
  } catch (e) {
    // ログ書き込み失敗は無視（テスト実行を止めない）
    console.error(`⚠ mcp-audit-log 書き込み失敗: ${e.message}`);
  }

  process.exit(0);
}

main();
