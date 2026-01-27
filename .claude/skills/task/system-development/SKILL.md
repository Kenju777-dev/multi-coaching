---
name: system-development
description: TDDワークフローによるシステム開発スキル。設計・テスト・実装・リファクタリングのサイクルで本番相当のシステムを構築する。
---

# The Mesh

TDD ワークフロー管理ツール。

> **重要**: 強制ルールは `.claude/rules/mesh-*.md` に定義されている。
> このファイルはワークフロー手順とリファレンスを提供する。

## Rules への参照

| ルールファイル | 内容 | 適用対象 |
|---------------|------|----------|
| `mesh-test-creation.md` | テスト作成は test-writer-fe/be のみ | `tests/**` |
| `mesh-review-loop.md` | FAIL → 修正 → 再レビュー | `.mesh/reviews/**` |
| `mesh-parallel-execution.md` | 複数タスクは並列起動 | バッチ作業時 |
| `mesh-tdd-steps.md` | Design → Test → Implement → Refactor | `.mesh/**` |
| `mesh-agent-usage.md` | 各作業で使うエージェント | `.mesh/**` |
| `mesh-blocking-conditions.md` | CLI のブロック条件 | `.mesh/**` |
| `mesh-plan-sync.md` | Plan を唯一の正とする | `.mesh/plan.md`, `.mesh/phases/**` |

---

# Part 0: セットアップ

---

## 0.1 CLI 確認

`mesh` コマンドが使えるか確認せよ。

```bash
which mesh 2>/dev/null || echo "not found"
```

- **見つかった場合**: `mesh init` を実行
- **見つからない場合**: 0.2 フォールバック手順へ

---

## 0.2 フォールバック手順（CLI なし）

CLI がない場合、以下を直接作成せよ。

```bash
mkdir -p .mesh/phases .mesh/specs .mesh/reviews
```

**config.json**:
```json
{
  "version": 1,
  "project": { "name": "<project-name>", "schema": "<project-name>" },
  "testing": { "framework": "vitest", "testDir": "tests" }
}
```

**state.json**:
```json
{
  "version": 2,
  "workflowStatus": "initializing",
  "planStatus": "empty",
  "specs": [],
  "phases": [],
  "createdAt": "<ISO8601>",
  "updatedAt": "<ISO8601>"
}
```

初期化後、Part 1 ワークフローに従え。

---

# Part 1: ワークフロー

---

## 1.1 全体フロー

```
mesh init
    ↓
mesh spec register docs/*.md       ← 仕様書を登録
    ↓
mesh spec refine docs/*.md         ← AskUserQuestion で明確化
    ↓
mesh spec review docs/*.md         ← Task (spec-reviewer)
    ↓                               FAIL → 修正 → 再レビュー
[全仕様書 reviewed]
    ↓
mesh plan create                   ← Task (plan-writer)
    ↓
mesh plan review                   ← Task (plan-reviewer)
    ↓                               FAIL → 修正 → 再レビュー
mesh plan review --pass
    ↓
mesh plan --sync
    ↓
mesh phase --start <name>
    ↓
┌─────────────────────────────────────────────────────────┐
│  DESIGN フェーズ【並列】                                  │
│  1. 全タスクの型/IF/stub を作成                          │
│  2. Task (design-reviewer) を全タスク分【並列起動】       │
│  3. FAIL したタスクのみ修正 → 再レビュー                  │
└─────────────────────────────────────────────────────────┘
    ↓
┌─────────────────────────────────────────────────────────┐
│  TEST フェーズ【並列】                                    │
│  1. Task (test-writer-fe/be) を全タスク分【並列起動】     │
│  2. Task (test-reviewer-fe/be) を全タスク分【並列起動】   │
│  3. FAIL したタスクのみ修正 → 再レビュー                  │
└─────────────────────────────────────────────────────────┘
    ↓
┌─────────────────────────────────────────────────────────┐
│  IMPLEMENT フェーズ                                      │
│  1. 依存関係がなければ並列、あれば順次で実装              │
│  2. 各タスク GREEN になったら mesh work --done           │
│  3. (任意) mesh refactor → mesh refactor --done         │
└─────────────────────────────────────────────────────────┘
    ↓
┌─────────────────────────────────────────────────────────┐
│  REVIEW フェーズ【並列】                                  │
│  1. Task (code-reviewer, frontend-reviewer)【並列起動】  │
│  2. FAIL → 修正 → 再レビュー → PASS まで                  │
│  3. mesh phase --complete-code-review                   │
└─────────────────────────────────────────────────────────┘
    ↓
mesh phase --done                  ← 回帰テスト + TODO チェック
```

