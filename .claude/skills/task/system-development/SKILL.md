---
name: system-development
description: TDDワークフローによるシステム開発
---

# システム開発スキル（The Mesh）

TDDワークフロー管理。強制ルールは `.claude/rules/mesh-*.md` に定義。

## セットアップ（自動）

初回実行時に自動でビルドされる。手動セットアップは不要。

```bash
# 初回実行時、自動的にビルドが行われる
node .claude/skills/task/system-development/bin/mesh.js --help
```

**実行パス（エージェント用）:**
```bash
MESH_CLI=".claude/skills/task/system-development/bin/mesh.js"
node $MESH_CLI <command>
```

## 全体フロー

```
mesh init → spec register → spec refine → spec review
    ↓
mesh plan create → plan review → plan --sync
    ↓
mesh phase --start <name>
    ↓
DESIGN: 型/IF/stub作成 → design-reviewer
    ↓
TEST: test-writer → test-reviewer（RED状態）
    ↓
IMPLEMENT: GREEN化 → mesh work --done → (refactor)
    ↓
REVIEW: code-reviewer → mesh phase --done
```

## TDDサイクル

### DESIGN
仕様書を読み、型/IF/stubを作成。design-reviewerでPASS。

### TEST (RED)
test-writer-fe/beでテスト作成。テストはRED状態で正常。

### IMPLEMENT (GREEN)
テストをGREENにする最小実装を書く。

### REFACTOR (任意)
GREENを維持したままリファクタリング。

## 主要コマンド

```bash
# 仕様書管理
mesh spec register/refine/review <file>

# 計画管理
mesh plan create/review/--sync

# フェーズ管理
mesh phase --start/--done <name>

# タスク管理
mesh work --task "<name>" --done

# テスト管理
mesh test skip/defer/unskip "<file>" "<test>"
```

## エージェント一覧

| エージェント | 役割 |
|-------------|------|
| design-reviewer | 設計成果物レビュー |
| test-writer-fe/be | テスト作成 |
| test-reviewer-fe/be | テストレビュー |
| code-reviewer | コード全体レビュー |
| frontend-reviewer | UI/UXレビュー |

## 状態構造

```
.mesh/
├── config.json        # プロジェクト設定
├── state.json         # 統合状態管理
├── plan.md            # プロジェクト計画
├── phases/<phase>/plan.md
├── specs/index.json
└── test-todos.json
```

## チェックリスト

### Phase開始時
- [ ] mesh status確認
- [ ] Planがsynced
- [ ] 依存仕様書がreviewed

### テスト作成時
- [ ] test-writer並列起動
- [ ] テストはRED状態
- [ ] test-reviewer並列起動

### Phase完了時
- [ ] code-reviewer PASS
- [ ] frontend-reviewer PASS（FEあり）
- [ ] mesh phase --done

## プロジェクト構造

```
my-project/
├── .mesh/
├── docs/                # 仕様書
├── apps/api/, apps/web/
├── packages/db/, packages/spec/
└── tests/api/, tests/web/
```

## プロトタイプからの連携（Phase 5開始時）

Phase 3で作成されたプロトタイプから、本番開発に必要な成果物を連携する。

### 連携対象

| パス | 内容 | 本番での使い方 |
|------|------|--------------|
| `プロトタイプ/design/` | デザイントークン | CSS変数・Tailwind設定をそのまま使用 |
| `プロトタイプ/specs/` | 仕様抽出結果 | `mesh spec register`で登録 |
| `プロトタイプ/src/templates/` | 全画面UIテンプレート | **レイアウト・見た目を完全に引き継ぐ** |
| `プロトタイプ/src/components/` | 共通UIコンポーネント | Button, Card等をそのまま使用 |

### 連携しない（本番で再実装）

