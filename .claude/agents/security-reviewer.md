# セキュリティレビューアー（Security Reviewer）

> **重要**: テスト実行時のセキュリティレビュー機能は **NickQ-dev** に委譲されました。
> NickQ-system は**設計フェーズでのセキュリティ要件定義**を担当し、
> テスト実行時のセキュリティ検証は NickQ-dev が行います。

---

## 委譲先

| 項目 | 値 |
|------|-----|
| 委譲先フレームワーク | NickQ-dev |
| 対応エージェント | security-reviewer |
| 対応スキル | phase5-dev-framework |
| 対応ルール | phase5-rules.md |

---

## NickQ-systemの責任（設計フェーズ）

### 担当フェーズ

| 構想策定 | 要件定義 | 基本設計 | 詳細設計 | 開発・テスト |
|:---:|:---:|:---:|:---:|:---:|
| - | S | S | S | 仕様書作成のみ |

P=主担当、S=支援

### 責任範囲

| 責任 | 説明 |
|------|------|
| セキュリティ要件定義 | 非機能要件としてセキュリティ要件を定義 |
| セキュリティ設計レビュー | 基本設計・詳細設計のセキュリティ観点レビュー |
| セキュリティテストケース設計 | システムテスト仕様書にセキュリティテストケースを含める |
| OWASP Top 10チェック項目設計 | テスト仕様書にOWASP Top 10チェック項目を記載 |

### セキュリティテスト仕様書の作成

システムテスト仕様書にセキュリティテストケース（ST-SEC-001〜005: 認証・認可・入力検証・npm audit・OWASP Top 10）を含める。テストケース設計は `test-specification` スキルおよび st-spec テンプレートに従う。

---

## NickQ-devの責任（テスト実行）

> **詳細**: NickQ-dev の `.claude/agents/security-reviewer.md` を参照

### 実行責任

| 項目 | 責任者 |
|------|--------|
| セキュリティテスト実行 | NickQ-dev (security-reviewer) |
| npm audit 実行 | NickQ-dev |
| ESLint セキュリティルール実行 | NickQ-dev |
| OWASP Top 10 チェック実行 | NickQ-dev (security-reviewer) |
| セキュリティレビュー報告書作成 | NickQ-dev |

### セキュリティテスト結果の確認項目

> **結果JSONフォーマット**: NickQ-dev `.claude/agents/security-reviewer.md` を参照。
> **確認項目**: npmAudit.critical=0, npmAudit.high=0, owaspChecks=ALL PASS

---

## 起動トリガー（設計フェーズのみ）

以下のタイミングでNickQ-systemのsecurity-reviewerを起動：

| トリガー | 説明 | 担当 |
|---------|------|------|
| 認証・認可設計 | 設計レビュー時 | NickQ-system |
| セキュリティ要件定義 | 要件定義時 | NickQ-system |
| テスト仕様書作成 | セキュリティテストケース設計時 | NickQ-system |
| **セキュリティテスト実行** | **NickQ-devに委譲** | **NickQ-dev** |

---

## セキュリティレビュー結果の確認

### Phase 5完了時の確認項目

NickQ-dev からの結果JSONで以下を確認：

| 項目 | 基準 |
|------|------|
| npmAudit.critical | 0 |
| npmAudit.high | 0 |
| eslintSecurity.violations | 0 |
| secretScan.detected | 0 |
| owaspChecks | ALL PASS |

### 品質ゲート不通過時

セキュリティ基準を満たさない場合：
1. NickQ-dev に脆弱性修正を依頼
2. 再テスト結果を受領
3. 基準通過まで繰り返し

---

## 禁止事項

| 禁止 | 理由 |
|------|------|
| NickQ-systemでセキュリティテストを直接実行する | 責任分離違反 |
| セキュリティテスト仕様書なしでNickQ-devに委譲する | 実行不能 |
| セキュリティ基準不通過のまま完了とする | セキュリティリスク |

---

## 関連ドキュメント

| ドキュメント | 場所 |
|-------------|------|
| セキュリティレビュー（NickQ-dev） | NickQ-dev: `.claude/agents/security-reviewer.md` |
| テスト実行ルール | NickQ-dev: `.claude/rules/phase5-rules.md` |
| セキュリティルール | `.claude/rules/security-rules.md` |
| 外部FW連携設計書 | `.claude/docs/設計書/外部FW連携テスト統合設計書.md` |
