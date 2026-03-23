# フェーズ5 WBS

## 概要
- フェーズ名: 開発・テスト
- 開始日: 2026-03-08
- 適用ドメイン: なし（汎用）
- 総タスク数: 10件

## タスクサマリー

| タスクID | タスク名 | ステータス | 使用スキル |
|----------|----------|:----------:|------------|
| Task-001 | 開発準備・仕様書確認 | 完了 | phase5-system-development-guide, external-framework |
| Task-002 | TDD開発計画 | 完了 | phase5-system-development-guide, external-framework |
| Task-003 | 結合テスト仕様書作成 | 完了 | phase5-system-development-guide, test-specification |
| Task-004 | システムテスト仕様書作成 | 完了 | phase5-system-development-guide, test-specification |
| Task-005 | NickQ-dev呼出し・成果物取り込み | 進行中 | phase5-system-development-guide, external-framework |
| Task-006 | コードレビュー | 未着手 | phase5-system-development-guide, review-execution |
| Task-007 | 結合テスト実行 | 未着手 | phase5-system-development-guide, external-framework |
| Task-008 | システムテスト実行 | 未着手 | phase5-system-development-guide, external-framework |
| Task-009 | 最終品質確認 | 未着手 | phase5-system-development-guide |
| Task-010 | 品質ゲート検証・ユーザーレビュー | 未着手 | phase5-system-development-guide |

## 進捗サマリー

| 分類 | 件数 |
|------|------|
| 未着手 | 5 |
| 進行中 | 1 |
| レビュー中 | 0 |
| 完了 | 4 |

---

## タスク一覧

### Task-001: 開発準備・仕様書確認
- **ステータス**: 未着手
- **対応ステップ**: Step 1
- **インプット**:
  - `PJ001_戦績管理/phase3-基本設計/3_承認済み成果物/development-handoff.json`
  - `PJ001_戦績管理/phase4-詳細設計/3_承認済み成果物/development-handoff.json`
  - Phase 3/4 承認済み成果物一式
- **成果物テンプレート**: -
- **成果物**: 仕様書確認完了・Gate 2.5 PASS
- **完了条件**:
  - [ ] Phase 3/4 マニフェスト確認完了
  - [ ] 全仕様書ファイルが承認済み成果物フォルダに存在
  - [ ] Gate 2.5 PASS
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `external-framework`
- **担当エージェント**: orchestrator
- **レビュー観点**: -
- **レビューコンテキスト**:
  - **本来の目的**: Phase 3/4の仕様書が揃っていることを確認し、開発開始の前提条件を満たす
  - **上流成果物**: Phase 3/4 development-handoff.json
  - **想定利用者**: NickQ-dev（開発フレームワーク）
  - **注意点**: Gate 2.5で機械的に検証

### Task-002: TDD開発計画
- **ステータス**: 未着手
- **対応ステップ**: Step 2
- **インプット**:
  - Phase 3/4 承認済み成果物一式
  - `.claude/config/external-frameworks.json`
- **成果物テンプレート**: `.claude/templates/external-framework/task-instruction-development.md`
- **成果物**: `.task-handoff/Task-DEV-001.md`（タスク指示書）
- **完了条件**:
  - [ ] タスク指示書が作成されている
  - [ ] コンテキストファイル完全性チェック済み
  - [ ] 完了条件にフルパイプライン実行が明記されている
  - [ ] 結合テスト・システムテスト要件が含まれている
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `external-framework`
- **担当エージェント**: orchestrator
- **レビュー観点**: -
- **レビューコンテキスト**:
  - **本来の目的**: NickQ-devに渡すタスク指示書を作成し、開発の全体計画を定める
  - **上流成果物**: Phase 3/4 承認済み成果物一式
  - **想定利用者**: NickQ-dev
  - **注意点**: コンテキストファイル完全性チェックリストを通すこと

### Task-003: 結合テスト仕様書作成
- **ステータス**: 未着手
- **対応ステップ**: Step 3（Step 6相当）
- **インプット**:
  - `PJ001_戦績管理/phase3-基本設計/3_承認済み成果物/API基本仕様書.md`
  - `PJ001_戦績管理/phase4-詳細設計/3_承認済み成果物/API内部仕様書_前半.md`
  - `PJ001_戦績管理/phase4-詳細設計/3_承認済み成果物/API内部仕様書_後半.md`
  - `PJ001_戦績管理/phase4-詳細設計/3_承認済み成果物/DB物理設計・SQL仕様書.md`
