---
name: phase5-development-testing-guide
description: 開発・テストフェーズの進め方ガイド
---

# フェーズ5：開発・テスト

> **目的**：詳細設計に基づき、本番相当のシステムを仕様駆動で開発し、結合テスト・システムテストを実施する
> **出力**：本番相当システム一式、結合テスト結果、システムテスト結果

## 役割分担

| 役割 | 担当 | 責務 | 所属 |
|------|------|------|:----:|
| オーケストレーター | AI | 進行管理、開発・テスト調整 | NickQ-system |
| アーキテクト | orchestrator | 技術判断、設計支援 | NickQ-system |
| **IT/ST仕様書作成** | **test-writer** | **IT/ST計画書・仕様書・テストデータ作成（Step 3-4）** | **NickQ-system** |
| **IT/ST仕様書レビュー** | **test-reviewer** | **IT/ST仕様書の3軸レビュー（Step 3-4）** | **NickQ-system** |
| テスト実行 | test-executor | テスト実行・結果記録・Playwright MCP | NickQ-dev |
| レビュー | reviewer | コードレビュー、テストレビュー | NickQ-system |
| 検査 | inspector | 品質検査、テスト検証 | NickQ-dev |

> **重要**: Phase 5も他のフェーズと同様にユーザー承認が必要。品質ゲート通過後、ユーザーにテスト結果を提示して承認を得ること。
> NickQ-devによる開発・テスト実行はノンストップで一気に完了するが、フェーズ自体のユーザーレビュー・承認は省略しない。

> **注意**: テスト実行（結合テスト・システムテスト）は **NickQ-dev** に委譲される。
> NickQ-system はテスト仕様書の作成を担当し、テスト実行は NickQ-dev が行う。
> 詳細は `.claude/agents/test-executor.md` を参照。

## ユーザー接点と変更管理（Phase 5）

Phase 5は品質ゲート通過後にユーザー承認が必要。以下の場合にもユーザー接点が発生する。
**ユーザーからのフィードバックはすべて変更管理プロセスを通ること。**

| ユーザー接点 | 発生タイミング | 対応 |
|-------------|--------------|------|
| データ移行用データ提供 | フェーズ開始時 | 変更管理不要（データ提供のみ） |
| データ提供時の仕様指摘 | データ提供時 | **変更管理必須** |
| 開発中の仕様質問（変更なし） | 開発中 | QAで対応 |
| 開発中の仕様質問（変更あり） | 開発中 | **変更管理必須** |
| 仕様誤り発見 | 開発・テスト中 | **変更管理必須** |

### 変更発生時のフロー

```
ユーザーフィードバック受領 / 仕様誤り発見
    ↓
Phase 5を一時停止
    ↓
変更管理プロセス開始（change-managementスキル参照）
    ↓
仕様書修正（Phase 1〜4、最上流から順に）
    ↓
仕様書修正完了・ユーザー確認
    ↓
Phase 5再開
    ↓
コード修正（仕様書修正後のみ許可）
    ↓
テスト仕様書修正（影響ありの場合）
    ↓
整合性確認（仕様-コード整合性含む）
```

> **重要**: 仕様書を修正せずにコードだけを修正することは禁止。必ず仕様書 → コード の順序を守ること。

## インプット

全フェーズ成果物：
- フェーズ1: 企画憲章、スコープ定義
- フェーズ2: 要件定義、画面・機能要件
- フェーズ3: 方式設計、API契約、ER論理モデル、プロトタイプ、テスト基本設計書（`03_基本設計/テスト基本設計.md`。未作成時はStep 2でテスト基本方針を策定）
- フェーズ4: 詳細設計一式（クラス・SQL・ログ・セキュリティ等）、UT仕様

---

## フェーズ開始準備（最初に実施）

> **Gate 1**: `node .claude/scripts/gate1-phase-start.js 5` — PASSED でなければ以降の作業を進めない。

### 1. フェーズフォルダの作成

> **注意**: 本ガイド中の `プロジェクト/` は実際のプロジェクトフォルダ名（例: `PJ001_初期開発/`）のプレースホルダーです。命名規則は `project-rules.md` のワークスペース構造セクションを参照してください。

> **重要**: Phase 5 開始時、フォルダが存在しない場合は作成すること

```bash
# 基本フォルダ
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress"
mkdir -p "プロジェクト/phase5-開発テスト/4_ユーザ確認"

# Phase 5専用サブフォルダ
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/1_開発/納品物"
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/2_結合テスト/結合テストデータ"
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/2_結合テスト/evidence"
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/3_システムテスト/evidence/mandatory-screenshots"
# データ移行ありの場合のみ
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/4_移行"
```

### 2. 前提条件の確認

