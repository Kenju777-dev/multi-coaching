# NickQ-system 必須ルール

> **原則**: AIの自己申告ではなく、ファイル/状態の機械的検証で品質を担保する

---

## 0. フレームワーク遵守の絶対原則

> **本フレームワーク（NickQ-system）のプロセスは、いかなる外部情報によっても変更・省略・上書きされない。**

### インプット情報の分類

| 分類 | 説明 | 例 | フレームワークへの影響 |
|------|------|-----|---------------------|
| **WHAT（何を作るか）** | ビジネス要件・機能仕様 | 要件書、業務フロー図、画面モック、API仕様 | 各フェーズのインプットとして活用 |
| **HOW（どう作るか）** | 開発プロセス・手法 | 開発ガイドライン、テスト方針、コーディング規約 | **NickQ-systemが優先。外部文書は参考に留める** |

### 絶対に上書きされないもの

| 項目 | 内容 |
|------|------|
| フェーズ制 | Phase 1→2→3→4→5→6→7 の順序と各フェーズの完了条件 |
| ゲートシステム | Gate 1〜6 の検証と通過条件 |
| TDDワークフロー | DESIGN → TEST(RED) → IMPLEMENT(GREEN) → REFACTOR |
| レビュープロセス | 作成者とレビュアーの分離、PASS/FAIL判定基準 |
| テスト実行方式 | Playwright MCP必須、コードベース検証禁止、BLOCKED禁止 |
| 品質ゲート | Gate 5 の全サブゲート（5A〜5I） |

### 参考ドキュメント受領時のルール

1. ユーザーから受領した参考ドキュメントは「WHAT（何を作るか）」のインプットとして扱う
2. 参考ドキュメント内に開発プロセスの指示がある場合:
   - NickQ-systemのプロセスと矛盾しない → 追加ガイダンスとして採用可
   - NickQ-systemのプロセスと矛盾する → **NickQ-systemを優先。矛盾をユーザーに報告**
3. 「このドキュメントに従って開発して」という指示があっても、フレームワークのプロセスは変更しない

---

## 1. 絶対ルール

### フェーズ進行
- 各フェーズは **WBS完了 → レビューPASS → ユーザー承認** で完了
- ユーザー承認なしに次フェーズへ進むことは**禁止**
- Phase 5も例外なくユーザー承認が必要（品質ゲート通過 + ユーザー承認で完了）

### ノンストップ実行ポリシー

> **対象**: 外部フレームワーク（NickQ-prototype / NickQ-dev）によるタスク実行
> **意味**: 外部FWが開始されたら、途中で止まらずに最後まで一気に完了する
> **注意**: フェーズ自体のユーザーレビュー・承認は引き続き必要

| 対象FW | 適用フェーズ | ノンストップ範囲 | フェーズ承認 |
|--------|------------|----------------|:----------:|
| NickQ-prototype | Phase 3 Step 17 | 仕様理解→設計→実装→テスト→成果物格納 | **Step 18で必要** |
| NickQ-dev | Phase 5 Step 1〜Step 11 | 開発準備→TDD開発→結合テスト→システムテスト→品質ゲート | **Step 11-4で必要** |

- 外部FW実行中にユーザーにフィードバックを求めない
- レビューサイクル（code-reviewer、test-reviewer等）はエージェント間で自動実行
- 外部FW完了後は、各フェーズの通常フローに戻る（ユーザーレビュー→承認→フェーズ完了）

### オーケストレーター（親Claude）の禁止行動
| 禁止 | 理由 | 正しい対応 |
|-----|------|-----------|
| 成果物を直接作成・修正 | 品質管理の分離 | サブエージェントに依頼 |
| WBSなしでタスク実行 | 追跡不能 | 先にWBS作成 |
| Phase 5でThe Mesh未使用 | TDD違反 | mesh CLIを使用 |

### 承認の定義
- **承認とみなす**: 「承認します」「OKです」「次フェーズに進んでください」
- **承認とみなさない**: 「お任せ」「良さそう」「後で確認します」

### BLOCKEDテスト禁止ルール

> **原則**: BLOCKEDテストが1件でもある状態で、テストフェーズの完了を認めない。

