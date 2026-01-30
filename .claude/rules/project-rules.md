# NickQ-system 必須ルール

> **原則**: AIの自己申告ではなく、ファイル/状態の機械的検証で品質を担保する

---

## 1. 絶対ルール

### フェーズ進行
- 各フェーズは **WBS完了 → レビューPASS → ユーザー承認** で完了
- ユーザー承認なしに次フェーズへ進むことは**禁止**
- **例外**: Phase 5はユーザー承認不要（品質ゲート通過で完了）

### オーケストレーター（親Claude）の禁止行動
| 禁止 | 理由 | 正しい対応 |
|-----|------|-----------|
| 成果物を直接作成・修正 | 品質管理の分離 | サブエージェントに依頼 |
| WBSなしでタスク実行 | 追跡不能 | 先にWBS作成 |
| Phase 5でThe Mesh未使用 | TDD違反 | mesh CLIを使用 |

### 承認の定義
- **承認とみなす**: 「承認します」「OKです」「次フェーズに進んでください」
- **承認とみなさない**: 「お任せ」「良さそう」「後で確認します」

---

## 2. ゲートシステム

```
フェーズ開始 → タスク実行 → 成果物作成 → レビュー → 品質ゲート → フェーズ完了
     ↓            ↓            ↓          ↓          ↓            ↓
   Gate 1      Gate 2       Gate 3     Gate 4     Gate 5       Gate 6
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

| チェック | 検証方法 |
|---------|---------|
| Phase 5でソースコード作成時、.mesh/存在 | フォルダ存在確認 |

**設定ファイル**: `.claude/settings.json`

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

---

### Gate 5: 品質ゲート（Phase 5専用）

**実行タイミング**: Phase 5完了判定時

```bash
node .claude/scripts/gate5-quality.js <project-path>
```

Gate 5は**Gate 5-A（基本品質）**と**Gate 5-B（ブラウザテスト）**の2つのサブゲートで構成される。

#### Gate 5-A: 基本品質チェック

| チェック | 検証方法 |
|---------|---------|
| ソースコード存在 | src/配下ファイル確認 |
| .mesh/フォルダ存在 | フォルダ確認（The Mesh使用証跡） |
| ビルド成功 | `npm run build` 実行 |
| テスト成功 | `npm test` 実行 |

#### Gate 5-B: ブラウザテスト検証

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

**必須スクリーンショット保存先**:
```
テスト結果/システムテスト/evidence/mandatory-screenshots/
├── root.png
├── login-page.png
└── after-login.png
```

> **注意**: Gate 5-Bがmandatory-screenshots/フォルダを検出した場合、上記チェックがFAILするとGate 5全体がFAILとなる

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

## 3. フェーズ別フロー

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
    → テスト実行 → Gate 5（品質ゲート） → Gate 6
```

---

## 4. スキル参照

詳細手順は各スキルを参照：

| 内容 | スキル |
|------|-------|
| フェーズ別進め方 | `.claude/skills/phase/phaseX-xxx-guide/SKILL.md` |
| タスク管理・WBS | `.claude/skills/task/task-management/SKILL.md` |
| レビュー実行 | `.claude/skills/task/review-execution/SKILL.md` |
| 成果物格納 | `.claude/skills/task/deliverable-storage/SKILL.md` |
| The Mesh（Phase 5） | `.claude/skills/task/system-development/SKILL.md` |

---

## 5. ゲート失敗時の対応

| Gate | 失敗時の対応 |
|------|-------------|
| Gate 1 | 前フェーズを完了させる |
| Gate 2 | WBSを作成/修正する |
| Gate 2.5 | マニフェストの全ファイルをThe Meshに登録する |
| Gate 3 | The Meshを使用する（`mesh init`） |
| Gate 4 | レビューを実施する |
| Gate 5-A | ビルド/テストを通す |
| Gate 5-B | Playwrightで画面テストを実行し、mandatory-screenshotsにスクリーンショットを保存する |
| Gate 6 | 未完了タスクを完了させる |

---

## 6. セキュリティルール

> **参照**: `.claude/rules/security-rules.md`

- シークレットのハードコード禁止
- ユーザー入力のバリデーション必須
- リリース前に`npm audit`でCritical/High = 0件