| 確認項目 | 確認方法 |
|----------|----------|
| Phase 4 完了済み | PROJECT_STATUS.md確認 |
| 詳細設計成果物が揃っている | phase4-詳細設計/3_承認済み成果物/ 確認 |
| 技術スタックが決定している | 方式設計書確認 |
| UT仕様が確定している | phase4-詳細設計/3_承認済み成果物/16_UT仕様.md 確認 |
| **データ移行設計が完了している**（移行ありの場合） | phase4-詳細設計/3_承認済み成果物/17_データマッピング表.md 確認 |

### 3. 本番相当データの取得（データ移行ありの場合）

> **重要**: データ移行開発を行う前に、本番相当のデータをユーザーから取得すること

#### 3-1. ユーザーへの依頼

```
「データ移行開発を行うため、本番相当のデータをご提供ください」
```

| 取得対象 | 内容 | 備考 |
|---------|------|------|
| 本番データダンプ | 全テーブルのデータ | **マスキング必須** |
| または本番相当Excel | 現行業務で使用中のデータ | そのまま使用 |
| データ件数情報 | テーブル別の件数 | 移行プログラム設計用 |

#### 3-2. 格納先

```
phase5-開発テスト/3_Work in progress/本番相当データ/
├── README.md                    # データ説明、取得日、マスキング状況
├── source/                      # 元データ（マスキング済み）
│   ├── tables/                  # テーブルダンプ
│   └── excel/                   # Excel形式の場合
└── analysis/                    # データ分析結果
    └── data_profiling.md        # 件数、NULL率、異常値等
```

#### 3-3. データプロファイリング

取得したデータを分析し、移行プログラム設計に反映：
- 件数（テーブル別、ステータス別等）
- NULL率、異常値の有無
- コード値の実際の使用状況
- Phase 4のマッピング表と照合し、漏れがないか確認

> **注意**: プロファイリングで新たな仕様漏れが発覚した場合、qa-executionフローに従ってQAを実施

---

## 進め方（12ステップ）

> **Gate 2**: `node .claude/scripts/gate2-task-start.js 5` — PASSED でなければタスクを実行しない。

> **v17: IT/ST仕様書の責任分離**
> IT/ST仕様書（ドキュメント）は NickQ-system が Phase 3/4 設計書に基づいて作成する（Step 3〜4）。
> NickQ-dev は提供された仕様書をそのまま使用し、独自にIT/ST仕様書を作成することは禁止。
> これにより「設計書にある仕様が未実装でもテストがPASSする」問題を防止する（P4SD教訓）。

### Step 1｜開発準備・仕様書確認

#### 外部フレームワーク使用確認

```bash
node .claude/scripts/check-external-fw.js --type development
```

終了コード `0` で続行。`1` の場合はユーザーに報告して対応を相談する。

> **参照Skill**: `external-framework/SKILL.md`

##### 1-1. 開始宣言

ユーザーに以下を通知：
```
開発・テストを開始します。
外部フレームワーク（NickQ-dev）を使用して仕様駆動開発を実行します。
IT/ST仕様書をPhase 3/4設計書に基づいて作成した後、NickQ-devに委譲します。
```

##### 1-2. 仕様書確認と計画作成

##### 1-2.0. 開発引継ぎマニフェストの確認

**重要**: Phase 3/4 の承認済み成果物をそのまま登録する。独自に統合仕様書を作成してはならない。

```bash
# マニフェストの確認
cat "プロジェクト/phase3-基本設計/3_承認済み成果物/development-handoff.json"
cat "プロジェクト/phase4-詳細設計/3_承認済み成果物/development-handoff.json"
```

マニフェストに記載された全ファイルが承認済み成果物フォルダに存在することを確認する。

##### 1-2.1. Gate 2.5: 仕様書確認ゲート

> **Gate 2.5**: `node .claude/scripts/gate2-5-spec-registration.js` — PASSED でなければ開発を開始してはならない。マニフェストの全ファイルが承認済み成果物フォルダに存在することを検証する。

### Step 2｜仕様駆動開発計画

> 仕様駆動開発自体は NickQ-dev に委任。詳細は NickQ-dev SKILL.md Step 2 参照。

仕様駆動サイクル（DESIGN → IMPLEMENT → TEST → VERIFY）を3層（BE → API → FE）で実行する。
計画段階では、テスト対象の洗い出し、テスト層の割り当て、テストデータ設計の方針を策定する。

### Step 3｜結合テスト仕様書作成（★NickQ-system担当 — v17追加、v18: 2ステップ化）

> **担当エージェント**: `test-writer`（NickQ-system側）
> **成果物格納先**: `phase5-開発テスト/3_Work in progress/2_結合テスト/`
> **詳細**: `test-specification/SKILL.md` Step 3 参照
> **設計原則**: Phase 3/4 設計書（あるべき姿）に基づいて作成する。実装の有無に依存しない。
> **v18変更**: パターン洗い出し（3-A）→ パターンレビュー → 具体化（3-B）→ 具体性レビュー の2段階方式に変更。