| 項目 | 内容 |
|------|------|
| BLOCKEDの扱い | 「未実施」であり、「PASS」でも「SKIP」でもない |
| 原因解消の責任 | テスト実行タスクの一部（テスト実行者の責務） |

**BLOCKED解消フロー**:
1. BLOCKEDの原因を特定する
2. テスト環境の問題 → 環境を修正してテストを実行する（テスト実行者の責務）
3. 実装の問題 → バグとして起票し、修正後にテストを再実行する
4. 解消不可能（外部依存等）→ ユーザーにエスカレーション（AI独断スキップ**禁止**）

**禁止事項**:
- 「環境が起動できない」をBLOCKED理由として受け入れること → 環境構築はテスト実行者の責務
- BLOCKEDを記録して次のテストフェーズに進むこと
- BLOCKEDテストを「別のテストで代替検証済み」として省略すること

### コードベース検証禁止ルール

> **原則**: 結合テスト（ITa/ITb）およびシステムテストにおいて、「コードを読んで正しいと判断した」をPASS根拠として認めない。

**PASS根拠として認められるもの**:
- HTTPリクエスト/レスポンスのログ（実際に送信・受信したもの）
- テストフレームワーク（Vitest, pytest等）の実行結果
- Playwright MCP によるブラウザ操作の証跡
- DBクエリの実行結果

**PASS根拠として認められないもの**:
- 「コードレビューの結果、正しく実装されていると判断」
- 「ソースコードを確認し、期待通りの動作をすると推定」
- 「単体テストが通っているため、結合も正しいと推定」

### 原則2: 照合型レビュー（v14: 照合型改革）

> **レビューは「入力A（あるべき姿）と入力B（実際の姿）を照らし合わせて齟齬を見つける比較タスク」として実施する。**

- チェックリスト（✓/✗）や数値質問（何件？）ではなく、2つの文書の照合で齟齬を検出する
- レビュワーは「全体的に問題なし」「概ね一致」という表現を**禁止**
- 齟齬があれば FAIL → 修正 → 再照合。齟齬0件で PASS

### 原則3: 独立検証（二重チェック設計）

> **NickQ-systemのゲート・レビューは、NickQ-devの結果を信頼しない。**

- NickQ-dev（Gate 5-1〜5-8）の結果を参照してPASS判定することは禁止
- NickQ-system（Gate 5A〜5I）は成果物を**直接検証**する
- code-reviewer / test-reviewer のレビュー結果を「既にPASSしている」として省略禁止

### 原則4: 存在≠正しさ

> **「ファイルが存在する」ことは「内容が正しい」ことを意味しない。**

- 「テストファイルが存在する」≠「テストが正しく動作する」
- 「スクリーンショットが存在する」≠「正しい画面を撮影した」
- 「レビュー報告書が存在する」≠「レビューが適切に実施された」
- ゲートチェックは存在確認に加え、内容の妥当性検証を含む

### 原則5: 仕様ID完全性

> **仕様書に定義された全ID（SCR-/API-/TBL-）が実装・テストに反映されていること。**

- Phase 3/4 完了時に `development-handoff.json` の `specSummary` で仕様ID件数を記録
- Phase 5 完了時に Gate 5I（仕様カバレッジ率）で機械的に検証
- カバレッジ率80%未満で FAIL

### 原則6: 未実装 = BLOCKED

> **仕様書に定義されている機能が未実装であること自体がバグである。**

- テスト対象機能が未実装の場合、テスト結果は「BLOCKED」に分類する
- 「未実装のためテスト不要」「未実装のためSKIP」は**禁止**
- BLOCKED発生時はバグ起票（BUG-xx-xxx）し、修正後にテスト再実行
- BLOCKED件数が1件以上ある状態でテストフェーズの完了を認めない

---

## 2. ゲートシステム

```
フェーズ開始 → タスク実行 → 成果物作成 → レビュー → テスト環境 → 品質ゲート → フェーズ完了
     ↓            ↓            ↓          ↓          ↓            ↓            ↓
   Gate 1      Gate 2       Gate 3     Gate 4     Gate 4.5     Gate 5       Gate 6
                              ↑
                          Gate 2.5（Phase 5のみ：仕様書登録後）
```

### Gate 1: フェーズ開始ゲート