- **成果物テンプレート**: -
- **成果物**:
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/2_結合テスト/結合テスト計画書.md`
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/2_結合テスト/結合テスト仕様書.md`
- **完了条件**:
  - [ ] 結合テスト計画書が存在する
  - [ ] 結合テスト仕様書が存在する
  - [ ] テストケースIDがIT-XXX-YYY形式
  - [ ] ITa/ITb段階分けが定義されている
  - [ ] 全APIインターフェースのテストケースがある
  - [ ] 正常系・境界値・異常系のデータパターンがある
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `test-specification`
- **担当エージェント**: general-purpose (test-writer)
- **レビュー観点**: テスト仕様レビュー
- **レビューコンテキスト**:
  - **本来の目的**: Phase 3/4設計書に基づき、結合テストの仕様を策定する
  - **上流成果物**: API基本仕様書、API内部仕様書、DB物理設計書
  - **想定利用者**: test-executor（テスト実行時に使用）、NickQ-dev
  - **注意点**: 実装依存にならないこと。設計書ベースで作成

### Task-004: システムテスト仕様書作成
- **ステータス**: 未着手
- **対応ステップ**: Step 4（Step 8相当）
- **インプット**:
  - `PJ001_戦績管理/phase2-要件定義/3_承認済み成果物/` 一式
  - `PJ001_戦績管理/phase3-基本設計/3_承認済み成果物/画面仕様書.md`
  - `PJ001_戦績管理/phase3-基本設計/3_承認済み成果物/画面遷移図.md`
- **成果物テンプレート**: -
- **成果物**:
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/3_システムテスト/システムテスト計画書.md`
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/3_システムテスト/システムテスト仕様書.md`
- **完了条件**:
  - [ ] システムテスト計画書が存在する
  - [ ] システムテスト仕様書が存在する
  - [ ] テストケースIDがST-FNC-XXX/ST-SEC-XXX/ST-PRF-XXX形式
  - [ ] 業務シナリオベースのE2Eテストケースがある
  - [ ] 非機能テスト（セキュリティ、パフォーマンス）が含まれている
  - [ ] Playwright MCP用の操作手順が記載されている
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `test-specification`
- **担当エージェント**: general-purpose (test-writer)
- **レビュー観点**: テスト仕様レビュー
- **レビューコンテキスト**:
  - **本来の目的**: 要件定義・基本設計に基づき、システムテストの仕様を策定する
  - **上流成果物**: 要件定義成果物、画面仕様書、画面遷移図
  - **想定利用者**: test-executor（テスト実行時に使用）、NickQ-dev
  - **注意点**: 簡易的なテストとする（ユーザー指示）。E2Eシナリオは主要業務フローに絞る

### Task-005: NickQ-dev呼出し・成果物取り込み
- **ステータス**: 未着手
- **対応ステップ**: Step 5
- **インプット**:
  - `.task-handoff/Task-DEV-001.md`
  - Phase 3/4 承認済み成果物一式
  - 結合テスト仕様書・システムテスト仕様書
- **成果物テンプレート**: -
- **成果物**: `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/1_開発/納品物/`（開発成果物一式）
- **完了条件**:
  - [ ] external-fw-start.js 実行済み
  - [ ] NickQ-dev invoke完了（status: completed）
  - [ ] testsPassed > 0 && testsFailed === 0
  - [ ] external-fw-complete.js 実行済み
  - [ ] 成果物が納品物フォルダにコピーされている
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `external-framework`
- **担当エージェント**: orchestrator
- **レビュー観点**: -
- **レビューコンテキスト**:
  - **本来の目的**: NickQ-devでTDD開発を実行し、成果物を取り込む
  - **上流成果物**: タスク指示書、テスト仕様書
  - **想定利用者**: code-reviewer、test-executor
  - **注意点**: ノンストップ実行。エラー時はフォールバック検討

### Task-006: コードレビュー
- **ステータス**: 未着手
- **対応ステップ**: Step 6（Step 4相当）
- **インプット**:
  - NickQ-dev開発成果物
  - Phase 4 詳細設計書一式
- **成果物テンプレート**: -
- **成果物**: `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/1_開発/コードレビュー報告書.md`
- **完了条件**:
  - [ ] コードレビュー報告書が存在する
  - [ ] 全機能実装確認
  - [ ] セキュリティチェック完了
  - [ ] レビュー結果: PASS
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `review-execution`
- **担当エージェント**: general-purpose (code-reviewer)
- **レビュー観点**: コードレビュー
- **レビューコンテキスト**:
  - **本来の目的**: NickQ-devの開発成果物が詳細設計に準拠しているか検証する
  - **上流成果物**: Phase 4 詳細設計書一式
  - **想定利用者**: test-executor
  - **注意点**: 照合型レビュー（設計書 vs 実装コード）