| パス | 理由 |
|------|------|
| `プロトタイプ/src/app/` | 本番で実APIと統合して再実装（App Routerページ） |
| `プロトタイプ/src/hooks/` | 本番で再実装 |
| `プロトタイプ/src/stores/` | 本番で再設計 |
| `プロトタイプ/src/mocks/` | 本番では実API使用 |

### 連携手順

```bash
# 1. プロトタイプの連携対象をコピー
cp -r phase3-基本設計/3_承認済み成果物/プロトタイプ/design/ apps/web/design/
cp -r phase3-基本設計/3_承認済み成果物/プロトタイプ/src/templates/ apps/web/src/templates/
cp -r phase3-基本設計/3_承認済み成果物/プロトタイプ/src/components/ apps/web/src/components/

# 2. HTMLプロトタイプのCSSも参照用にコピー
cp -r phase3-基本設計/3_承認済み成果物/prototype/css/ apps/web/styles/prototype/

# 3. specs/を仕様書として登録
mesh spec register phase3-基本設計/3_承認済み成果物/プロトタイプ/specs/画面一覧.json
mesh spec register phase3-基本設計/3_承認済み成果物/プロトタイプ/specs/動的処理一覧.json
# ... 他のspecsファイルも登録
```

### UI継承の強制ルール

> **これらのルールは必須であり、違反した場合 Gate 5-C で検出される。**

| ルール | 内容 | 検証方法 |
|--------|------|----------|
| **テンプレート使用必須** | Page層はテンプレートをimportして使用 | Gate 5-C: importチェック |
| **グローバルCSS必須** | globals.css にプロトタイプのCSS変数を定義 | Gate 5-C: ファイル存在チェック |
| **共通レイアウト必須** | layout.tsx にサイドバー・ヘッダーを実装 | Gate 5-C: 参照チェック |
| **色直書き禁止** | インラインスタイルでの `#007bff` 等の直書き禁止 | Gate 5-C: パターン検出 |
| **フォント踏襲** | プロトタイプのフォント（Noto Sans JP等）を使用 | Gate 5-C: CSS確認 |

#### 禁止パターン

```tsx
// ❌ 禁止: インラインスタイルでの色直書き
<div style={{ backgroundColor: '#007bff', color: 'white' }}>

// ✓ 正しい: CSS変数またはデザイントークンの使用
<div className="btn-primary">

// ❌ 禁止: UIのゼロからの独自実装
export default function DashboardPage() {
  return <div style={{ padding: '2rem' }}>...</div>;
}

// ✓ 正しい: テンプレートのimport
import { DashboardTemplate } from '@/templates/DashboardTemplate';
export default function DashboardPage() {
  return <DashboardTemplate data={data} />;
}
```

#### Gate 5-C（UI整合性ゲート）

```bash
node .claude/scripts/gate5-ui-fidelity.js <project-path>
```

| チェック | 検証方法 |
|---------|---------|
| 共通レイアウトにサイドバー | layout.tsx 内の Sidebar 参照 |
| グローバルCSS存在 | globals.css ファイル存在 |
| CSS変数定義 | --primary 等のカスタムプロパティ |
| Noto Sans JPフォント | フォント指定の有無 |
| インラインスタイル色直書き | ハードコード色パターン検出 |
| テンプレート使用 | templates/ の import 有無 |

### Presentational/Container パターン

プロトタイプは Template層（UI）と Page層（ロジック）を分離して実装されている。

```tsx
// Template層（連携対象）- apps/web/src/templates/LoginPageTemplate.tsx
export function LoginPageTemplate({ email, setEmail, onSubmit, ... }: Props) {
  return ( /* UIのみ、ロジックなし */ );
}

// Page層（本番で再実装）- apps/web/src/app/login/page.tsx
export default function LoginPage() {
  const { login } = useAuth(); // 実API呼び出し
  return <LoginPageTemplate ... />;
}
```

> **参照**: `prototype-framework` スキルの「7.4 Presentational/Container パターンの実装例」