**実行タイミング**: フェーズ開始時（WBS作成前）

```bash
node .claude/scripts/gate1-phase-start.js <phase-number>
```

| チェック | 検証方法 |
|---------|---------|
| 前フェーズ完了 | PROJECT_STATUS.md解析 |
| 前フェーズフォルダ名が「3_承認済み成果物」 | フォルダ存在確認 |

---

### Gate 2: タスク開始ゲート

**実行タイミング**: 各タスク開始時

```bash
node .claude/scripts/gate2-task-start.js <phase-number>
```

| チェック | 検証方法 |
|---------|---------|
| WBS存在 | wbs.mdファイル存在確認 |
| WBSに「使用スキル」欄あり | 文字列パターン検索 |
| Phase 5: system-development記載 | 文字列検索 |

---

### Gate 2.5: 仕様書登録ゲート（Phase 5専用）

**実行タイミング**: Phase 5 で The Mesh に仕様書登録後、開発開始前

```bash
node .claude/scripts/gate2-5-spec-registration.js [project-path]
```

| チェック | 検証方法 |
|---------|---------|
| Phase 3/4 マニフェスト存在・承認済み | development-handoff.json 確認 |
| マニフェストの全ファイルが登録済み | .mesh/specs/ と照合 |
| 独自作成ファイルがないこと | マニフェスト外ファイルの検出 |

**マニフェスト生成（Phase 3/4 完了時）**:
```bash
node .claude/scripts/generate-handoff-manifest.js <phase-number>
node .claude/scripts/generate-handoff-manifest.js <phase-number> --approve
```

---

### Gate 3: 成果物作成ゲート（自動）

**実行タイミング**: Write/Editツール実行時（Claude Code Hooks）

**チェック内容**:

| 書き込み先 | チェック内容 | 検証方法 |
|-----------|-------------|---------|
| NickQ-system内ソースコード | The Mesh使用 | .mesh/フォルダ存在確認 |
| 外部FW出力先 | 連携開始済み | external-fw-state.json確認 |
| deliverables/ | TDD証跡検証済み | external-fw-state.json確認 |

**設定ファイル**: `.claude/settings.json`

#### 外部フレームワーク連携時のワークフロー

外部FW（NickQ-dev等）を使用する場合、以下の手順でTDD証跡を管理する：

```bash
# 1. 連携開始（外部FWパスへの書き込みを許可）
node .claude/scripts/external-fw-start.js <task-id> <framework> <output-path>

# 2. 外部FWでTDD開発を実行

# 3. 連携完了（TDD証跡を確認、deliverables/への取り込みを許可）
node .claude/scripts/external-fw-complete.js <task-id>
```

**状態管理ファイル**: `.claude/external-fw-state.json`

---

### Gate 4: レビューゲート

**実行タイミング**: レビュー完了報告時

```bash
node .claude/scripts/gate4-review.js <review-file-path>
```

| チェック | 検証方法 |
|---------|---------|
| レビュー報告書存在 | ファイル存在確認 |
| 「形式レビュー」「内容レビュー」両方記載 | 文字列パターン検索 |
| **最低文字数500** | **報告書本文が500文字以上（v4追加、v13: 200→500）** |
| **PASS/FAIL判定記載** | **「レビュー結果: PASS/FAIL」パターン必須（v4追加）** |
| **チェックリストテーブル必須** | **マークダウンテーブルが最低1つ存在（v4追加）** |
| **レビュー対象ファイル実在** | **報告書記載のファイルパスが実際に存在（v4追加）** |

---

### Gate 4.5: テスト実行前環境チェック（Phase 5専用）

**実行タイミング**: 結合テスト・システムテスト開始前

```bash
node .claude/scripts/gate4-5-test-environment.js <project-path>
```

| チェック | 検証方法 |
|---------|---------|
| バックエンドサーバー起動 | ヘルスチェックAPI応答確認 |
| フロントエンドアクセス可能 | ルートページ取得確認 |
| ログイン成功 | 認証API応答確認（**ログインエンドポイント自動検出対応**: v4追加） |
| CUD操作成功 | 最低1件のCRUD操作がAPI経由で成功 |