---

## 1.2 TDD サイクル詳細

### Step 1: DESIGN

仕様書を読み、型/IF/stub を作成。design-reviewer で PASS を得る。

#### 成果物例

```typescript
// packages/spec/types/user.ts
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

// packages/spec/repositories/user.repository.ts
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  create(input: CreateUserInput): Promise<User>;
}

// packages/spec/stubs/user.stub.ts
export const stubUserRepository: UserRepository = {
  findById: async () => { throw new Error('Not implemented'); },
  create: async () => { throw new Error('Not implemented'); },
};
```

---

### Step 2: TEST (RED)

test-writer-fe/be エージェントでテストを作成。テストは RED（失敗）状態で正常。

#### テスト例

```typescript
// tests/api/users.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUserRepository = {
  findById: vi.fn(),
  create: vi.fn(),
};

describe('User API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return user by id', async () => {
    mockUserRepository.findById.mockResolvedValue({
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
    });

    // テストは RED（実装がないので失敗）
    const user = await mockUserRepository.findById('1');
    expect(user).toHaveProperty('email', 'test@example.com');
  });
});
```

---

### Step 3: IMPLEMENT (GREEN)

テストを GREEN にする最小実装を書く。

#### 実装例

```typescript
// packages/db/src/repositories/user.repository.ts
import { eq } from 'drizzle-orm';
import type { UserRepository } from '@project/spec';
import { db, users } from '../schema';

export class DrizzleUserRepository implements UserRepository {
  async findById(id: string) {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0] ?? null;
  }

  async create(input: CreateUserInput) {
    const result = await db.insert(users).values(input).returning();
    return result[0];
  }
}
```

---

### Step 4: REFACTOR (任意)

GREEN を維持したままリファクタリング。

---

## 1.3 タスク vs フェーズ

### Task Done

- 小さな単位（1機能、1API）
- そのタスクのテストのみ実行
- GREEN 必須

### Phase Done

- フェーズ全体の完了
- **全テスト再実行**（リグレッション検知）
- **過去フェーズのテストも再実行**
- code-reviewer PASS 必須

---

## 1.4 チェックリスト

### Phase 開始時

```
□ mesh status で現在の状態を確認したか？
□ 該当フェーズの Plan は synced か？
□ 依存する仕様書は reviewed か？
```

### テスト作成時

```
□ 全タスク分の test-writer-fe/be を【並列起動】したか？
□ 順次起動していないか？（1メッセージで複数 Task）
□ Claude が直接 Write/Edit していないか？
□ テストは RED 状態か？
□ 全タスク分の test-reviewer-fe/be を【並列起動】したか？
□ 全タスク PASS を得たか？
```

### 実装完了時

```
□ テストは GREEN か？
□ mesh work --done が通ったか？
```

### Phase 完了時

```
□ code-reviewer で PASS を得たか？
□ frontend-reviewer で PASS を得たか？（FE がある場合）
□ mesh phase --done が通ったか？
```

---

# Part 2: リファレンス

---

## 2.1 コマンド一覧

### 仕様書管理

```bash
mesh spec register <file>         # 仕様書を登録
mesh spec refine <file>           # AskUserQuestion で精査
mesh spec refine <file> --complete # 精査完了
mesh spec review <file>           # spec-reviewer でレビュー
mesh spec list                    # 一覧表示
```

### 計画管理

```bash
mesh plan create                  # plan-writer で作成
mesh plan create --allow-unreviewed # 仕様レビュー前でも許可（非推奨）
mesh plan review                  # plan-reviewer でレビュー
mesh plan review --pass           # PASS 記録
mesh plan review --fail           # FAIL 記録
mesh plan --sync                  # state.json に同期
mesh plan --sync --force          # レビュー前でも同期（非推奨）
```

### フェーズ管理

```bash
mesh phase                        # 現在のフェーズ表示
mesh phase --start <name>         # フェーズ開始
mesh phase --start <name> --allow-missing-plan # Plan 未sync でも開始（非推奨）
mesh phase --complete-code-review # コードレビュー完了
mesh phase --done                 # フェーズ完了（回帰テスト）
mesh phase --done --allow-skipped # スキップテスト許可
mesh phase --done --allow-needs-update # 要修正テスト許可
mesh phase --done --skip-code-review # コードレビュースキップ（非推奨）
mesh phase --done --skip-frontend-review # FEレビュースキップ（API-onlyプロジェクト用）
mesh phase --reset <name>         # フェーズをリセット
```

