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
| 品質ゲート | Gate 5 の全サブゲート（5A〜5G） |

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
| **最低文字数200** | **報告書本文が200文字以上（v4追加）** |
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

---

### Gate 5: 品質ゲート（Phase 5専用）

**実行タイミング**: Phase 5完了判定時

```bash
node .claude/scripts/gate5-quality.js <project-path>
```

Gate 5は**Gate 5A（基本品質）**、**Gate 5B（ブラウザテスト）**、**Gate 5C（モック禁止）**、**Gate 5D（エンドポイント完全性）**、**Gate 5E（FE実装完全性）**、**Gate 5F（テスト品質メトリクス）**、**Gate 5G（テストケースID突合）**、**Gate 5H（IT実行証跡）**のサブゲートで構成される。

#### Gate 5A: 基本品質チェック

| チェック | 検証方法 |
|---------|---------|
| ソースコード存在 | src/配下ファイル確認 |
| .mesh/フォルダ存在 | フォルダ確認（The Mesh使用証跡） |
| ビルド成功 | `npm run build` 実行 |
| テスト成功 | `npm test` 実行 |
| **テスト件数 ≥ 1** | **JSON結果ファイル / stdout パースで件数検証（v3追加）** |
| FE CUD関数がAPI呼び出しを含む | 静的解析（実装完全性チェック） |
| 定義済みCUDエンドポイントがFEから参照されている | 静的解析 |
| プロトタイプコード残存なし | localStorage単独保存パターン検出 |

#### Gate 5B: ブラウザテスト検証

> **目的**: サブエージェントがcurl等でショートカットせず、Playwrightで画面テストを実行したことを機械的に検証

```bash
node .claude/scripts/gate5-browser-test.js <project-path>
```

| チェック | 検証方法 |
|---------|---------|
| mandatory-screenshots/フォルダ存在 | フォルダ確認 |
| ルート画面スクリーンショット | root.pngまたは*root*パターン |
| ログイン画面スクリーンショット | login*.pngパターン |
| ログイン後画面スクリーンショット | dashboard*.pngまたはafter-login*.pngパターン |
| スクリーンショット数 | 最低3ファイル |
| **PNGヘッダー検証** | **先頭8バイトがPNGシグネチャであること（v3追加）** |
| **スクリーンショット多様性** | **3件以上中、少なくとも2種類のファイルサイズ（v3追加）** |
| **Playwright MCPコマンド証跡** | **browser_navigate, browser_click等のコマンド名が報告書に存在（v3追加）** |
| リロード検証スクリーンショット | after-reload-*.pngパターン（**FAIL**） |
| テスト結果報告書にBLOCKED 0件 | 文字列パターン検索 |
| CUD操作テストのAPI検証結果記載 | 文字列パターン検索 |
| 破壊テスト実施証跡 | destructive-test-*.pngパターン（**FAIL**） |
| **tool-usage-log.json 検証** | **specifiedTool/actualTool突合、Playwright MCPコマンド記録確認（v4追加）** |
| **テストケースID突合** | **テスト仕様書のID ⊆ 結果報告書のID（v3追加）** |

**必須スクリーンショット保存先**:
```
テスト結果/システムテスト/evidence/mandatory-screenshots/
├── root.png
├── login-page.png
├── after-login.png
├── after-reload-*.png          ← リロード検証証跡（v2追加・v3でFAIL昇格）
└── destructive-test-*.png      ← 破壊テスト証跡（v2追加・v3でFAIL昇格）
```

> **注意**: Gate 5Bがmandatory-screenshots/フォルダを検出した場合、上記チェックがFAILするとGate 5全体がFAILとなる

#### Gate 5C: モック禁止チェック（v8追加・文書化）

| チェック | 検証方法 |
|---------|---------|
| `vi.mock()` 使用禁止 | テストファイル全体で `vi.mock(` パターンの検出。DI目的の `vi.fn()` は許可 |

> **目的**: 実装の実際の動作ではなくモック動作をテストするリスクを排除。Gate 2（G5-2-C06）でも検証済みだが、コード変更後の再検証として Gate 5 でも実行。

#### Gate 5D: エンドポイント完全性チェック（v8追加・文書化）

| チェック | 検証方法 |
|---------|---------|
| 定義済みCUDエンドポイントがFEから参照 | バックエンドルート定義とフロントエンドAPI呼び出しの突合（静的解析） |

> **目的**: バックエンドに実装されたエンドポイントがフロントエンドから実際に呼び出されていることを検証。未使用エンドポイントや呼び出し漏れを検出。

#### Gate 5E: FE実装完全性チェック（v8追加・文書化）

| チェック | 検証方法 |
|---------|---------|
| FE CUD関数がAPI呼び出しを含む | フロントエンドのCRUD関数内に fetch/axios 等のHTTP呼び出しが存在するか静的解析 |
| プロトタイプコード残存なし | localStorage 単独保存パターン（fetch/axios なしの localStorage.setItem）の検出 |

> **目的**: プロトタイプ段階の localStorage 直接保存がそのまま残存していないことを検証。CUD操作がAPI経由で永続化されていることを確認。

#### Gate 5F: テスト品質メトリクス検証（v8追加・文書化、v8: H-16対応で明示化）

| チェック | 検証方法 |
|---------|---------|
| `.test-quality-metrics.json` 存在 | inspector が生成するメトリクスファイルの存在確認。不在時はFAIL |
| `blocked = 0` | JSON フィールド検証（v8: H-16対応） |
| `codeReviewOnlyTests = 0` | JSON フィールド検証（v8: H-16対応） |
| BLOCKED件数クロスチェック | 報告書から独自集計した BLOCKED 件数と inspector 申告値を突合 |
| コードレビューのみテスト検出 | 「コードレビューの結果」等の禁止フレーズを報告書テーブル行から検出 |

> **目的**: inspector の自己申告だけでなく、報告書の raw データから独立にメトリクスを集計してクロスチェック。

#### Gate 5G: テストケースID突合検証（v3追加）

| チェック | 検証方法 |
|---------|---------|
| テスト仕様書の全IDが結果報告書に存在 | IT-XXX-YYY, ST-XXX-YYY パターンの集合比較 |
| 不足IDの表示 | 最大5件のIDリストをエラー出力 |

> **目的**: test-writer が作成したテスト仕様書の全テストケースが test-executor により実行されたことを機械的に検証。仕様書がない場合はスキップ。

#### Gate 5H: IT実行証跡の独立検証（v4追加）

| チェック | 検証方法 |
|---------|---------|
| HTTPステータスコード証跡 | 結合テスト結果報告書にHTTPステータスコード（200, 201, 400等）が存在 |
| ITエビデンスファイル実在 | 結合テスト/evidence/ 配下に実ファイル（JSON/log/txt/png）が存在 |
| テスト環境情報 | 報告書にテスト環境URL等の記載あり（WARNING） |

> **目的**: test-executor が「コードを読んでPASS」でなく、実際にHTTPリクエストを発行してテストを実行したことを機械的に検証。結合テスト結果報告書がない場合はスキップ。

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

## 5. スキル参照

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

---

## 6. ゲート失敗時の対応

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
| Gate 6 | 未完了タスクを完了させる |

---

## 7. セキュリティルール

> **参照**: `.claude/rules/security-rules.md`

- シークレットのハードコード禁止
- ユーザー入力のバリデーション必須
- リリース前に`npm audit`でCritical/High = 0件
