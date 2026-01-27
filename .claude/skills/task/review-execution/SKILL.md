---
name: review-execution
description: レビューエージェントの使用方法とレビュープロセスを定義する。
---

# レビュー実行スキル

レビューエージェントの使用方法とレビュープロセスを定義する。

---

## レビューフロー

```
ステップの出力完了
    ↓
該当レビューエージェントを呼び出し
    ↓
FAIL → 指摘箇所を修正 → 再レビュー
PASS → 次のステップへ進む
```

---

## レビューエージェント一覧

| 作業 | 使用エージェント | subagent_type |
|------|-----------------|---------------|
| 要件レビュー | review-requirements | `review-requirements` |
| 画面設計レビュー | review-screen | `review-screen` |
| API/IFレビュー | review-api-if | `review-api-if` |
| データ設計レビュー | review-data | `review-data` |
| セキュリティレビュー | review-security | `review-security` |
| バッチレビュー | review-batch | `review-batch` |
| 可観測性レビュー | review-observability | `review-observability` |

---

## エージェント詳細

### review-requirements
- **入力**: 機能要求一覧、非機能要求一覧、画面要求一覧、IF要求一覧、データ要求一覧
- **出力**: レビュー結果（ID体系、具体性、受入条件、数値化の観点）

### review-screen
- **入力**: 画面遷移図、画面仕様書、権限マトリクス、UIガイドライン
- **出力**: レビュー結果（遷移、入力項目、バリデーション、権限、アクセシビリティの観点）

### review-api-if
- **入力**: API基本仕様書、外部IF仕様書、信頼性設計、イベント連携仕様、API内部仕様
- **出力**: レビュー結果（契約、認証、エラー体系、信頼性、非同期の観点）

### review-data
- **入力**: データ要求一覧、ER論理モデル、テーブル定義、物理設計、SQL設計
- **出力**: レビュー結果（整合性、正規化、性能、品質、保護の観点）

### review-security
- **入力**: セキュリティ要件、セキュリティ外部方針、セキュリティ詳細仕様
- **出力**: レビュー結果（認証、認可、入力防御、暗号化、監査の観点）

### review-batch
- **入力**: バッチ基本設計、バッチ詳細仕様、ジョブ定義
- **出力**: レビュー結果（起動契機、時間枠、スループット、エラー処理の観点）

### review-observability
- **入力**: 監視・ログ基本方針、ログ詳細設計、可観測性詳細仕様
- **出力**: レビュー結果（ログ、メトリクス、トレース、アラートの観点）

---

## フェーズ別エージェントマッピング

### フェーズ1：構想策定
企画段階のため、レビューエージェントは使用しない。

### フェーズ2：要件定義

| Step | 出力 | 呼び出すエージェント |
|------|------|---------------------|
| Step 6 | 機能要求一覧 | `review-requirements` |
| Step 7 | 画面要求一覧 | `review-requirements` |
| Step 8 | IF要求一覧 | `review-requirements` |
| Step 9 | 非機能要求一覧 | `review-requirements`, `review-security` |
| Step 10 | データ要求一覧 | `review-requirements`, `review-data` |

### フェーズ3：基本設計

| Step | 出力 | 呼び出すエージェント |
|------|------|---------------------|
| Step 2 | 方式設計書 | `review-security` |
| Step 5 | 画面遷移図、権限マトリクス | `review-screen` |
| Step 6 | 画面仕様書 | `review-screen` |
| Step 7 | アクセシビリティ要件 | `review-screen` |
| Step 8 | API／外部IF基本仕様書 | `review-api-if` |
| Step 9 | 信頼性設計の外部仕様 | `review-api-if` |
| Step 10 | イベント連携仕様 | `review-api-if` |
| Step 11 | ER論理モデル | `review-data` |
| Step 12 | テーブル定義草案 | `review-data` |
| Step 13 | バッチ基本設計 | `review-batch` |
| Step 14 | 監視・ログの基本方針 | `review-observability` |
| Step 15 | セキュリティ外部方針 | `review-security` |

### フェーズ4：詳細設計

| Step | 出力 | 呼び出すエージェント |
|------|------|---------------------|
| Step 4 | クラス／モジュール仕様 | `review-api-if` |
| Step 5 | API内部仕様 | `review-api-if` |
| Step 6 | トランザクション設計メモ | `review-data` |
| Step 7 | 物理設計仕様 | `review-data` |
| Step 8 | SQL設計メモ | `review-data` |
| Step 9 | キャッシュ設計メモ | `review-data` |
| Step 10 | エラーハンドリング設計 | `review-api-if` |
| Step 11 | ログ設計メモ | `review-observability` |
| Step 12 | 非同期連携仕様 | `review-api-if` |
| Step 13 | バッチ詳細仕様 | `review-batch` |
| Step 14 | セキュリティ詳細仕様 | `review-security` |
| Step 16 | 外部IF内部仕様 | `review-api-if` |
| Step 17 | 可観測性詳細仕様 | `review-observability` |

---

## エージェント起動方法

Task tool を使用してエージェントを起動する：

```
Task(
  subagent_type: "review-requirements",
  prompt: "機能要求一覧（REQ-0001〜REQ-0050）をレビューしてください。対象ファイル: docs/requirements/functional-requirements.md"
)
```

### 並列起動

複数のレビューが必要な場合は並列起動可能：

```
Task(review-requirements, "非機能要求一覧をレビュー")
Task(review-security, "セキュリティ要件部分をレビュー")
```

---

## PASS判定基準

| 結果 | 条件 | 必須アクション |
|------|------|---------------|
| PASS | 必須修正 = 0 | 次ステップへ進む |
| FAIL | 必須修正 > 0 | 指摘を修正 → 再レビュー |

- 推奨修正 は PASS/FAIL に影響しない
- 推奨修正があっても必須修正がなければ PASS

---

## 重要度の定義

| レベル | 意味 | 対応 |
|--------|------|------|
| 必須修正 | 品質基準を満たさない重大な問題 | 修正必須 → 再レビュー |
| 推奨修正 | 品質向上のために修正が望ましい | 修正推奨 |
| 改善提案 | より良くするためのアイデア | 任意 |
| 良い点 | 参考になる良い設計・記述 | 維持 |

---

## レビュー結果出力フォーマット

```markdown
## レビュー結果

### 必須修正
- [箇所] 指摘内容

### 推奨修正
- [箇所] 指摘内容

### 改善提案
- 提案内容

### 良い点
- 良い点

## 判定
**FAIL** または **PASS**
```

---

## レビュー記録フォーマット

```markdown
## レビュー記録

### 対象
- ステップ: Step X
- 成果物: 〇〇〇
- レビューエージェント: review-xxx

### 結果
- 判定: PASS / FAIL
- 必須修正: X件
- 推奨修正: X件

### 指摘事項（FAILの場合）
1. [観点] 指摘内容 → 修正内容
2. [観点] 指摘内容 → 修正内容

### 再レビュー履歴
- 1回目: FAIL（必須修正3件）
- 2回目: FAIL（必須修正1件）
- 3回目: PASS
```