### ステータス確認

```bash
mesh status                       # 現在の状態サマリー
mesh status --workflow            # ワークフロー状態詳細
```

### タスク管理

```bash
mesh work                         # 現在のタスク表示
mesh work --task "<name>"         # タスク開始
mesh work --task "<name>" --tests "..." # テスト指定
mesh work --task "<name>" --with-review # レビュー付き
mesh work --tests "..." --ad-hoc  # Plan 外タスク
mesh work --done                  # 完了（GREEN 必須）
mesh work --done --allow-red      # RED でも完了（非推奨）
mesh work --abort                 # 中止
mesh work --reset "<name>"        # タスクをリセット
```

### TDD 管理

```bash
mesh tdd                          # 現在のステップ表示
mesh tdd --step design            # design ステップへ
mesh tdd --step test              # test ステップへ
mesh tdd --step implement         # implement ステップへ
mesh tdd --step refactor          # refactor ステップへ
mesh tdd --substep test.writing   # サブステップ設定
mesh tdd --next                   # 次のステップへ
```

### 設計レビュー（バッチ）

```bash
mesh design batch review --phase <name>
mesh design batch mark-step --phase <name> --task <task> --step design.reviewing
mesh design batch mark-reviewed --phase <name> --task <task> --pass
mesh design batch mark-reviewed --phase <name> --task <task> --fail
```

### テスト管理（バッチ）

```bash
mesh test batch write --phase <name>    # テスト作成対象一覧
mesh test batch review --phase <name>   # レビュー対象一覧
mesh test batch mark-step --phase <name> --task <task> --step test.reviewing
mesh test batch mark-reviewed --phase <name> --task <task> --pass
mesh test batch mark-reviewed --phase <name> --task <task> --fail
```

### テスト TODO

```bash
mesh test skip "<file>" "<test>" --reason "理由"      # 永久スキップ（環境依存など）
mesh test defer "<file>" "<test>" --until "<phase>" --reason "理由"  # 後のPhaseでGREENにする
mesh test update-needed "<file>" "<test>" --reason "理由"  # 修正が必要
mesh test unskip "<file>" "<test>"
mesh test undefer "<file>" "<test>"
mesh test list --skipped
mesh test list --deferred
mesh test list --needs-update
mesh test list --all
```

#### テスト状態の使い分け

| 状態 | 用途 | Phase Done 時 |
|------|------|---------------|
| `skip` | 永久スキップ（環境依存、CI専用など） | `--allow-skipped` 必要 |
| `defer` | 今はREDだが後のPhaseでGREENにする | 警告のみ（ブロックしない） |
| `update-needed` | テスト自体の修正が必要 | `--allow-needs-update` 必要 |

#### defer の使用例

```bash
# DBアダプターのテストは integration フェーズで GREEN にする
mesh test defer "tests/api/auth/adapter.test.ts" "should create user" \
  --until "integration" \
  --reason "実際のDB接続が必要"

# integration フェーズで GREEN になったら解除
mesh test undefer "tests/api/auth/adapter.test.ts" "should create user"
```

### リファクタリング

```bash
mesh refactor                     # リファクタ可能なタスク一覧
mesh refactor --task "<name>"     # リファクタ開始
mesh refactor --done              # リファクタ完了（GREEN 維持）
```

### レビュー記録

```bash
mesh review test --pass
mesh review test --fail --required 1 --recommended 0
```

---

## 2.2 エージェント一覧

| エージェント | 役割 | ツール | モデル |
|-------------|------|--------|--------|
| design-reviewer | 設計成果物レビュー | Read, Grep, Glob | sonnet |
| test-writer-fe | FE テスト作成（L1-L4） | Read, Grep, Glob, Write, Edit | sonnet |
| test-writer-be | BE テスト作成（BE-S0/C1/C2/A1） | Read, Grep, Glob, Write, Edit | sonnet |
| test-reviewer-fe | FE テストレビュー | Read, Grep, Glob | sonnet |
| test-reviewer-be | BE テストレビュー | Read, Grep, Glob | sonnet |
| code-reviewer | コード全体レビュー | Read, Grep, Glob | sonnet |
| frontend-reviewer | UI/UX レビュー | Read, Grep, Glob, WebFetch | sonnet |

### スキル一覧

| スキル | 役割 |
|--------|------|
| spec-reviewer | 仕様書の完全性検証 |
| plan-writer | plan.md 作成 |
| plan-reviewer | plan.md の品質検証 |
| vercel-react-best-practices | React/Next.js パフォーマンス最適化 |
| web-design-guidelines | Web Interface Guidelines |