> **目的**: ITbが「サーバー未起動でBLOCKED」のような事態を、テスト開始前に検出して解消する。FAIL時はテスト実行を開始せず、環境構築を先に完了させる。
> **ログインエンドポイント自動検出**: ソースコードからログイン用エンドポイント（`/api/login`, `/auth/login` 等）を自動検出する（v4: S-14追加）。
> **結果ファイル出力**: Gate 4.5の結果は `<project-path>/.gate4-5-result.json` に保存される。Gate 5はこのファイルの存在とPASS状態を前提条件としてチェックする（H-24/BYPASS-09補足）。

---

### Gate 5: 品質ゲート（Phase 5専用）

**実行タイミング**: Phase 5完了判定時

```bash
node .claude/scripts/gate5-quality.js <project-path>
```

Gate 5は**Gate 5A（基本品質）**、**Gate 5B（ブラウザテスト）**、**Gate 5C（モック禁止）**、**Gate 5D（エンドポイント完全性）**、**Gate 5E（FE実装完全性）**、**Gate 5F（テスト品質メトリクス）**、**Gate 5G（テストケースID突合）**、**Gate 5H（IT実行証跡）**、**Gate 5I（仕様カバレッジ率）**のサブゲートで構成される。

> **設計意図**: Gate 5（5A〜5H）はNickQ-devのゲート（Gate 5-1〜5-8）とは**独立した検証**である。NickQ-devの結果を信頼せず、成果物を直接検証する。これは意図的な二重チェック設計であり、NickQ-devがゲートをすり抜けた場合のセーフティネットとして機能する。

| サブゲート | 検証内容（サマリー） | スクリプト |
|-----------|---------------------|-----------|
| Gate 5A | ソースコード・.mesh/存在、ビルド成功、テスト成功（件数≥1） | gate5-quality.js |
| Gate 5B | 必須SS 3枚以上（PNGヘッダー・多様性検証）、Playwright MCPコマンド証跡、リロード/破壊テストSS、BLOCKED 0件、tool-usage-log.json検証 | gate5-quality.js |
| Gate 5C | vi.mock()使用禁止（vi.fn()は許可） | gate5-quality.js |
| Gate 5D | 定義済みCUDエンドポイントがFEから参照されていること | gate5-quality.js |
| Gate 5E | FE CUD関数にAPI呼出含む、localStorage単独保存パターン不在 | gate5-quality.js |
| Gate 5F | .test-quality-metrics.json存在、blocked=0、codeReviewOnlyTests=0、報告書クロスチェック | gate5-quality.js |
| Gate 5G | テスト仕様書の全ID（IT-XXX/ST-XXX）⊆ 結果報告書のID | gate5-quality.js |
| Gate 5H | 結合テスト報告書にHTTPステータスコード、ITエビデンス実在、環境情報（WARNING） | gate5-quality.js |
| Gate 5I | spec-summary.json の全仕様ID vs ソースコード/テストの全IDを機械的突合（閾値80%） | gate5-quality.js |

> **詳細**: 各サブゲートのチェック項目詳細は `gate5-quality.js` のソースコードを参照。
> **必須SS保存先**: `evidence/mandatory-screenshots/`（root.png, login-page.png, after-login.png, after-reload-*.png, destructive-test-*.png）

---

### Gate 6: フェーズ完了ゲート

**実行タイミング**: フェーズ完了・承認時

```bash
node .claude/scripts/gate6-phase-complete.js <phase-number>
```

| チェック | 検証方法 |
|---------|---------|
| WBS全タスク完了 | WBS内ステータス解析 |
| 4_ユーザ確認フォルダに成果物コピー済み | フォルダ・ファイル存在確認 |

---

## 3. 外部フレームワーク自動判定

Phase 3（プロトタイプ）と Phase 5（開発）では、タスク開始時に外部フレームワークを使用するか従来スキルを使用するかを**自動判定**する。

### 判定スクリプト

```bash
# プロトタイプ（Phase 3）
node .claude/scripts/check-external-fw.js --type prototype

# 開発（Phase 5）
node .claude/scripts/check-external-fw.js --type development
```

**終了コード**:
- `0`: 外部フレームワークを使用
- `1`: 従来スキルにフォールバック

### 設定ファイル

