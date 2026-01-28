---
name: phase5-system-development-guide
description: システム開発フェーズの進め方ガイド
---

# フェーズ5：システム開発

> **目的**：詳細設計に基づき、本番相当のシステムをTDDで開発する
> **出力**：本番相当システム一式、テスト結果

## 役割分担

| 役割 | 担当 | 責務 |
|------|------|------|
| オーケストレーター | AI | 進行管理、開発調整 |
| アーキテクト | solution-architect | 技術判断、設計支援 |
| UIデザイナー | ui-designer | フロントエンド品質 |
| レビュー | reviewer | コードレビュー |
| 検査 | inspector | 品質検査、テスト検証 |
| 意思決定者 | ユーザー | 最終判断、承認 |

## インプット

全フェーズ成果物：
- フェーズ1: 企画憲章、スコープ定義
- フェーズ2: 要件定義、画面・機能要件
- フェーズ3: 方式設計、API契約、ER論理モデル、プロトタイプ
- フェーズ4: 詳細設計一式（クラス・SQL・ログ・セキュリティ等）

---

## フェーズ開始準備（最初に実施）

### 1. フェーズフォルダの作成

> **重要**: Phase 5 開始時、フォルダが存在しない場合は作成すること

```bash
mkdir -p "プロジェクト/phase5-システム開発/Work in progress"
mkdir -p "プロジェクト/phase5-システム開発/ユーザ確認"
```

### 2. 前提条件の確認

| 確認項目 | 確認方法 |
|----------|----------|
| Phase 4 完了済み | PROJECT_STATUS.md確認 |
| 詳細設計成果物が揃っている | phase4-詳細設計/最終成果物/ 確認 |
| 技術スタックが決定している | 方式設計書確認 |

---

## 進め方（5ステップ）

### Step 1｜開発準備

#### 1-1. system-developmentスキルの読み込み

```
.claude/skills/task/system-development/SKILL.md を読み込む
```

#### 1-2. 開発環境の確認

- The Mesh CLIが利用可能か確認
- 必要に応じて自動セットアップが実行される

```bash
node .claude/skills/task/system-development/bin/mesh.js --help
```

#### 1-3. プロジェクト初期化

```bash
# 新規プロジェクト初期化（Azure demo環境接続の場合）
node .claude/skills/task/system-development/bin/mesh.js init --azure demo

# ローカル開発の場合
node .claude/skills/task/system-development/bin/mesh.js init
```

- **出力**: `.mesh/` ディレクトリ、プロジェクト構造

### Step 2｜仕様書登録と計画作成

#### 2-1. 仕様書の登録

詳細設計成果物を仕様書として登録:

```bash
mesh spec register docs/spec.md
mesh spec refine docs/spec.md
mesh spec review docs/spec.md
```

#### 2-2. 開発計画の作成

```bash
mesh plan create
mesh plan review
mesh plan --sync
```

- **出力**: `.mesh/plan.md`、フェーズ定義

### Step 3｜TDDによる開発実行

#### 3-1. フェーズ開始

```bash
mesh phase --start <phase-name>
```

#### 3-2. TDDサイクル実行

各タスクで以下のサイクルを実行:

```
DESIGN → TEST (RED) → IMPLEMENT (GREEN) → REFACTOR
```

**DESIGNフェーズ:**
- 型/インターフェース/スタブを作成
- design-reviewerでレビュー

**TESTフェーズ (RED):**
- test-writer-fe/beでテスト作成
- テストはRED状態（失敗）が正常
- test-reviewerでレビュー

**IMPLEMENTフェーズ (GREEN):**
- テストをGREENにする最小実装
- `mesh work --done` で完了

**REFACTORフェーズ:**
- GREENを維持したままリファクタリング
- `mesh refactor --done` で完了

#### 3-3. フェーズ完了

```bash
mesh phase --done
```

- **出力**: 各フェーズの実装コード、テスト結果

### Step 4｜最終レビュー

#### 4-1. コードレビュー

- code-reviewer: コード全体のレビュー
- frontend-reviewer: UI/UXレビュー（フロントエンドがある場合）

#### 4-2. 品質ゲート

- [ ] 全機能実装完了
- [ ] 全テストPASS（GREEN状態）
- [ ] code-reviewer PASS
- [ ] frontend-reviewer PASS（FEあり時）
- [ ] セキュリティチェック完了
- [ ] パフォーマンス基準達成

- **出力**: レビュー結果、テスト結果サマリー

### Step 5｜ユーザーレビュー・承認（フェーズ完了）

#### 5-1. レビュー対象成果物の整理

**システム開発成果物:**
- 開発されたシステム一式
- テスト結果サマリー
- API仕様（実装ベース）
- 残課題一覧（あれば）

#### 5-2. ユーザー確認フォルダへの格納

`user-confirmation`スキルに従い、成果物一覧をユーザ確認フォルダに格納

#### 5-3. ユーザーレビュー依頼

**レビュー依頼時の提示内容:**
- システム動作デモ
- 実装した機能一覧
- テスト結果サマリー
- 品質ゲート通過状況

#### 5-4. フェーズ5最終品質ゲート

- [ ] 全機能実装完了
- [ ] 全テストPASS
- [ ] コードレビューPASS
- [ ] システム動作確認完了
- [ ] 全成果物がユーザ確認フォルダに格納済み
- [ ] **ユーザー明示的承認あり**

#### 5-5. 承認後の処理

ユーザー承認取得後、即座に以下を実行:
1. `Work in progress/` → `最終成果物/` にリネーム
2. 意思決定記録に承認を記録
3. PROJECT_STATUS.mdを更新

- **出力**: フェーズ5完了

---

**フェーズ5成果物**
- 本番相当システム一式
- テスト結果サマリー
- デプロイ手順書（該当する場合）

---

## The Mesh コマンドリファレンス

| コマンド | 説明 |
|---------|------|
| `mesh init` | プロジェクト初期化 |
| `mesh spec register/refine/review` | 仕様書管理 |
| `mesh plan create/review/--sync` | 計画管理 |
| `mesh phase --start/--done` | フェーズ管理 |
| `mesh work --task/--done` | タスク管理 |
| `mesh tdd --step/--next` | TDDサイクル管理 |
| `mesh status` | 状態表示 |
| `mesh test skip/defer/unskip` | テスト管理 |
| `mesh db push/migrate/studio` | DB操作 |
| `mesh deploy` | デプロイ |

---

## よくある落とし穴

| 問題 | 対処 |
|------|------|
| テストを先に書かない | TDDの原則を守る。RED→GREEN→REFACTOR |
| 一度に大きく実装 | 小さなサイクルで進める |
| レビューをスキップ | 各段階でレビュー必須 |
| 詳細設計との乖離 | 設計変更は変更管理で対応 |
| 環境差異による問題 | 早期にAzure環境でテスト |

---

## 技術スタック（参考）

> 詳細は `.claude/skills/task/system-development/docs/TECH-STACK.md` を参照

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
> **参照**: `review-execution`スキル、`system-development`スキル