---

## 2.3 状態構造

### state.json

```json
{
  "version": 2,
  "workflowStatus": "ready",
  "planStatus": "synced",
  "specs": [
    {
      "path": "docs/users.md",
      "status": "reviewed",
      "registeredAt": "2024-01-15T10:00:00Z",
      "refinedAt": "2024-01-15T12:00:00Z",
      "reviewedAt": "2024-01-15T13:00:00Z"
    }
  ],
  "currentPhase": "mvp",
  "currentTask": "user-api",
  "phases": [
    {
      "name": "foundation",
      "status": "done",
      "planStatus": "synced",
      "tasks": [
        { "name": "user-types", "status": "done", "tests": ["tests/api/users.test.ts"] }
      ]
    }
  ],
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-16T14:00:00Z"
}
```

### ディレクトリ構造

```
.mesh/
├── config.json        # プロジェクト設定
├── state.json         # 統合状態管理
├── plan.md            # プロジェクト計画
├── phases/            # フェーズ計画
│   └── <phase>/plan.md
├── specs/             # 仕様書登録情報
│   └── index.json
└── test-todos.json    # テスト TODO
```

---

## 2.4 仕様書フォーマット

```markdown
# Feature: <機能名>

## 概要
<機能の説明>

## エンドポイント
| Method | Path | 説明 | 認可 |
|--------|------|------|------|
| POST | /users | ユーザー作成 | 不要 |

## バリデーション
| フィールド | 型 | 必須 | min | max | format |
|-----------|------|------|-----|-----|--------|
| email | string | ✓ | - | 255 | email |

## エラーケース
| 条件 | ステータス | エラーコード |
|------|----------|-------------|
| 認証なし | 401 | UNAUTHORIZED |
```

---

## 2.5 プロジェクト構造

```
my-project/
├── .mesh/                        # Mesh 状態管理
├── docs/                         # 仕様書
├── apps/
│   ├── api/                      # Hono API
│   └── web/                      # Next.js
├── packages/
│   ├── db/                       # Drizzle ORM
│   ├── spec/                     # インターフェース
│   └── generated/
├── tests/
│   ├── api/                      # BE テスト
│   ├── web/                      # FE テスト
│   └── integration/
└── package.json
```

---

## 2.6 stub の種類

### 実装 stub（DESIGN で作成）

実装フェーズで置き換えるプレースホルダー。

```typescript
// packages/spec/stubs/<entity>.stub.ts
export const stubUserRepository: UserRepository = {
  findById: async () => { throw new Error('Not implemented'); },
  create: async () => { throw new Error('Not implemented'); },
};
```

### テスト mock（TEST で作成）

テスト内で振る舞いを定義。

```typescript
// tests/api/users.test.ts 内
const mockUserRepository: UserRepository = {
  findById: vi.fn(),
  create: vi.fn(),
};

mockUserRepository.findById.mockResolvedValue({ id: '1', email: 'test@example.com' });
```

---

# Part 3: 環境

---

## 3.1 init 時の確認

**init 実行前に Azure 環境を確認せよ**

```
質問: どの Azure 環境に接続しますか？
選択肢:
  1. デモ環境（wishbox-demo-rg）
  2. 本番環境（顧客別）
  3. Azure 接続なし
```

```bash
# デモ環境
mesh init my-project --azure demo

# 本番環境
mesh init my-project --azure prod --schema customer-name

# Azure なし
mesh init my-project
```

---

## 3.2 Azure コマンド

### コマンド

```bash
# 初期化
mesh init my-project --azure demo --schema my_schema

# DB 管理
mesh db status
mesh db setup --azure demo
mesh db generate
mesh db migrate
mesh db push
mesh db studio

# デプロイ
mesh deploy
mesh deploy --target web
mesh deploy --target api
mesh deploy --dry-run

# インフラ
mesh infra status
mesh infra create-prod --customer <name>
```

### Demo vs 本番

| 項目 | Demo 環境 | 本番環境 |
|------|----------|---------|
| 作成 | `mesh init --azure demo` | `mesh infra create-prod` |
| Resource Group | 共通 | 顧客ごと |
| PostgreSQL | 共通（スキーマ分離） | 顧客ごと（専用） |

---

## 3.3 リソース構成

### 最小構成（開発/テスト）

| リソース | SKU | 月額目安 |
|---------|-----|---------|
| App Service Plan | Linux B1 | ~¥1,500 |
| PostgreSQL | Standard_B1ms | ~¥2,500 |
| Key Vault | Standard | ~¥0 |
