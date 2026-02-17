/**
 * copy-utils.js
 *
 * 共通ファイルコピーユーティリティ
 * invoke-external-framework.js / external-fw-complete.js で共有
 */

const fs = require('fs');
const path = require('path');

/**
 * ディレクトリを再帰的にコピー
 * @param {string} src - コピー元ディレクトリ
 * @param {string} dest - コピー先ディレクトリ
 * @returns {number} コピーしたファイル数
 */
function copyDirectoryRecursive(src, dest) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let count = 0;
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      count += copyDirectoryRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
      count++;
    }
  }
  return count;
}

/**
 * ディレクトリの「中身」をコピー（ディレクトリ自体は作らない）
 * src/ 直下のファイル・サブディレクトリを dest/ にコピー
 * @param {string} src - コピー元ディレクトリ
 * @param {string} dest - コピー先ディレクトリ
 * @returns {number} コピーしたファイル数
 */
function copyDirectoryContents(src, dest) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let count = 0;
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      count += copyDirectoryRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
      count++;
    }
  }
  return count;
}

/**
 * NickQ-dev → NickQ-system 成果物コピー
 *
 * SKILL.md Step 5-4 の成果物マッピングに基づく。
 *
 * @param {string} srcBase - NickQ-dev プロジェクトパス (e.g. NickQ-dev/projects/slug)
 * @param {string} destBase - NickQ-system WIP パス (e.g. PJ/phase5-xxx/3_Work in progress)
 * @returns {{ totalFiles: number, errors: string[], mappings: Array<{src: string, dest: string, files: number, error?: string}> }}
 */
function copyArtifacts(srcBase, destBase) {
  const result = {
    totalFiles: 0,
    errors: [],
    mappings: [],
  };

  // 成果物マッピング定義 (SKILL.md L409-419 と同期)
  const mappings = [
    { src: 'src',                dest: '1_開発/納品物',                  type: 'dir-contents' },
    { src: 'integration-tests',  dest: '2_結合テスト',                   type: 'dir-contents' },
    { src: 'system-tests',       dest: '3_システムテスト',               type: 'dir-contents' },
    { src: 'evidence',           dest: 'evidence',                       type: 'dir' },
    { src: 'reviews',            dest: 'reviews',                        type: 'dir' },
    { src: '.gates',             dest: '.gates',                         type: 'dir' },
    { src: 'coverage',           dest: '1_開発/coverage',                type: 'dir' },
    { src: '.test-quality-metrics.json', dest: '1_開発/.test-quality-metrics.json', type: 'file' },
    { src: 'bug-ledger.md',      dest: 'bug-ledger.md',                  type: 'file' },
  ];

  for (const mapping of mappings) {
    const srcPath = path.join(srcBase, mapping.src);
    const destPath = path.join(destBase, mapping.dest);
    const entry = { src: mapping.src, dest: mapping.dest, files: 0 };

    try {
      if (!fs.existsSync(srcPath)) {
        // オプショナルな成果物（bug-ledger.md, coverage 等）はスキップ
        entry.skipped = true;
        result.mappings.push(entry);
        continue;
      }

      if (mapping.type === 'file') {
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.copyFileSync(srcPath, destPath);
        entry.files = 1;
      } else if (mapping.type === 'dir') {
        entry.files = copyDirectoryRecursive(srcPath, destPath);
      } else if (mapping.type === 'dir-contents') {
        entry.files = copyDirectoryContents(srcPath, destPath);
      }

      result.totalFiles += entry.files;
    } catch (e) {
      entry.error = e.message;
      result.errors.push(`${mapping.src} → ${mapping.dest}: ${e.message}`);
    }

    result.mappings.push(entry);
  }

  return result;
}

module.exports = { copyDirectoryRecursive, copyDirectoryContents, copyArtifacts };