#### 3-0. フォルダ作成

```bash
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/2_結合テスト/結合テストデータ"
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/2_結合テスト/evidence"
```

#### 3-1. 入力

| 入力 | 参照先 |
|------|--------|
| API仕様書 | `phase4-詳細設計/3_承認済み成果物/` |
| DB設計書 | `phase4-詳細設計/3_承認済み成果物/` |
| 画面仕様書 | `phase3-基本設計/3_承認済み成果物/` |
| テスト基本設計書 | `phase3-基本設計/3_承認済み成果物/` |
| テスト観点カタログ | `test-specification/catalogs/test-perspectives-catalog.md` |

#### 3-A. テストパターン洗い出し（★v18追加）

> **目的**: 「何をテストするか」を網羅的に抽出する。
> **テンプレート**: `test-specification/templates/it-test-patterns.md`

1. `test-writer` が設計書を読み込み、4ステップ（要素分解→型に嵌める→境界値→禁止事項）でパターン抽出
2. CRUDマトリクス、インターフェースマトリクス、データフロー、権限パターンを網羅的に洗い出し
3. カタログカバレッジ確認（必須カテゴリが全て走査されたことを確認）

- **成果物**: ITテストパターン一覧表.md → `2_結合テスト/` に格納

#### 3-A-R. パターンレビュー

`test-reviewer`（NickQ-system側）が**網羅性のみ**をレビュー。
`test-specification/SKILL.md` Step 3-A のパターンレビュー観点（P-1〜P-8）で実施。

> **FAIL時**: `test-writer` がパターンを追加 → `test-reviewer` が再レビュー。最大3回。
> **PASSしてから Step 3-B に進む**。

#### 3-B. テストケース具体化

> **入力**: パターンレビューPASS済みのITテストパターン一覧表
> **テンプレート**: `test-specification/templates/it-spec.md`

1. `test-writer` がパターン一覧表の全パターンを具体的なテストケースに展開
2. CUD操作の必須検証手順、前提条件、DB期待値を具体値で記述
3. テストデータを設計

- **成果物**: 結合テスト計画書.md、結合テスト仕様書.md、結合テストデータ/ → `2_結合テスト/` に格納

#### 3-B-R. 具体性レビュー

`test-reviewer`（NickQ-system側）が**具体性と客観性**をレビュー。
`test-specification/SKILL.md` Step 5-B の具体性レビュー観点（2-1〜2-7, 3-1〜3-6, 4-1〜4-2）で実施。

> **Gate 4**: `node .claude/scripts/gate4-review.js <review-file-path>` — PASSED でなければ次ステップに進まない。

**FAIL時の修正フロー（Step 5 呼出前に完結させること）**:
1. `test-reviewer` がフィードバック内容をレビュー報告書に記載
2. `test-writer` が指摘に基づき仕様書を修正
3. `test-reviewer` が再レビュー
4. 最大3回のループ。3回FAILの場合はユーザーにエスカレーション
5. PASS確定後に Step 4 へ進行

- **出力**: ITテストパターン一覧表、結合テスト計画書、結合テスト仕様書、結合テストデータ/

### Step 4｜システムテスト仕様書作成（★NickQ-system担当 — v17追加、v18: 2ステップ化）

> **担当エージェント**: `test-writer`（NickQ-system側）
> **成果物格納先**: `phase5-開発テスト/3_Work in progress/3_システムテスト/`
> **詳細**: `test-specification/SKILL.md` Step 4 参照
> **設計原則**: Phase 3/4 設計書（あるべき姿）に基づいて作成する。実装の有無に依存しない。
> **v18変更**: パターン洗い出し（4-A）→ パターンレビュー → 具体化（4-B）→ 具体性レビュー の2段階方式に変更。

#### 4-0. フォルダ作成

```bash
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/3_システムテスト/システムテストデータ"
mkdir -p "プロジェクト/phase5-開発テスト/3_Work in progress/3_システムテスト/evidence/mandatory-screenshots"
```

#### 4-A. テストパターン洗い出し（★v18追加）

> **目的**: 「何をテストするか」を業務フローベースで網羅的に抽出する。
> **テンプレート**: `test-specification/templates/st-test-patterns.md`

1. `test-writer` が設計書を読み込み、4ステップ（要素分解→型に嵌める→境界値→禁止事項）でパターン抽出
2. E2Eシナリオ（正常系+準正常系）、デシジョンテーブル、権限・ロール別、状態遷移、運用・非機能、破壊テストを網羅的に洗い出し
3. カタログカバレッジ確認（全機能共通カテゴリが走査されたことを確認）

- **成果物**: STテストパターン一覧表.md → `3_システムテスト/` に格納

#### 4-A-R. パターンレビュー