`.claude/config/external-frameworks.json`:

```json
{
  "taskTypeSettings": {
    "prototype": {
      "useExternalFramework": true,    // true: 外部FW使用, false: 従来スキル
      "framework": "NickQ-prototype",
      "fallbackSkill": "prototype-framework"
    },
    "development": {
      "useExternalFramework": true,
      "framework": "NickQ-dev",
      "fallbackSkill": "system-development"
    }
  },
  "repositoryPolicy": {
    "policy": "auto"  // auto: ローカルあれば使用、なければClone
  }
}
```

### リポジトリポリシー

| ポリシー | 動作 |
|---------|------|
| `auto`（推奨） | ローカルにリポジトリがあれば使用、なければGitHubからClone |
| `always` | 毎回GitHubからPull（最新を取得） |
| `never` | ローカル必須（Clone禁止） |

### 判定フロー（自動）

```
タスク開始（Phase 3 or 5）
    ↓
check-external-fw.js 実行
    ↓
┌─ 外部FW使用（終了コード 0）
│     ↓
│   invoke-external-framework.js でタスク実行
│     ↓
│   external-fw-start.js で連携開始（状態記録）
│     ↓
│   外部FWでTDD開発
│     ↓
│   external-fw-complete.js でTDD証跡確認
│     ↓
│   deliverables/ に成果物コピー
│
└─ 従来スキル使用（終了コード 1）
      ↓
    fallbackSkill で指定されたスキルを使用
```

---

## 4. フェーズ別フロー

### Phase 1-4, 6-7（通常フェーズ）

```
Gate 1 → スキル読込 → WBS作成 → Gate 2 → タスク実行 → Gate 3
    → レビュー → Gate 4 → ユーザ確認 → 承認 → Gate 6
```

### Phase 3/4（基本設計・詳細設計）

```
Gate 1 → スキル読込 → WBS作成 → Gate 2 → タスク実行 → Gate 3
    → レビュー → Gate 4 → ユーザ確認 → 承認 → Gate 6
    → マニフェスト生成 → ユーザ確認・承認
```

### Phase 5（開発・テスト）

```
Gate 1 → スキル読込（system-development必須） → WBS作成 → Gate 2
    → 仕様書登録 → Gate 2.5 → The Mesh使用 → Gate 3（自動チェック）
    → テスト仕様策定 → Gate 4.5（環境チェック）
    → テスト実行（NickQ-devに委譲） → Gate 5（品質ゲート）
    → ユーザーレビュー → 承認 → Gate 6
```

> **注意**: NickQ-devによる開発・テスト実行（Step 1〜11）はノンストップで一気に完了する。ただしPhase 5のユーザーレビュー・承認は必須。

---

## 5. ワークスペース構造

> ワークスペース直下に「プロジェクトフォルダ」「master-specs」「patches」をフラットに配置する。
> 各プロジェクトは `PJXXX_名前/` の連番命名で、独立した Phase 1-7（または Phase 2-7）を持つ。

```
ワークスペース/
├── .claude/                   ← NickQ-system（フレームワーク）
├── master-specs/              ← 最新仕様書（Single Source of Truth）
│   ├── phase2-要件定義/
│   ├── phase3-基本設計/
│   ├── phase4-詳細設計/
│   └── spec-changelog.md
├── PJ001_初期開発/            ← 初期構築プロジェクト（Phase 0-7）
│   ├── PROJECT_STATUS.md
│   └── phase0-xxx/ 〜 phase7-xxx/
├── PJ002_機能名/              ← 機能追加プロジェクト（Phase 2-7）
│   ├── PROJECT_STATUS.md
│   └── phase2-xxx/ 〜 phase7-xxx/
├── patches/                   ← 微修正（バグ修正、文言修正等）
│   └── PATCH-XXX_概要/
└── 保守タスク管理台帳.md      ← タスク追跡（全体）
```

| フォルダ | 命名規則 | 内容 |
|---------|---------|------|
| `PJ001_初期開発/` | PJXXX_名前 | 初期構築プロジェクト（Phase 1-7） |
| `PJ002_機能名/` | PJXXX_名前 | 機能追加プロジェクト（Phase 2-7） |
| `patches/` | 固定名 | 微修正（バグ修正、文言修正等） |
| `master-specs/` | 固定名 | 最新仕様書（Single Source of Truth） |

