# NickQ-system 必須ルール

> **原則**: AIの自己申告ではなく、ファイル/状態の機械的検証で品質を担保する

---

## 1. 絶対ルール

### フェーズ進行
- 各フェーズは **WBS完了 → レビューPASS → ユーザー承認** で完了
- ユーザー承認なしに次フェーズへ進むことは**禁止**
- Phase 5も例外なくユーザー承認が必要（品質ゲート通過 + ユーザー承認で完了）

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

#### Gate 5-C: UI整合性チェック

> **目的**: プロトタイプのUIデザインが本番実装に正しく反映されていることを機械的に検証

```bash
node .claude/scripts/gate5-ui-fidelity.js <project-path>
```

| チェック | 検証方法 |
|---------|---------|
| 共通レイアウトにサイドバー | layout.tsx内のSidebar参照 |
| グローバルCSS存在 | globals.cssファイル存在確認 |
| CSS変数定義 | --primary等のカスタムプロパティ |
| フォント指定 | Noto Sans JP等の指定有無 |
| インラインスタイル色直書き | ハードコード色パターン検出（3箇所以上で警告） |
| UIテンプレート使用 | templates/のimport有無 |

> **注意**: Gate 5-CがFAILした場合、プロトタイプのUIデザインが反映されていないことを意味する。UIの移植が必要。

---

### Gate 6: フェーズ完了ゲート（Phase 3拡張あり）

**実行タイミング**: フェーズ完了・承認時

```bash
node .claude/scripts/gate6-phase-complete.js <phase-number>
```

| チェック | 検証方法 |
|---------|---------|
| WBS全タスク完了 | WBS内ステータス解析 |
| 4_ユーザ確認フォルダに成果物コピー済み | フォルダ・ファイル存在確認 |
| **（Phase 3のみ）プロトタイプReact化完了** | **テンプレート・コンポーネント・デザイントークン存在確認** |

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
    → テスト実行（NickQ-devに委譲） → Gate 5（品質ゲート）
    → ユーザーレビュー → 承認 → Gate 6
```

> **注意**: Phase 5もユーザー承認が必要。品質ゲート通過後、ユーザーにテスト結果を提示して承認を得ること。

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
| Gate 5-A | ビルド/テストを通す |
| Gate 5-B | Playwrightで画面テストを実行し、mandatory-screenshotsにスクリーンショットを保存する |
| Gate 5-C | プロトタイプのUIデザインを移植する（サイドバー、グローバルCSS、CSS変数、フォント） |
| Gate 6 | 未完了タスクを完了させる。Phase 3の場合はプロトタイプのReactコンポーネント化を完了する |

---

## 7. セキュリティルール

> **参照**: `.claude/rules/security-rules.md`

- シークレットのハードコード禁止
- ユーザー入力のバリデーション必須
- リリース前に`npm audit`でCritical/High = 0件