`test-reviewer`（NickQ-system側）が**網羅性のみ**をレビュー。
`test-specification/SKILL.md` Step 4-A のパターンレビュー観点（P-1〜P-10）で実施。

> **FAIL時**: `test-writer` がパターンを追加 → `test-reviewer` が再レビュー。最大3回。
> **PASSしてから Step 4-B に進む**。

#### 4-B. テストケース具体化

> **入力**: パターンレビューPASS済みのSTテストパターン一覧表
> **テンプレート**: `test-specification/templates/st-spec.md`

1. `test-writer` がパターン一覧表の全パターンを具体的なテストケースに展開
2. 各シナリオに具体的なテストデータ（名前、金額、日付等）を定義
3. 検証強度レベル割り当て、必須スクリーンショット定義

- **成果物**: システムテスト計画書.md、システムテスト仕様書.md、システムテストデータ/ → `3_システムテスト/` に格納

> データ移行ありの場合、システムテストは**移行データ**を使用する。

#### 4-B-R. 具体性レビュー

`test-reviewer`（NickQ-system側）が**具体性と客観性**をレビュー。
`test-specification/SKILL.md` Step 5-B の具体性レビュー観点（2-1〜2-7, 3-1〜3-6, 4-1〜4-2）で実施。

> **Gate 4**: `node .claude/scripts/gate4-review.js <review-file-path>` — PASSED でなければ次ステップに進まない。

**FAIL時の修正フロー（Step 5 呼出前に完結させること）**:
1. `test-reviewer` がフィードバック内容をレビュー報告書に記載
2. `test-writer` が指摘に基づき仕様書を修正
3. `test-reviewer` が再レビュー
4. 最大3回のループ。3回FAILの場合はユーザーにエスカレーション
5. PASS確定後に Step 5（NickQ-dev呼出し）へ進行

- **出力**: STテストパターン一覧表、システムテスト計画書、システムテスト仕様書

### Step 5｜NickQ-dev タスク指示書作成・呼び出し

##### 5-1. タスク指示書作成

```bash
mkdir -p .task-handoff

# テンプレートをコピーして編集
cp .claude/templates/external-framework/task-instruction-development.md .task-handoff/Task-DEV-001.md
```

##### 5-1.3. プロトタイプ・成果物の事前コピー確認

> **重要**: `invoke-external-framework.js` の Step 6.6 で自動コピーされるが、事前確認を推奨。

以下を確認すること：
1. Phase 3/4 の `3_承認済み成果物/` フォルダが存在する
2. `development-handoff.json` が生成・承認済み（Gate 6 で必須化）
3. プロトタイプフォルダ（`3_承認済み成果物/プロトタイプ/`）が存在する（プロトタイプありの場合）
4. **IT/ST仕様書がStep 3〜4で作成・レビュー済みであること**（v17追加）

```bash
# マニフェストが未生成の場合、先に生成・承認する
node .claude/scripts/generate-handoff-manifest.js 3
node .claude/scripts/generate-handoff-manifest.js 3 --approve
node .claude/scripts/generate-handoff-manifest.js 4
node .claude/scripts/generate-handoff-manifest.js 4 --approve
```

> invoke-external-framework.js は実行時に以下を自動実行する:
> - マニフェスト記載ファイルを NickQ-dev の `projects/{slug}/specs/phase3/`, `specs/phase4/` にコピー
> - プロトタイプを `specs/phase3/prototype/` にコピー
> - `spec-summary.json`（仕様ID集計）を生成・配置
> - **IT/ST仕様書を NickQ-dev の `integration-tests/`, `system-tests/` にコピー**（v17追加）

##### 5-1.5. 外部FW連携開始

```bash
# Gate 3 の書き込み許可用に連携を記録
node .claude/scripts/external-fw-start.js Task-DEV-001 NickQ-dev "PJXXX_プロジェクト名/phase5-開発テスト/3_Work in progress/"
```

##### 5-2. 外部フレームワーク呼び出し

```bash
node .claude/scripts/invoke-external-framework.js \
  --framework NickQ-dev \
  --task .task-handoff/Task-DEV-001.md
```

##### 5-3. 結果検証

`.task-results/Task-DEV-001.json` を確認：

| チェック項目 | 条件 |
|-------------|------|
| ステータス | `status === 'completed'` |
| テスト結果 | `testsPassed > 0 && testsFailed === 0` |
| エラー | `errors.length === 0` |

**失敗時**: エラー内容を確認し、再実行またはユーザーに報告して対応を相談

##### 5-4. 成果物取り込み（v18: 自動コピー対応）

```bash
# 開発証跡の検証 + 成果物自動コピー
node .claude/scripts/external-fw-complete.js Task-DEV-001
```