- 各プロジェクトフォルダに PROJECT_STATUS.md を配置
- ゲートスクリプト実行時は対象プロジェクトフォルダ内で実行（CWD を PJXXX/ に設定）
- 機能追加プロジェクトは Phase 2 から開始（Phase 1 は N/A）
- 初期開発時から PJ001_ 構造を適用（後からの移行不要）

---

## 6. 保守状態

Phase 7 完了後、プロジェクトは「保守状態」に移行する。保守は「フェーズ」ではなく「状態」であり、Phase 8 は存在しない。

- 保守ガイド: `.claude/skills/task/maintenance-guide/SKILL.md`
- 保守タスク管理: `保守タスク管理台帳.md`（ワークスペース直下）
- マスター仕様書: `master-specs/`（ワークスペース直下）

| 保守タスク | 対応方法 |
|-----------|---------|
| 問い合わせ | `master-specs/` を参照して回答 |
| 微修正（バグ修正、文言修正等） | `patches/PATCH-XXX/` で対応 |
| 機能追加 | `PJXXX_機能名/` で Phase 2-7 実行 |
| 新規プロジェクト | `PJXXX_名前/` で Phase 1 から開始 |

---

## 7. スキル参照

詳細手順は各スキルを参照：

| 内容 | スキル |
|------|-------|
| フェーズ別進め方 | `.claude/skills/phase/phaseX-xxx-guide/SKILL.md` |
| タスク管理・WBS | `.claude/skills/task/task-management/SKILL.md` |
| レビュー実行 | `.claude/skills/task/review-execution/SKILL.md` |
| 成果物格納 | `.claude/skills/task/deliverable-storage/SKILL.md` |
| The Mesh（Phase 5） | `.claude/skills/task/system-development/SKILL.md` |
| テスト仕様策定 | `.claude/skills/task/test-specification/SKILL.md` |
| 外部FW連携 | `.claude/skills/task/external-framework/SKILL.md` |
| プロトタイプ | `.claude/skills/task/prototype-framework/SKILL.md` |
| 保守ガイド | `.claude/skills/task/maintenance-guide/SKILL.md` |

---

## 8. ゲート失敗時の対応

| Gate | 失敗時の対応 |
|------|-------------|
| Gate 1 | 前フェーズを完了させる |
| Gate 2 | WBSを作成/修正する |
| Gate 2.5 | マニフェストの全ファイルをThe Meshに登録する |
| Gate 3 | The Meshを使用する（`mesh init`） |
| Gate 4 | レビューを実施する |
| Gate 4.5 | テスト環境を構築する（サーバー起動、DB接続、ログイン確認） |
| Gate 5A | ビルド/テストを通す |
| Gate 5B | Playwrightで画面テストを実行し、mandatory-screenshotsにスクリーンショットを保存する。リロード検証・破壊テストの証跡を含める。報告書にPlaywright MCPコマンド名を記載する。tool-usage-log.json のspecifiedTool/actualToolを一致させる |
| Gate 5C | テストから `vi.mock()` を削除し、DI目的の `vi.fn()` のみ使用する |
| Gate 5D | バックエンドの全CUDエンドポイントをフロントエンドから呼び出す |
| Gate 5E | FE CUD関数にAPI呼び出し（fetch/axios）を実装する。localStorage単独保存を排除する |
| Gate 5F | inspector で `.test-quality-metrics.json` を生成する。BLOCKED件数・コードレビューのみテストを0にする |
| Gate 5G | テスト仕様書の全テストケースIDが結果報告書に記載され、各IDにPASS/FAIL判定が紐づくよう全テストを実行する |
| Gate 5H | 結合テスト結果報告書にHTTPステータスコードを記載する。ITエビデンスディレクトリに実行ログを保存する |
| Gate 5I | spec-summary.json を配置する（invoke-external-framework.js Step 6.6 で自動生成）。ソースコード内に仕様IDを含める（コメント等）。カバレッジ率80%以上にする |
| Gate 6 | 未完了タスクを完了させる |

---

## 9. セキュリティルール

> **参照**: `.claude/rules/security-rules.md`
