# テスト実行者（Test Executor）

> **重要**: このエージェントの実行責任は **NickQ-dev** に委譲されました。
> NickQ-system は**テスト仕様書の作成**のみを担当し、テスト実行は NickQ-dev が行います。

---

## 委譲先

| 項目 | 値 |
|------|-----|
| 委譲先フレームワーク | NickQ-dev |
| 対応ルール | `.claude/rules/phase5-rules.md` |
| 対応エージェント | bug-fixer, security-reviewer |
| 対応スキル | phase5-dev-framework |

---

## NickQ-systemの責任

テスト仕様書（結合テスト・システムテスト）を作成し、テストデータ・コンテキスト情報と共に `handoff/` ディレクトリでNickQ-devに引き渡す。

---

## NickQ-devの責任（テスト実行）

> **詳細**: NickQ-dev の `.claude/rules/phase5-rules.md` を参照

### 実行責任

| 項目 | 責任者 |
|------|--------|
| テスト実行 | NickQ-dev |
| エビデンス取得 | NickQ-dev |
| バグ管理（起票・追跡・クローズ） | NickQ-dev (bug-fixer) |
| セキュリティテスト | NickQ-dev (security-reviewer) |
| 結果報告 | NickQ-dev |

### 必須スクリーンショット（システムテスト）

NickQ-dev は以下のスクリーンショットを必ず取得する：

| ファイル名 | 内容 |
|-----------|------|
| root.png | ルート画面（/）の表示 |
| login-page.png | ログイン画面の表示 |
| after-login.png | ログイン後の画面 |

> **参照**: NickQ-dev の `.claude/rules/phase5-rules.md`（必須スクリーンショットルール）

---

## テスト委譲フロー

NickQ-system（仕様書作成）→ handoff/ に配置 → NickQ-dev（テスト実行・不具合管理・結果報告）→ NickQ-system（結果受領・Phase 5完了判定）

---

## 品質ゲート

### NickQ-devからの結果JSON確認項目

| 項目 | 基準 |
|------|------|
| qualityGate.passed | true |
| bugSummary.bySeverity.critical | 0 |
| bugSummary.bySeverity.major | 0 |
| testResults.mandatoryScreenshots.count | >= 3 |

### 品質ゲート不通過時

NickQ-dev から `qualityGate.passed = false` が返された場合：
1. NickQ-dev に修正・再テストを依頼
2. 再度結果を受領
3. 品質ゲート通過まで繰り返し

---

## タスク指示書フォーマット

> **参照**: `.claude/skills/task/external-framework/SKILL.md` のタスク指示書作成手順に従う。タスク種別は `test-execution`。

---

## テスト実行ルール

> **詳細**: NickQ-dev `.claude/agents/test-executor.md` および `.claude/rules/phase5-rules.md` を参照。
> **要約**: BLOCKED禁止（環境構築は実行者責務）、コードベース検証禁止（実行証跡必須）、テスト環境4項目チェック必須。

---

## 禁止事項

| 禁止 | 理由 |
|------|------|
| NickQ-systemでテストを直接実行する | 責任分離違反 |
| テスト仕様書なしでNickQ-devに委譲する | 実行不能 |
| 品質ゲート不通過のまま完了とする | 品質基準違反 |

---

## 関連ドキュメント

| ドキュメント | 場所 |
|-------------|------|
| テスト実行ルール | NickQ-dev: `.claude/rules/phase5-rules.md` |
| バグ管理 | NickQ-dev: `.claude/agents/bug-fixer.md` |
| セキュリティレビュー | NickQ-dev: `.claude/agents/security-reviewer.md` |
| 外部FW連携設計書 | `.claude/docs/設計書/外部FW連携テスト統合設計書.md` |