> **v18**: `external-fw-complete.js` は検証成功後、NickQ-dev の成果物を WIP ディレクトリに自動コピーする。
> `invoke-external-framework.js` が state に記録した `frameworkProjectPath` をコピー元パスとして使用する。
> 自動コピーが不要な場合は `--no-copy` オプションを指定する:
> ```bash
> node .claude/scripts/external-fw-complete.js Task-DEV-001 --no-copy
> ```

**NickQ-dev → NickQ-system 成果物マッピング:**

| NickQ-dev 出力先 | NickQ-system 格納先 | 内容 |
|-----------------|-------------------|------|
| `src/` | `1_開発/納品物/` | ソースコード一式 |
| `integration-tests/` | `2_結合テスト/` | 結合テスト結果報告書・evidence |
| `system-tests/` | `3_システムテスト/` | システムテスト結果報告書・evidence・mandatory-screenshots |
| `evidence/` | `evidence/` | tool-usage-log.json, spec-verification.json |
| `reviews/` | `reviews/` | code-review-result.md, security-review-result.md, test-review-result.md |
| `.test-quality-metrics.json` | `1_開発/` | 品質メトリクス |
| `.gates/` | `.gates/` | NickQ-dev Gate 5-1〜5-8 結果（Gate 5 クロスチェック用） |
| `bug-ledger.md` | `bug-ledger.md` | バグ台帳 |
| `coverage/` | `1_開発/coverage/` | カバレッジレポート |

<details>
<summary>手動コピーが必要な場合（参考）</summary>

> 旧バージョンの state（`frameworkProjectPath` なし）や `--no-copy` 使用時は手動コピーが必要。

```bash
# NickQ-dev のプロジェクトパス（invoke-external-framework.js の出力で確認）
NICKQ_DEV_PROJECT="[NickQ-devパス]/projects/[slug]"
WIP="PJXXX_プロジェクト名/phase5-開発テスト/3_Work in progress"

# 開発成果物
cp -r "$NICKQ_DEV_PROJECT/src/"* "$WIP/1_開発/納品物/"

# 結合テスト成果物
cp -r "$NICKQ_DEV_PROJECT/integration-tests/"* "$WIP/2_結合テスト/"

# システムテスト成果物（mandatory-screenshots 含む）
cp -r "$NICKQ_DEV_PROJECT/system-tests/"* "$WIP/3_システムテスト/"

# テスト実行証跡（Gate 5 が検証する）
cp -r "$NICKQ_DEV_PROJECT/evidence/" "$WIP/evidence/"

# レビュー結果
cp -r "$NICKQ_DEV_PROJECT/reviews/" "$WIP/reviews/"

# 品質メトリクス
cp "$NICKQ_DEV_PROJECT/.test-quality-metrics.json" "$WIP/1_開発/"

# NickQ-dev ゲート結果（Gate 5 クロスチェック用）
cp -r "$NICKQ_DEV_PROJECT/.gates/" "$WIP/.gates/"
```

</details>

### （旧Step 2〜3 は Step 1-2 / Step 2 / Step 5 に統合済み — v17リナンバリング）

#### ヘルプリンク実装ノート

フロントエンドにヘッダー「ヘルプ」リンクを実装する場合：

| 項目 | 内容 |
|------|------|
| 環境変数 | `VITE_DOCS_URL`（Vite用プレフィックス付き。`.env` に設定） |
| 未設定時 | ヘルプリンクを非表示（フォールバック） |
| リンク先 | `apps/docs/` の VitePress サイト（Azure Static Web Apps） |

```tsx
// 実装例（React）
const docsUrl = import.meta.env.VITE_DOCS_URL
// docsUrl が未設定の場合はヘルプリンクを非表示にする
{docsUrl && <a href={docsUrl} target="_blank" rel="noopener noreferrer">ヘルプ</a>}
```

> **注意**: `.env` に `VITE_DOCS_URL=https://{docs-site}.azurestaticapps.net` を設定。未設定時はリンク自体を描画しない。

### Step 6｜コードレビュー

#### 4-1. コードレビュー実施

- code-reviewer: コード全体のレビュー
- frontend-reviewer: UI/UXレビュー（フロントエンドがある場合）

#### 4-2. 開発品質ゲート

- [ ] 全機能実装完了
- [ ] 全ユニットテストPASS
- [ ] code-reviewer PASS
- [ ] frontend-reviewer PASS（FEあり時）
- [ ] セキュリティチェック完了

- **出力**: コードレビュー結果

### Step 7｜データ移行開発（データ移行ありの場合）

> **条件**: Phase 4でデータ移行設計を実施している場合のみ
> **前提**: 本番相当データまたはユーザー入力データを取得済み

#### 5-1. Phase 4設計書の確認と移行パターンの特定

`phase4-詳細設計/3_承認済み成果物/` から以下を確認：
- 17_移行対象データ一覧.md（必須）
- 21_データ移行手順書.md（必須）

**パターンA（データ変換）の場合:**
- 18_データマッピング表.md
- 20_移行プログラム設計書.md