### Task-007: 結合テスト実行
- **ステータス**: 未着手
- **対応ステップ**: Step 7
- **インプット**:
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/2_結合テスト/結合テスト仕様書.md`
  - NickQ-dev開発成果物
- **成果物テンプレート**: -
- **成果物**:
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/2_結合テスト/結合テスト結果報告書.md`
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/2_結合テスト/バグ一覧.md`
- **完了条件**:
  - [ ] 結合テスト結果報告書が存在する
  - [ ] 全テストケース実行完了
  - [ ] HTTPステータスコードがエビデンスに含まれている
  - [ ] BLOCKED件数 = 0
  - [ ] Critical/Major不具合 = 0件
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `external-framework`
- **担当エージェント**: general-purpose (test-executor)
- **レビュー観点**: テスト結果レビュー
- **レビューコンテキスト**:
  - **本来の目的**: 結合テスト仕様に基づきAPI/モジュール間の結合動作を検証する
  - **上流成果物**: 結合テスト仕様書
  - **想定利用者**: inspector（品質ゲート検証）
  - **注意点**: コードベース検証禁止。HTTP実行証跡必須

### Task-008: システムテスト実行
- **ステータス**: 未着手
- **対応ステップ**: Step 8
- **インプット**:
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/3_システムテスト/システムテスト仕様書.md`
  - NickQ-dev開発成果物
- **成果物テンプレート**: -
- **成果物**:
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/3_システムテスト/システムテスト結果報告書.md`
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/3_システムテスト/バグ一覧.md`
  - `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/3_システムテスト/evidence/mandatory-screenshots/`
- **完了条件**:
  - [ ] システムテスト結果報告書が存在する
  - [ ] 全テストケース実行完了
  - [ ] Playwright MCPで画面テスト実行済み
  - [ ] mandatory-screenshots 3枚以上
  - [ ] BLOCKED件数 = 0
  - [ ] Critical/Major不具合 = 0件
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: `external-framework`
- **担当エージェント**: general-purpose (test-executor)
- **レビュー観点**: テスト結果レビュー
- **レビューコンテキスト**:
  - **本来の目的**: システムテスト仕様に基づきE2E業務フロー・非機能要件を検証する
  - **上流成果物**: システムテスト仕様書
  - **想定利用者**: inspector（品質ゲート検証）
  - **注意点**: Playwright MCP必須。コードベース検証禁止

### Task-009: 最終品質確認
- **ステータス**: 未着手
- **対応ステップ**: Step 9（Step 10相当）
- **インプット**:
  - 結合テスト結果報告書
  - システムテスト結果報告書
  - ユニットテスト結果
- **成果物テンプレート**: -
- **成果物**: `PJ001_戦績管理/phase5-開発テスト/3_Work in progress/テスト結果サマリー.md`
- **完了条件**:
  - [ ] テスト結果サマリーが存在する
  - [ ] UT/IT/STの件数・PASS率が記載されている
  - [ ] 残課題一覧が記載されている（なければ「なし」）
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: -
- **担当エージェント**: general-purpose (inspector)
- **レビュー観点**: -
- **レビューコンテキスト**:
  - **本来の目的**: 全テスト結果を集約し、品質ゲート検証の入力を準備する
  - **上流成果物**: 各テスト結果報告書
  - **想定利用者**: orchestrator（品質ゲート検証）
  - **注意点**: -

### Task-010: 品質ゲート検証・ユーザーレビュー
- **ステータス**: 未着手
- **対応ステップ**: Step 10（Step 11相当）
- **インプット**:
  - テスト結果サマリー
  - 全テスト結果報告書
  - 開発成果物一式
- **成果物テンプレート**: -
- **成果物**: Gate 5 PASS + ユーザー承認
- **完了条件**:
  - [ ] Gate 5（5A-5J）全サブゲートPASS
  - [ ] Gate 6 PASS
  - [ ] ユーザー承認取得
- **使用スキル**:
  - 工程: `phase5-system-development-guide`
  - ドメイン: -
  - タスク: -
- **担当エージェント**: orchestrator + inspector
- **レビュー観点**: 品質ゲート
- **レビューコンテキスト**:
  - **本来の目的**: 品質ゲートを通過し、ユーザー承認を得てPhase 5を完了する
  - **上流成果物**: テスト結果サマリー、全成果物
  - **想定利用者**: ユーザー
  - **注意点**: Phase 5もユーザー承認必須
