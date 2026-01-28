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