**パターンB（直接入力）の場合:**
- データ入力テンプレート.xlsx
- 19_取り込み設計書.md

#### 5-2a. パターンA: 移行プログラムの実装

> Phase 4の移行プログラム設計書に基づいて実装する

```
移行プログラム/
├── README.md                    # 実行手順、前提条件
├── extract/                     # 抽出スクリプト
├── transform/                   # 変換スクリプト
├── load/                        # 投入スクリプト（SQL）
│   ├── 01_master.sql           # マスタデータ
│   ├── 02_transaction.sql      # トランザクションデータ
│   └── ...
├── verify/                      # 検証スクリプト
└── rollback/                    # ロールバックスクリプト
```

#### 5-2b. パターンB: データ取り込み機能の実装

> Phase 4の取り込み設計書に基づいて実装する

```
データ取り込み/
├── README.md                    # 実行手順、前提条件
├── templates/                   # 入力テンプレート（Phase 4から配布）
│   └── データ入力テンプレート.xlsx
├── import/                      # 取り込みスクリプト
│   ├── import_users.py         # ユーザー取り込み
│   ├── import_products.py      # 商品取り込み
│   └── ...
├── validate/                    # 入力チェックスクリプト
└── error_report/                # エラーレポート出力先
```

**取り込み機能の実装内容:**
- Excel/CSVの読み込み
- 入力チェック（必須、型、FK整合性等）
- エラーレポート生成
- DB投入（トランザクション管理）

#### 5-3. 移行プログラム/取り込み機能のテスト

**パターンA（データ変換）:**
1. **抽出テスト**: 旧データが正しく読み込めるか
2. **変換テスト**: マッピングルールが正しく適用されるか
3. **投入テスト**: 新DBに正しくINSERTされるか
4. **検証テスト**: 件数、金額等が一致するか

**パターンB（直接入力）:**
1. **テンプレート検証**: 入力規則が正しく機能するか
2. **取り込みテスト**: 正常データが正しく取り込めるか
3. **エラーテスト**: 不正データでエラーが検出されるか
4. **エラーレポート確認**: エラー内容がわかりやすいか

#### 5-4. 移行データの生成

**パターンA:**
移行プログラムで本番相当データを変換し、**移行データ**を生成

**パターンB:**
ユーザーが入力したテンプレートを取り込み、**移行データ**を生成

```
移行データ/
├── README.md                    # データ説明、生成日時、検証結果
├── master/                      # マスターデータSQL
├── transaction/                 # トランザクションSQL
└── verify_result.md             # 検証結果レポート
```

> **重要**: この移行データは**システムテストで使用**する。テスト用に別途作成したデータではなく、実際の移行プロセスで生成されたデータを使うこと。

- **出力**: 移行プログラム/（パターンA）、データ取り込み/（パターンB）、移行データ/

### Step 7.5｜外部IFテスト方針（外部連携がある場合）

> **条件**: Phase 2 で外部連携（IF要求）が存在する場合に実施

#### テスト段階別の外部IF扱い

| テスト段階 | 外部IFの扱い | 手法 |
|-----------|-------------|------|
| ユニットテスト | **モック使用** | アダプタインターフェースのモック実装で分離 |
| 結合テスト（ITa） | **モック使用** | 外部IFアダプタをモックし、自システム内の結合を検証 |
| 結合テスト（ITb） | **Sandbox/テスト環境** | 相手のテスト環境がある場合は実環境接続。ない場合はモック継続 |
| システムテスト | **可能な限り実環境** | Sandbox接続を優先。不可の場合はモック＋手動検証 |

#### 外部IF確認シートの回答を参照

Phase 2 の外部IF確認シート回答のセクションG（テスト環境）に基づき、連携先ごとの方針を確定する：

| 連携先 | テスト環境有無 | ITbでの方針 | STでの方針 |
|--------|:---:|---------|---------|
| | あり/なし | Sandbox接続/モック | Sandbox接続/モック＋手動検証 |

### （旧Step 6: 結合テスト準備 → Step 3 に移動済み — v17リナンバリング）

### Step 8｜結合テスト実行

> NickQ-dev に委任。詳細は NickQ-dev SKILL.md Step 5 参照。

| タスク | エージェント |
|--------|------------|
| テスト実行（ITa → ITb） | `test-executor` |
| 不具合修正 | `bug-fixer` → `test-executor`（再テスト） |

- **出力**: 結合テスト結果報告書、バグ一覧

### （旧Step 8: システムテスト準備 → Step 4 に移動済み — v17リナンバリング）

### Step 9｜システムテスト実行

