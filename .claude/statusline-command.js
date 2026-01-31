#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

// Token limits
const LIMIT_5H = 220000;       // 5時間のリミット
const LIMIT_1W = 2200000;      // 1週間のリミット（5時間の10倍）

// Log file path
const LOG_FILE = path.join(os.homedir(), '.claude', 'token-usage.log');

// Read JSON input from stdin
let input = '';
try {
  input = fs.readFileSync(0, 'utf-8');
} catch (e) {
  process.exit(0);
}

let data = {};
try {
  data = JSON.parse(input);
} catch (e) {
  process.exit(0);
}

// Extract information
const cwd = data.workspace?.current_dir || data.cwd || process.cwd();
const model = data.model?.display_name || data.model?.id || '';
const usedPct = data.context_window?.used_percentage;
const inputTokens = data.context_window?.total_input_tokens || 0;
const outputTokens = data.context_window?.total_output_tokens || 0;
const totalTokens = inputTokens + outputTokens;

// Get session ID (use conversation_id or generate from timestamp)
const sessionId = data.conversation_id || data.session_id || 'unknown';

// Log token usage
function logTokenUsage(tokens, session) {
  if (tokens <= 0) return;

  const now = Date.now();
  const entry = `${now},${tokens},${session}\n`;

  try {
    const logDir = path.dirname(LOG_FILE);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    fs.appendFileSync(LOG_FILE, entry);
  } catch (e) {
    // Ignore write errors
  }
}

// Calculate token usage for time period
function getTokenUsage(hoursAgo) {
  const now = Date.now();
  const cutoff = now - (hoursAgo * 60 * 60 * 1000);
  let total = 0;

  try {
    if (!fs.existsSync(LOG_FILE)) return 0;

    const lines = fs.readFileSync(LOG_FILE, 'utf-8').split('\n');
    const validLines = [];

    for (const line of lines) {
      if (!line.trim()) continue;
      const [timestamp, tokens] = line.split(',');
      const ts = parseInt(timestamp, 10);

      // Keep entries within 1 week for cleanup
      if (ts >= now - (7 * 24 * 60 * 60 * 1000)) {
        validLines.push(line);
        if (ts >= cutoff) {
          total += parseInt(tokens, 10) || 0;
        }
      }
    }

    // Cleanup old entries (rewrite file with only recent entries)
    if (lines.length > validLines.length + 10) {
      fs.writeFileSync(LOG_FILE, validLines.join('\n') + '\n');
    }
  } catch (e) {
    // Ignore read errors
  }

  return total;
}

// Log current session tokens (only if changed)
let lastLoggedTokens = 0;
try {
  const stateFile = path.join(os.homedir(), '.claude', 'last-tokens.txt');
  if (fs.existsSync(stateFile)) {
    lastLoggedTokens = parseInt(fs.readFileSync(stateFile, 'utf-8'), 10) || 0;
  }

  const diff = totalTokens - lastLoggedTokens;
  if (diff > 0) {
    logTokenUsage(diff, sessionId);
    fs.writeFileSync(stateFile, String(totalTokens));
  }
} catch (e) {
  // Ignore state errors
}

// Calculate usage percentages
const usage5h = getTokenUsage(5);
const usage1w = getTokenUsage(24 * 7);
const pct5h = Math.round((usage5h / LIMIT_5H) * 100);
const pct1w = Math.round((usage1w / LIMIT_1W) * 100);

// Get git branch
let gitBranch = '';
try {
  const gitDir = path.join(cwd, '.git');
  if (fs.existsSync(gitDir)) {
    gitBranch = execSync('git branch --show-current', {
      cwd,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe']
    }).trim();
    if (gitBranch) {
      gitBranch = ` (${gitBranch})`;
    }
  }
} catch (e) {
  // Ignore git errors
}

// Format directory (basename only)
const dirName = path.basename(cwd);

// Build status line
let statusLine = `${dirName}${gitBranch}`;

// Add model info
if (model) {
  statusLine += ` | ${model}`;
}

// Add context usage as percentage
if (usedPct !== undefined && usedPct !== null) {
  const usedInt = Math.round(usedPct);
  statusLine += ` | CTX: ${usedInt}%`;
}

// Add token usage (5h / 1w)
statusLine += ` | 5h: ${pct5h}% 1w: ${pct1w}%`;

// Output with dimmed color
process.stdout.write(`\x1b[2m${statusLine}\x1b[0m`);
