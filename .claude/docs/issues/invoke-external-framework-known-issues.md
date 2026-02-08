# invoke-external-framework.js 既知の問題

> 作成日: 2026-02-05
> 対象ファイル: `.claude/scripts/invoke-external-framework.js`
> 関連: 外部FW新ウィンドウ実行の対話モード化修正

---

## Issue 1: CLI引数の32K文字制限（重要）

### 概要

新ウィンドウ実行時、PSスクリプトでプロンプトをCLI引数として渡しているため、Windows の `CreateProcess` の上限（約32,767文字）に引っかかる可能性がある。

### 該当箇所

```powershell
# .run-claude-task-*.ps1 内（invoke-external-framework.js が生成）
$prompt = Get-Content -Path "${promptFileName}" -Raw -Encoding UTF8
& $claudePath --dangerously-skip-permissions $prompt
```

### 背景

- **変更前**: `Get-Content | claude -p`（stdin パイプ）→ サイズ制限なし
- **変更後**: `& $claudePath ... $prompt`（CLI引数）→ 約32K文字制限あり

### 影響

- `buildPrompt()` の固定部分: 約1,500文字
- `${taskContent}`（タスク指示書全文）が加算される
- Phase 5 のタスク指示書にコンテキストファイルがインラインで大量に含まれる場合、32Kを超える可能性

### 現状の判断

典型的なタスク指示書（数KB）では問題なし。大きなタスク指示書を使わない前提で運用可能。

### 対策案

1. プロンプトサイズのチェックを追加し、32Kを超える場合に警告/フォールバック
2. claude CLI に `--input-file` 的なオプションがあれば活用（要調査）
3. 同一ウィンドウモード（パイプ方式）へのフォールバックを実装

---

## Issue 2: 対話モード + `--wait` で親プロセスが永遠にブロック（重要）

### 概要

`--new-window --wait` オプションの組み合わせで、親プロセスが永遠にブロックし続ける。

### 原因

- `--wait` 使用時: `cmd.exe /c start /wait ...` で PSスクリプトの終了を待つ
- 対話モードの claude はタスク完了後もユーザー入力を待ち続ける
- claude が終了しない → PSスクリプトの `Read-Host` に到達しない → 親プロセスがブロック

### フロー

```
親プロセス (execSync + start /wait)
  → 新ウィンドウ (PowerShell)
    → claude (対話モード)
      → タスク処理完了
      → ユーザー入力待ち... ← ここで止まる
    → Read-Host ← 到達しない
  → execSync ← 戻ってこない
```

### 影響

- `--new-window` 単体（waitなし）は問題なし（親はすぐ戻る）
- `--new-window --wait` が実質的に使えない

### 対策案

1. `--wait` 使用時のみ `-p`（非対話モード）にフォールバック
2. PSスクリプト内で claude 完了後にタイムアウトで強制終了する仕組みを追加
3. `--wait` オプションのドキュメントに制限事項を記載

---

## Issue 3: `external-fw-complete.js` の NickQ-dev case 漏れ（軽微）

### 概要

`external-fw-complete.js` の `verifyTddEvidence()` で `NickQ-dev`（パスカルケース）の case が定義されていない。

### 該当箇所

```javascript
// external-fw-complete.js: verifyTddEvidence()
switch (framework) {
  case 'nickq-dev':        // 小文字のみ
  case 'nickq-prototype':  // 小文字
  case 'NickQ-prototype':  // パスカルケース（対応済み）
  // case 'NickQ-dev':     // ← これがない
}
```

### 影響

`external-fw-start.js` に渡される framework 名は設定ファイル（`external-frameworks.json`）のキー名そのまま = `NickQ-dev`（パスカルケース）。`external-fw-complete.js` で TDD 証跡確認が「未対応のフレームワーク」として失敗する可能性。

### 対策

`external-fw-complete.js` に `case 'NickQ-dev':` を追加する。