> NickQ-dev に委任。詳細は NickQ-dev SKILL.md Step 6 参照。
> **画面テスト**: Playwright MCP 必須（`browser_navigate`, `browser_click`, `browser_type`, `browser_take_screenshot` 等を使用）
> **スクリーンショット保存先**: `browser_take_screenshot` の `filename` にはプロジェクトルートからの相対パスを必ず指定すること。ファイル名のみや省略はワークスペースルート直下に散乱する原因となるため禁止。
> 例: `filename="{プロジェクト}/phase5-開発テスト/3_Work in progress/3_システムテスト/evidence/mandatory-screenshots/root.png"`

| タスク | エージェント |
|--------|------------|
| テスト実行（機能 → 非機能） | `test-executor` |
| 回帰テスト | `test-executor` |
| 不具合修正 | `bug-fixer` → `test-executor`（再テスト） |

- **出力**: システムテスト結果報告書、バグ一覧

### Step 10｜最終品質確認

#### 10-1. テスト結果サマリー作成

| 項目 | 内容 |
|------|------|
| ユニットテスト | 件数、PASS率、カバレッジ |
| 結合テスト | 件数、PASS率、残課題 |
| システムテスト | 件数、PASS率、残課題 |

#### 10-2. 品質ゲート

- [ ] 全ユニットテストPASS
- [ ] 結合テストPASS率 100%（Critical/Major欠陥0件）
- [ ] システムテストPASS率 100%（Critical/Major欠陥0件）
- [ ] パフォーマンス基準達成
- [ ] セキュリティチェック完了

- **出力**: テスト結果サマリー、品質レポート

### Step 11｜品質ゲート検証・ユーザーレビュー

> **重要**: Phase 5も他のフェーズと同様にユーザー承認が必要。
> 品質ゲート通過後、テスト結果をユーザーに提示して承認を得ること。

> **Gate 5**: `node .claude/scripts/gate5-quality.js <project-path>` — PASSED でなければユーザーレビューに進まない。

#### 11-1. 成果物の整理

**開発・テスト成果物:**
- 開発されたシステム一式
- ユニットテスト結果
- 結合テスト計画書
- 結合テスト仕様書
- 結合テストデータ/
- 結合テスト結果報告書
- システムテスト計画書
- システムテスト仕様書
- システムテストデータ/
- システムテスト結果報告書
- テスト結果サマリー
- API仕様（実装ベース）
- 残課題一覧（あれば）

#### 11-2. 厳格品質ゲート（全項目必須）

> **全項目がチェック済みでなければPhase 5は完了できない**

**ユニットテスト:**
- [ ] 全ユニットテストPASS（100%）
- [ ] カバレッジ目標達成（ライン: 80%以上、ブランチ: 70%以上）

**コードレビュー:**
- [ ] code-reviewer PASS
- [ ] frontend-reviewer PASS（FEあり時）
- [ ] セキュリティチェック完了（重大脆弱性0件）

**結合テスト:**
- [ ] 全結合テストケース実行完了
- [ ] 結合テストPASS率 100%
- [ ] Critical不具合 = 0件
- [ ] Major不具合 = 0件
- [ ] 結合テストデータが使用されている

**システムテスト:**
- [ ] 全システムテストケース実行完了
- [ ] 機能テストPASS率 100%
- [ ] 非機能テスト基準達成（マルチテナント環境対応）
  - [ ] シングルユーザーレスポンス時間: 基準値以内
  - [ ] Lighthouse Performance Score: 70以上
  - [ ] npm audit: Critical/High脆弱性0件
  - [ ] 認証・認可テスト: 全項目PASS
- [ ] Critical不具合 = 0件
- [ ] Major不具合 = 0件
- [ ] **移行データ（移行プログラムで変換されたデータ）が使用されている**（移行ありの場合）
- [ ] 画面テストはPlaywright MCPで実行済み

**データ移行:**（データ移行ありの場合）
- [ ] 移行プログラム開発完了
- [ ] 本番相当データでの移行テスト完了
- [ ] 移行検証（件数チェック、サンプルチェック）PASS

**回帰テスト:**
- [ ] 不具合修正後の回帰テスト完了
- [ ] 先祖返りなし

**エビデンス:**
- [ ] 全テストのエビデンス（スクリーンショット/ログ）が保存されている
- [ ] テスト結果サマリーが作成されている

#### 11-3. 品質ゲート不通過時の対応

品質ゲートを通過しない場合、以下のサイクルを繰り返す：

```
不具合修正
    ↓
回帰テスト実行
    ↓
品質ゲート再確認
    ↓
全項目PASS → フェーズ完了へ
いずれかFAIL → 不具合修正に戻る
```

- **出力**: 品質ゲート検証結果

> **Gate 4**: `node .claude/scripts/gate4-review.js <review-file-path>` — PASSED でなければユーザー確認に進まない。

#### 11-4. ユーザーレビュー・承認

> **重要**: Phase 5も他のフェーズと同様にユーザー承認が必要。

**ユーザーに提示する内容**:

