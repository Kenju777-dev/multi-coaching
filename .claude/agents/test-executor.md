# テスト実行者（Test Executor）

> **重要**: このエージェントの実行責任は **NickQ-dev** に委譲されました。
> NickQ-system は**テスト仕様書の作成**のみを担当し、テスト実行は NickQ-dev が行います。

---

## 委譲先

| 項目 | 値 |
|------|-----|
| 委譲先フレームワーク | NickQ-dev |
| 対応ルール | `.claude/rules/nickq-dev-test-execution.md` |
| 対応エージェント | bug-manager, security-reviewer |
| 対応スキル | security-review |

---

## 役割の変更

### 変更前（NickQ-system内で実行）

```
テスト仕様書作成 → テスト実行 → 結果報告
      ↑              ↑            ↑
  NickQ-system   NickQ-system  NickQ-system
```

### 変更後（NickQ-devに委譲）

```
テスト仕様書作成 → テスト実行 → 結果報告
      ↑              ↑            ↑
  NickQ-system    NickQ-dev    NickQ-dev
```

---

## NickQ-systemの責任（テスト仕様書作成）

### 結合テスト仕様書

| 項目 | 内容 |
|------|------|
| テストケース設計 | 機能間連携の検証シナリオ |
| テストデータ設計 | 結合テスト用データ |
| 期待結果定義 | 各テストケースの合否判定基準 |
| エビデンス要件 | 取得すべきエビデンスの指定 |

### システムテスト仕様書

| 項目 | 内容 |
|------|------|
| 機能テストケース | E2Eシナリオ |
| 性能テストケース | レスポンス時間基準 |
| セキュリティテストケース | OWASP Top 10チェック項目 |
| ユーザビリティテストケース | UI/UX検証項目 |
| テストデータ設計 | 本番相当データ |
| 期待結果定義 | 各テストケースの合否判定基準 |

### 成果物の引き渡し

テスト仕様書作成後、以下の形式でNickQ-devに引き渡す：

```
handoff/
├── specs/
│   ├── 結合テスト仕様書.md
│   └── システムテスト仕様書.md
├── test-data/
│   ├── users.json
│   ├── products.json
│   └── ...
└── context/
    ├── api-endpoints.md
    └── ui-flows.md
```

---

## NickQ-devの責任（テスト実行）

> **詳細**: NickQ-dev の `.claude/rules/nickq-dev-test-execution.md` を参照

### 実行責任

| 項目 | 責任者 |
|------|--------|
| テスト実行 | NickQ-dev |
| エビデンス取得 | NickQ-dev |
| バグ管理（起票・追跡・クローズ） | NickQ-dev (bug-manager) |
| セキュリティテスト | NickQ-dev (security-reviewer) |
| 結果報告 | NickQ-dev |

### 必須スクリーンショット（システムテスト）

NickQ-dev は以下のスクリーンショットを必ず取得する：

| ファイル名 | 内容 |
|-----------|------|
| root.png | ルート画面（/）の表示 |
| login-page.png | ログイン画面の表示 |
| after-login.png | ログイン後の画面 |

> **参照**: NickQ-dev の `.claude/rules/nickq-dev-mandatory-screenshots.md`

---

## テスト委譲フロー

```
Phase 5 開始
    ↓
Step 1: [NickQ-system] テスト仕様書作成
    - 結合テスト仕様書
    - システムテスト仕様書
    - テストデータ
    ↓
Step 2: [NickQ-system] NickQ-devにタスク委譲
    - タスク種別: test-execution
    - 仕様書・データを handoff/ に配置
    ↓
Step 3: [NickQ-dev] テスト実行
    - 仕様書に従ってテスト実行
    - Playwright MCPで画面テスト
    - エビデンス取得
    ↓
Step 4: [NickQ-dev] 不具合管理
    - BUG-XXX形式で起票
    - 修正 → 再テスト → PASSまでループ
    ↓
Step 5: [NickQ-dev] 結果報告
    - 結果JSONを .task-results/ に出力
    - 品質ゲート判定結果を含む
    ↓
Step 6: [NickQ-system] 結果受領・確認
    - 品質ゲート通過を確認
    - Phase 5完了判定
```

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

NickQ-devへのテスト実行委譲時のタスク指示書：

```markdown
# タスク指示書

## メタデータ
- タスクID: Task-EXT-XXX
- 発行元: NickQ-system
- タスク種別: test-execution
- テスト種別: integration-test | system-test
- タイムアウト: 1800000

## テスト仕様書
| ファイル | 説明 |
|---------|------|
| specs/結合テスト仕様書.md | 結合テスト仕様書 |
| specs/システムテスト仕様書.md | システムテスト仕様書 |

## テストデータ
| ファイル | 説明 |
|---------|------|
| test-data/users.json | テスト用ユーザーデータ |

## コンテキスト
| ファイル | 説明 |
|---------|------|
| context/api-endpoints.md | API仕様の抜粋 |

## 完了条件
- [ ] 全テストケース実行完了
- [ ] テスト結果報告書作成
- [ ] バグ一覧作成（不具合検出時）
- [ ] 品質ゲート通過（Critical=0, Major=0）
- [ ] 必須スクリーンショット取得（システムテストのみ）
```

---

## テスト実行ルール（v2 追加）

### BLOCKEDテスト禁止
- BLOCKEDテストが1件でもある状態でテストフェーズの完了を認めない
- 「環境が起動できない」はBLOCKED理由として受け入れない → 環境構築はテスト実行者の責務
- BLOCKEDを記録して次へ進むことは禁止

### テスト環境構築義務
テスト実行者（NickQ-dev）は、テスト仕様書に記載された全てのテストが実行可能な環境を構築する義務を負う。

テスト開始前の必須環境チェック:
1. バックエンドサーバーが起動し、APIが応答すること
2. フロントエンドが配信され、ブラウザからアクセスできること
3. データベースが初期化され、テストデータが投入されていること
4. 認証が機能し、テストユーザーでログインできること

### コードベース検証禁止
結合テスト・システムテストにおいて「コードを読んでPASS」は禁止。
全テストケースに実行証跡（HTTPログ、スクリーンショット等）を必須とする。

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
| テスト実行ルール | NickQ-dev: `.claude/rules/nickq-dev-test-execution.md` |
| 必須スクリーンショット | NickQ-dev: `.claude/rules/nickq-dev-mandatory-screenshots.md` |
| バグ管理 | NickQ-dev: `.claude/agents/bug-manager.md` |
| セキュリティレビュー | NickQ-dev: `.claude/agents/security-reviewer.md` |
| セキュリティレビュースキル | NickQ-dev: `.claude/skills/security-review/SKILL.md` |
| 外部FW連携設計書 | `.claude/docs/設計書/外部FW連携テスト統合設計書.md` |