```markdown
## Phase 5 テスト結果報告

### テスト結果サマリー
| テスト種別 | 件数 | PASS | FAIL | PASS率 |
|-----------|------|------|------|--------|
| ユニットテスト | XX件 | XX件 | 0件 | 100% |
| 結合テスト | XX件 | XX件 | 0件 | 100% |
| システムテスト | XX件 | XX件 | 0件 | 100% |

### 品質ゲート結果
| 項目 | 結果 |
|------|:----:|
| Critical不具合 | 0件 ✓ |
| Major不具合 | 0件 ✓ |
| セキュリティチェック | PASS ✓ |
| パフォーマンス基準 | PASS ✓ |

### 外部IF UAT方針の確認（外部連携がある場合）

Phase 6（UAT）では業務シナリオの中で外部連携も含めたテストを行います。
連携先ごとに、UAT時の接続方針をご確認ください。

| 連携先 | Phase 5テスト結果 | UAT接続方針 |
|--------|:---:|---------|
| ○○システム | Sandbox接続で検証済み | (A) Sandbox継続 / (B) 本番接続 |

**(A) Sandbox継続**: Phase 5と同じテスト環境に接続します。データは本番と異なる場合があります。
**(B) 本番接続**: 本番環境のAPIに接続します。以下の準備が必要です：
- 本番用クレデンシャルの取得
- IP許可/VPN設定
- 連携先への事前連絡

> ※ 外部連携がない場合、本セクションは省略されます。

### 確認依頼
上記テスト結果をご確認いただき、Phase 5完了の承認をお願いいたします。
外部連携がある場合は、UAT接続方針もあわせてご回答ください。
承認後、Phase 6（UAT）に進みます。
```

**承認待ち**:
- ユーザーから「承認します」「OKです」「次フェーズに進んでください」等の明示的な承認を得ること
- 「お任せ」「良さそう」「後で確認します」は承認とみなさない

- **出力**: ユーザー承認

> **Gate 6**: `node .claude/scripts/gate6-phase-complete.js 5` — PASSED 後にフォルダリネームを実行。

### Step 12｜フェーズ完了

> **前提**: Step 11の品質ゲート全項目PASS + ユーザー承認済み
> **注意**: デプロイ・データ移行は **Phase 6（UAT）** で実施する

#### 12-1. フェーズ完了確認

- [ ] 品質ゲート全項目PASS（Step 11完了）
- [ ] ユーザー承認取得済み（Step 11-4完了）

#### 12-2. フェーズ完了処理

**ユーザー承認取得後、以下を実行:**

1. `3_Work in progress/` → `3_承認済み成果物/` にリネーム
2. 意思決定記録に「品質ゲート通過・ユーザー承認によるPhase 5完了」を記録
3. PROJECT_STATUS.mdを更新

```bash
mv "プロジェクト/phase5-開発テスト/3_Work in progress" "プロジェクト/phase5-開発テスト/3_承認済み成果物"
```

#### 12-3. Phase 6への引き継ぎ

Phase 6（UAT）で以下を実施する：
- デモ環境へのシステムデプロイ
- 移行データの投入
- UAT実施

> **参照**: `.claude/skills/phase/phase6-uat-guide/SKILL.md`

- **出力**: フェーズ5完了

---

**フェーズ5成果物**
- 本番相当システム一式
- ユニットテスト結果
- 結合テスト計画書
- 結合テスト仕様書
- 結合テスト結果報告書
- システムテスト計画書
- システムテスト仕様書
- システムテスト結果報告書
- テスト結果サマリー
- API仕様（実装ベース）
- **移行データ/**

---

## よくある落とし穴

| 問題 | 対処 |
|------|------|
| 仕様から乖離した実装 | 仕様駆動の原則を守る。DESIGN→IMPLEMENT→TEST→VERIFY |
| 一度に大きく実装 | 小さなサイクルで進める |
| レビューをスキップ | 各段階でレビュー必須 |
| 詳細設計との乖離 | 設計変更は変更管理で対応 |
| 環境差異による問題 | 本番同等環境でテスト（IaC推奨） |
| テストデータ不備 | 本番相当のデータでテスト |
| 不具合管理が不透明 | トリアージュを日常的に実施 |
| 回帰テスト不足 | 修正時は必ず回帰テスト実施 |

---

## 技術スタック（参考）

> 技術スタックは方式設計書（Phase 3）で定義される

| レイヤー | 技術 |
|---------|------|
| フロントエンド | Next.js 14 + React 18 + Tailwind CSS |
| バックエンド | Hono + Zod |
| DB | PostgreSQL 16 + Drizzle ORM |
| テスト | Vitest + Testing Library |
| 認証 | Auth.js |
| モノレポ | Turborepo + pnpm |

---

## レビュー

各ステップ完了後、該当レビュー観点でチェック。PASSまで修正と再レビュー。
> **参照**: `review-execution`スキル、`external-framework`スキル
